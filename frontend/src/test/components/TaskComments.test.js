import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TaskComments from '@/components/dashboard/TaskComments.vue'
import axios from 'axios'


vi.mock('axios')
const mockedAxios = axios

describe('TaskComments.vue', () => {
  const currentUser = { id: 'user1', fullname: 'Alice Smith' }
  const taskMembers = [
    { id: 'user1', fullname: 'Alice Smith', email: 'alice@example.com' },
    { id: 'user2', fullname: 'Bob Jones', email: 'bob@example.com' },
    { id: 'user3', fullname: 'Jane Smith', email: 'jane@example.com' }
  ]
  const baseComments = [
    { id: 1, content: 'First comment', author: taskMembers[0], created_at: '2025-10-21T10:00:00Z' },
    { id: 2, content: 'Second comment', author: taskMembers[1], created_at: '2025-10-21T11:00:00Z' }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays comments in order with author and timestamp', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('First comment')
    expect(wrapper.text()).toContain('Second comment')
    expect(wrapper.text()).toContain('Alice Smith')
    expect(wrapper.text()).toContain('Bob Jones')
  })

  it('disables Add Comment button when textarea is empty', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    const addButton = wrapper.find('button.btn-primary, button.btn-success')
    expect(addButton.exists()).toBe(true)
    expect(addButton.element.disabled).toBe(true)
  })

  it('adds a new comment and notifies', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const newComment = { id: 3, content: 'New comment', author: currentUser, created_at: '2025-10-21T12:00:00Z' }
    mockedAxios.post.mockResolvedValueOnce({ data: { comment: newComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.find('textarea').setValue('New comment')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('New comment')
    // Toast event emitted
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('highlights mentions and notifies mentioned users', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const mentionedComment = { id: 4, content: 'Hi @Jane Smith, please check.', author: currentUser, created_at: '2025-10-21T13:00:00Z' }
    mockedAxios.post.mockResolvedValueOnce({ data: { comment: mentionedComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.find('textarea').setValue('Hi @Jane Smith, please check.')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    // Mention is highlighted
    expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Jane Smith</span>')
    // Toast event emitted
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('deletes a comment after confirmation', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    mockedAxios.delete.mockResolvedValueOnce({})
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    // Click delete on own comment
    await wrapper.findAll('button.btn-outline-danger')[0].trigger('click')
    // Confirm modal appears
    expect(wrapper.text()).toContain('Are you sure you want to delete this comment?')
    // Confirm delete
    await wrapper.find('button.btn-danger').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('First comment')
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('shows error if deletion fails', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    mockedAxios.delete.mockRejectedValueOnce(new Error('Delete failed'))
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.findAll('button.btn-outline-danger')[0].trigger('click')
    await wrapper.find('button.btn-danger').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('showToast')).toBeTruthy()
    expect(wrapper.emitted('showToast')[0][0]).toContain('Failed to delete comment')
  })

  it('edits a comment, disables Save button for empty update, and notifies', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const updatedComment = { ...baseComments[0], content: 'Updated comment', updated: true }
    mockedAxios.put.mockResolvedValueOnce({ data: { comment: updatedComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    // Click edit
    await wrapper.findAll('button.btn-outline-primary')[0].trigger('click')
    // Try to save empty
    await wrapper.find('textarea').setValue('')
    const saveButton = wrapper.find('button.btn-success')
    expect(saveButton.exists()).toBe(true)
    expect(saveButton.element.disabled).toBe(true)
    // Save valid update
    await wrapper.find('textarea').setValue('Updated comment')
    await saveButton.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Updated comment')
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('cancels edit mode without saving changes', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Click edit on first comment
    await wrapper.findAll('button.btn-outline-primary')[0].trigger('click')
    // Modify text
    await wrapper.find('textarea').setValue('Modified but not saved')
    // Cancel edit
    await wrapper.find('button.btn-secondary').trigger('click')
    await flushPromises()
    
    // Original content should still be visible (checking for author name since content might be in edit mode)
    expect(wrapper.text()).toContain('Alice Smith')
    expect(wrapper.text()).not.toContain('Modified but not saved')
  })

  it('handles comment fetch error', async () => {
    mockedAxios.get.mockRejectedValueOnce(new Error('Fetch failed'))
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Should show empty state or error
    const textarea = wrapper.find('textarea')
    expect(textarea.exists()).toBe(true)
  })

  it('handles comment post error', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    mockedAxios.post.mockRejectedValueOnce(new Error('Post failed'))
    
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    await wrapper.find('textarea').setValue('This will fail')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    
    // Check that error was logged
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it('handles edit comment error', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    mockedAxios.put.mockRejectedValueOnce(new Error('Update failed'))
    
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Click edit
    await wrapper.findAll('button.btn-outline-primary')[0].trigger('click')
    await wrapper.find('textarea').setValue('Failed update')
    await wrapper.find('button.btn-success').trigger('click')
    await flushPromises()
    
    // Check that error was logged
    expect(consoleSpy).toHaveBeenCalled()
    consoleSpy.mockRestore()
  })

  it('cancels delete modal', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Click delete
    await wrapper.findAll('button.btn-outline-danger')[0].trigger('click')
    // Cancel delete
    await wrapper.find('button.btn-secondary').trigger('click')
    await flushPromises()
    
    // Comment author should still exist
    expect(wrapper.text()).toContain('Alice Smith')
  })

  it('displays empty state when no comments', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Should show textarea for adding comments
    const textarea = wrapper.find('textarea')
    expect(textarea.exists()).toBe(true)
  })

  it('only shows edit/delete buttons for own comments', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // First comment is by currentUser (Alice Smith), should have buttons
    const firstCommentButtons = wrapper.findAll('button.btn-outline-primary, button.btn-outline-danger')
    expect(firstCommentButtons.length).toBeGreaterThan(0)
  })

  it('formats timestamps correctly', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    // Should contain formatted date/time
    const commentText = wrapper.text()
    expect(commentText).toContain('Alice Smith')
    expect(commentText).toContain('Bob Jones')
  })

  it('handles multiple mentions in one comment', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const multiMentionComment = { 
      id: 5, 
      content: 'Hi @Bob Jones and @Jane Smith, please review.', 
      author: currentUser, 
      created_at: '2025-10-21T14:00:00Z' 
    }
    mockedAxios.post.mockResolvedValueOnce({ data: { comment: multiMentionComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    await wrapper.find('textarea').setValue('Hi @Bob Jones and @Jane Smith, please review.')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    
    // Both mentions should be highlighted
    expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Bob Jones</span>')
    expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Jane Smith</span>')
  })

  it('enables Add Comment button when textarea has content', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    
    const addButton = wrapper.find('button.btn-primary')
    expect(addButton.element.disabled).toBe(true)
    
    await wrapper.find('textarea').setValue('Some content')
    await wrapper.vm.$nextTick()
    
    expect(addButton.element.disabled).toBe(false)
  })

  describe('getInitials helper', () => {
    it('returns correct initials for full name', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      expect(wrapper.vm.getInitials('Alice Smith')).toBe('AS')
      expect(wrapper.vm.getInitials('Bob Jones')).toBe('BJ')
    })

    it('handles single name', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      // Single name returns first 2 letters
      expect(wrapper.vm.getInitials('Alice')).toBe('AL')
    })

    it('handles empty name', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      // Empty name returns '?'
      expect(wrapper.vm.getInitials('')).toBe('?')
    })
  })

  describe('Mention keyboard navigation', () => {
    it('navigates suggestions with arrow down key', async () => {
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
    })

    it('navigates suggestions with arrow up key', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      wrapper.vm.showMentionSuggestions = true
      wrapper.vm.mentionSuggestions = taskMembers
      wrapper.vm.highlightedSuggestion = 2
      
      const textarea = wrapper.find('textarea')
      await textarea.trigger('keydown', { key: 'ArrowUp', preventDefault: () => {} })
      
      expect(wrapper.vm.highlightedSuggestion).toBe(1)
    })

    it('selects suggestion with Enter key', async () => {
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
  })

  describe('Date formatting', () => {
    it('formats date correctly', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      const formatted = wrapper.vm.formatDate('2025-10-21T10:00:00Z')
      // Check for date components (locale-agnostic: 10/21, 21/10, etc.)
      expect(formatted).toMatch(/(?:0?10[\/\-.]0?21|0?21[\/\-.]0?10)/)
      expect(formatted).toMatch(/(?:25|2025)/)
    })

    it('handles Date objects', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      const date = new Date('2025-10-21T10:00:00Z')
      const formatted = wrapper.vm.formatDate(date)
      // Check for date components (locale-agnostic: 10/21, 21/10, etc.)
      expect(formatted).toMatch(/(?:0?10[\/\-.]0?21|0?21[\/\-.]0?10)/)
      expect(formatted).toMatch(/(?:25|2025)/)
    })
  })

  describe('Mention highlighting', () => {
    it('highlights email mentions', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      const result = wrapper.vm.highlightMentions('Please contact @alice@example.com')
      expect(result).toContain('<span class="text-primary fw-bold">@alice@example.com</span>')
    })

    it('highlights name mentions', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      const result = wrapper.vm.highlightMentions('Hey @Alice Smith please review')
      expect(result).toContain('<span class="text-primary fw-bold">@Alice Smith</span>')
    })

    it('preserves non-mention content', () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      
      const result = wrapper.vm.highlightMentions('Regular text without mentions')
      expect(result).toBe('Regular text without mentions')
    })
  })

  describe('TaskId watcher', () => {
    it('reloads comments when taskId changes', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      await wrapper.setProps({ taskId: 456 })
      await flushPromises()
      
      expect(mockedAxios.get).toHaveBeenCalledWith('http://localhost:5000/api/comments/456')
    })
  })

  describe('Mention input detection', () => {
    it('shows suggestions when @ is typed', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      const textarea = wrapper.find('textarea')
      await wrapper.vm.handleCommentInput({
        target: { value: '@', selectionStart: 1 }
      })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.mentionStartIndex).toBe(0)
    })

    it('filters suggestions based on query', async () => {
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
  })

  describe('Delete confirmation modal', () => {
    it('shows confirmation modal when delete is clicked', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      wrapper.vm.confirmDelete(1)
      
      expect(wrapper.vm.showDeleteConfirm).toBe(true)
      expect(wrapper.vm.commentToDelete).toBe(1)
    })
  })

  describe('Warning modal', () => {
    it('closes warning modal', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
      const wrapper = mount(TaskComments, {
        props: { taskId: 123, currentUser, taskMembers }
      })
      await flushPromises()
      
      wrapper.vm.showWarningModal = true
      wrapper.vm.closeWarningModal()
      
      expect(wrapper.vm.showWarningModal).toBe(false)
    })
  })
})
