import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskSidebar from '@/components/dashboard/TaskSidebar.vue'

describe('TaskSidebar.vue', () => {
  let wrapper

  const mockTask = {
    id: 1,
    title: 'Complete project documentation',
    description: 'Write comprehensive documentation for the project',
    deadline: '2025-11-15',
    priority: 8,
    status: 'active',
    auditLog: []
  }

  const createWrapper = (props = {}) => {
    return mount(TaskSidebar, {
      props: {
        task: mockTask,
        ...props
      }
    })
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('renders the sidebar with header', () => {
      wrapper = createWrapper()
      expect(wrapper.find('.sidebar-header h5').text()).toBe('Task Details')
    })

    it('shows close button in header', () => {
      wrapper = createWrapper()
      const closeBtn = wrapper.find('.btn-close')
      expect(closeBtn.exists()).toBe(true)
    })

    it('displays task title', () => {
      wrapper = createWrapper()
      expect(wrapper.find('h6.mb-2').text()).toBe('Complete project documentation')
    })

    it('displays task description', () => {
      wrapper = createWrapper()
      const description = wrapper.text()
      expect(description).toContain('Write comprehensive documentation for the project')
    })

    it('shows "No description" when description is empty', () => {
      const taskWithoutDesc = { ...mockTask, description: '' }
      wrapper = createWrapper({ task: taskWithoutDesc })
      expect(wrapper.text()).toContain('No description.')
    })

    it('displays formatted due date', () => {
      wrapper = createWrapper()
      expect(wrapper.text()).toContain('Due Date:')
      // Check for date components (locale-agnostic: 15/11/2025, 11/15/2025, 15/11/25, etc.)
      expect(wrapper.text()).toMatch(/(?:0?15[\/\-.]0?11[\/\-.]20?25|0?11[\/\-.]0?15[\/\-.]20?25)/)
    })

    it('shows "No due date" when deadline is null', () => {
      const taskWithoutDeadline = { ...mockTask, deadline: null }
      wrapper = createWrapper({ task: taskWithoutDeadline })
      expect(wrapper.text()).toContain('No due date')
    })
  })

  describe('Task Status and Priority', () => {
    it('displays task priority with badge', () => {
      wrapper = createWrapper()
      const priorityBadge = wrapper.find('.badge.bg-warning.text-dark')
      expect(priorityBadge.exists()).toBe(true)
      expect(priorityBadge.text()).toBe('8')
    })

    it('displays task status with badge', () => {
      wrapper = createWrapper()
      const statusBadge = wrapper.find('.badge.bg-info.text-dark')
      expect(statusBadge.exists()).toBe(true)
      expect(statusBadge.text()).toBe('active')
    })

    it('shows different priority values correctly', () => {
      const highPriorityTask = { ...mockTask, priority: 10 }
      wrapper = createWrapper({ task: highPriorityTask })
      expect(wrapper.find('.badge.bg-warning').text()).toBe('10')
    })
  })

  describe('Activity History', () => {
    it('shows "No activity history" when auditLog is empty', () => {
      wrapper = createWrapper()
      expect(wrapper.text()).toContain('Activity History')
      expect(wrapper.text()).toContain('No activity history available.')
    })

    it('shows "No activity history" when auditLog is undefined', () => {
      const taskWithoutAudit = { ...mockTask, auditLog: undefined }
      wrapper = createWrapper({ task: taskWithoutAudit })
      expect(wrapper.text()).toContain('No activity history available.')
    })

    it('does not show "No activity history" when auditLog has items', () => {
      const taskWithAudit = { 
        ...mockTask, 
        auditLog: [{ id: 1, action: 'created', timestamp: '2025-10-20' }] 
      }
      wrapper = createWrapper({ task: taskWithAudit })
      expect(wrapper.text()).not.toContain('No activity history available.')
    })
  })

  describe('User Interactions', () => {
    it('emits close event when close button clicked', async () => {
      wrapper = createWrapper()
      const closeBtn = wrapper.find('.btn-close')
      await closeBtn.trigger('click')
      expect(wrapper.emitted('close')).toBeTruthy()
      expect(wrapper.emitted('close').length).toBe(1)
    })

    it('emits close event when footer close button clicked', async () => {
      wrapper = createWrapper()
      const footerBtn = wrapper.find('.sidebar-footer button')
      await footerBtn.trigger('click')
      expect(wrapper.emitted('close')).toBeTruthy()
      expect(wrapper.emitted('close').length).toBe(1)
    })

    it('emits close when clicking overlay (self)', async () => {
      wrapper = createWrapper()
      const overlay = wrapper.find('.sidebar-overlay')
      await overlay.trigger('click.self')
      expect(wrapper.emitted('close')).toBeTruthy()
    })
  })

  describe('CSS and Styling', () => {
    it('has correct CSS classes for sidebar structure', () => {
      wrapper = createWrapper()
      expect(wrapper.find('.sidebar-overlay').exists()).toBe(true)
      expect(wrapper.find('.sidebar').exists()).toBe(true)
      expect(wrapper.find('.sidebar-header').exists()).toBe(true)
      expect(wrapper.find('.sidebar-content').exists()).toBe(true)
      expect(wrapper.find('.sidebar-footer').exists()).toBe(true)
    })

    it('footer button has correct classes', () => {
      wrapper = createWrapper()
      const footerBtn = wrapper.find('.sidebar-footer button')
      expect(footerBtn.classes()).toContain('btn')
      expect(footerBtn.classes()).toContain('btn-secondary')
      expect(footerBtn.classes()).toContain('w-100')
    })
  })

  describe('Date Formatting', () => {
    it('formats different date formats correctly', () => {
      const taskWithDifferentDate = { ...mockTask, deadline: '2025-01-01' }
      wrapper = createWrapper({ task: taskWithDifferentDate })
      // Check for date components (locale-agnostic: 01/01/2025 or 1/1/2025)
      expect(wrapper.text()).toMatch(/0?1[\/\-.]0?1[\/\-.]2025/)
    })

    it('handles invalid dates gracefully', () => {
      const taskWithInvalidDate = { ...mockTask, deadline: 'invalid-date' }
      wrapper = createWrapper({ task: taskWithInvalidDate })
      // Invalid dates still get processed by Date constructor
      expect(wrapper.find('.sidebar-content').exists()).toBe(true)
    })
  })

  describe('Edge Cases', () => {
    it('renders when task has minimal data', () => {
      const minimalTask = {
        title: 'Minimal Task',
        description: null,
        deadline: null,
        priority: 1,
        status: 'pending',
        auditLog: null
      }
      wrapper = createWrapper({ task: minimalTask })
      expect(wrapper.find('h6.mb-2').text()).toBe('Minimal Task')
      expect(wrapper.text()).toContain('No description.')
      expect(wrapper.text()).toContain('No due date')
    })

    it('handles very long task titles', () => {
      const longTitleTask = { 
        ...mockTask, 
        title: 'This is a very long task title that should still display correctly in the sidebar without breaking the layout or causing issues'
      }
      wrapper = createWrapper({ task: longTitleTask })
      expect(wrapper.find('h6.mb-2').exists()).toBe(true)
    })

    it('handles very long descriptions', () => {
      const longDescTask = { 
        ...mockTask, 
        description: 'Lorem ipsum '.repeat(100)
      }
      wrapper = createWrapper({ task: longDescTask })
      expect(wrapper.find('.sidebar-content').exists()).toBe(true)
    })
  })
})
