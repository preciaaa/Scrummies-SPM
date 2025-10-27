import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SubtaskList from '@/components/dashboard/SubtaskList.vue'
import axios from 'axios'

vi.mock('axios')

describe('SubtaskList.vue', () => {
  let wrapper
  const mockParentTask = {
    id: 100,
    title: 'Parent Task',
    collaborators: [
      { id: 'user1', fullname: 'Alice Smith' },
      { id: 'user2', fullname: 'Bob Jones' }
    ],
    assignTo: { id: 'user3', fullname: 'Charlie Brown' }
  }

  const mockCurrentUser = {
    id: 'user1',
    fullname: 'Alice Smith',
    role_id: 2
  }

  const mockSubtasks = [
    {
      id: 201,
      title: 'Subtask 1',
      description: 'First subtask',
      priority: 5,
      status: 'ongoing',
      deadline: '2025-12-31',
      owner: 'user1'
    },
    {
      id: 202,
      title: 'Subtask 2',
      description: 'Second subtask',
      priority: 8,
      status: 'completed',
      deadline: null,
      owner: 'user2'
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    // Mock axios methods - note the API returns { subtasks: [...] }
    axios.get = vi.fn().mockResolvedValue({ data: { subtasks: mockSubtasks } })
    axios.post = vi.fn().mockResolvedValue({ data: { id: 203, title: 'New Subtask', description: 'New description' } })
    axios.delete = vi.fn().mockResolvedValue({ data: {} })
  })

  const createWrapper = (props = {}) => {
    return mount(SubtaskList, {
      props: {
        taskId: 100,
        parentTask: mockParentTask,
        currentUser: mockCurrentUser,
        ...props
      }
    })
  }

  describe('Rendering', () => {
    it('renders the component with title', () => {
      wrapper = createWrapper()
      expect(wrapper.find('h6').text()).toBe('Subtasks')
    })

    it('shows add subtask button', () => {
      wrapper = createWrapper()
      const addButton = wrapper.find('button')
      expect(addButton.text()).toContain('Add Subtask')
    })

    it('displays subtasks when loaded', async () => {
      wrapper = createWrapper()
      // Wait for component to mount and fetch subtasks
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledWith('http://localhost:5000/api/tasks/100/subtasks')
      
      // Wait for the DOM to update
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Subtask 1')
      expect(wrapper.text()).toContain('Subtask 2')
    })

    it('shows "No subtasks added yet" when no subtasks exist', async () => {
      axios.get.mockResolvedValueOnce({ data: { subtasks: [] } })
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('No subtasks added yet')
    })
  })

  describe('Create Subtask Form', () => {
    it('shows form when add subtask button is clicked', async () => {
      wrapper = createWrapper()
      const addButton = wrapper.find('button')
      
      expect(wrapper.find('.card').exists()).toBe(false)
      
      await addButton.trigger('click')
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.card').exists()).toBe(true)
      expect(wrapper.find('input[placeholder="Enter subtask title"]').exists()).toBe(true)
    })

    it('populates assignee dropdown with parent task collaborators', async () => {
      wrapper = createWrapper()
      await wrapper.find('button').trigger('click')
      await wrapper.vm.$nextTick()
      
      const options = wrapper.findAll('select option')
      const optionTexts = options.map(opt => opt.text())
      
      expect(optionTexts).toContain('Alice Smith')
      expect(optionTexts).toContain('Bob Jones')
      expect(optionTexts).toContain('Charlie Brown (Owner)')
    })

    it('validates title is required', async () => {
      wrapper = createWrapper()
      await wrapper.find('button').trigger('click')
      await wrapper.vm.$nextTick()
      
      const createButton = wrapper.findAll('button').find(btn => btn.text() === 'Create')
      await createButton.trigger('click')
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Title is required')
    })

    it('creates a subtask successfully', async () => {
      wrapper = createWrapper()
      await wrapper.find('button').trigger('click')
      await wrapper.vm.$nextTick()
      
      const titleInput = wrapper.find('input[placeholder="Enter subtask title"]')
      await titleInput.setValue('New Subtask')
      
      const descInput = wrapper.find('textarea')
      await descInput.setValue('New description')
      
      const createButton = wrapper.findAll('button').find(btn => btn.text() === 'Create')
      await createButton.trigger('click')
      await flushPromises()
      
      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:5000/api/tasks',
        expect.objectContaining({
          title: 'New Subtask',
          description: 'New description',
          parent_task_id: 100
        })
      )
    })

    it('cancels form and clears input', async () => {
      wrapper = createWrapper()
      await wrapper.find('button').trigger('click')
      await wrapper.vm.$nextTick()
      
      const titleInput = wrapper.find('input[placeholder="Enter subtask title"]')
      await titleInput.setValue('Test')
      
      const cancelButton = wrapper.findAll('button').find(btn => btn.text() === 'Cancel')
      await cancelButton.trigger('click')
      await wrapper.vm.$nextTick()
      
      expect(wrapper.find('.card').exists()).toBe(false)
    })
  })

  describe('Subtask Display', () => {
    it('shows status badge with correct color', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const badges = wrapper.findAll('.badge')
      const statusBadges = badges.filter(badge => {
        const classes = badge.classes()
        return classes.includes('bg-info') || classes.includes('bg-success') || 
               classes.includes('bg-warning') || classes.includes('bg-secondary')
      })
      
      expect(statusBadges.length).toBeGreaterThan(0)
    })

    it('displays priority level correctly', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      // Priority 5 should show as 'medium', priority 8 as 'high'
      expect(wrapper.text()).toContain('medium')
      expect(wrapper.text()).toContain('high')
    })

    it('shows deadline badge when deadline exists', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Due:')
    })

    it('has edit and delete buttons for each subtask', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const editButtons = wrapper.findAll('.bi-pencil')
      const deleteButtons = wrapper.findAll('.bi-trash')
      
      expect(editButtons.length).toBe(2) // 2 subtasks
      expect(deleteButtons.length).toBe(2)
    })
  })

  describe('Subtask Actions', () => {
    it('emits viewSubtask when subtask title is clicked', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const subtaskButton = wrapper.find('.btn-link')
      await subtaskButton.trigger('click')
      
      expect(wrapper.emitted('viewSubtask')).toBeTruthy()
      expect(wrapper.emitted('viewSubtask')[0]).toEqual([201])
    })

    it('emits editSubtask when edit button is clicked', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      // Find the edit button by finding the icon inside it
      const subtaskItems = wrapper.findAll('.list-group-item')
      expect(subtaskItems.length).toBe(2) // We have 2 mock subtasks
      
      // Find edit button within first subtask item (has bi-pencil icon)
      const editButton = subtaskItems[0].find('button.btn-outline-primary')
      expect(editButton.exists()).toBe(true)
      
      await editButton.trigger('click')
      await wrapper.vm.$nextTick()
      
      expect(wrapper.emitted('editSubtask')).toBeTruthy()
      expect(wrapper.emitted('editSubtask')[0][0]).toMatchObject({ id: 201 })
    })

    it('deletes subtask after confirmation', async () => {
      global.confirm = vi.fn(() => true)
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const deleteButtons = wrapper.findAll('.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await flushPromises()
      
      expect(global.confirm).toHaveBeenCalled()
      expect(axios.delete).toHaveBeenCalledWith('http://localhost:5000/api/tasks/201')
    })

    it('does not delete if user cancels confirmation', async () => {
      global.confirm = vi.fn(() => false)
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const deleteButtons = wrapper.findAll('.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await flushPromises()
      
      expect(global.confirm).toHaveBeenCalled()
      expect(axios.delete).not.toHaveBeenCalled()
    })
  })

  describe('Error Handling', () => {
    it('handles error when fetching subtasks', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network error'))
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(consoleError).toHaveBeenCalled()
      consoleError.mockRestore()
    })

    it('shows error toast when create fails', async () => {
      axios.post.mockRejectedValueOnce(new Error('Create failed'))
      wrapper = createWrapper()
      
      await wrapper.find('button').trigger('click')
      await wrapper.vm.$nextTick()
      
      const titleInput = wrapper.find('input[placeholder="Enter subtask title"]')
      await titleInput.setValue('New Subtask')
      
      const createButton = wrapper.findAll('button').find(btn => btn.text() === 'Create')
      await createButton.trigger('click')
      await flushPromises()
      
      expect(wrapper.emitted('showToast')).toBeTruthy()
      expect(wrapper.emitted('showToast')[0][0]).toContain('Failed')
    })

    it('handles error when deleting subtask', async () => {
      global.confirm = vi.fn(() => true)
      axios.delete.mockRejectedValueOnce(new Error('Delete failed'))
      
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const deleteButtons = wrapper.findAll('.btn-outline-danger')
      await deleteButtons[0].trigger('click')
      await flushPromises()
      
      expect(wrapper.emitted('showToast')).toBeTruthy()
    })
  })

  describe('Priority Levels', () => {
    it('categorizes priority 1-4 as low', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.getPriorityLevel(1)).toBe('low')
      expect(wrapper.vm.getPriorityLevel(4)).toBe('low')
    })

    it('categorizes priority 5-7 as medium', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.getPriorityLevel(5)).toBe('medium')
      expect(wrapper.vm.getPriorityLevel(7)).toBe('medium')
    })

    it('categorizes priority 8-10 as high', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.getPriorityLevel(8)).toBe('high')
      expect(wrapper.vm.getPriorityLevel(10)).toBe('high')
    })

    it('defaults to low for invalid priority', () => {
      wrapper = createWrapper()
      expect(wrapper.vm.getPriorityLevel(null)).toBe('low')
      expect(wrapper.vm.getPriorityLevel(undefined)).toBe('low')
    })
  })
})
