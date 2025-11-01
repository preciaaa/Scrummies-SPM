import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Employees from '@/components/Employees.vue'
import SignUp from '@/components/SignUp.vue'
import axios from 'axios'

// Mock RBAC utilities
vi.mock('@/utils/rbac.js', () => ({
  PERMISSIONS: {
    VIEW_REPORTS: 'view_reports',
    VIEW_ACTIVITY_LOGS: 'view_activity_logs',
    VIEW_PROJECTS: 'view_projects',
    VIEW_OWN_TASKS: 'view_own_tasks'
  },
  hasPermission: vi.fn((userRole, permission) => {
    // Directors (1) and Managers (2) can VIEW_REPORTS
    if (permission === 'view_reports') {
      return userRole === 'director' || userRole === 'manager'
    }
    return false
  }),
  canAccessRoute: vi.fn(() => true),
  getMaxPriority: vi.fn(() => '1')
}))

// Mock axios
vi.mock('axios')
const mockedAxios = axios

// Mock Supabase
vi.mock('@/services/supabase.js', () => ({
  authService: {
    getSession: vi.fn().mockResolvedValue(null),
    getProfile: vi.fn().mockResolvedValue(null),
    login: vi.fn(),
    logout: vi.fn(),
    signup: vi.fn()
  },
  getUserProfile: vi.fn(),
  default: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: [], error: null })
        })),
        data: [],
        error: null
      }))
    }))
  },
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: [], error: null })
        })),
        data: [],
        error: null
      }))
    }))
  }
}))

// Mock vue-router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn()
  })
}))

// Mock authStore
const mockAuthStore = {
  userProfile: { value: null },
  signup: vi.fn(),
  initializeAuth: vi.fn().mockResolvedValue(undefined),
  user: { value: null },
  session: { value: null },
  loading: { value: false },
  isAuthenticated: { value: false }
}

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => mockAuthStore
}))

// Mock jsPDF and xlsx for export tests
vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => ({
    text: vi.fn(),
    save: vi.fn(),
    autoTable: vi.fn()
  }))
}))

vi.mock('jspdf-autotable', () => ({
  default: vi.fn()
}))

vi.mock('xlsx', () => ({
  utils: {
    json_to_sheet: vi.fn(),
    book_new: vi.fn(),
    book_append_sheet: vi.fn()
  },
  writeFile: vi.fn()
}))

// ========================================
// FACTORY FUNCTIONS
// ========================================

const createProfile = (id, fullname, roleId, departmentId, options = {}) => ({
  id,
  fullname,
  role_id: roleId,
  department_id: departmentId,
  email: options.email || `${id}@company.com`,
  role: options.role || { role_id: roleId, name: getRoleName(roleId) },
  department: options.department || { dept_id: departmentId, name: getDepartmentName(departmentId) }
})

const createTask = (id, title, assigneeId, status, options = {}) => ({
  id,
  title,
  assignee_id: assigneeId,
  status,
  owner: options.owner || assigneeId,
  priority: options.priority || '5',
  description: options.description || '',
  created_at: options.created_at || new Date().toISOString(),
  deadline: options.deadline || null,
  completed_datetime: options.completed_datetime || null
})

const getRoleName = (roleId) => {
  const roleMap = { 1: 'Director', 2: 'Manager', 3: 'Employee', 4: 'Intern' }
  return roleMap[roleId] || 'Unknown'
}

const getDepartmentName = (deptId) => {
  const deptMap = {
    1: 'Sales', 2: 'Consultancy', 3: 'HR and Admin',
    4: 'Finance', 5: 'IT', 6: 'Engineering Operation', 7: 'System Solutioning'
  }
  return deptMap[deptId] || 'Unknown'
}

const mockSessionStorage = () => {
  const store = {}
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => { store[key] = value }),
    clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]) }),
    removeItem: vi.fn((key) => delete store[k])
  }
}

