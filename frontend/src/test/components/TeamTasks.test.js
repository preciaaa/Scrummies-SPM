import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import TeamTasks from '@/components/dashboard/TeamTasks.vue'
import axios from 'axios'

vi.mock('axios')

describe('TeamTasks.vue', () => {
  let wrapper

  const mockTasks = [
    {
      id: 1,
      title: 'Backend API Development',
      assignedToName: 'Alice Smith',
      status: 'active',
      deadline: '2025-11-01',
      department: 'Engineering'
    },
    {
      id: 2,
      title: 'Database Migration',
      assignedToName: 'Bob Jones',
      status: 'completed',
      deadline: '2025-10-25',
      department: 'Engineering'
    },
    {
      id: 3,
      title: 'UI Design Review',
      assignedToName: 'Charlie Brown',
      status: 'pending',
      deadline: null,
      department: 'Design'
    }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
    axios.get = vi.fn().mockResolvedValue({ 
      data: { task: mockTasks } 
    })
  })

  const createWrapper = (props = {}) => {
    return mount(TeamTasks, {
      props: {
        department: 'Engineering',
        userId: 'user123',
        ...props
      }
    })
  }

  describe('Rendering', () => {
    it('renders the component with title', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(wrapper.find('h6').text()).toBe('Team Tasks')
    })

    it('displays department name', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(wrapper.find('.text-muted').text()).toBe('Engineering department employees')
    })

    it('shows different department names correctly', async () => {
      wrapper = createWrapper({ department: 'Design' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(wrapper.find('.text-muted').text()).toBe('Design department employees')
    })
  })

  describe('Task Display', () => {
    it('displays filtered tasks from same department', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const taskCards = wrapper.findAll('.card')
      expect(taskCards.length).toBe(2) // Only Engineering tasks
    })

    it('displays task titles', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Backend API Development')
      expect(wrapper.text()).toContain('Database Migration')
    })

    it('displays assigned user names', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Assigned to: Alice Smith')
      expect(wrapper.text()).toContain('Assigned to: Bob Jones')
    })

    it('filters out tasks from other departments', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).not.toContain('UI Design Review')
    })

    it('shows tasks for Design department', async () => {
      wrapper = createWrapper({ department: 'Design' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('UI Design Review')
      expect(wrapper.text()).not.toContain('Backend API Development')
    })
  })

  describe('Task Status Badges', () => {
    it('displays completed status with success badge', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const successBadge = wrapper.find('.badge.bg-success')
      expect(successBadge.exists()).toBe(true)
      expect(successBadge.text()).toBe('completed')
    })

    it('displays active status with warning badge', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const warningBadge = wrapper.find('.badge.bg-warning.text-dark')
      expect(warningBadge.exists()).toBe(true)
      expect(warningBadge.text()).toBe('active')
    })

    it('displays pending status with secondary badge', async () => {
      wrapper = createWrapper({ department: 'Design' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const secondaryBadge = wrapper.find('.badge.bg-secondary')
      expect(secondaryBadge.exists()).toBe(true)
      expect(secondaryBadge.text()).toBe('pending')
    })
  })

  describe('Date Formatting', () => {
    it('displays formatted deadline dates', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      // Check for date components (locale-agnostic)
      // First date: 2025-11-01 (can be 01/11/2025, 11/01/2025, 1/11/2025, 11/1/2025, etc.)
      expect(wrapper.text()).toMatch(/Due:\s*(?:0?1[\/\-.]0?11[\/\-.]2025|0?11[\/\-.]0?1[\/\-.]2025)/)
      // Second date: 2025-10-25 (can be 25/10/2025, 10/25/2025, 25/10/2025, etc.)
      expect(wrapper.text()).toMatch(/Due:\s*(?:0?25[\/\-.]0?10[\/\-.]2025|0?10[\/\-.]0?25[\/\-.]2025)/)
    })

    it('shows N/A when deadline is null', async () => {
      wrapper = createWrapper({ department: 'Design' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Due: N/A')
    })
  })

  describe('User Interactions', () => {
    it('emits view event when task card is clicked', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const taskCards = wrapper.findAll('.card')
      await taskCards[0].trigger('click')
      
      expect(wrapper.emitted('view')).toBeTruthy()
      expect(wrapper.emitted('view')[0][0]).toBe(1) // task id
    })

    it('emits correct task ID when clicking different tasks', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const taskCards = wrapper.findAll('.card')
      await taskCards[1].trigger('click')
      
      expect(wrapper.emitted('view')[0][0]).toBe(2)
    })

    it('task cards have pointer cursor', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const taskCard = wrapper.find('.card')
      expect(taskCard.attributes('style')).toContain('cursor: pointer')
    })
  })

  describe('Empty States', () => {
    it('shows "No tasks found" when no tasks match department', async () => {
      wrapper = createWrapper({ department: 'Marketing' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('No tasks found.')
    })

    it('shows "No tasks found" when API returns empty array', async () => {
      axios.get = vi.fn().mockResolvedValue({ data: { task: [] } })
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('No tasks found.')
    })

    it('does not show task cards when no tasks', async () => {
      wrapper = createWrapper({ department: 'Marketing' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.findAll('.card').length).toBe(0)
    })
  })

  describe('API Integration', () => {
    it('fetches tasks on mount', async () => {
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledWith('http://localhost:5000/api/tasks/userTask?owner=user123')
    })

    it('uses correct userId in API call', async () => {
      wrapper = createWrapper({ userId: 'user456' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledWith('http://localhost:5000/api/tasks/userTask?owner=user456')
    })

    it('handles API errors gracefully', async () => {
      axios.get = vi.fn().mockRejectedValue(new Error('Network error'))
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      wrapper = createWrapper()
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('No tasks found.')
      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })

    it('refetches tasks when department changes', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledTimes(1)
      
      await wrapper.setProps({ department: 'Design' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledTimes(2)
    })

    it('refetches tasks when userId changes', async () => {
      wrapper = createWrapper({ userId: 'user123' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledTimes(1)
      
      await wrapper.setProps({ userId: 'user789' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      expect(axios.get).toHaveBeenCalledTimes(2)
      expect(axios.get).toHaveBeenLastCalledWith('http://localhost:5000/api/tasks/userTask?owner=user789')
    })
  })

  describe('CSS and Layout', () => {
    it('has scrollable container with max height', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      
      const scrollContainer = wrapper.find('.team-tasks-scroll')
      expect(scrollContainer.exists()).toBe(true)
    })

    it('task cards have shadow and margin', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const taskCard = wrapper.find('.card')
      expect(taskCard.classes()).toContain('shadow-sm')
      expect(taskCard.classes()).toContain('mb-3')
    })

    it('uses flexbox for card body layout', async () => {
      wrapper = createWrapper({ department: 'Engineering' })
      await wrapper.vm.$nextTick()
      await flushPromises()
      await wrapper.vm.$nextTick()
      
      const cardBody = wrapper.find('.card-body')
      expect(cardBody.classes()).toContain('d-flex')
      expect(cardBody.classes()).toContain('justify-content-between')
    })
  })
})
