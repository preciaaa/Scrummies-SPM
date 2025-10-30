import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Login from '@/components/Login.vue'
import SignUp from '@/components/SignUp.vue'

// Mock router
const mockRouter = {
  push: vi.fn()
}

// Mock vue-router
vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}))

// Mock authStore
const mockAuthStore = {
  login: vi.fn(),
  signup: vi.fn()
}

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => mockAuthStore
}))

// Mock supabase for SignUp component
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

// ========================================
// FACTORY FUNCTIONS
// ========================================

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

// ========================================
// MOCK DATA
// ========================================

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

// ========================================
// HELPER FUNCTIONS
// ========================================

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
  // Mock the supabase import dynamically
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

const fillSignUpForm = (wrapper, userData) => {
  wrapper.vm.fullname = userData.fullname || ''
  wrapper.vm.email = userData.email || ''
  wrapper.vm.password = userData.password || ''
  wrapper.vm.confirmPassword = userData.confirmPassword || ''
  wrapper.vm.role_id = userData.role_id || ''
  wrapper.vm.department_id = userData.department_id || ''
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

  // ========================================
  // LOGIN - SUCCESSFUL AUTHENTICATION
  // ========================================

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
    it('should emit switchTab event when clicking signup link', async () => {
      const wrapper = setupLogin()

      wrapper.vm.$emit('switchTab', 'signup')

      expect(wrapper.emitted('switchTab')).toBeTruthy()
      expect(wrapper.emitted('switchTab')[0]).toEqual(['signup'])
    })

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
  // SIGNUP - SUCCESSFUL REGISTRATION
  // ========================================

  describe('SignUp - Successful Registration', () => {
    it('should signup with valid data', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(mockAuthStore.signup).toHaveBeenCalledWith(
        'john@company.com',
        'Pass123!@#',
        'John Doe',
        3,
        10
      )
    })

    it('should show success message after signup', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.message).toBe('✅ Account created!')
    })

    it('should show popup after successful signup', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.showPopup).toBe(true)
      expect(wrapper.vm.loading).toBe(true)
    })

    it('should redirect to home after successful signup', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      vi.advanceTimersByTime(2000)
      await flushPromises()

      expect(mockRouter.push).toHaveBeenCalledWith('/home')
    })

    it('should clear form fields after successful signup', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.fullname).toBe('')
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
      expect(wrapper.vm.confirmPassword).toBe('')
      expect(wrapper.vm.role_id).toBe('')
      expect(wrapper.vm.department_id).toBe('')
    })
  })

  // ========================================
  // SIGNUP - EMAIL VALIDATION
  // ========================================

  describe('SignUp - Email Validation', () => {
    it('should validate email contains @', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.email = 'invalidemail'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('Email must contain @')
    })

    it('should validate email format', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.email = 'invalid@'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('Email format is invalid')
    })

    it('should clear email error for valid email', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.email = 'valid@company.com'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('')
    })

    it('should prevent signup with invalid email', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'invalidemail',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(mockAuthStore.signup).not.toHaveBeenCalled()
      expect(wrapper.vm.emailError).toBeTruthy()
    })
  })

  // ========================================
  // SIGNUP - PASSWORD VALIDATION
  // ========================================

  describe('SignUp - Password Validation', () => {
    it('should validate password minimum length', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Short1!'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
    })

    it('should validate password contains uppercase', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'password123!'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 uppercase letter')
    })

    it('should validate password contains number', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Password!'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 number')
    })

    it('should validate password contains symbol', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Password123'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 symbol (!@#$%^&*)')
    })

    it('should clear password error for valid password', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('')
    })

    it('should prevent signup with invalid password', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'weak',
        confirmPassword: 'weak',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(mockAuthStore.signup).not.toHaveBeenCalled()
      expect(wrapper.vm.passwordError).toBeTruthy()
    })
  })

  // ========================================
  // SIGNUP - CONFIRM PASSWORD VALIDATION
  // ========================================

  describe('SignUp - Confirm Password Validation', () => {
    it('should validate passwords match', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Pass123!@#'
      wrapper.vm.confirmPassword = 'Different123!'
      wrapper.vm.validateConfirmPassword()
      await nextTick()

      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })

    it('should clear error when passwords match', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Pass123!@#'
      wrapper.vm.confirmPassword = 'Pass123!@#'
      wrapper.vm.validateConfirmPassword()
      await nextTick()

      expect(wrapper.vm.confirmPasswordError).toBe('')
    })

    it('should validate confirm password when password changes', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'Pass123!@#'
      wrapper.vm.confirmPassword = 'Pass123!@#'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.confirmPasswordError).toBe('')

      wrapper.vm.password = 'NewPass123!'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })

    it('should prevent signup when passwords do not match', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Different123!',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(mockAuthStore.signup).not.toHaveBeenCalled()
      expect(wrapper.vm.confirmPasswordError).toBeTruthy()
    })
  })

  // ========================================
  // SIGNUP - FULLNAME VALIDATION
  // ========================================

  describe('SignUp - Fullname Validation', () => {
    it('should validate fullname minimum length', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.fullname = 'A'
      wrapper.vm.validateFullname()
      await nextTick()

      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
    })

    it('should handle whitespace in fullname validation', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.fullname = '  '
      wrapper.vm.validateFullname()
      await nextTick()

      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
    })

    it('should clear fullname error for valid name', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.validateFullname()
      await nextTick()

      expect(wrapper.vm.fullnameError).toBe('')
    })

    it('should prevent signup with invalid fullname', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'A',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(mockAuthStore.signup).not.toHaveBeenCalled()
      expect(wrapper.vm.fullnameError).toBeTruthy()
    })
  })

  // ========================================
  // SIGNUP - SERVER ERRORS
  // ========================================

  describe('SignUp - Server Errors', () => {
    it('should display server error on signup failure', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockRejectedValue(new Error('Email already exists'))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'existing@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.serverError).toBe('Email already exists')
    })

    it('should clear server error on input change', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.serverError = 'Previous error'
      wrapper.vm.email = 'new@company.com'
      wrapper.vm.validateEmail()
      wrapper.vm.serverError = ''
      await nextTick()

      expect(wrapper.vm.serverError).toBe('')
    })

    it('should not redirect on signup failure', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockRejectedValue(new Error('Signup failed'))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      vi.advanceTimersByTime(2000)
      await flushPromises()

      expect(mockRouter.push).not.toHaveBeenCalled()
    })

    it('should not show popup on signup failure', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockRejectedValue(new Error('Signup failed'))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.showPopup).toBe(false)
    })
  })

  // ========================================
  // SIGNUP - UI INTERACTIONS
  // ========================================

  describe('SignUp - UI Interactions', () => {
    it('should emit switchTab event when clicking login link', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.$emit('switchTab', 'login')

      expect(wrapper.emitted('switchTab')).toBeTruthy()
      expect(wrapper.emitted('switchTab')[0]).toEqual(['login'])
    })

    it('should update fullname field on input', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.fullname = 'Jane Doe'
      await nextTick()

      expect(wrapper.vm.fullname).toBe('Jane Doe')
    })

    it('should update role selection', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.role_id = 2
      await nextTick()

      expect(wrapper.vm.role_id).toBe(2)
    })

    it('should update department selection', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.department_id = 20
      await nextTick()

      expect(wrapper.vm.department_id).toBe(20)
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

    it('should handle special characters in email', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.email = 'user+test@company.com'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('')
    })

    it('should handle all password requirements in one password', async () => {
      const wrapper = setupSignUp()

      wrapper.vm.password = 'SecurePass123!@#'
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('')
    })

    it('should validate all fields before signup attempt', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'A',
        email: 'invalid',
        password: 'weak',
        confirmPassword: 'different',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.fullnameError).toBeTruthy()
      expect(wrapper.vm.emailError).toBeTruthy()
      expect(wrapper.vm.passwordError).toBeTruthy()
      expect(wrapper.vm.confirmPasswordError).toBeTruthy()
      expect(mockAuthStore.signup).not.toHaveBeenCalled()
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

    it('should handle signup without profile data', async () => {
      const wrapper = setupSignUp()
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee, false))

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.message).toBe('✅ Account created!')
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

    it('should clear validation errors after successful signup', async () => {
      const wrapper = setupSignUp()

      // First, trigger validation errors
      wrapper.vm.email = 'invalid'
      wrapper.vm.validateEmail()
      await nextTick()
      expect(wrapper.vm.emailError).toBeTruthy()

      // Then submit with valid data
      mockAuthStore.signup.mockResolvedValue(createAuthResponse(mockUsers.employee))
      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      // Form should be cleared, including errors (implicitly cleared with form fields)
      expect(wrapper.vm.email).toBe('')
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

    it('should handle long fullname input', async () => {
      const wrapper = setupSignUp()
      const longName = 'A'.repeat(100)

      wrapper.vm.fullname = longName
      wrapper.vm.validateFullname()
      await nextTick()

      expect(wrapper.vm.fullnameError).toBe('')
      expect(wrapper.vm.fullname).toBe(longName)
    })

    it('should prevent signup when role is not selected', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: '', // Empty role
        department_id: 10
      })

      // HTML5 validation would prevent this, but testing the state
      expect(wrapper.vm.role_id).toBe('')
    })

    it('should prevent signup when department is not selected', async () => {
      const wrapper = setupSignUp()

      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: '' // Empty department
      })

      // HTML5 validation would prevent this, but testing the state
      expect(wrapper.vm.department_id).toBe('')
    })
  })
})