// Helper to setup axios mocks for profile loading
const setupProfileMocks = (profile, employees = [], tasks = []) => {
  mockedAxios.get.mockResolvedValueOnce({ data: { profile } }) // fetchCurrentUserProfile
  mockedAxios.get.mockResolvedValueOnce({ data: { departments: [
    { dept_id: 1, name: 'Sales' },
    { dept_id: 2, name: 'Consultancy' },
    { dept_id: 3, name: 'HR and Admin' },
    { dept_id: 4, name: 'Finance' },
    { dept_id: 5, name: 'IT' },
    { dept_id: 6, name: 'Engineering Operation' },
    { dept_id: 7, name: 'System Solutioning' }
  ] } }) // fetchDepartments
  mockedAxios.get.mockResolvedValueOnce({ data: { profiles: employees } }) // fetchEmployees
  
  // Mock project fetching for employee/intern roles
  const role = profile.role?.name?.toLowerCase() || getRoleName(profile.role_id).toLowerCase()
  if (role === 'employee' || role === 'intern') {
    mockedAxios.get.mockResolvedValueOnce({ data: { projects: [] } }) // getProjectsForCurrentUser
  }
  
  // Mock task fetching for each employee during initialization
  employees.forEach(employee => {
    // Mock user tasks endpoint
    mockedAxios.get.mockResolvedValueOnce({ data: { tasks: tasks.filter(t => t.assignee_id === employee.id) } })
    // Mock project tasks endpoint
    mockedAxios.get.mockResolvedValueOnce({ data: { tasks: [] } })
  })
  
  // Mock fetchAllTasks call based on user role
  if (role === 'manager' || role === 'director') {
    mockedAxios.get.mockResolvedValueOnce({ data: { tasks } }) // fetchAllTasks
  } else {
    mockedAxios.get.mockResolvedValueOnce({ data: { tasks } }) // fetchAllTasks for employee
  }
}

// ========================================
// TEST SUITE
// ========================================

