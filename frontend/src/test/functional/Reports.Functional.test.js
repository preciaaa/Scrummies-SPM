import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Reports from '@/components/Reports.vue'

// Mock jsPDF and jspdf-autotable
vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => ({
    text: vi.fn(),
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    addPage: vi.fn(),
    save: vi.fn(),
    lastAutoTable: { finalY: 50 }
  }))
}))

vi.mock('jspdf-autotable', () => ({ default: vi.fn() }))

vi.mock('xlsx', () => {
  const xlsxMock = {
    utils: {
      book_new: vi.fn(() => ({})),
      aoa_to_sheet: vi.fn(() => ({})),
      book_append_sheet: vi.fn(),
      json_to_sheet: vi.fn(() => ({}))
    },
    writeFile: vi.fn()
  }
  return { default: xlsxMock, ...xlsxMock }
})

// Mock Users Factory
const createUser = (id, name, roleId, roleName) => ({
  id,
  fullname: name,
  role_id: roleId,
  role: { name: roleName },
  department_id: 10,
  department: { dept_id: 10, name: 'IT Department' },
  email: `${id}@company.com`
})

const mockUsers = {
  director: createUser('director-001', 'Director John Smith', 1, 'Director'),
  manager: createUser('manager-001', 'Manager Jane Doe', 2, 'Manager'),
  employee: createUser('employee-001', 'Employee Bob Wilson', 3, 'Employee')
}

const mockDepartmentUsers = [
  createUser('emp-002', 'Alice Johnson', 3, 'Employee'),
  createUser('emp-003', 'Charlie Brown', 3, 'Employee')
]

const mockProjects = [
  { id: 'proj-001', title: 'Website Redesign', description: 'Redesign website', owner: 'employee-001' }
]

const mockDepartments = [
  { dept_id: 10, name: 'IT Department' },
  { dept_id: 20, name: 'HR Department' }
]

// Mock Report Data Factory
const createReportData = (type) => {
  const baseData = {
    success: true,
    data: {
      summary: {
        totalTasks: 15,
        completedTasks: 10,
        ongoingTasks: 3,
        overdueTasks: 2,
        completionRate: '66.67'
      },
      tasks: [
        {
          title: 'Sample Task',
          description: 'Task description',
          status: 'Completed',
          priority: 'High',
          deadline: '2025-10-20',
          deadlineStatus: 'On Time',
          owner_profile: { fullname: 'Bob Wilson' },
          creator_profile: { fullname: 'Jane Doe' },
          project: { title: 'Website Redesign' }
        }
      ]
    }
  }

  const typeSpecific = {
    personal: { userProfile: { fullname: 'Employee Bob Wilson', role: 'Employee', department: 'IT Department' } },
    department: { 
      department: { name: 'IT Department' }, 
      directorProfile: { fullname: 'Director John Smith' },
      summary: { ...baseData.data.summary, unassignedTasks: 2, completedOnTime: 8, completedLate: 2 }
    },
    team: { 
      department: { name: 'IT Department' }, 
      managerProfile: { fullname: 'Manager Jane Doe' },
      summary: { ...baseData.data.summary, unassignedTasks: 1, completedOnTime: 8, completedLate: 2 }
    },
    project: { 
      project: { title: 'Website Redesign' }, 
      projectOwner: { fullname: 'Bob Wilson' },
      requestingUser: { fullname: 'Manager Jane Doe', role: 'Manager' },
      summary: { ...baseData.data.summary, underReviewTasks: 1, unassignedTasks: 1, completedOnTime: 8, completedLate: 2 }
    }
  }

  return { 
    ...baseData, 
    data: { 
      ...baseData.data, 
      ...typeSpecific[type],
      summary: typeSpecific[type].summary || baseData.data.summary
    } 
  }
}

// Helper to setup mock fetch
const setupMockFetch = (mockFetch, user, reportTypes = []) => {
  mockFetch.mockImplementation((url) => {
    if (url.includes(`/api/profiles/${user.id}`)) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ profile: user }) })
    }
    if (url.includes('/api/profiles') && !url.includes(user.id) && !url.includes('departments')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ profiles: mockDepartmentUsers }) })
    }
    if (url.includes('/api/profiles/departments')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(mockDepartments) })
    }
    if (url.includes('/api/reports/projects/user/')) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ data: mockProjects }) })
    }
    
    for (const type of reportTypes) {
      if (url.includes(`/api/reports/${type}`)) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(createReportData(type)) })
      }
    }
    
    return Promise.resolve({ ok: false, text: () => Promise.resolve('Not found') })
  })
}

