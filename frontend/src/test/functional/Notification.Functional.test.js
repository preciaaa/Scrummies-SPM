import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Notification from '@/components/notification/Notification.vue'

// Mock global fetch
global.fetch = vi.fn()
global.alert = vi.fn()
global.confirm = vi.fn()

// ========================================
// FACTORY FUNCTIONS
// ========================================

const createNotification = (id, notification, type, options = {}) => ({
  id,
  notification: notification || 'No title',
  read_status: options.read_status ?? false,
  type: type || 'Update',
  created_at: options.created_at || new Date().toISOString(),
  date: options.date || new Date().toISOString()
})

const createMockNotifications = () => [
  createNotification(1, 'Task assigned to you', 'task update', {
    read_status: false,
    created_at: '2025-10-30T10:00:00Z'
  }),
  createNotification(2, 'New comment on your task', 'comment', {
    read_status: false,
    created_at: '2025-10-30T11:00:00Z'
  }),
  createNotification(3, 'Deadline approaching', 'Deadline', {
    read_status: true,
    created_at: '2025-10-29T09:00:00Z'
  }),
  createNotification(4, 'Project ownership changed', 'project_ownership_changed', {
    read_status: false,
    created_at: '2025-10-30T15:00:00Z'
  })
]

// ========================================
// HELPER FUNCTIONS
// ========================================

const mockFetchSuccess = (data) => {
  global.fetch.mockResolvedValueOnce({
    ok: true,
    json: async () => data
  })
}

const mockFetchError = (message = 'Network error') => {
  global.fetch.mockRejectedValueOnce(new Error(message))
}

const setupWrapper = (userId = 'user-001', mockNotifications = []) => {
  mockFetchSuccess({ notifications: mockNotifications })
  return mount(Notification, {
    props: { userId }
  })
}

// ========================================
// TEST SUITE
// ========================================