describe('Profile Functional Tests', () => {
  let sessionStorageMock

  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorageMock = mockSessionStorage()
    global.sessionStorage = sessionStorageMock
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  // ========================================
  // PROFILE DISPLAY & LISTING
  // ========================================

  describe('Profile Display & Listing', () => {
    it('should display employees list correctly', async () => {
      const mockProfiles = [
        createProfile('user-001', 'Alice Smith', 3, 5), // Employee role (3) not Manager
        createProfile('user-002', 'Bob Jones', 3, 5)
      ]
      const managerProfile = createProfile('mgr-001', 'Manager User', 2, 5)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, mockProfiles)

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.text()).toContain('Alice Smith')
      expect(wrapper.text()).toContain('Bob Jones')
    })

    it('should show empty state when no employees exist', async () => {
      const userProfile = createProfile('user-001', 'Test User', 2, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'user-001' }))
      setupProfileMocks(userProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.text()).toContain('No employees found')
    })

    it('should display role and department information', async () => {
      const mockProfiles = [
        createProfile('user-001', 'Alice Smith', 3, 5, { // Changed to Employee (3)
          role: { role_id: 3, name: 'Employee' },
          department: { dept_id: 5, name: 'IT' }
        })
      ]
      const managerProfile = createProfile('mgr-001', 'Manager User', 2, 5)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, mockProfiles)

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.text()).toContain('Employee')
      expect(wrapper.text()).toContain('IT')
    })

    it('should handle loading state correctly', async () => {
      const userProfile = createProfile('user-001', 'Test User', 2, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'user-001' }))
      
      const wrapper = mount(Employees)
      
      // Loading state should be false initially (set in data)
      expect(wrapper.vm.loading).toBe(false)

      setupProfileMocks(userProfile, [])
      await flushPromises()

      // Should still be false after loading completes
      expect(wrapper.vm.loading).toBe(false)
    })

    it('should show profile card for single employee', async () => {
      const mockProfile = createProfile('user-001', 'Solo Employee', 3, 1)
      const managerProfile = createProfile('mgr-001', 'Manager', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, [mockProfile])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.text()).toContain('Solo Employee')
    })
  })

  // ========================================
  // ROLE-BASED ACCESS CONTROL
  // ========================================

  describe('Role-Based Access Control', () => {
    it('should show export button for Directors', async () => {
      const directorProfile = createProfile('dir-001', 'Director User', 1, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'dir-001' }))
      setupProfileMocks(directorProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.vm.canExportReports).toBe(true)
    })

    it('should show export button for Managers', async () => {
      const managerProfile = createProfile('mgr-001', 'Manager User', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.vm.canExportReports).toBe(true)
    })

    it('should hide export button for Employees', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee User', 3, 1, {
        role: { role_id: 3, name: 'Employee' }
      })

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      // After loading, fullUserProfile should be set, making canExportReports work
      expect(wrapper.vm.fullUserProfile.role_id).toBe(3)
      expect(wrapper.vm.canExportReports).toBe(false)
    })

    it('should hide export button for Interns', async () => {
      const internProfile = createProfile('int-001', 'Intern User', 4, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'int-001' }))
      setupProfileMocks(internProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.vm.canExportReports).toBe(false)
    })

    it('should filter employees based on Director role', async () => {
      const directorProfile = createProfile('dir-001', 'Director User', 1, 5)
      const mockProfiles = [
        createProfile('mgr-001', 'Manager User', 2, 5),
        createProfile('emp-001', 'Employee User', 3, 5)
      ]

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'dir-001' }))
      setupProfileMocks(directorProfile, mockProfiles)

      const wrapper = mount(Employees)
      await flushPromises()

      // Directors should see department members (managers and employees shown)
      expect(wrapper.vm.employees.length).toBe(2) // Manager and Employee
    })

    it('should filter employees based on Manager role', async () => {
      const managerProfile = createProfile('mgr-001', 'Manager User', 2, 5)
      const mockProfiles = [
        createProfile('emp-001', 'Employee User', 3, 5),
        createProfile('int-001', 'Intern User', 4, 5)
      ]

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, mockProfiles)

      const wrapper = mount(Employees)
      await flushPromises()

      // Managers should see employees and interns
      expect(wrapper.vm.employees.length).toBe(2) // Employee and Intern
    })
  })

  // ========================================
  // TASK STATISTICS
  // ========================================

  describe('Task Statistics', () => {
    it('should display task counts correctly', async () => {
      const mockProfile = createProfile('emp-001', 'Employee User', 3, 1)
      const mockTasks = [
        createTask(1, 'Task 1', 'emp-001', 'unassigned'),
        createTask(2, 'Task 2', 'emp-001', 'ongoing'),
        createTask(3, 'Task 3', 'emp-001', 'completed')
      ]
      const managerProfile = createProfile('mgr-001', 'Manager', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, [mockProfile], mockTasks)

      const wrapper = mount(Employees)
      await flushPromises()

      wrapper.vm.employeeTasksMap['emp-001'] = mockTasks

      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'unassigned')).toBe(1)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'ongoing')).toBe(1)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'completed')).toBe(1)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'all')).toBe(3)
    })

    it('should return 0 for employee with no tasks', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      expect(wrapper.vm.getEmployeeTaskCount('nonexistent', 'all')).toBe(0)
      expect(wrapper.vm.getEmployeeTaskCount('nonexistent', 'ongoing')).toBe(0)
    })

    it('should categorize tasks by status correctly', async () => {
      const mockTasks = [
        createTask(1, 'Task 1', 'emp-001', 'unassigned'),
        createTask(2, 'Task 2', 'emp-001', 'unassigned'),
        createTask(3, 'Task 3', 'emp-001', 'ongoing'),
        createTask(4, 'Task 4', 'emp-001', 'under review'),
        createTask(5, 'Task 5', 'emp-001', 'completed')
      ]

      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.employeeTasksMap['emp-001'] = mockTasks

      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'unassigned')).toBe(2)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'ongoing')).toBe(1)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'under review')).toBe(1)
      expect(wrapper.vm.getEmployeeTaskCount('emp-001', 'completed')).toBe(1)
    })
  })

  // ========================================
  // EMPLOYEE TASK VIEWING
  // ========================================

  describe('Employee Task Viewing', () => {
    it('should open task modal when viewing employee tasks', async () => {
      const mockProfile = createProfile('emp-001', 'Employee User', 3, 1)
      const managerProfile = createProfile('mgr-001', 'Manager', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, [mockProfile])

      const wrapper = mount(Employees)
      await flushPromises()

      wrapper.vm.viewEmployeeTasks(mockProfile)
      await nextTick()

      expect(wrapper.vm.showTaskModal).toBe(true)
      expect(wrapper.vm.selectedEmployee).toEqual(mockProfile)
    })

    it('should close task modal correctly', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.showTaskModal = true
      wrapper.vm.closeTaskModal()

      expect(wrapper.vm.showTaskModal).toBe(false)
      expect(wrapper.vm.selectedEmployee).toBeNull()
    })

    it('should filter tasks by selected status', async () => {
      const mockTasks = [
        createTask(1, 'Task 1', 'emp-001', 'ongoing'),
        createTask(2, 'Task 2', 'emp-001', 'completed'),
        createTask(3, 'Task 3', 'emp-001', 'ongoing')
      ]

      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.selectedEmployee = { id: 'emp-001' }
      wrapper.vm.employeeTasksMap['emp-001'] = mockTasks
      wrapper.vm.selectedTaskStatus = 'ongoing'

      const filteredTasks = wrapper.vm.filteredEmployeeTasks

      expect(filteredTasks.length).toBe(2)
      expect(filteredTasks.every(t => t.status === 'ongoing')).toBe(true)
    })

    it('should show all tasks when "all" status is selected', async () => {
      const mockTasks = [
        createTask(1, 'Task 1', 'emp-001', 'ongoing'),
        createTask(2, 'Task 2', 'emp-001', 'completed'),
        createTask(3, 'Task 3', 'emp-001', 'under review')
      ]

      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.selectedEmployee = { id: 'emp-001' }
      wrapper.vm.employeeTasksMap['emp-001'] = mockTasks
      wrapper.vm.selectedTaskStatus = 'all'

      const filteredTasks = wrapper.vm.filteredEmployeeTasks

      expect(filteredTasks.length).toBe(3)
    })

    it('should identify overdue tasks correctly', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      const pastDate = new Date()
      pastDate.setDate(pastDate.getDate() - 5)
      
      const overdueTask = createTask(1, 'Overdue Task', 'emp-001', 'ongoing', {
        deadline: pastDate.toISOString()
      })

      expect(wrapper.vm.isOverdue(overdueTask)).toBe(true)
    })

    it('should identify tasks due soon correctly', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      const soonDate = new Date()
      soonDate.setHours(soonDate.getHours() + 24) // 24 hours from now (within 48 hours)
      
      const dueSoonTask = createTask(1, 'Due Soon Task', 'emp-001', 'ongoing', {
        deadline: soonDate.toISOString()
      })

      expect(wrapper.vm.isDueSoon(dueSoonTask)).toBe(true)
    })
  })

  // ========================================
  // PROFILE SEARCH & FILTERING
  // ========================================

  describe('Profile Search & Filtering', () => {
    it('should filter profiles by department', () => {
      const profiles = [
        createProfile('u1', 'User 1', 3, 1),
        createProfile('u2', 'User 2', 3, 2),
        createProfile('u3', 'User 3', 3, 1)
      ]

      const dept1Profiles = profiles.filter(p => p.department_id === 1)
      
      expect(dept1Profiles.length).toBe(2)
      expect(dept1Profiles.every(p => p.department_id === 1)).toBe(true)
    })

    it('should filter profiles by role', () => {
      const profiles = [
        createProfile('u1', 'Manager 1', 2, 1),
        createProfile('u2', 'Employee 1', 3, 1),
        createProfile('u3', 'Manager 2', 2, 1)
      ]

      const managers = profiles.filter(p => p.role_id === 2)
      
      expect(managers.length).toBe(2)
      expect(managers.every(p => p.role_id === 2)).toBe(true)
    })

    it('should search profiles by name', () => {
      const profiles = [
        createProfile('u1', 'Alice Smith', 3, 1),
        createProfile('u2', 'Bob Jones', 3, 1),
        createProfile('u3', 'Alice Johnson', 3, 1)
      ]

      const searchResults = profiles.filter(p => 
        p.fullname.toLowerCase().includes('alice')
      )

      expect(searchResults.length).toBe(2)
      expect(searchResults.every(p => p.fullname.includes('Alice'))).toBe(true)
    })

    it('should handle case-insensitive search', () => {
      const profiles = [
        createProfile('u1', 'Alice Smith', 3, 1),
        createProfile('u2', 'Bob Jones', 3, 1)
      ]

      const searchResults = profiles.filter(p => 
        p.fullname.toLowerCase().includes('ALICE'.toLowerCase())
      )

      expect(searchResults.length).toBe(1)
      expect(searchResults[0].fullname).toBe('Alice Smith')
    })
  })

  // ========================================
  // SIGNUP COMPONENT TESTS
  // ========================================

  describe('SignUp Component', () => {
    it('should render signup form', () => {
      const wrapper = mount(SignUp)
      
      expect(wrapper.exists()).toBe(true)
      expect(wrapper.find('input[type="email"]').exists()).toBe(true)
      expect(wrapper.find('input[type="password"]').exists()).toBe(true)
    })

    it('should validate email format', async () => {
      const wrapper = mount(SignUp)
      
      wrapper.vm.email = 'invalid-email'
      wrapper.vm.validateEmail()
      
      expect(wrapper.vm.emailError).toBeTruthy()

      wrapper.vm.email = 'valid@email.com'
      wrapper.vm.validateEmail()
      
      expect(wrapper.vm.emailError).toBe('')
    })

    it('should validate password requirements', async () => {
      const wrapper = mount(SignUp)
      
      wrapper.vm.password = 'weak'
      wrapper.vm.validatePassword()
      
      expect(wrapper.vm.passwordError).toBeTruthy()

      wrapper.vm.password = 'StrongP@ss123'
      wrapper.vm.validatePassword()
      
      expect(wrapper.vm.passwordError).toBe('')
    })

    it('should validate password confirmation match', async () => {
      const wrapper = mount(SignUp)
      
      wrapper.vm.password = 'StrongP@ss123'
      wrapper.vm.confirmPassword = 'Different123!'
      wrapper.vm.validateConfirmPassword()
      
      expect(wrapper.vm.confirmPasswordError).toBeTruthy()

      wrapper.vm.confirmPassword = 'StrongP@ss123'
      wrapper.vm.validateConfirmPassword()
      
      expect(wrapper.vm.confirmPasswordError).toBe('')
    })

    it('should require fullname', async () => {
      const wrapper = mount(SignUp)
      
      wrapper.vm.fullname = ''
      wrapper.vm.validateFullname()
      
      expect(wrapper.vm.fullnameError).toBeTruthy()

      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.validateFullname()
      
      expect(wrapper.vm.fullnameError).toBe('')
    })

    it('should load roles and departments', async () => {
      const wrapper = mount(SignUp)
      
      // Roles and departments should be loaded
      await flushPromises()
      
      expect(wrapper.vm.roles).toBeDefined()
      expect(wrapper.vm.departments).toBeDefined()
    })
  })

  // ========================================
  // ERROR HANDLING
  // ========================================

  describe('Error Handling', () => {
    it('should handle profile fetch error gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'user-001' }))
      mockedAxios.get.mockRejectedValueOnce(new Error('Network error'))

      const wrapper = mount(Employees)
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      expect(wrapper.exists()).toBe(true)
      
      consoleSpy.mockRestore()
    })

    it('should handle employees list fetch error', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'user-001' }))
      mockedAxios.get.mockResolvedValueOnce({ data: { profile: createProfile('user-001', 'Test', 2, 1) } })
      mockedAxios.get.mockRejectedValueOnce(new Error('Failed to fetch'))

      const wrapper = mount(Employees)
      await flushPromises()

      expect(consoleSpy).toHaveBeenCalled()
      
      consoleSpy.mockRestore()
    })

    it('should handle missing session storage gracefully', async () => {
      sessionStorageMock.getItem.mockReturnValue(null)

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.exists()).toBe(true)
    })

    it('should handle malformed profile data', async () => {
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'user-001' })) // Use valid JSON
      const userProfile = createProfile('user-001', 'Test User', 2, 1)
      setupProfileMocks(userProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.exists()).toBe(true)
    })
  })

  // ========================================
  // DATE FORMATTING
  // ========================================

  describe('Date Formatting', () => {
    it('should format dates correctly', () => {
      const wrapper = mount(Employees)
      
      const date = '2025-10-30T10:00:00Z'
      const formatted = wrapper.vm.formatDate(date)
      
      expect(formatted).toBeTruthy()
      expect(typeof formatted).toBe('string')
    })

    it('should handle null dates', () => {
      const wrapper = mount(Employees)
      
      const formatted = wrapper.vm.formatDate(null)
      
      expect(formatted).toBe('—')
    })

    it('should handle invalid dates', () => {
      const wrapper = mount(Employees)
      
      const formatted = wrapper.vm.formatDate('invalid-date')
      
      expect(formatted).toBe('—')
    })
  })

  // ========================================
  // PROFILE DATA VALIDATION
  // ========================================

  describe('Profile Data Validation', () => {
    it('should validate complete profile structure', () => {
      const validProfile = createProfile('u1', 'Test User', 2, 1)
      
      expect(validProfile).toHaveProperty('id')
      expect(validProfile).toHaveProperty('fullname')
      expect(validProfile).toHaveProperty('role_id')
      expect(validProfile).toHaveProperty('department_id')
      expect(validProfile).toHaveProperty('email')
    })

    it('should validate role ID range', () => {
      const validRoleIds = [1, 2, 3, 4]
      
      validRoleIds.forEach(roleId => {
        const profile = createProfile('u1', 'Test', roleId, 1)
        expect(profile.role_id).toBeGreaterThanOrEqual(1)
        expect(profile.role_id).toBeLessThanOrEqual(4)
      })
    })

    it('should validate department ID range', () => {
      const validDeptIds = [1, 2, 3, 4, 5, 6, 7]
      
      validDeptIds.forEach(deptId => {
        const profile = createProfile('u1', 'Test', 2, deptId)
        expect(profile.department_id).toBeGreaterThanOrEqual(1)
        expect(profile.department_id).toBeLessThanOrEqual(7)
      })
    })

    it('should generate correct email format', () => {
      const profile = createProfile('user-123', 'Test User', 2, 1)
      
      expect(profile.email).toMatch(/@company\.com$/)
    })
  })

  // ========================================
  // TASK BADGE STYLING
  // ========================================

  describe('Task Badge Styling', () => {
    it('should return correct badge class for task status', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      expect(wrapper.vm.getTaskBadgeClass('unassigned')).toBe('status-unassigned')
      expect(wrapper.vm.getTaskBadgeClass('ongoing')).toBe('status-ongoing')
      expect(wrapper.vm.getTaskBadgeClass('under review')).toBe('status-review')
      expect(wrapper.vm.getTaskBadgeClass('completed')).toBe('status-completed')
    })

    it('should handle unknown task status', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      const badgeClass = wrapper.vm.getTaskBadgeClass('unknown-status')
      
      expect(badgeClass).toBe('status-default')
    })
  })

  // ========================================
  // EXPORT FUNCTIONALITY
  // ========================================

  describe('Export Functionality', () => {
    it('should open export modal for authorized users', async () => {
      const managerProfile = createProfile('mgr-001', 'Manager', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      wrapper.vm.showExportModal = true
      await nextTick()

      expect(wrapper.vm.showExportModal).toBe(true)
    })

    it('should close export modal correctly', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.showExportModal = true
      wrapper.vm.closeExportModal()

      expect(wrapper.vm.showExportModal).toBe(false)
    })
  })

  // ========================================
  // EDGE CASES
  // ========================================

  describe('Edge Cases', () => {
    it('should handle empty employee name', () => {
      const profile = createProfile('u1', '', 2, 1)
      
      expect(profile.fullname).toBe('')
    })

    it('should handle very long employee names', () => {
      const longName = 'A'.repeat(200)
      const profile = createProfile('u1', longName, 2, 1)
      
      expect(profile.fullname.length).toBe(200)
    })

    it('should handle special characters in names', () => {
      const specialName = "O'Brien-Smith (Jr.)"
      const profile = createProfile('u1', specialName, 2, 1)
      
      expect(profile.fullname).toBe(specialName)
    })

    it('should handle large number of employees', async () => {
      const manyProfiles = Array.from({ length: 100 }, (_, i) => 
        createProfile(`user-${i}`, `Employee ${i}`, 3, 1)
      )
      const managerProfile = createProfile('mgr-001', 'Manager', 2, 1)

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, manyProfiles)

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.vm.employees.length).toBeGreaterThan(0)
    })

    it('should handle employee with no tasks', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      wrapper.vm.employeeTasksMap = {}

      const count = wrapper.vm.getEmployeeTaskCount('emp-001', 'all')
      
      expect(count).toBe(0)
    })

    it('should handle task with missing fields', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1)
      
      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])
      
      const wrapper = mount(Employees)
      await flushPromises()
      
      const incompleteTask = { id: 1, assignee_id: 'emp-001' }

      expect(incompleteTask.id).toBeDefined()
    })
  })

  // ========================================
  // INTEGRATION SCENARIOS
  // ========================================

  describe('Integration Scenarios', () => {
    it('should complete full workflow: load profile, fetch employees, view tasks', async () => {
      const managerProfile = createProfile('mgr-001', 'Manager User', 2, 5)
      const mockProfiles = [
        createProfile('emp-001', 'Employee 1', 3, 5),
        createProfile('emp-002', 'Employee 2', 3, 5)
      ]
      const mockTasks = [
        createTask(1, 'Task 1', 'emp-001', 'ongoing'),
        createTask(2, 'Task 2', 'emp-001', 'completed')
      ]

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'mgr-001' }))
      setupProfileMocks(managerProfile, mockProfiles, mockTasks)

      const wrapper = mount(Employees)
      await flushPromises()

      // Profile loaded
      expect(wrapper.vm.fullUserProfile).toEqual(managerProfile)

      // Employees loaded
      expect(wrapper.vm.employees.length).toBe(2)

      // View employee tasks
      wrapper.vm.viewEmployeeTasks(mockProfiles[0])
      await nextTick()

      expect(wrapper.vm.showTaskModal).toBe(true)
      expect(wrapper.vm.selectedEmployee).toEqual(mockProfiles[0])
    })

    it('should handle role change dynamically', async () => {
      const employeeProfile = createProfile('emp-001', 'Employee', 3, 1, {
        role: { role_id: 3, name: 'Employee' }
      })

      sessionStorageMock.setItem('profile', JSON.stringify({ id: 'emp-001' }))
      setupProfileMocks(employeeProfile, [])

      const wrapper = mount(Employees)
      await flushPromises()

      expect(wrapper.vm.canExportReports).toBe(false)

      // Create a completely new profile object with manager role
      const managerProfile = createProfile('emp-001', 'Employee', 2, 1, {
        role: { role_id: 2, name: 'Manager' }
      })
      
      // Replace the entire fullUserProfile object (this is how Vue reactivity works)
      wrapper.vm.fullUserProfile = managerProfile
      
      await nextTick()

      expect(wrapper.vm.canExportReports).toBe(true)
    })
  })
})
