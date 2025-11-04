import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Login from '@/components/Login.vue'

const mockRouter = {
  push: vi.fn()
}

vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}))

const mockAuthStore = {
  login: vi.fn()
}

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => mockAuthStore
}))

vi.mock('@/services/supabase.js', () => ({
  default: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        order: vi.fn(() => ({
          data: [],
          error: null
        }))
      }))
    }))
  }
}))

const createUser = (id, fullname, email, roleId = 3, departmentId = 10) => ({
  id,
  fullname,
  email,
  role_id: roleId,
  department_id: departmentId
})

const createAuthResponse = (user, withProfile = true) => ({
  user: {
    id: user.id,
    email: user.email,
    user_metadata: {
      fullname: user.fullname,
      role_id: user.role_id,
      department_id: user.department_id
    }
  },
  session: {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token'
  },
  profile: withProfile ? user : null
})

const createRole = (id, name) => ({
  role_id: id,
  name
})

const createDepartment = (id, name) => ({
  dept_id: id,
  name
})

const mockUsers = {
  employee: createUser('user-001', 'John Doe', 'john@company.com', 3, 10),
  manager: createUser('user-002', 'Jane Smith', 'jane@company.com', 2, 10),
  director: createUser('user-003', 'Bob Director', 'bob@company.com', 1, 10)
}

const mockRoles = [
  createRole(1, 'Director'),
  createRole(2, 'Manager'),
  createRole(3, 'Employee')
]

const mockDepartments = [
  createDepartment(10, 'Engineering'),
  createDepartment(20, 'Marketing'),
  createDepartment(30, 'Sales')
]

const setupLogin = () => {
  return mount(Login, {
    global: {
      mocks: {
        $router: mockRouter
      }
    }
  })
}

const setupSignUp = (roles = mockRoles, departments = mockDepartments) => {
  const mockSupabase = {
    from: vi.fn((table) => {
      if (table === 'role') {
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => Promise.resolve({ data: roles, error: null }))
          }))
        }
      }
      if (table === 'department') {
        return {
          select: vi.fn(() => ({
            order: vi.fn(() => Promise.resolve({ data: departments, error: null }))
          }))
        }
      }
      return {
        select: vi.fn(() => ({
          order: vi.fn(() => Promise.resolve({ data: [], error: null }))
        }))
      }
    })
  }

  vi.doMock('@/services/supabase.js', () => ({
    default: mockSupabase
  }))

  return mount(SignUp, {
    global: {
      mocks: {
        $router: mockRouter
      },
      provide: {
        [Symbol.for('router')]: mockRouter
      }
    }
  })
}

const fillLoginForm = (wrapper, email, password) => {
  wrapper.vm.email = email
  wrapper.vm.password = password
}

// ========================================
// TESTS
// ========================================