// Helper to setup and mount component
const setupComponent = async (user, mockFetch, reportTypes = []) => {
  Storage.prototype.getItem.mockReturnValue(JSON.stringify(user))
  setupMockFetch(mockFetch, user, reportTypes)
  
  const wrapper = mount(Reports)
  await flushPromises()
  await nextTick()
  
  return wrapper
}

// Helper to submit report
const submitReport = async (wrapper, reportType, options = {}) => {
  await wrapper.find('#reportType').setValue(reportType)
  await nextTick()

  // Set dates
  wrapper.vm.formData.fromDate = options.fromDate || '2025-10-01'
  wrapper.vm.formData.toDate = options.toDate || '2025-10-29'

  // Set report-specific options
  if (reportType === 'personal' && options.userId) {
    wrapper.vm.formData.selectedUserId = options.userId
  }
  if (reportType === 'project' && options.projectId) {
    wrapper.vm.formData.selectedProjectId = options.projectId
  }
  if (options.outputFormat) {
    await wrapper.find('#outputFormat').setValue(options.outputFormat)
  }

  await nextTick()
  
  // Call the method directly
  await wrapper.vm.validateAndGenerate()
  await flushPromises()
  await nextTick()
}

describe('Reports Functional Tests', () => {
  let wrapper
  let mockFetch

  beforeEach(() => {
    mockFetch = vi.fn()
    global.fetch = mockFetch
    Storage.prototype.getItem = vi.fn()
    Storage.prototype.setItem = vi.fn()
    vi.clearAllMocks()
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  describe('End-to-End Report Generation', () => {
    it('should generate personal report for employee', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      expect(wrapper.vm.currentUser.fullname).toBe('Employee Bob Wilson')
      
      await submitReport(wrapper, 'personal', { userId: 'employee-001' })
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/personal'))
      expect(apiCalls.length).toBeGreaterThan(0)
      
      const requestBody = JSON.parse(apiCalls[apiCalls.length - 1][1].body)
      expect(requestBody.userId).toBe('employee-001')
      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('should generate personal report for manager selecting employee', async () => {
      wrapper = await setupComponent(mockUsers.manager, mockFetch, ['personal'])
      
      expect(wrapper.vm.canSelectOtherUsers).toBe(true)
      
      await submitReport(wrapper, 'personal', { userId: 'emp-002' })
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/personal'))
      const requestBody = JSON.parse(apiCalls[apiCalls.length - 1][1].body)
      expect(requestBody.userId).toBe('emp-002')
    })

    it('should generate department report for director', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      expect(wrapper.vm.isDirector).toBe(true)
      
      await submitReport(wrapper, 'department')
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/department'))
      expect(apiCalls.length).toBeGreaterThan(0)
      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('should generate team report for manager', async () => {
      wrapper = await setupComponent(mockUsers.manager, mockFetch, ['team'])
      
      expect(wrapper.vm.isManager).toBe(true)
      
      await submitReport(wrapper, 'team')
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/team'))
      expect(apiCalls.length).toBeGreaterThan(0)
      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('should generate project report', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])
      
      expect(wrapper.vm.availableProjects.length).toBe(1)
      
      await submitReport(wrapper, 'project', { projectId: 'proj-001' })
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/project'))
      expect(apiCalls.length).toBeGreaterThan(0)
      
      if (apiCalls[0] && apiCalls[0][1]) {
        const requestBody = JSON.parse(apiCalls[0][1].body)
        expect(requestBody.projectId).toBe('proj-001')
      }
      expect(wrapper.vm.notification.type).toBe('success')
    })
  })

  describe('Multi-Format Generation', () => {
    it('should generate PDF format', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await submitReport(wrapper, 'personal', { userId: 'employee-001', outputFormat: 'pdf' })
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/personal'))
      const requestBody = JSON.parse(apiCalls[0][1].body)
      expect(requestBody.outputFormat).toBe('pdf')
    })

    it('should generate Excel format', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      await submitReport(wrapper, 'department', { outputFormat: 'xlsx' })
      
      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/department'))
      const requestBody = JSON.parse(apiCalls[0][1].body)
      expect(requestBody.outputFormat).toBe('xlsx')
    })
  })

  describe('Task Source Filtering', () => {
    it('should filter by project tasks only', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await wrapper.find('#reportType').setValue('personal')
      await nextTick()

      // Uncheck non-project tasks
      wrapper.vm.formData.includeNonProjectTasks = false
      wrapper.vm.formData.fromDate = '2025-10-01'
      wrapper.vm.formData.toDate = '2025-10-29'
      await nextTick()

      await wrapper.vm.validateAndGenerate()
      await flushPromises()

      const apiCalls = mockFetch.mock.calls.filter(call => call[0].includes('/api/reports/personal'))
      const requestBody = JSON.parse(apiCalls[0][1].body)
      expect(requestBody.includeProjectTasks).toBe(true)
      expect(requestBody.includeNonProjectTasks).toBe(false)
    })

    it('should prevent submission with no task sources', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await wrapper.find('#reportType').setValue('personal')
      wrapper.vm.formData.includeProjectTasks = false
      wrapper.vm.formData.includeNonProjectTasks = false
      wrapper.vm.formData.fromDate = '2025-10-01'
      wrapper.vm.formData.toDate = '2025-10-29'
      await nextTick()

      expect(wrapper.vm.isFormValid).toBe(false)
      
      const generateBtn = wrapper.find('.generate-btn')
      expect(generateBtn.attributes('disabled')).toBeDefined()
    })
  })

  describe('Date Range Selection', () => {
    it('should apply Last 7 days preset', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      const last7DaysBtn = wrapper.findAll('.preset-btn').find(btn => btn.text().includes('Last 7 days'))
      await last7DaysBtn.trigger('click')
      await nextTick()

      expect(wrapper.vm.formData.fromDate).toBeTruthy()
      expect(wrapper.vm.formData.toDate).toBeTruthy()
      expect(wrapper.vm.selectedPreset).toBe('last-7-days')
    })

    it('should allow custom date selection', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await wrapper.find('#fromDate').setValue('2025-09-01')
      await wrapper.find('#toDate').setValue('2025-10-15')
      await nextTick()

      expect(wrapper.vm.formData.fromDate).toBe('2025-09-01')
      expect(wrapper.vm.formData.toDate).toBe('2025-10-15')
    })
  })

  describe('Error Handling and Validation', () => {
    it('should handle report generation failure', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, [])
      
      mockFetch.mockImplementation((url) => {
        if (url.includes('/api/profiles/employee-001')) {
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ profile: mockUsers.employee }) })
        }
        if (url.includes('/api/reports/personal')) {
          return Promise.resolve({ ok: false, text: () => Promise.resolve('Server error') })
        }
        return Promise.resolve({ ok: false })
      })

      await submitReport(wrapper, 'personal', { userId: 'employee-001' })

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.type).toBe('error')
    })

    it('should validate date range order', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await wrapper.find('#reportType').setValue('personal')
      wrapper.vm.formData.fromDate = '2025-10-29'
      wrapper.vm.formData.toDate = '2025-10-01'
      await nextTick()

      await wrapper.vm.validateAndGenerate()
      await flushPromises()

      expect(wrapper.vm.notification.type).toBe('error')
      expect(wrapper.vm.notification.message).toContain('From date cannot be after To date')
    })

    it('should validate project selection for project reports', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])
      
      await wrapper.find('#reportType').setValue('project')
      wrapper.vm.formData.fromDate = '2025-10-01'
      wrapper.vm.formData.toDate = '2025-10-29'
      wrapper.vm.formData.selectedProjectId = ''
      await nextTick()

      // Form should be invalid without project selection (can be false or empty string)
      expect(wrapper.vm.isFormValid).toBeFalsy()
    })

    it('should prevent future dates', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      await wrapper.find('#reportType').setValue('personal')
      
      const futureDate = new Date()
      futureDate.setDate(futureDate.getDate() + 10)
      
      wrapper.vm.formData.fromDate = '2025-10-01'
      wrapper.vm.formData.toDate = futureDate.toISOString().split('T')[0]
      await nextTick()

      await wrapper.vm.validateAndGenerate()
      await flushPromises()

      expect(wrapper.vm.notification.type).toBe('error')
      expect(wrapper.vm.notification.message).toContain('To date cannot be in the future')
    })
  })

  describe('Role-Based Access Control', () => {
    it('should show department report only for directors', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      const options = wrapper.find('#reportType').findAll('option')
      const optionTexts = options.map(opt => opt.text())

      expect(optionTexts).toContain('Department Report')
      expect(wrapper.vm.isDirector).toBe(true)
    })

    it('should show team report only for managers', async () => {
      wrapper = await setupComponent(mockUsers.manager, mockFetch, ['team'])
      
      const options = wrapper.find('#reportType').findAll('option')
      const optionTexts = options.map(opt => opt.text())

      expect(optionTexts).toContain('Team Report')
      expect(wrapper.vm.isManager).toBe(true)
    })

    it('should not show department report for non-directors', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      const options = wrapper.find('#reportType').findAll('option')
      const optionTexts = options.map(opt => opt.text())

      expect(optionTexts).not.toContain('Department Report')
      expect(wrapper.vm.isDirector).toBe(false)
    })
  })

  describe('User Selection Permissions', () => {
    it('should allow director to select users', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['personal'])
      
      expect(wrapper.vm.canSelectOtherUsers).toBe(true)
      expect(wrapper.vm.availableUsers.length).toBeGreaterThan(0)
    })

    it('should allow manager to select employees only', async () => {
      wrapper = await setupComponent(mockUsers.manager, mockFetch, ['personal'])
      
      expect(wrapper.vm.canSelectOtherUsers).toBe(true)
      
      const availableUsers = wrapper.vm.availableUsers
      const allEmployees = availableUsers.every(u => u.userRole === 'employee')
      
      expect(allEmployees).toBe(true)
    })

    it('should not allow employee to select others', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      expect(wrapper.vm.canSelectOtherUsers).toBe(false)
      
      await wrapper.find('#reportType').setValue('personal')
      await nextTick()

      const userSelect = wrapper.find('#selectedUser')
      expect(userSelect.exists()).toBe(false)
    })
  })

  describe('Loading States', () => {
    it('should show loading during component initialization', async () => {
      Storage.prototype.getItem.mockReturnValue(JSON.stringify(mockUsers.employee))

      let resolveProfile
      const pendingProfile = new Promise(resolve => {
        resolveProfile = resolve
      })

      mockFetch.mockImplementation((url) => {
        if (url.includes('/api/profiles/employee-001')) {
          return pendingProfile
        }
        return Promise.resolve({ ok: false })
      })

      wrapper = mount(Reports)
      await nextTick()

      expect(wrapper.vm.loading).toBe(true)
      expect(wrapper.find('.loading-container').exists()).toBe(true)

      resolveProfile({ ok: true, json: () => Promise.resolve({ profile: mockUsers.employee }) })
      await flushPromises()

      expect(wrapper.vm.loading).toBe(false)
    })
  })

  describe('Excel Report Generation', () => {
    it('should generate project report Excel with complete data', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Test Project', description: 'Test Description' },
        projectOwner: { fullname: 'Owner Name', email: 'owner@test.com' },
        requestingUser: { fullname: 'Requester Name', role: 'Manager', email: 'requester@test.com' },
        summary: {
          totalTasks: 10,
          completedTasks: 5,
          ongoingTasks: 3,
          overdueTasks: 1,
          underReviewTasks: 1,
          unassignedTasks: 0,
          completedOnTime: 4,
          completedLate: 1,
          completionRate: '50.00',
          tasksByAssignee: { 'John Doe': 5, 'Jane Smith': 3 },
          averageCompletionTimePerMember: { 'John Doe': 3, 'Jane Smith': 5 },
          tasksByStatus: { 'Completed': 5, 'Ongoing': 3 },
          tasksByPriority: { 'High': 4, 'Medium': 6 }
        },
        tasks: [
          {
            title: 'Task 1',
            description: 'Description 1',
            status: 'Completed',
            priority: 'High',
            deadline: '2025-10-20',
            deadlineStatus: 'On Time',
            created_at: '2025-10-01',
            completed_datetime: '2025-10-18',
            owner_profile: { fullname: 'John Doe' }
          }
        ]
      }

      const params = {
        reportType: 'project',
        fromDate: '2025-10-01',
        toDate: '2025-10-29'
      }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn(),
          json_to_sheet: vi.fn(() => ({}))
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.utils.book_new).toHaveBeenCalled()
      expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalled()
      expect(XLSX.utils.book_append_sheet).toHaveBeenCalledTimes(2)
      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle project report with no tasks', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Empty Project', description: 'No tasks' },
        projectOwner: { fullname: 'Owner Name', email: 'owner@test.com' },
        requestingUser: { fullname: 'Requester Name', role: 'Manager', email: 'requester@test.com' },
        summary: {
          totalTasks: 0,
          completedTasks: 0,
          completionRate: '0.00'
        },
        tasks: []
      }

      const params = {
        reportType: 'project',
        fromDate: '2025-10-01',
        toDate: '2025-10-29'
      }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.utils.book_new).toHaveBeenCalled()
      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should generate filename with correct format', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const params = {
        reportType: 'project',
        fromDate: '2025-10-01',
        toDate: '2025-10-29'
      }

      const filename = wrapper.vm.getReportFileName(params, 'xlsx')

      expect(filename).toContain('Project')
      expect(filename).toContain('2025-10-01_to_2025-10-29')
      expect(filename).toContain('.xlsx')
    })

    it('should sort tasks by deadline correctly', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const tasks = [
        { title: 'Task 1', deadline: '2025-10-25' },
        { title: 'Task 2', deadline: '2025-10-20' },
        { title: 'Task 3', deadline: null },
        { title: 'Task 4', deadline: '2025-10-22' }
      ]

      const sorted = wrapper.vm.sortTasksByDeadline(tasks)

      expect(sorted[0].deadline).toBe('2025-10-20')
      expect(sorted[1].deadline).toBe('2025-10-22')
      expect(sorted[2].deadline).toBe('2025-10-25')
      expect(sorted[3].deadline).toBe(null)
    })

    it('should handle tasks with undefined deadline in sorting', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const tasks = [
        { title: 'Task 1', deadline: '2025-10-25' },
        { title: 'Task 2', deadline: undefined },
        { title: 'Task 3', deadline: '2025-10-20' }
      ]

      const sorted = wrapper.vm.sortTasksByDeadline(tasks)

      expect(sorted.length).toBe(3)
      expect(sorted[sorted.length - 1].deadline).toBeFalsy()
    })
  })

  describe('Report Data Formatting', () => {
    it('should handle null completion rate', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Test Project' },
        projectOwner: { fullname: 'Owner' },
        requestingUser: { fullname: 'Requester' },
        summary: {
          totalTasks: 0,
          completedTasks: 0,
          completionRate: null
        },
        tasks: []
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      const callArgs = XLSX.utils.aoa_to_sheet.mock.calls[0][0]
      const completionRateRow = callArgs.find(row => row[0] === 'Completion Rate (%)')
      
      expect(completionRateRow[1]).toBe('0.00')
    })

    it('should include all summary breakdown sections', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Test Project' },
        projectOwner: { fullname: 'Owner' },
        requestingUser: { fullname: 'Requester' },
        summary: {
          totalTasks: 10,
          completedTasks: 5,
          completionRate: '50.00',
          tasksByAssignee: { 'Member 1': 5 },
          averageCompletionTimePerMember: { 'Member 1': 3 },
          tasksByStatus: { 'Completed': 5 },
          tasksByPriority: { 'High': 3 }
        },
        tasks: []
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      const callArgs = XLSX.utils.aoa_to_sheet.mock.calls[0][0]
      const hasTasksByAssignee = callArgs.some(row => row[0] === 'Tasks by Project Member')
      const hasAvgCompletion = callArgs.some(row => row[0] === 'Average Completion Time per Project Member')
      const hasTasksByStatus = callArgs.some(row => row[0] === 'Tasks by Status')
      const hasTasksByPriority = callArgs.some(row => row[0] === 'Tasks by Priority')

      expect(hasTasksByAssignee).toBe(true)
      expect(hasAvgCompletion).toBe(true)
      expect(hasTasksByStatus).toBe(true)
      expect(hasTasksByPriority).toBe(true)
    })

    it('should handle tasks with missing owner profile', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Test Project' },
        projectOwner: { fullname: 'Owner' },
        requestingUser: { fullname: 'Requester' },
        summary: { totalTasks: 1, completedTasks: 0, completionRate: '0.00' },
        tasks: [
          {
            title: 'Task Without Owner',
            description: 'Test',
            status: 'Ongoing',
            priority: 'Medium',
            deadline: '2025-10-20'
          }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle untitled tasks', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['project'])

      const mockData = {
        project: { title: 'Test Project' },
        projectOwner: { fullname: 'Owner' },
        requestingUser: { fullname: 'Requester' },
        summary: { totalTasks: 1, completedTasks: 0, completionRate: '0.00' },
        tasks: [
          {
            title: null,
            description: 'Test',
            status: 'Ongoing'
          }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle completion rate calculations in Excel generation', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 8,
          totalTasks: 10
        },
        tasksByAssignee: [
          { assignee: 'John Doe', count: 5 },
          { assignee: 'Jane Smith', count: 3 }
        ],
        averageCompletionTimePerMember: [
          { member: 'John Doe', avgTime: 24 },
          { member: 'Jane Smith', avgTime: 36 }
        ],
        tasksByStatus: [
          { status: 'Completed', count: 8 },
          { status: 'In Progress', count: 2 }
        ],
        tasksByPriority: [
          { priority: 'High', count: 5 },
          { priority: 'Medium', count: 3 },
          { priority: 'Low', count: 2 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
      expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalled()
    })

    it('should handle zero completion rate in Excel generation', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 0,
          totalTasks: 10
        },
        tasksByAssignee: [],
        averageCompletionTimePerMember: [],
        tasksByStatus: [
          { status: 'Projected', count: 10 }
        ],
        tasksByPriority: [
          { priority: 'High', count: 10 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle 100% completion rate in Excel generation', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 10,
          totalTasks: 10
        },
        tasksByAssignee: [
          { assignee: 'John Doe', count: 10 }
        ],
        averageCompletionTimePerMember: [
          { member: 'John Doe', avgTime: 48 }
        ],
        tasksByStatus: [
          { status: 'Completed', count: 10 }
        ],
        tasksByPriority: [
          { priority: 'High', count: 10 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle empty tasksByAssignee array in Excel generation', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 5,
          totalTasks: 10
        },
        tasksByAssignee: [],
        averageCompletionTimePerMember: [],
        tasksByStatus: [
          { status: 'In Progress', count: 5 }
        ],
        tasksByPriority: [
          { priority: 'Medium', count: 5 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
    })

    it('should handle multiple task status types in Excel generation', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 3,
          totalTasks: 10
        },
        tasksByAssignee: [
          { assignee: 'John Doe', count: 5 },
          { assignee: 'Jane Smith', count: 3 },
          { assignee: 'Bob Johnson', count: 2 }
        ],
        averageCompletionTimePerMember: [
          { member: 'John Doe', avgTime: 24 },
          { member: 'Jane Smith', avgTime: 36 },
          { member: 'Bob Johnson', avgTime: 12 }
        ],
        tasksByStatus: [
          { status: 'Completed', count: 3 },
          { status: 'In Progress', count: 4 },
          { status: 'Under Review', count: 2 },
          { status: 'Projected', count: 1 }
        ],
        tasksByPriority: [
          { priority: 'High', count: 4 },
          { priority: 'Medium', count: 3 },
          { priority: 'Low', count: 3 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
      expect(XLSX.utils.book_append_sheet).toHaveBeenCalled()
    })

    it('should handle task breakdown iterations correctly', async () => {
      const wrapper = mount(Reports)
      await flushPromises()

      const mockData = {
        summary: {
          completedTasks: 15,
          totalTasks: 20
        },
        tasksByAssignee: [
          { assignee: 'User 1', count: 5 },
          { assignee: 'User 2', count: 5 },
          { assignee: 'User 3', count: 5 },
          { assignee: 'User 4', count: 5 }
        ],
        averageCompletionTimePerMember: [
          { member: 'User 1', avgTime: 48 },
          { member: 'User 2', avgTime: 36 },
          { member: 'User 3', avgTime: 24 },
          { member: 'User 4', avgTime: 12 }
        ],
        tasksByStatus: [
          { status: 'Completed', count: 15 },
          { status: 'In Progress', count: 5 }
        ],
        tasksByPriority: [
          { priority: 'Critical', count: 5 },
          { priority: 'High', count: 10 },
          { priority: 'Medium', count: 3 },
          { priority: 'Low', count: 2 }
        ]
      }

      const params = { reportType: 'project', fromDate: '2025-10-01', toDate: '2025-10-29' }

      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn(() => ({})),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      expect(XLSX.writeFile).toHaveBeenCalled()
      expect(XLSX.utils.aoa_to_sheet).toHaveBeenCalled()
    })

    it('should handle downloadExcel error when importing xlsx fails', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      const mockData = {
        project: { project_name: 'Test Project', start_date: '2024-01-01', end_date: '2024-12-31' },
        projectOwner: { name: 'John Doe' },
        requestingUser: { name: 'Jane Smith' },
        summary: { totalTasks: 10, completedTasks: 5, completionRate: '50.00' },
        tasks: []
      }
      
      const params = { reportType: 'project', fromDate: '2024-01-01', toDate: '2024-12-31', includeAll: true }
      
      // Spy on console.error
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      wrapper.vm.downloadExcel(mockData, params)
      await flushPromises()
      
      consoleErrorSpy.mockRestore()
    })

    it('should handle completionRate as null in Excel generation', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      const mockData = {
        project: { project_name: 'Test Project', start_date: '2024-01-01', end_date: '2024-12-31' },
        projectOwner: { name: 'John Doe' },
        requestingUser: { name: 'Jane Smith' },
        summary: { totalTasks: 0, completedTasks: 0, completionRate: null },
        tasks: []
      }
      
      const params = { reportType: 'project', fromDate: '2024-01-01', toDate: '2024-12-31', includeAll: true }
      
      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn((data) => data),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      const callArgs = XLSX.utils.aoa_to_sheet.mock.calls[0][0]
      const completionRow = callArgs.find(row => row[0] === 'Completion Rate (%)')
      
      expect(completionRow[1]).toBe('0.00')
    })

    it('should handle undefined completionRate in Excel generation', async () => {
      wrapper = await setupComponent(mockUsers.director, mockFetch, ['department'])
      
      const mockData = {
        project: { project_name: 'Test Project', start_date: '2024-01-01', end_date: '2024-12-31' },
        projectOwner: { name: 'John Doe' },
        requestingUser: { name: 'Jane Smith' },
        summary: { totalTasks: 0, completedTasks: 0 },
        tasks: []
      }
      
      const params = { reportType: 'project', fromDate: '2024-01-01', toDate: '2024-12-31', includeAll: true }
      
      const XLSX = {
        utils: {
          book_new: vi.fn(() => ({})),
          aoa_to_sheet: vi.fn((data) => data),
          book_append_sheet: vi.fn()
        },
        writeFile: vi.fn()
      }

      wrapper.vm.generateProjectReportExcel(mockData, params, XLSX)

      const callArgs = XLSX.utils.aoa_to_sheet.mock.calls[0][0]
      const completionRow = callArgs.find(row => row[0] === 'Completion Rate (%)')
      
      expect(completionRow[1]).toBe('0.00')
    })

    it('should handle showNotification timeout correctly', async () => {
      wrapper = await setupComponent(mockUsers.employee, mockFetch, ['personal'])
      
      vi.useFakeTimers()
      
      wrapper.vm.showNotification('Test message', 'success')
      
      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.message).toBe('Test message')
      expect(wrapper.vm.notification.type).toBe('success')
      
      vi.advanceTimersByTime(5000)
      await flushPromises()
      
      expect(wrapper.vm.notification.show).toBe(false)
      
      vi.useRealTimers()
    })
  })
})
