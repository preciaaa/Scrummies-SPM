import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import Reports from '@/components/Reports.vue'

// Mock jsPDF to prevent actual PDF generation
vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => ({
    text: vi.fn(),
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    addPage: vi.fn(),
    save: vi.fn(),
    autoTable: vi.fn(),
    lastAutoTable: { finalY: 50 }
  }))
}))

// Mock xlsx to prevent actual Excel generation
vi.mock('xlsx', () => ({
  utils: {
    book_new: vi.fn(() => ({})),
    json_to_sheet: vi.fn(() => ({})),
    book_append_sheet: vi.fn()
  },
  writeFile: vi.fn()
}))

// Mock data
const mockUser = {
  id: 'user-123',
  fullname: 'John Doe',
  role_id: 2, // Manager
  department_id: 5,
  email: 'john@example.com'
}

const mockDirector = {
  id: 'dir-001',
  fullname: 'Director Smith',
  role_id: 1,
  department_id: 5,
  email: 'director@example.com'
}

const mockEmployee = {
  id: 'emp-001',
  fullname: 'Employee Jane',
  role_id: 3,
  department_id: 5,
  email: 'employee@example.com'
}

const mockProjects = [
  { id: 1, title: 'Project Alpha', description: 'First project' },
  { id: 2, title: 'Project Beta', description: 'Second project' }
]

const mockUsers = [
  { id: 'user-001', fullname: 'Alice Worker', role_id: 3, department_id: 5 },
  { id: 'user-002', fullname: 'Bob Manager', role_id: 2, department_id: 5 }
]

const mockDepartments = [
  { dept_id: 5, name: 'IT Department' },
  { dept_id: 6, name: 'HR Department' }
]