describe('Notification Functional Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch.mockClear()
    global.alert.mockClear()
    global.confirm.mockClear()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  // ========================================
  // COMPONENT RENDERING & INITIALIZATION
  // ========================================

  describe('Component Rendering & Initialization', () => {
    it('should render notification bell icon', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      const bellIcon = wrapper.find('.bi-bell')
      expect(bellIcon.exists()).toBe(true)
    })

    it('should fetch notifications on mount', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      expect(global.fetch).toHaveBeenCalledWith('http://localhost:5000/api/notifications/user-001')
    })

    it('should display unread count badge when there are unread notifications', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const badge = wrapper.find('.badge.bg-danger')
      expect(badge.exists()).toBe(true)
      expect(badge.text()).toBe('3') // 3 unread notifications
    })

    it('should not display badge when all notifications are read', async () => {
      const readNotifications = [
        createNotification(1, 'Read notification', 'Update', { read_status: true })
      ]
      const wrapper = setupWrapper('user-001', readNotifications)
      await flushPromises()

      const badge = wrapper.find('.badge.bg-danger')
      expect(badge.exists()).toBe(false)
    })

    it('should not display badge when there are no notifications', async () => {
      const wrapper = setupWrapper('user-001', [])
      await flushPromises()

      const badge = wrapper.find('.badge.bg-danger')
      expect(badge.exists()).toBe(false)
    })
  })

  // ========================================
  // DROPDOWN TOGGLE FUNCTIONALITY
  // ========================================

  describe('Dropdown Toggle Functionality', () => {
    it('should open dropdown when bell icon is clicked', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      expect(wrapper.find('.notification-panel').exists()).toBe(false)

      // Mock the fetch call that will be triggered when opening dropdown with empty notifications
      mockFetchSuccess({ notifications: [] })

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.find('.notification-panel').exists()).toBe(true)
    })

    it('should close dropdown when bell icon is clicked again', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      // Mock the fetch call that will be triggered when opening dropdown with empty notifications
      mockFetchSuccess({ notifications: [] })

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.find('.notification-panel').exists()).toBe(true)

      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.find('.notification-panel').exists()).toBe(false)
    })

    it('should fetch notifications when dropdown is opened for the first time', async () => {
      const mockNotifications = createMockNotifications()
      mockFetchSuccess({ notifications: mockNotifications })
      const wrapper = mount(Notification, {
        props: { userId: 'user-001' }
      })
      await flushPromises()

      // Clear the initial fetch call
      global.fetch.mockClear()

      // Manually set notifications to empty to simulate first open
      wrapper.vm.notifications = []
      
      mockFetchSuccess({ notifications: mockNotifications })
      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await flushPromises()

      expect(global.fetch).toHaveBeenCalled()
    })

    it('should close dropdown when clicking outside', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.vm.isOpen).toBe(true)

      // Simulate click outside
      const clickEvent = new Event('click')
      Object.defineProperty(clickEvent, 'target', { value: document.body })
      document.dispatchEvent(clickEvent)
      await nextTick()

      expect(wrapper.vm.isOpen).toBe(false)
    })
  })

  // ========================================
  // NOTIFICATION DISPLAY
  // ========================================

  describe('Notification Display', () => {
    it('should display all notifications in the list', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const notificationItems = wrapper.findAll('.notification-item')
      expect(notificationItems.length).toBe(4)
    })

    it('should display notification text correctly', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('Task assigned to you')
      expect(wrapper.text()).toContain('New comment on your task')
      expect(wrapper.text()).toContain('Deadline approaching')
      expect(wrapper.text()).toContain('Project ownership changed')
    })

    it('should highlight unread notifications with background color', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const notificationItems = wrapper.findAll('.notification-item')
      const unreadItems = notificationItems.filter(item => item.classes().includes('bg-light'))
      
      expect(unreadItems.length).toBe(3) // 3 unread notifications
    })

    it('should display empty state when no notifications exist', async () => {
      const wrapper = setupWrapper('user-001', [])
      await flushPromises()

      // Mock the fetch call that will be triggered when opening dropdown with empty notifications
      mockFetchSuccess({ notifications: [] })

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('No notifications')
    })

    it('should format date correctly', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update', {
          created_at: '2025-10-30T10:30:00Z'
        })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const dateText = wrapper.find('.text-muted').text()
      expect(dateText).not.toBe('')
    })

    it('should display notification type badges correctly', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('Update')
      expect(wrapper.text()).toContain('Comment')
      expect(wrapper.text()).toContain('Deadline')
    })

    it('should apply correct badge class for notification types', async () => {
      const mockNotifications = [
        createNotification(1, 'Comment test', 'comment'),
        createNotification(2, 'Deadline test', 'Deadline'),
        createNotification(3, 'Update test', 'task update')
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const badges = wrapper.findAll('.badge')
      
      // Check for type badges (excluding the unread count badge)
      const typeBadges = badges.filter(badge => 
        badge.classes().some(c => c.startsWith('bg-') && !c.includes('bg-danger'))
      )
      expect(typeBadges.length).toBeGreaterThan(0)
    })
  })

  // ========================================
  // MARK AS READ/UNREAD
  // ========================================

  describe('Mark as Read/Unread', () => {
    it('should toggle notification read status when clicking read indicator', async () => {
      const mockNotifications = [
        createNotification(1, 'Unread notification', 'Update', { read_status: false })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      mockFetchSuccess({ 
        notification: { id: 1, read_status: true }
      })

      const readIndicator = wrapper.find('.read-indicator')
      await readIndicator.trigger('click')
      await flushPromises()

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:5000/api/notifications/updateStatus/1',
        expect.objectContaining({
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ read_status: true })
        })
      )
    })

    it('should update read indicator visual state after toggling', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update', { read_status: false })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const readIndicator = wrapper.find('.read-indicator')
      expect(readIndicator.classes()).toContain('unread')

      mockFetchSuccess({ 
        notification: { id: 1, read_status: true }
      })

      await readIndicator.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications[0].read_status).toBe(true)
    })

    it('should handle toggle read error gracefully', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update', { read_status: false })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      mockFetchError('Failed to update')

      const readIndicator = wrapper.find('.read-indicator')
      await readIndicator.trigger('click')
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // MARK ALL AS READ
  // ========================================

  describe('Mark All as Read', () => {
    it('should mark all unread notifications as read', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      // Mock responses for each unread notification
      mockFetchSuccess({ notification: { id: 1, read_status: true } })
      mockFetchSuccess({ notification: { id: 2, read_status: true } })
      mockFetchSuccess({ notification: { id: 4, read_status: true } })

      const markAllReadBtn = wrapper.findAll('.btn-icon')[0]
      await markAllReadBtn.trigger('click')
      await flushPromises()

      // Should call PATCH for each unread notification (3 total)
      const patchCalls = global.fetch.mock.calls.filter(call => 
        call[1]?.method === 'PATCH'
      )
      expect(patchCalls.length).toBe(3)
    })

    it('should not make API calls when all notifications are already read', async () => {
      const readNotifications = [
        createNotification(1, 'Read notification', 'Update', { read_status: true })
      ]
      const wrapper = setupWrapper('user-001', readNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      global.fetch.mockClear()

      const markAllReadBtn = wrapper.findAll('.btn-icon')[0]
      await markAllReadBtn.trigger('click')
      await flushPromises()

      expect(global.fetch).not.toHaveBeenCalled()
    })
  })

  // ========================================
  // DELETE NOTIFICATION
  // ========================================

  describe('Delete Notification', () => {
    it('should delete individual notification', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update')
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      mockFetchSuccess({})

      const deleteBtn = wrapper.find('.btn-outline-danger')
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:5000/api/notifications/1',
        { method: 'DELETE' }
      )
      expect(wrapper.vm.notifications.length).toBe(0)
    })

    it('should remove notification from list after deletion', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const initialCount = wrapper.vm.notifications.length
      expect(initialCount).toBe(4)

      mockFetchSuccess({})

      const deleteBtn = wrapper.findAll('.btn-outline-danger')[0]
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications.length).toBe(3)
    })

    it('should handle delete error gracefully', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update')
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      mockFetchError('Delete failed')

      const deleteBtn = wrapper.find('.btn-outline-danger')
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // CLEAR ALL NOTIFICATIONS
  // ========================================

  describe('Clear All Notifications', () => {
    it('should prompt for confirmation before clearing all', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      global.confirm.mockReturnValueOnce(false)

      const clearAllBtn = wrapper.findAll('.btn-icon')[1]
      await clearAllBtn.trigger('click')
      await flushPromises()

      expect(global.confirm).toHaveBeenCalledWith('Are you sure you want to delete all notifications?')
      expect(wrapper.vm.notifications.length).toBe(4) // Should not delete
    })

    it('should clear all notifications when confirmed', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      global.confirm.mockReturnValueOnce(true)
      
      // Mock DELETE responses for all notifications
      mockFetchSuccess({})
      mockFetchSuccess({})
      mockFetchSuccess({})
      mockFetchSuccess({})

      const clearAllBtn = wrapper.findAll('.btn-icon')[1]
      await clearAllBtn.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications.length).toBe(0)
    })

    it('should show alert when trying to clear with no notifications', async () => {
      const wrapper = setupWrapper('user-001', [])
      await flushPromises()

      // Mock the fetch call that will be triggered when opening dropdown with empty notifications
      mockFetchSuccess({ notifications: [] })

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const clearAllBtn = wrapper.findAll('.btn-icon')[1]
      await clearAllBtn.trigger('click')
      await flushPromises()

      expect(global.alert).toHaveBeenCalledWith('No notifications to clear.')
    })

    it('should handle clear all error gracefully', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      global.confirm.mockReturnValueOnce(true)
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      mockFetchError('Clear failed')

      const clearAllBtn = wrapper.findAll('.btn-icon')[1]
      await clearAllBtn.trigger('click')
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      expect(global.alert).toHaveBeenCalledWith('Failed to clear notifications. Please try again.')
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // HELPER METHODS
  // ========================================

  describe('Helper Methods', () => {
    it('should format date correctly', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      const formatted = wrapper.vm.formatDate('2025-10-30T10:30:00Z')
      expect(formatted).not.toBe('')
      expect(typeof formatted).toBe('string')
    })

    it('should format notification type correctly', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      expect(wrapper.vm.formatType('comment')).toBe('Comment')
      expect(wrapper.vm.formatType('Update')).toBe('Update')
      expect(wrapper.vm.formatType('Deadline')).toBe('Deadline')
      expect(wrapper.vm.formatType('task update')).toBe('Update')
      expect(wrapper.vm.formatType('project_ownership_changed')).toBe('project owner changed')
    })

    it('should handle unknown notification types', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      const result = wrapper.vm.formatType('unknown_type_here')
      expect(result).toBe('unknown type here')
    })

    it('should return correct badge class for notification types', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      expect(wrapper.vm.getTypeBadgeClass('comment')).toBe('bg-info text-white')
      expect(wrapper.vm.getTypeBadgeClass('Update')).toBe('bg-primary text-white')
      expect(wrapper.vm.getTypeBadgeClass('Deadline')).toBe('bg-danger text-white')
      expect(wrapper.vm.getTypeBadgeClass('task update')).toBe('bg-success text-white')
      expect(wrapper.vm.getTypeBadgeClass('project_ownership_changed')).toBe('bg-warning text-dark')
    })

    it('should return default badge class for unknown types', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      const result = wrapper.vm.getTypeBadgeClass('unknown_type')
      expect(result).toBe('bg-secondary text-white')
    })
  })

  // ========================================
  // COMPUTED PROPERTIES
  // ========================================

  describe('Computed Properties', () => {
    it('should calculate unread count correctly', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(3)
    })

    it('should update unread count when notification is marked as read', async () => {
      const mockNotifications = [
        createNotification(1, 'Test 1', 'Update', { read_status: false }),
        createNotification(2, 'Test 2', 'Update', { read_status: false })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(2)

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      mockFetchSuccess({ notification: { id: 1, read_status: true } })

      const readIndicator = wrapper.findAll('.read-indicator')[0]
      await readIndicator.trigger('click')
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(1)
    })

    it('should show 0 unread count when all notifications are read', async () => {
      const readNotifications = [
        createNotification(1, 'Read 1', 'Update', { read_status: true }),
        createNotification(2, 'Read 2', 'Update', { read_status: true })
      ]
      const wrapper = setupWrapper('user-001', readNotifications)
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(0)
    })
  })

  // ========================================
  // NOTIFICATION SORTING
  // ========================================

  describe('Notification Sorting', () => {
    it('should sort notifications by date in descending order', async () => {
      const unsortedNotifications = [
        createNotification(1, 'Oldest', 'Update', { created_at: '2025-10-28T10:00:00Z' }),
        createNotification(2, 'Newest', 'Update', { created_at: '2025-10-30T15:00:00Z' }),
        createNotification(3, 'Middle', 'Update', { created_at: '2025-10-29T12:00:00Z' })
      ]
      const wrapper = setupWrapper('user-001', unsortedNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      const notificationTexts = wrapper.findAll('.notification-text')
      expect(notificationTexts[0].text()).toBe('Newest')
      expect(notificationTexts[1].text()).toBe('Middle')
      expect(notificationTexts[2].text()).toBe('Oldest')
    })
  })

  // ========================================
  // FETCH ERROR HANDLING
  // ========================================

  describe('Fetch Error Handling', () => {
    it('should handle fetch error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      mockFetchError('Network error')
      
      const wrapper = mount(Notification, {
        props: { userId: 'user-001' }
      })
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      expect(wrapper.vm.notifications.length).toBe(0)
      
      consoleSpy.mockRestore()
    })

    it('should handle malformed API response', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      global.fetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Invalid request' })
      })
      
      const wrapper = mount(Notification, {
        props: { userId: 'user-001' }
      })
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // EDGE CASES
  // ========================================

  describe('Edge Cases', () => {
    it('should handle notifications with missing fields', async () => {
      const incompleteNotifications = [
        { id: 1, created_at: '2025-10-30T10:00:00Z' }
      ]
      const wrapper = setupWrapper('user-001', incompleteNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('No title')
    })

    it('should handle very long notification text', async () => {
      const longText = 'A'.repeat(500)
      const mockNotifications = [
        createNotification(1, longText, 'Update')
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('A'.repeat(50))
    })

    it('should handle rapid clicking of toggle button', async () => {
      const wrapper = setupWrapper()
      await flushPromises()

      // Mock the fetch call that will be triggered when opening dropdown with empty notifications
      mockFetchSuccess({ notifications: [] })
      mockFetchSuccess({ notifications: [] })
      mockFetchSuccess({ notifications: [] })

      const bellButton = wrapper.find('button.btn')
      
      await bellButton.trigger('click')
      await bellButton.trigger('click')
      await bellButton.trigger('click')
      await nextTick()

      // Should end up closed after odd number of clicks
      expect(wrapper.vm.isOpen).toBe(true)
    })

    it('should handle notification with null type', async () => {
      const mockNotifications = [
        createNotification(1, 'No type notification', null)
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.text()).toContain('No type notification')
    })

    it('should handle empty userId prop', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      mockFetchError('Invalid user ID')
      
      const wrapper = mount(Notification, {
        props: { userId: '' }
      })
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      
      consoleSpy.mockRestore()
    })
  })

  // ========================================
  // LIFECYCLE HOOKS
  // ========================================

  describe('Lifecycle Hooks', () => {
    it('should add click event listener on mount', async () => {
      const addEventListenerSpy = vi.spyOn(document, 'addEventListener')
      
      const wrapper = setupWrapper()
      await flushPromises()

      expect(addEventListenerSpy).toHaveBeenCalledWith('click', expect.any(Function))
      
      addEventListenerSpy.mockRestore()
    })

    it('should remove click event listener on unmount', async () => {
      const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener')
      
      const wrapper = setupWrapper()
      await flushPromises()

      wrapper.unmount()

      expect(removeEventListenerSpy).toHaveBeenCalledWith('click', expect.any(Function))
      
      removeEventListenerSpy.mockRestore()
    })
  })

  // ========================================
  // USER INTERACTION FLOW
  // ========================================

  describe('User Interaction Flow', () => {
    it('should complete full workflow: open, mark as read, delete', async () => {
      const mockNotifications = [
        createNotification(1, 'Test notification', 'Update', { read_status: false })
      ]
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      // Open dropdown
      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      expect(wrapper.vm.isOpen).toBe(true)
      expect(wrapper.vm.notifications.length).toBe(1)

      // Mark as read
      mockFetchSuccess({ notification: { id: 1, read_status: true } })
      const readIndicator = wrapper.find('.read-indicator')
      await readIndicator.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications[0].read_status).toBe(true)

      // Delete notification
      mockFetchSuccess({})
      const deleteBtn = wrapper.find('.btn-outline-danger')
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications.length).toBe(0)
    })

    it('should update badge count dynamically throughout interaction', async () => {
      const mockNotifications = createMockNotifications()
      const wrapper = setupWrapper('user-001', mockNotifications)
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(3)

      const bellButton = wrapper.find('button.btn')
      await bellButton.trigger('click')
      await nextTick()

      // Mark one as read
      mockFetchSuccess({ notification: { id: 1, read_status: true } })
      const readIndicator = wrapper.findAll('.read-indicator')[0]
      await readIndicator.trigger('click')
      await flushPromises()

      expect(wrapper.vm.unreadCount).toBe(2)

      // Delete one notification
      mockFetchSuccess({})
      const deleteBtn = wrapper.findAll('.btn-outline-danger')[0]
      await deleteBtn.trigger('click')
      await flushPromises()

      expect(wrapper.vm.notifications.length).toBe(3)
    })
  })
})