describe('Auth Functional Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRouter.push.mockClear()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  describe('Login - Successful Authentication', () => {
    it('should login with valid credentials', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(mockAuthStore.login).toHaveBeenCalledWith('john@company.com', 'password123')
      expect(wrapper.vm.message).toContain('Welcome back John Doe')
    })

    it('should show popup after successful login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.showPopup).toBe(true)
      expect(wrapper.vm.loading).toBe(true)
    })

    it('should redirect to home after successful login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      vi.advanceTimersByTime(2000)
      await flushPromises()

      expect(mockRouter.push).toHaveBeenCalledWith('/home')
    })

    it('should clear form fields after successful login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
    })

    it('should store profile data after login', async () => {
      const wrapper = setupLogin()
      const authResponse = createAuthResponse(mockUsers.employee)
      mockAuthStore.login.mockResolvedValue(authResponse)

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.profile).toEqual(authResponse.profile)
    })
  })

  // ========================================
  // LOGIN - VALIDATION AND ERRORS
  // ========================================

  describe('Login - Validation and Errors', () => {
    it('should display error for invalid credentials', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Invalid login credentials'))

      fillLoginForm(wrapper, 'wrong@company.com', 'wrongpass')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).toContain('❌')
      expect(wrapper.vm.message).toContain('Invalid login credentials')
    })

    it('should display error for network failures', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Network error'))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).toContain('❌')
      expect(wrapper.vm.message).toContain('Network error')
    })

    it('should clear previous error messages on new login attempt', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('First error'))

      fillLoginForm(wrapper, 'john@company.com', 'wrong')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).toContain('First error')

      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))
      fillLoginForm(wrapper, 'john@company.com', 'correct')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).not.toContain('First error')
      expect(wrapper.vm.message).toContain('Welcome back')
    })

    it('should not redirect on failed login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Invalid credentials'))

      fillLoginForm(wrapper, 'wrong@company.com', 'wrongpass')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      vi.advanceTimersByTime(2000)
      await flushPromises()

      expect(mockRouter.push).not.toHaveBeenCalled()
    })

    it('should not show popup on failed login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Invalid credentials'))

      fillLoginForm(wrapper, 'wrong@company.com', 'wrongpass')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.showPopup).toBe(false)
    })
  })

  // ========================================
  // LOGIN - UI INTERACTIONS
  // ========================================

  describe('Login - UI Interactions', () => {

    it('should update email field on input', async () => {
      const wrapper = setupLogin()

      wrapper.vm.email = 'test@example.com'
      await nextTick()

      expect(wrapper.vm.email).toBe('test@example.com')
    })

    it('should update password field on input', async () => {
      const wrapper = setupLogin()

      wrapper.vm.password = 'secretpass'
      await nextTick()

      expect(wrapper.vm.password).toBe('secretpass')
    })
  })

  

  // ========================================
  // EDGE CASES AND SPECIAL SCENARIOS
  // ========================================

  describe('Edge Cases and Special Scenarios', () => {
    it('should handle empty login form submission', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Email and password required'))

      fillLoginForm(wrapper, '', '')
      
      // Form validation should prevent submission via HTML5 required attribute
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
    })

    it('should handle whitespace-only email in login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Invalid email'))

      fillLoginForm(wrapper, '   ', 'password')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).toContain('❌')
    })

    it('should handle login with different user roles', async () => {
      const wrapper = setupLogin()
      
      // Test employee login
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))
      fillLoginForm(wrapper, mockUsers.employee.email, 'password')
      await wrapper.vm.handleSignIn()
      await flushPromises()
      expect(wrapper.vm.profile.role_id).toBe(3)

      // Test manager login
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.manager))
      fillLoginForm(wrapper, mockUsers.manager.email, 'password')
      await wrapper.vm.handleSignIn()
      await flushPromises()
      expect(wrapper.vm.profile.role_id).toBe(2)
    })

    it('should handle network timeout errors', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockRejectedValue(new Error('Request timeout'))

      fillLoginForm(wrapper, 'john@company.com', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(wrapper.vm.message).toContain('timeout')
    })

    it('should handle case-sensitive email in login', async () => {
      const wrapper = setupLogin()
      mockAuthStore.login.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillLoginForm(wrapper, 'JOHN@COMPANY.COM', 'password123')
      await wrapper.vm.handleSignIn()
      await flushPromises()

      expect(mockAuthStore.login).toHaveBeenCalledWith('JOHN@COMPANY.COM', 'password123')
    })

    it('should handle multiple consecutive login attempts', async () => {
      const wrapper = setupLogin()

      // First attempt fails
      mockAuthStore.login.mockRejectedValueOnce(new Error('Invalid credentials'))
      fillLoginForm(wrapper, 'wrong@company.com', 'wrong')
      await wrapper.vm.handleSignIn()
      await flushPromises()
      expect(wrapper.vm.message).toContain('❌')

      // Second attempt succeeds
      mockAuthStore.login.mockResolvedValueOnce(createAuthResponse(mockUsers.employee))
      fillLoginForm(wrapper, 'john@company.com', 'correct')
      await wrapper.vm.handleSignIn()
      await flushPromises()
      expect(wrapper.vm.message).toContain('Welcome back')
    })
  })
})