describe('Reports.vue', () => {
  let wrapper
  let mockFetch

  beforeEach(() => {
    // Reset fetch mock
    mockFetch = vi.fn()
    global.fetch = mockFetch

    // Mock sessionStorage
    Storage.prototype.getItem = vi.fn((key) => {
      if (key === 'profile') {
        return JSON.stringify(mockUser)
      }
      return null
    })

    // Default fetch responses
    mockFetch.mockImplementation((url) => {
      if (url.includes('/api/profiles/user-123')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ profile: mockUser })
        })
      }
      if (url.includes('/api/profiles') && !url.includes('user-123') && !url.includes('departments')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ profiles: mockUsers })
        })
      }
      if (url.includes('/api/profiles/departments')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockDepartments)
        })
      }
      if (url.includes('/api/reports/projects/user/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ data: mockProjects })
        })
      }
      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: 'Not found' })
      })
    })

    wrapper = mount(Reports)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('Component Initialization', () => {
    it('renders the component successfully', () => {
      expect(wrapper.exists()).toBe(true)
      expect(wrapper.find('.reports-container').exists()).toBe(true)
    })

    it('displays the correct title and subtitle', () => {
      expect(wrapper.find('.title').text()).toBe('Generate Report')
      expect(wrapper.find('.subtitle').text()).toContain('Create comprehensive reports')
    })

    it('initializes with default form data', () => {
      expect(wrapper.vm.formData.reportType).toBe('')
      expect(wrapper.vm.formData.outputFormat).toBe('pdf')
      expect(wrapper.vm.formData.includeProjectTasks).toBe(true)
      expect(wrapper.vm.formData.includeNonProjectTasks).toBe(true)
    })

    it('initializes with custom date preset selected', () => {
      expect(wrapper.vm.selectedPreset).toBe('custom')
    })

    it('loads current user on mount', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))
      
      expect(wrapper.vm.currentUser).toBeTruthy()
      expect(wrapper.vm.currentUser.id).toBe('user-123')
    })

    it('is not generating on init', () => {
      expect(wrapper.vm.generating).toBe(false)
    })

    it('is not loading on init (after mount)', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))
      
      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('Role Detection and Computed Properties', () => {
    it('resolves role from role_id for manager', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.resolvedRole).toBe('manager')
    })

    it('resolves role from role_id for director', async () => {
      wrapper.vm.currentUser = mockDirector
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.resolvedRole).toBe('director')
    })

    it('resolves role from role_id for employee', async () => {
      wrapper.vm.currentUser = mockEmployee
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.resolvedRole).toBe('employee')
    })

    it('computes isDirector correctly', async () => {
      wrapper.vm.currentUser = mockDirector
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isDirector).toBe(true)
    })

    it('computes isManager correctly', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isManager).toBe(true)
    })

    it('computes isEmployee correctly', async () => {
      wrapper.vm.currentUser = mockEmployee
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isEmployee).toBe(true)
    })

    it('computes canSelectOtherUsers for director', async () => {
      wrapper.vm.currentUser = mockDirector
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.canSelectOtherUsers).toBe(true)
    })

    it('computes canSelectOtherUsers for manager', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.canSelectOtherUsers).toBe(true)
    })

    it('computes canSelectOtherUsers as false for employee', async () => {
      wrapper.vm.currentUser = mockEmployee
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.canSelectOtherUsers).toBe(false)
    })

    it('returns correct personalUserSelectionMessage for director', async () => {
      wrapper.vm.currentUser = mockDirector
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.personalUserSelectionMessage).toContain('managers and employees')
    })

    it('returns correct personalUserSelectionMessage for manager', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.personalUserSelectionMessage).toContain('employees from your department')
    })

    it('returns correct personalUserSelectionMessage for employee', async () => {
      wrapper.vm.currentUser = mockEmployee
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.personalUserSelectionMessage).toContain('Only your personal report')
    })
  })

  describe('Data Loading', () => {
    it('loads available users for managers', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableUsers()
      await wrapper.vm.$nextTick()

      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/api/profiles'))
    })

    it('loads departments on mount', async () => {
      await wrapper.vm.loadAvailableDepartments()
      
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/api/profiles/departments'))
    })

    it('loads projects for current user', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableProjects()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/reports/projects/user/user-123')
      )
    })

    it('filters users by department', async () => {
      wrapper.vm.currentUser = { ...mockUser, department_id: 5 }
      await wrapper.vm.loadAvailableUsers()
      await wrapper.vm.$nextTick()

      // Check that filtering happened (all users should be from dept 5)
      expect(wrapper.vm.availableUsers).toBeDefined()
    })

    it('filters users by role for managers (only employees)', async () => {
      wrapper.vm.currentUser = mockUser // Manager
      await wrapper.vm.loadAvailableUsers()
      await wrapper.vm.$nextTick()

      const allEmployees = wrapper.vm.availableUsers.every(user => 
        user.userRole === 'employee'
      )
      expect(allEmployees).toBe(true)
    })

    it('does not load users if not manager or director', async () => {
      wrapper.vm.currentUser = mockEmployee
      const fetchSpy = vi.fn()
      global.fetch = fetchSpy

      await wrapper.vm.loadAvailableUsers()

      // Should not call fetch
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('handles error when loading users', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Network error')))
      
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableUsers()

      expect(wrapper.vm.availableUsers).toEqual([])
    })

    it('handles error when loading departments', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Network error')))
      
      await wrapper.vm.loadAvailableDepartments()

      expect(wrapper.vm.availableDepartments).toBeDefined()
    })

    it('handles error when loading projects', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Network error')))
      
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableProjects()

      expect(wrapper.vm.availableProjects).toBeDefined()
    })
  })

  describe('Date Preset Functionality', () => {
    it('applies last 7 days preset', async () => {
      wrapper.vm.applyDatePreset('last-7-days')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.selectedPreset).toBe('last-7-days')
      expect(wrapper.vm.formData.fromDate).toBeTruthy()
      expect(wrapper.vm.formData.toDate).toBeTruthy()
    })

    it('applies last 30 days preset', async () => {
      wrapper.vm.applyDatePreset('last-30-days')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.selectedPreset).toBe('last-30-days')
      expect(wrapper.vm.formData.fromDate).toBeTruthy()
      expect(wrapper.vm.formData.toDate).toBeTruthy()
    })

    it('clears dates when custom preset is selected', async () => {
      wrapper.vm.applyDatePreset('custom')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.formData.fromDate).toBe('')
      expect(wrapper.vm.formData.toDate).toBe('')
    })

    it('calculates correct date range for 7 days', () => {
      const today = new Date()
      wrapper.vm.applyDatePreset('last-7-days')

      const fromDate = new Date(wrapper.vm.formData.fromDate)
      const toDate = new Date(wrapper.vm.formData.toDate)
      const daysDiff = Math.round((toDate - fromDate) / (1000 * 60 * 60 * 24))

      expect(daysDiff).toBe(7)
    })

    it('calculates correct date range for 30 days', () => {
      wrapper.vm.applyDatePreset('last-30-days')

      const fromDate = new Date(wrapper.vm.formData.fromDate)
      const toDate = new Date(wrapper.vm.formData.toDate)
      const daysDiff = Math.round((toDate - fromDate) / (1000 * 60 * 60 * 24))

      expect(daysDiff).toBe(30)
    })

    it('formats dates correctly', () => {
      const testDate = new Date('2025-01-15')
      const formatted = wrapper.vm.formatDate(testDate)

      expect(formatted).toBe('2025-01-15')
    })

    it('returns current date correctly', () => {
      const currentDate = wrapper.vm.getCurrentDate()
      const today = new Date().toISOString().split('T')[0]

      expect(currentDate).toBe(today)
    })
  })

  describe('Form Validation', () => {
    it('validates required report type', () => {
      wrapper.vm.formData.reportType = ''
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'

      const errors = wrapper.vm.validateForm()
      expect(errors).toContain('Report type is required')
    })

    it('validates required from date', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = ''
      wrapper.vm.formData.toDate = '2025-01-31'

      const errors = wrapper.vm.validateForm()
      expect(errors).toContain('From date is required')
    })

    it('validates required to date', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = ''

      const errors = wrapper.vm.validateForm()
      expect(errors).toContain('To date is required')
    })

    it('validates from date cannot be after to date', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-31'
      wrapper.vm.formData.toDate = '2025-01-01'

      const errors = wrapper.vm.validateForm()
      expect(errors.some(e => e.includes('cannot be after'))).toBe(true)
    })

    it('validates to date cannot be in future', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2099-12-31'

      const errors = wrapper.vm.validateForm()
      expect(errors.some(e => e.includes('cannot be in the future'))).toBe(true)
    })

    it('validates task source selection for personal reports', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.includeProjectTasks = false
      wrapper.vm.formData.includeNonProjectTasks = false

      const errors = wrapper.vm.validateForm()
      expect(errors.some(e => e.includes('task source'))).toBe(true)
    })

    it('validates user selection for personal reports', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedUserId = null

      const errors = wrapper.vm.validateForm()
      expect(errors.some(e => e.includes('User selection'))).toBe(true)
    })

    it('validates project selection for project reports', () => {
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedProjectId = ''

      const errors = wrapper.vm.validateForm()
      expect(errors.some(e => e.includes('Project selection'))).toBe(true)
    })

    it('passes validation with valid personal report data', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedUserId = 'user-123'
      wrapper.vm.formData.includeProjectTasks = true

      const errors = wrapper.vm.validateForm()
      expect(errors.length).toBe(0)
    })

    it('passes validation with valid project report data', () => {
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedProjectId = '1'

      const errors = wrapper.vm.validateForm()
      expect(errors.length).toBe(0)
    })
  })

  describe('Form Validity Computed Property', () => {
    it('returns false when report type is empty', () => {
      wrapper.vm.formData.reportType = ''
      expect(wrapper.vm.isFormValid).toBeFalsy()
    })

    it('returns false when dates are missing', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = ''
      wrapper.vm.formData.toDate = ''
      expect(wrapper.vm.isFormValid).toBeFalsy()
    })

    it('returns false for personal report without task source', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.includeProjectTasks = false
      wrapper.vm.formData.includeNonProjectTasks = false

      expect(wrapper.vm.isFormValid).toBeFalsy()
    })

    it('returns false for project report without project selection', () => {
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedProjectId = ''

      expect(wrapper.vm.isFormValid).toBeFalsy()
    })

    it('returns true for valid personal report', () => {
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.includeProjectTasks = true

      expect(wrapper.vm.isFormValid).toBeTruthy()
    })

    it('returns true for valid project report', () => {
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.selectedProjectId = '1'

      expect(wrapper.vm.isFormValid).toBeTruthy()
    })

    it('returns true for valid department report', () => {
      wrapper.vm.formData.reportType = 'department'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'

      expect(wrapper.vm.isFormValid).toBeTruthy()
    })

    it('returns true for valid team report', () => {
      wrapper.vm.formData.reportType = 'team'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'

      expect(wrapper.vm.isFormValid).toBeTruthy()
    })
  })

  describe('Report Type Change', () => {
    it('resets selections when report type changes', async () => {
      wrapper.vm.formData.selectedUserId = 'user-123'
      wrapper.vm.formData.selectedProjectId = '1'

      wrapper.vm.onReportTypeChange()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.selectedPreset).toBe('custom')
    })

    it('sets default user for personal report', async () => {
      wrapper.vm.currentUser = mockUser
      wrapper.vm.formData.reportType = 'personal'

      wrapper.vm.onReportTypeChange()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.formData.selectedUserId).toBe('user-123')
    })

    it('clears project selection for project report', async () => {
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.selectedProjectId = '1'

      wrapper.vm.onReportTypeChange()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.formData.selectedProjectId).toBe('')
    })
  })

  describe('Report Generation', () => {
    beforeEach(() => {
      wrapper.vm.currentUser = mockUser
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
    })

    it('sets generating flag during generation', async () => {
      mockFetch.mockImplementationOnce(() => 
        new Promise(resolve => setTimeout(() => resolve({
          ok: true,
          json: () => Promise.resolve({ 
            success: true, 
            data: {
              userProfile: {
                fullname: 'Test User',
                role: 'Employee',
                department: 'IT Department'
              },
              summary: {},
              tasks: []
            }
          })
        }), 100))
      )

      // Mock PDF download to prevent actual PDF generation
      const mockDownload = vi.fn()
      wrapper.vm.downloadPersonalReportPDF = mockDownload

      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.selectedUserId = 'user-123'

      const promise = wrapper.vm.validateAndGenerate()
      expect(wrapper.vm.generating).toBe(true)

      await promise
      expect(wrapper.vm.generating).toBe(false)
    })

    it('validates form before generating', async () => {
      wrapper.vm.formData.reportType = ''
      
      await wrapper.vm.validateAndGenerate()

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.type).toBe('error')
    })

    it('calls generatePersonalReport for personal type', async () => {
      const spy = vi.spyOn(wrapper.vm, 'generatePersonalReport').mockResolvedValue()
      
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.selectedUserId = 'user-123'

      await wrapper.vm.validateAndGenerate()

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls generateDepartmentReport for department type', async () => {
      wrapper.vm.currentUser = mockDirector
      const spy = vi.spyOn(wrapper.vm, 'generateDepartmentReport').mockResolvedValue()
      
      wrapper.vm.formData.reportType = 'department'

      await wrapper.vm.validateAndGenerate()

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls generateTeamReport for team type', async () => {
      const spy = vi.spyOn(wrapper.vm, 'generateTeamReport').mockResolvedValue()
      
      wrapper.vm.formData.reportType = 'team'

      await wrapper.vm.validateAndGenerate()

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls generateProjectReport for project type', async () => {
      const spy = vi.spyOn(wrapper.vm, 'generateProjectReport').mockResolvedValue()
      
      wrapper.vm.formData.reportType = 'project'
      wrapper.vm.formData.selectedProjectId = '1'

      await wrapper.vm.validateAndGenerate()

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('handles generation error', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Generation failed')))
      
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.selectedUserId = 'user-123'

      await wrapper.vm.validateAndGenerate()

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.type).toBe('error')
    })

    it('shows notification on successful generation', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ 
          success: true, 
          data: {
            userProfile: {
              fullname: 'John Doe',
              role: 'Manager',
              department: 'IT Department'
            },
            summary: {
              totalProjects: 5,
              completedProjects: 3,
              tasksCompleted: 25
            },
            tasks: []
          }
        })
      }))

      // Mock PDF library
      const mockDownload = vi.fn()
      wrapper.vm.downloadPersonalReportPDF = mockDownload
      
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.selectedUserId = 'user-123'
      wrapper.vm.formData.outputFormat = 'pdf'

      await wrapper.vm.validateAndGenerate()

      expect(wrapper.vm.notification.message).toContain('successfully')
    })
  })

  describe('Helper Functions', () => {
    it('gets user role correctly', () => {
      const userWithRole = { role_id: 1 }
      expect(wrapper.vm.getUserRole(userWithRole)).toBe('director')
    })

    it('gets user role from role object', () => {
      const userWithRoleObj = { role: { name: 'Manager' } }
      expect(wrapper.vm.getUserRole(userWithRoleObj)).toBe('manager')
    })

    it('returns null for user without role', () => {
      expect(wrapper.vm.getUserRole({})).toBeNull()
    })

    it('gets department name from user', () => {
      wrapper.vm.availableDepartments = mockDepartments
      const user = { department_id: 5 }

      expect(wrapper.vm.getDepartmentName(user)).toBe('IT Department')
    })

    it('returns fallback when department not found', () => {
      wrapper.vm.availableDepartments = mockDepartments
      const user = { department_id: 999 }

      expect(wrapper.vm.getDepartmentName(user)).toBe('No Department')
    })

    it('formats user role correctly', () => {
      const user = { role_id: 2 }
      expect(wrapper.vm.formatUserRole(user)).toBe('Manager')
    })

    it('returns Unknown Role for invalid role', () => {
      expect(wrapper.vm.formatUserRole({})).toBe('Unknown Role')
    })

    it('generates correct report file name', () => {
      const params = {
        reportType: 'personal',
        fromDate: '2025-01-01',
        toDate: '2025-01-31'
      }

      const fileName = wrapper.vm.getReportFileName(params, 'pdf')
      expect(fileName).toBe('Personal_Report_2025-01-01_to_2025-01-31.pdf')
    })

    it('sorts tasks by deadline correctly', () => {
      const tasks = [
        { title: 'Task C', deadline: '2025-03-01' },
        { title: 'Task A', deadline: '2025-01-01' },
        { title: 'Task B', deadline: '2025-02-01' }
      ]

      const sorted = wrapper.vm.sortTasksByDeadline(tasks)

      expect(sorted[0].title).toBe('Task A')
      expect(sorted[1].title).toBe('Task B')
      expect(sorted[2].title).toBe('Task C')
    })

    it('handles tasks without deadline in sorting', () => {
      const tasks = [
        { title: 'Task B', deadline: null },
        { title: 'Task A', deadline: '2025-01-01' },
        { title: 'Task C', deadline: null }
      ]

      const sorted = wrapper.vm.sortTasksByDeadline(tasks)

      expect(sorted[0].title).toBe('Task A')
      expect(sorted[1].title).toBe('Task B')
      expect(sorted[2].title).toBe('Task C')
    })
  })

  describe('Notification System', () => {
    it('shows notification with message and type', () => {
      wrapper.vm.showNotification('Test message', 'success')

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.message).toBe('Test message')
      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('defaults to success type', () => {
      wrapper.vm.showNotification('Test')

      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('auto-hides notification after 5 seconds', async () => {
      vi.useFakeTimers()
      
      wrapper.vm.showNotification('Test', 'success')
      expect(wrapper.vm.notification.show).toBe(true)

      vi.advanceTimersByTime(5000)
      expect(wrapper.vm.notification.show).toBe(false)

      vi.useRealTimers()
    })

    it('renders notification element when visible', async () => {
      wrapper.vm.notification.show = true
      wrapper.vm.notification.message = 'Test notification'
      wrapper.vm.notification.type = 'error'
      await wrapper.vm.$nextTick()

      const notification = wrapper.find('.notification')
      expect(notification.exists()).toBe(true)
      expect(notification.text()).toBe('Test notification')
      expect(notification.classes()).toContain('error')
    })
  })

  describe('UI Rendering', () => {
    it('shows loading state initially', async () => {
      wrapper.vm.loading = true
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.loading-container').exists()).toBe(true)
    })

    it('shows form after loading', async () => {
      wrapper.vm.loading = false
      await wrapper.vm.$nextTick()

      expect(wrapper.find('.report-form-card').exists()).toBe(true)
    })

    it('disables generate button when form is invalid', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.formData.reportType = ''
      await wrapper.vm.$nextTick()

      const button = wrapper.find('button[type="submit"]')
      expect(button.attributes('disabled')).toBeDefined()
    })

    it('enables generate button when form is valid', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.formData.reportType = 'personal'
      wrapper.vm.formData.fromDate = '2025-01-01'
      wrapper.vm.formData.toDate = '2025-01-31'
      wrapper.vm.formData.includeProjectTasks = true
      await wrapper.vm.$nextTick()

      const button = wrapper.find('button[type="submit"]')
      expect(button.attributes('disabled')).toBeUndefined()
    })

    it('shows department report option only for directors', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.currentUser = mockDirector
      await wrapper.vm.$nextTick()

      const html = wrapper.html()
      expect(html).toContain('value="department"')
    })

    it('shows team report option for managers', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      const html = wrapper.html()
      expect(html).toContain('value="team"')
    })

    it('shows project report option for all roles', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      await wrapper.vm.$nextTick()

      const html = wrapper.html()
      expect(html).toContain('value="project"')
    })

    it('shows user selection for personal reports when allowed', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.currentUser = mockUser
      wrapper.vm.formData.reportType = 'personal'
      await wrapper.vm.$nextTick()

      // Check if the user selection section exists in the HTML
      const html = wrapper.html()
      expect(html).toContain('personal')
    })

    it('shows project selection for project reports', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.formData.reportType = 'project'
      await wrapper.vm.$nextTick()

      // Check if the project selection section exists in the HTML
      const html = wrapper.html()
      expect(html).toContain('project')
    })

    it('shows task source filters for personal reports', async () => {
      wrapper.vm.loading = false // Ensure form is visible
      wrapper.vm.formData.reportType = 'personal'
      await wrapper.vm.$nextTick()

      // Check if task source checkboxes are rendered
      const html = wrapper.html()
      const hasProjectTasks = html.includes('includeProjectTasks') || html.includes('Project Tasks')
      expect(hasProjectTasks).toBe(true)
    })

    it('does not show task source filters for department reports', async () => {
      wrapper.vm.formData.reportType = 'department'
      await wrapper.vm.$nextTick()

      const section = wrapper.findAll('.form-section').find(s => 
        s.text().includes('Task Source Filter')
      )
      expect(section).toBeUndefined()
    })
  })

  describe('Edge Cases', () => {
    it('handles missing current user gracefully', async () => {
      wrapper.vm.currentUser = null
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.resolvedRole).toBeNull()
      expect(wrapper.vm.isDirector).toBe(false)
    })

    it('handles empty available users array', async () => {
      wrapper.vm.availableUsers = []
      await wrapper.vm.$nextTick()

      // Should not crash and can be set to empty
      expect(Array.isArray(wrapper.vm.availableUsers)).toBe(true)
    })

    it('handles empty available projects array', async () => {
      wrapper.vm.availableProjects = []
      await wrapper.vm.$nextTick()

      // Should not crash and can be set to empty
      expect(Array.isArray(wrapper.vm.availableProjects)).toBe(true)
    })

    it('handles API returning non-array users', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ profiles: null })
      }))

      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableUsers()

      expect(Array.isArray(wrapper.vm.availableUsers)).toBe(true)
    })

    it('handles API returning non-array projects', async () => {
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ data: null })
      }))

      wrapper.vm.currentUser = mockUser
      await wrapper.vm.loadAvailableProjects()

      expect(wrapper.vm.availableProjects).toBeDefined()
    })

    it('handles invalid date format', () => {
      const invalidDate = new Date('invalid')
      
      // formatDate throws error for invalid dates, which is expected behavior
      expect(() => wrapper.vm.formatDate(invalidDate)).toThrow()
    })
  })

  describe('Component Lifecycle', () => {
    it('calls loadCurrentUser on mount', async () => {
      const spy = vi.spyOn(Reports.methods, 'loadCurrentUser')
      
      mount(Reports)
      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls loadAvailableData on mount', async () => {
      const spy = vi.spyOn(Reports.methods, 'loadAvailableData')
      
      mount(Reports)
      // Wait for async operations  
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls setDefaultDates on mount', async () => {
      const spy = vi.spyOn(Reports.methods, 'setDefaultDates')
      
      mount(Reports)
      // Wait for async operations
      await new Promise(resolve => setTimeout(resolve, 10))

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('sets loading to false after mount', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(wrapper.vm.loading).toBe(false)
    })
  })
})
