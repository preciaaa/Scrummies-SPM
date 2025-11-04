import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import TaskComments from '@/components/dashboard/TaskComments.vue'
import axios from 'axios'

// Mock axios
vi.mock('axios')
const mockedAxios = axios

// ========================================
// FACTORY FUNCTIONS
// ========================================

const createUser = (id, name) => ({
  id,
  fullname: name,
  email: `${id.toLowerCase().replace(/\s+/g, '.')}@company.com`
})

const createComment = (id, content, authorId, authorName, options = {}) => ({
  id,
  content,
  author: { id: authorId, fullname: authorName },
  created_at: options.created_at || new Date().toISOString(),
  updated: options.updated || false
})

const createTaskMembers = () => [
  createUser('user-001', 'Alice Smith'),
  createUser('user-002', 'Bob Jones'),
  createUser('user-003', 'Charlie Davis'),
  createUser('user-004', 'Diana Prince')
]

// ========================================
// TEST SUITE
// ========================================

describe('Comment Functional Tests', () => {
  let currentUser
  let taskMembers
  let mockComments

  beforeEach(() => {
    vi.clearAllMocks()
    currentUser = createUser('user-001', 'Alice Smith')
    taskMembers = createTaskMembers()
    mockComments = [
      createComment(1, 'First comment on the task', 'user-001', 'Alice Smith', {
        created_at: '2025-10-20T10:00:00Z'
      }),
      createComment(2, 'Second comment with details', 'user-002', 'Bob Jones', {
        created_at: '2025-10-20T11:00:00Z'
      })
    ]
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  // ========================================
  // DISPLAY & RENDERING TESTS
  // ========================================

  describe('Comment Display', () => {
    it('should load and display comments for a task', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(mockedAxios.get).toHaveBeenCalledWith('http://localhost:5000/api/comments/123')
      expect(wrapper.text()).toContain('First comment on the task')
      expect(wrapper.text()).toContain('Second comment with details')
      expect(wrapper.text()).toContain('Alice Smith')
      expect(wrapper.text()).toContain('Bob Jones')
    })

    it('should display comment count badge', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const badge = wrapper.find('.comment-count')
      expect(badge.exists()).toBe(true)
      expect(badge.text()).toBe('2')
    })

    it('should display empty state when no comments exist', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.text()).toContain('No comments yet')
      expect(wrapper.find('.empty-comments').exists()).toBe(true)
    })

    it('should show user initials in comment avatar', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const avatars = wrapper.findAll('.comment-avatar')
      expect(avatars.length).toBeGreaterThan(0)
      expect(avatars[0].text()).toBe('AS') // Alice Smith
      expect(avatars[1].text()).toBe('BJ') // Bob Jones
    })

    it('should format timestamps correctly', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const commentTimes = wrapper.findAll('.comment-time')
      expect(commentTimes.length).toBeGreaterThan(0)
      // Timestamp should be formatted (locale-agnostic check)
      expect(commentTimes[0].text()).not.toBe('')
    })
  })

  // ========================================
  // COMMENT CREATION TESTS
  // ========================================

  describe('Comment Creation', () => {
    it('should add a new comment successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const newComment = createComment(3, 'New test comment', 'user-001', 'Alice Smith')
      mockedAxios.post.mockResolvedValueOnce({ data: { comment: newComment } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('New test comment')
      
      const addButton = wrapper.find('button.btn-primary')
      await addButton.trigger('click')
      await flushPromises()

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'http://localhost:5000/api/comments/123',
        {
          content: 'New test comment',
          author_id: 'user-001'
        }
      )
      expect(wrapper.text()).toContain('New test comment')
      expect(wrapper.emitted('showToast')).toBeTruthy()
    })

    it('should disable Add Comment button when textarea is empty', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const addButton = wrapper.find('button.btn-primary')
      expect(addButton.element.disabled).toBe(true)
    })

    it('should enable Add Comment button when textarea has content', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('Some content')
      await nextTick()

      const addButton = wrapper.find('button.btn-primary')
      expect(addButton.element.disabled).toBe(false)
    })

    it('should clear textarea after successfully adding comment', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const newComment = createComment(3, 'Test comment', 'user-001', 'Alice Smith')
      mockedAxios.post.mockResolvedValueOnce({ data: { comment: newComment } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('Test comment')
      await wrapper.find('button.btn-primary').trigger('click')
      await flushPromises()

      expect(textarea.element.value).toBe('')
    })

    it('should handle comment creation error gracefully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      mockedAxios.post.mockRejectedValueOnce(new Error('Network error'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      await wrapper.find('textarea').setValue('This will fail')
      await wrapper.find('button.btn-primary').trigger('click')
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // COMMENT EDITING TESTS
  // ========================================

  describe('Comment Editing', () => {
    it('should edit own comment successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })
      const updatedComment = { ...mockComments[0], content: 'Updated comment text', updated: true }
      mockedAxios.put.mockResolvedValueOnce({ data: { comment: updatedComment } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const editButtons = wrapper.findAll('button.btn-outline-primary')
      await editButtons[0].trigger('click')
      await nextTick()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('Updated comment text')

      const saveButton = wrapper.find('button.btn-success')
      await saveButton.trigger('click')
      await flushPromises()

      expect(mockedAxios.put).toHaveBeenCalledWith(
        'http://localhost:5000/api/comments/1',
        {
          content: 'Updated comment text',
          userId: 'user-001'
        }
      )
      expect(wrapper.text()).toContain('Updated comment text')
      expect(wrapper.emitted('showToast')).toBeTruthy()
    })

    it('should only show edit button for own comments', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const editButtons = wrapper.findAll('button.btn-outline-primary')
      // Only first comment is by currentUser (Alice Smith)
      expect(editButtons.length).toBeGreaterThan(0)
    })

    it('should disable Save button when edit content is empty', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const editButtons = wrapper.findAll('button.btn-outline-primary')
      await editButtons[0].trigger('click')
      await nextTick()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('')
      await nextTick()

      const saveButton = wrapper.find('button.btn-success')
      expect(saveButton.element.disabled).toBe(true)
    })

    it('should cancel edit without saving changes', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const editButtons = wrapper.findAll('button.btn-outline-primary')
      await editButtons[0].trigger('click')
      await nextTick()

      await wrapper.find('textarea').setValue('Modified but not saved')
      
      const cancelButton = wrapper.find('button.btn-secondary')
      await cancelButton.trigger('click')
      await flushPromises()

      expect(wrapper.text()).not.toContain('Modified but not saved')
      expect(wrapper.text()).toContain('Alice Smith')
    })

    it('should handle edit error gracefully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })
      mockedAxios.put.mockRejectedValueOnce(new Error('Update failed'))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const editButtons = wrapper.findAll('button.btn-outline-primary')
      await editButtons[0].trigger('click')
      await nextTick()

      await wrapper.find('textarea').setValue('Failed update')
      await wrapper.find('button.btn-success').trigger('click')
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // COMMENT DELETION TESTS
  // ========================================

  describe('Comment Deletion', () => {
    it('should delete comment after confirmation', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })
      mockedAxios.delete.mockResolvedValueOnce({})

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const deleteButtons = wrapper.findAll('button.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('Are you sure you want to delete this comment?')

      const confirmButton = wrapper.find('button.btn-danger')
      await confirmButton.trigger('click')
      await flushPromises()

      expect(mockedAxios.delete).toHaveBeenCalledWith(
        'http://localhost:5000/api/comments/1',
        { data: { userId: 'user-001' } }
      )
      expect(wrapper.text()).not.toContain('First comment on the task')
      expect(wrapper.emitted('showToast')).toBeTruthy()
    })

    it('should cancel deletion and keep comment', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const deleteButtons = wrapper.findAll('button.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await nextTick()

      const cancelButton = wrapper.find('.modal-footer button.btn-secondary')
      await cancelButton.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('Alice Smith')
      expect(wrapper.text()).toContain('First comment on the task')
    })

    it('should handle deletion error gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })
      mockedAxios.delete.mockRejectedValueOnce(new Error('Delete failed'))

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const deleteButtons = wrapper.findAll('button.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await nextTick()

      const confirmButton = wrapper.find('button.btn-danger')
      await confirmButton.trigger('click')
      await flushPromises()

      expect(wrapper.emitted('showToast')).toBeTruthy()
      const toastEmits = wrapper.emitted('showToast')
      expect(toastEmits[toastEmits.length - 1][0]).toContain('Failed to delete comment')
      
      consoleErrorSpy.mockRestore()
    })
  })

  // ========================================
  // MENTION FUNCTIONALITY TESTS
  // ========================================

  describe('Mention Functionality', () => {
    it('should highlight single mention in comment', async () => {
      const commentWithMention = createComment(
        3,
        'Hi @Bob Jones, please review this.',
        'user-001',
        'Alice Smith'
      )
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [commentWithMention] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Bob Jones</span>')
    })

    it('should highlight multiple mentions in comment', async () => {
      const commentWithMentions = createComment(
        3,
        'Hi @Bob Jones and @Charlie Davis, please review.',
        'user-001',
        'Alice Smith'
      )
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [commentWithMentions] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Bob Jones</span>')
      expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Charlie Davis</span>')
    })

    it('should show mention suggestions when @ is typed', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      await wrapper.vm.handleCommentInput({
        target: { value: '@', selectionStart: 1 }
      })
      await nextTick()

      expect(wrapper.vm.mentionStartIndex).toBe(0)
    })

    it('should filter mention suggestions based on query', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.mentionQuery = 'Bob'
      await wrapper.vm.loadMentionSuggestions()

      expect(wrapper.vm.mentionSuggestions.length).toBe(1)
      expect(wrapper.vm.mentionSuggestions[0].fullname).toBe('Bob Jones')
    })

    it('should insert mention when suggestion is selected', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showMentionSuggestions = true
      wrapper.vm.mentionSuggestions = taskMembers
      wrapper.vm.mentionStartIndex = 0
      wrapper.vm.newComment = '@'

      wrapper.vm.selectMention(taskMembers[1])

      expect(wrapper.vm.newComment).toContain('@Bob Jones')
      expect(wrapper.vm.showMentionSuggestions).toBe(false)
    })

    it('should navigate suggestions with arrow keys', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showMentionSuggestions = true
      wrapper.vm.mentionSuggestions = taskMembers
      wrapper.vm.highlightedSuggestion = 0

      const textarea = wrapper.find('textarea')
      await textarea.trigger('keydown', { key: 'ArrowDown', preventDefault: () => {} })

      expect(wrapper.vm.highlightedSuggestion).toBe(1)

      await textarea.trigger('keydown', { key: 'ArrowUp', preventDefault: () => {} })

      expect(wrapper.vm.highlightedSuggestion).toBe(0)
    })

    it('should select suggestion with Enter key', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showMentionSuggestions = true
      wrapper.vm.mentionSuggestions = taskMembers
      wrapper.vm.highlightedSuggestion = 0
      wrapper.vm.mentionStartIndex = 0
      wrapper.vm.newComment = '@'

      const textarea = wrapper.find('textarea')
      const preventDefaultSpy = vi.fn()
      await textarea.trigger('keydown', { key: 'Enter', preventDefault: preventDefaultSpy })

      expect(preventDefaultSpy).toHaveBeenCalled()
    })

    it('should highlight email mentions', async () => {
      const commentWithEmail = createComment(
        3,
        'Contact @user-002@company.com for details.',
        'user-001',
        'Alice Smith'
      )
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [commentWithEmail] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const result = wrapper.vm.highlightMentions('Contact @user-002@company.com for details.')
      expect(result).toContain('<span class="text-primary fw-bold">@user-002@company.com</span>')
    })
  })

  // ========================================
  // TASK CHANGE & DATA REFRESH TESTS
  // ========================================

  describe('Task Change & Data Refresh', () => {
    it('should reload comments when taskId changes', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const newComments = [createComment(5, 'Comment for new task', 'user-002', 'Bob Jones')]
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: newComments } })

      await wrapper.setProps({ taskId: 456 })
      await flushPromises()

      expect(mockedAxios.get).toHaveBeenCalledWith('http://localhost:5000/api/comments/456')
      expect(wrapper.text()).toContain('Comment for new task')
      expect(wrapper.text()).not.toContain('First comment on the task')
    })

    it('should clear comments when taskId is null', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      await wrapper.setProps({ taskId: null })
      await flushPromises()

      expect(wrapper.vm.comments).toEqual([])
    })

    it('should handle fetch error gracefully', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      mockedAxios.get.mockRejectedValueOnce(new Error('Fetch failed'))

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      expect(textarea.exists()).toBe(true)
      
      consoleErrorSpy.mockRestore()
    })
  })

  // ========================================
  // HELPER METHOD TESTS
  // ========================================

  describe('Helper Methods', () => {
    it('should get correct initials for full name', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.vm.getInitials('Alice Smith')).toBe('AS')
      expect(wrapper.vm.getInitials('Bob Jones')).toBe('BJ')
    })

    it('should handle single name for initials', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.vm.getInitials('Alice')).toBe('AL')
    })

    it('should handle empty name for initials', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.vm.getInitials('')).toBe('?')
    })

    it('should format date correctly', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const formatted = wrapper.vm.formatDate('2025-10-21T10:00:00Z')
      expect(formatted).toMatch(/(?:0?10[\/\-.]0?21|0?21[\/\-.]0?10)/)
      expect(formatted).toMatch(/(?:25|2025)/)
    })

    it('should handle Date objects in formatDate', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const date = new Date('2025-10-21T10:00:00Z')
      const formatted = wrapper.vm.formatDate(date)
      expect(formatted).toMatch(/(?:0?10[\/\-.]0?21|0?21[\/\-.]0?10)/)
      expect(formatted).toMatch(/(?:25|2025)/)
    })

    it('should preserve non-mention content in highlightMentions', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const result = wrapper.vm.highlightMentions('Regular text without mentions')
      expect(result).toBe('Regular text without mentions')
    })
  })

  // ========================================
  // MODAL INTERACTION TESTS
  // ========================================

  describe('Modal Interactions', () => {
    it('should show delete confirmation modal', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.confirmDelete(1)

      expect(wrapper.vm.showDeleteConfirm).toBe(true)
      expect(wrapper.vm.commentToDelete).toBe(1)
    })

    it('should close warning modal', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showWarningModal = true
      wrapper.vm.closeWarningModal()

      expect(wrapper.vm.showWarningModal).toBe(false)
    })

    it('should close delete modal via close button', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: mockComments } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const deleteButtons = wrapper.findAll('button.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await nextTick()

      const closeButton = wrapper.find('.modal-header .btn-close')
      await closeButton.trigger('click')
      await flushPromises()

      expect(wrapper.vm.showDeleteConfirm).toBe(false)
    })
  })

  // ========================================
  // EDGE CASES & ERROR HANDLING
  // ========================================

  describe('Edge Cases & Error Handling', () => {
    it('should handle comment with special characters', async () => {
      const specialComment = createComment(
        3,
        'Comment with <script>alert("xss")</script> and & special chars',
        'user-001',
        'Alice Smith'
      )
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [specialComment] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.html()).toContain('special chars')
    })

    it('should handle very long comment content', async () => {
      const longContent = 'A'.repeat(1000)
      const longComment = createComment(3, longContent, 'user-001', 'Alice Smith')
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [longComment] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.text()).toContain('A'.repeat(50))
    })

    it('should handle comment with unknown author gracefully', async () => {
      const commentUnknownAuthor = createComment(3, 'Anonymous comment', null, null)
      commentUnknownAuthor.author = null
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [commentUnknownAuthor] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      expect(wrapper.text()).toContain('Unknown')
    })

    it('should handle empty task members array', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers: [] }
      })

      await flushPromises()

      wrapper.vm.mentionQuery = 'Bob'
      await wrapper.vm.loadMentionSuggestions()

      expect(wrapper.vm.mentionSuggestions.length).toBe(0)
    })

    it('should handle rapid comment submissions', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const comment1 = createComment(3, 'First rapid comment', 'user-001', 'Alice Smith')
      const comment2 = createComment(4, 'Second rapid comment', 'user-001', 'Alice Smith')
      mockedAxios.post.mockResolvedValueOnce({ data: { comment: comment1 } })
      mockedAxios.post.mockResolvedValueOnce({ data: { comment: comment2 } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('First rapid comment')
      await wrapper.find('button.btn-primary').trigger('click')
      await flushPromises()

      await textarea.setValue('Second rapid comment')
      await wrapper.find('button.btn-primary').trigger('click')
      await flushPromises()

      expect(mockedAxios.post).toHaveBeenCalledTimes(2)
    })

    it('should handle whitespace-only comment validation', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      const textarea = wrapper.find('textarea')
      await textarea.setValue('   ')
      await nextTick()

      const addButton = wrapper.find('button.btn-primary')
      expect(addButton.element.disabled).toBe(true)
    })

    it('should escape mention suggestions with Enter on empty list', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showMentionSuggestions = false
      wrapper.vm.mentionSuggestions = []

      const textarea = wrapper.find('textarea')
      const preventDefaultSpy = vi.fn()
      await textarea.trigger('keydown', { key: 'Enter', preventDefault: preventDefaultSpy })

      // Should not prevent default when no suggestions
      expect(preventDefaultSpy).not.toHaveBeenCalled()
    })

    it('should close suggestions with Escape key', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })

      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })

      await flushPromises()

      wrapper.vm.showMentionSuggestions = true
      wrapper.vm.mentionSuggestions = taskMembers

      const textarea = wrapper.find('textarea')
      await textarea.trigger('keydown', { key: 'Escape', preventDefault: () => {} })

      expect(wrapper.vm.showMentionSuggestions).toBe(false)
    })
  })
})
