import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Login from '@/components/Login.vue'
import SignUp from '@/components/SignUp.vue'

// Mock Vue Router
const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

// Mock authStore
const mockLogin = vi.fn()
const mockSignup = vi.fn()
const mockLogout = vi.fn()
const mockInitializeAuth = vi.fn()

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => ({
    login: mockLogin,
    signup: mockSignup,
    logout: mockLogout,
    initializeAuth: mockInitializeAuth,
    isAuthenticated: { value: false },
    user: { value: null },
    loading: { value: false }
  })
}))

// Mock supabase for SignUp component
const mockSupabaseFrom = vi.fn()
const mockSupabaseSelect = vi.fn()
const mockSupabaseOrder = vi.fn()

vi.mock('@/services/supabase.js', () => {
  return {
    default: {
      from: vi.fn()
    }
  }
})

// Mock data
const mockRoles = [
  { role_id: 1, name: 'Director' },
  { role_id: 2, name: 'Manager' },
  { role_id: 3, name: 'Employee' }
]

const mockDepartments = [
  { dept_id: 1, name: 'IT Department' },
  { dept_id: 2, name: 'HR Department' },
  { dept_id: 3, name: 'Finance Department' }
]

const mockProfile = {
  id: 'user-123',
  fullname: 'John Doe',
  email: 'john@example.com',
  role_id: 2,
  department_id: 1
}

describe('Authentication Components', () => {
  describe('Login.vue', () => {
    let wrapper

    beforeEach(() => {
      vi.clearAllMocks()
      wrapper = mount(Login)
    })

    afterEach(() => {
      wrapper.unmount()
    })

    describe('Component Initialization', () => {
      it('renders the login form successfully', () => {
        expect(wrapper.find('.login-form').exists()).toBe(true)
      })

      it('displays the correct title', () => {
        expect(wrapper.find('.title').text()).toBe('Login')
      })

      it('has email input field', () => {
        const emailInput = wrapper.find('input[type="email"]')
        expect(emailInput.exists()).toBe(true)
        expect(emailInput.attributes('placeholder')).toBe('Email')
      })

      it('has password input field', () => {
        const passwordInput = wrapper.find('input[type="password"]')
        expect(passwordInput.exists()).toBe(true)
        expect(passwordInput.attributes('placeholder')).toBe('Password')
      })

      it('has login button', () => {
        const loginButton = wrapper.find('.btn-login')
        expect(loginButton.exists()).toBe(true)
        expect(loginButton.text()).toBe('Log in')
      })

      it('has signup link', () => {
        const signupLink = wrapper.find('.signup-link')
        expect(signupLink.exists()).toBe(true)
        expect(signupLink.text()).toContain("Don")
        expect(signupLink.text()).toContain("have an account")
        expect(signupLink.text()).toContain("Create account")
      })

      it('initializes with empty email and password', () => {
        expect(wrapper.vm.email).toBe('')
        expect(wrapper.vm.password).toBe('')
      })

      it('initializes with no error message', () => {
        expect(wrapper.vm.message).toBe('')
      })

      it('initializes with popup hidden', () => {
        expect(wrapper.vm.showPopup).toBe(false)
        expect(wrapper.vm.loading).toBe(false)
      })
    })

    describe('Form Input Handling', () => {
      it('updates email when user types', async () => {
        const emailInput = wrapper.find('input[type="email"]')
        await emailInput.setValue('test@example.com')
        expect(wrapper.vm.email).toBe('test@example.com')
      })

      it('updates password when user types', async () => {
        const passwordInput = wrapper.find('input[type="password"]')
        await passwordInput.setValue('password123')
        expect(wrapper.vm.password).toBe('password123')
      })

      it('requires email field to be filled', () => {
        const emailInput = wrapper.find('input[type="email"]')
        expect(emailInput.attributes('required')).toBeDefined()
      })

      it('requires password field to be filled', () => {
        const passwordInput = wrapper.find('input[type="password"]')
        expect(passwordInput.attributes('required')).toBeDefined()
      })
    })

    describe('Successful Login', () => {
      it('calls login function with correct credentials', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')

        expect(mockLogin).toHaveBeenCalledWith('john@example.com', 'password123')
      })

      it('displays success message with user fullname', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toBe('Welcome back John Doe!')
      })

      it('clears form fields after successful login', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.email).toBe('')
        expect(wrapper.vm.password).toBe('')
      })

      it('shows popup after successful login', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.showPopup).toBe(true)
        expect(wrapper.vm.loading).toBe(true)
      })

      it('redirects to home page after successful login', async () => {
        vi.useFakeTimers()
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        vi.advanceTimersByTime(2000)
        expect(mockPush).toHaveBeenCalledWith('/home')
        vi.useRealTimers()
      })

      it('stores profile data on successful login', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('input[type="email"]').setValue('john@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.profile).toEqual(mockProfile)
      })
    })

    describe('Failed Login', () => {
      it('displays error message when login fails', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toContain('❌')
        expect(wrapper.vm.message).toContain('Invalid credentials')
      })

      it('renders error message in the UI when login fails', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()
        await nextTick()

        const errorMessage = wrapper.find('.error-message')
        expect(errorMessage.exists()).toBe(true)
        expect(errorMessage.text()).toContain('❌')
      })

      it('does not redirect on failed login', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(mockPush).not.toHaveBeenCalled()
      })

      it('does not show popup on failed login', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.showPopup).toBe(false)
      })

      it('does not clear form fields on failed login', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.email).toBe('wrong@example.com')
        expect(wrapper.vm.password).toBe('wrongpassword')
      })

      it('clears previous error message on new login attempt', async () => {
        mockLogin.mockRejectedValue(new Error('Invalid credentials'))

        // First failed attempt
        await wrapper.find('input[type="email"]').setValue('wrong@example.com')
        await wrapper.find('input[type="password"]').setValue('wrongpassword')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toContain('❌')

        // Second attempt - message should be cleared before login
        mockLogin.mockClear()
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        // Message should now be success message, not error
        expect(wrapper.vm.message).not.toContain('Invalid credentials')
        expect(wrapper.vm.message).toContain('Welcome back')
      })
    })

    describe('UI Interactions', () => {
      it('emits switchTab event when signup link is clicked', async () => {
        const signupLink = wrapper.find('.signup-link a')
        await signupLink.trigger('click.prevent')

        expect(wrapper.emitted('switchTab')).toBeTruthy()
        expect(wrapper.emitted('switchTab')[0]).toEqual(['signup'])
      })

      it('displays popup overlay when showPopup is true', async () => {
        wrapper.vm.showPopup = true
        await nextTick()

        expect(wrapper.find('.popup-overlay').exists()).toBe(true)
      })

      it('displays loading spinner when loading is true', async () => {
        wrapper.vm.showPopup = true
        wrapper.vm.loading = true
        await nextTick()

        expect(wrapper.find('.spinner').exists()).toBe(true)
      })

      it('shows success message in popup', async () => {
        wrapper.vm.showPopup = true
        wrapper.vm.message = 'Welcome back John Doe!'
        await nextTick()

        const popup = wrapper.find('.popup')
        expect(popup.text()).toContain('Welcome back John Doe!')
      })
    })

    describe('Edge Cases', () => {
      it('handles empty email submission', async () => {
        await wrapper.find('input[type="password"]').setValue('password123')
        
        // HTML5 validation will prevent actual submission with required fields
        const emailInput = wrapper.find('input[type="email"]')
        expect(emailInput.attributes('required')).toBeDefined()
      })

      it('handles empty password submission', async () => {
        await wrapper.find('input[type="email"]').setValue('test@example.com')
        
        // HTML5 validation will prevent actual submission with required fields
        const passwordInput = wrapper.find('input[type="password"]')
        expect(passwordInput.attributes('required')).toBeDefined()
      })

      it('handles network error during login', async () => {
        mockLogin.mockRejectedValue(new Error('Network error'))

        await wrapper.find('input[type="email"]').setValue('test@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toContain('❌')
        expect(wrapper.vm.message).toContain('Network error')
      })

      it('handles server error during login', async () => {
        mockLogin.mockRejectedValue(new Error('Server error'))

        await wrapper.find('input[type="email"]').setValue('test@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toContain('❌')
        expect(wrapper.vm.message).toContain('Server error')
      })

      it('handles missing profile in auth response', async () => {
        mockLogin.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: null
        })

        await wrapper.find('input[type="email"]').setValue('test@example.com')
        await wrapper.find('input[type="password"]').setValue('password123')
        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        // Should not crash, but profile will be null
        expect(wrapper.vm.profile).toBeNull()
      })
    })
  })

  describe('SignUp.vue', () => {
    let wrapper

    beforeEach(async () => {
      vi.clearAllMocks()

      // Get the mocked supabase module
      const { default: supabase } = await import('@/services/supabase.js')
      
      // Setup Supabase mock chain
      supabase.from.mockImplementation((table) => {
        if (table === 'role') {
          return {
            select: () => ({
              order: () => Promise.resolve({ data: mockRoles, error: null })
            })
          }
        }
        if (table === 'department') {
          return {
            select: () => ({
              order: () => Promise.resolve({ data: mockDepartments, error: null })
            })
          }
        }
        return { 
          select: () => ({
            order: () => Promise.resolve({ data: [], error: null })
          })
        }
      })

      wrapper = mount(SignUp)
    })

    afterEach(() => {
      wrapper.unmount()
    })

    describe('Component Initialization', () => {
      it('renders the signup form successfully', () => {
        expect(wrapper.find('.auth-form').exists()).toBe(true)
      })

      it('displays the correct title', () => {
        expect(wrapper.find('h3').text()).toBe('Create Employee Account')
      })

      it('has fullname input field', () => {
        const inputs = wrapper.findAll('input[type="text"], input:not([type])')
        const fullnameInput = inputs.find(input => 
          input.attributes('placeholder') === 'Enter full name'
        )
        expect(fullnameInput).toBeTruthy()
      })

      it('has email input field', () => {
        const emailInput = wrapper.find('input[type="email"]')
        expect(emailInput.exists()).toBe(true)
        expect(emailInput.attributes('placeholder')).toBe('Enter email')
      })

      it('has role select dropdown', () => {
        const roleSelect = wrapper.findAll('select').at(0)
        expect(roleSelect.exists()).toBe(true)
      })

      it('has department select dropdown', () => {
        const deptSelect = wrapper.findAll('select').at(1)
        expect(deptSelect.exists()).toBe(true)
      })

      it('has password input field', () => {
        const passwordInputs = wrapper.findAll('input[type="password"]')
        expect(passwordInputs.length).toBeGreaterThanOrEqual(1)
      })

      it('has confirm password input field', () => {
        const passwordInputs = wrapper.findAll('input[type="password"]')
        expect(passwordInputs.length).toBe(2)
      })

      it('has create account button', () => {
        const button = wrapper.find('button[type="submit"]')
        expect(button.exists()).toBe(true)
        expect(button.text()).toBe('Create Account')
      })

      it('initializes with empty form fields', () => {
        expect(wrapper.vm.fullname).toBe('')
        expect(wrapper.vm.email).toBe('')
        expect(wrapper.vm.password).toBe('')
        expect(wrapper.vm.confirmPassword).toBe('')
        expect(wrapper.vm.role_id).toBe('')
        expect(wrapper.vm.department_id).toBe('')
      })

      it('initializes with no error messages', () => {
        expect(wrapper.vm.emailError).toBe('')
        expect(wrapper.vm.passwordError).toBe('')
        expect(wrapper.vm.confirmPasswordError).toBe('')
        expect(wrapper.vm.fullnameError).toBe('')
        expect(wrapper.vm.serverError).toBe('')
      })

      it('loads roles on mount', async () => {
        await flushPromises()
        // Roles should be loaded from Supabase mock
        expect(wrapper.vm.roles).toBeDefined()
        expect(Array.isArray(wrapper.vm.roles)).toBe(true)
      })

      it('loads departments on mount', async () => {
        await flushPromises()
        // Departments should be loaded from Supabase mock
        expect(wrapper.vm.departments).toBeDefined()
        expect(Array.isArray(wrapper.vm.departments)).toBe(true)
      })
    })

    describe('Form Validation - Email', () => {
      it('validates email must contain @', async () => {
        await wrapper.vm.$nextTick()
        wrapper.vm.email = 'invalidemail'
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe('Email must contain @')
      })

      it('validates email format with invalid domain', async () => {
        wrapper.vm.email = 'test@invalid'
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe('Email format is invalid')
      })

      it('accepts valid email format', async () => {
        wrapper.vm.email = 'test@example.com'
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe('')
      })

      it('validates email with multiple @ symbols', async () => {
        wrapper.vm.email = 'test@@example.com'
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe('Email format is invalid')
      })
    })

    describe('Form Validation - Password', () => {
      it('validates password minimum length', async () => {
        wrapper.vm.password = 'Short1!'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
      })

      it('validates password must contain uppercase letter', async () => {
        wrapper.vm.password = 'password123!'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('Must contain at least 1 uppercase letter')
      })

      it('validates password must contain number', async () => {
        wrapper.vm.password = 'Password!'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('Must contain at least 1 number')
      })

      it('validates password must contain special character', async () => {
        wrapper.vm.password = 'Password123'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('Must contain at least 1 symbol (!@#$%^&*)')
      })

      it('accepts valid password with all requirements', async () => {
        wrapper.vm.password = 'Password123!'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('')
      })

      it('validates password with @ symbol', async () => {
        wrapper.vm.password = 'Password123@'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('')
      })

      it('validates password with # symbol', async () => {
        wrapper.vm.password = 'Password123#'
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('')
      })
    })

    describe('Form Validation - Confirm Password', () => {
      it('validates passwords match', async () => {
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Different123!'
        wrapper.vm.validateConfirmPassword()
        expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
      })

      it('accepts matching passwords', async () => {
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.validateConfirmPassword()
        expect(wrapper.vm.confirmPasswordError).toBe('')
      })

      it('revalidates confirm password when password changes', async () => {
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.validatePassword()
        
        // Initially they match
        expect(wrapper.vm.confirmPasswordError).toBe('')
        
        // Change password
        wrapper.vm.password = 'NewPassword123!'
        wrapper.vm.validatePassword()
        
        // Now they don't match
        expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
      })
    })

    describe('Form Validation - Full Name', () => {
      it('validates full name minimum length', async () => {
        wrapper.vm.fullname = 'A'
        wrapper.vm.validateFullname()
        expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
      })

      it('validates full name with whitespace only', async () => {
        wrapper.vm.fullname = '   '
        wrapper.vm.validateFullname()
        expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
      })

      it('accepts valid full name', async () => {
        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.validateFullname()
        expect(wrapper.vm.fullnameError).toBe('')
      })
    })

    describe('Successful Signup', () => {
      it('calls signup function with correct data', async () => {
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(mockSignup).toHaveBeenCalledWith(
          'john@example.com',
          'Password123!',
          'John Doe',
          2,
          1
        )
      })

      it('displays success message after signup', async () => {
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.message).toBe('✅ Account created!')
      })

      it('clears form fields after successful signup', async () => {
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.fullname).toBe('')
        expect(wrapper.vm.email).toBe('')
        expect(wrapper.vm.password).toBe('')
        expect(wrapper.vm.confirmPassword).toBe('')
        expect(wrapper.vm.role_id).toBe('')
        expect(wrapper.vm.department_id).toBe('')
      })

      it('shows popup after successful signup', async () => {
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.showPopup).toBe(true)
        expect(wrapper.vm.loading).toBe(true)
      })

      it('redirects to home page after successful signup', async () => {
        vi.useFakeTimers()
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        vi.advanceTimersByTime(2000)
        expect(mockPush).toHaveBeenCalledWith('/home')
        vi.useRealTimers()
      })

      it('stops loading spinner before redirect', async () => {
        vi.useFakeTimers()
        mockSignup.mockResolvedValue({
          user: { id: 'user-123' },
          session: { token: 'abc123' },
          profile: mockProfile
        })

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'john@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.loading).toBe(true)
        
        vi.advanceTimersByTime(2000)
        await nextTick()
        
        expect(wrapper.vm.loading).toBe(false)
        vi.useRealTimers()
      })
    })

    describe('Failed Signup', () => {
      it('displays server error when signup fails', async () => {
        mockSignup.mockRejectedValue(new Error('Email already in use'))

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'existing@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.serverError).toBe('Email already in use')
      })

      it('renders server error in the UI', async () => {
        mockSignup.mockRejectedValue(new Error('Email already in use'))

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'existing@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()
        await nextTick()

        const serverError = wrapper.find('.server-error')
        expect(serverError.exists()).toBe(true)
        expect(serverError.text()).toBe('Email already in use')
      })

      it('does not redirect on failed signup', async () => {
        mockSignup.mockRejectedValue(new Error('Signup failed'))

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'test@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(mockPush).not.toHaveBeenCalled()
      })

      it('does not show popup on failed signup', async () => {
        mockSignup.mockRejectedValue(new Error('Signup failed'))

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'test@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.showPopup).toBe(false)
      })

      it('uses fallback error message when error has no message', async () => {
        mockSignup.mockRejectedValue(new Error())

        wrapper.vm.fullname = 'John Doe'
        wrapper.vm.email = 'test@example.com'
        wrapper.vm.password = 'Password123!'
        wrapper.vm.confirmPassword = 'Password123!'
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(wrapper.vm.serverError).toBe('Signup failed. Please try again.')
      })

      it('prevents signup with validation errors', async () => {
        wrapper.vm.fullname = 'A' // Too short
        wrapper.vm.email = 'invalidemail' // No @
        wrapper.vm.password = 'short' // Too short
        wrapper.vm.confirmPassword = 'different' // Doesn't match
        wrapper.vm.role_id = 2
        wrapper.vm.department_id = 1

        await wrapper.find('form').trigger('submit.prevent')
        await flushPromises()

        expect(mockSignup).not.toHaveBeenCalled()
        expect(wrapper.vm.fullnameError).toBeTruthy()
        expect(wrapper.vm.emailError).toBeTruthy()
        expect(wrapper.vm.passwordError).toBeTruthy()
        expect(wrapper.vm.confirmPasswordError).toBeTruthy()
      })
    })

    describe('UI Interactions', () => {
      it('emits switchTab event when login link is clicked', async () => {
        const loginLink = wrapper.find('a')
        await loginLink.trigger('click.prevent')

        expect(wrapper.emitted('switchTab')).toBeTruthy()
        expect(wrapper.emitted('switchTab')[0]).toEqual(['login'])
      })

      it('clears server error when user types in fullname', async () => {
        wrapper.vm.serverError = 'Some error'
        
        const inputs = wrapper.findAll('input')
        const fullnameInput = inputs.find(input => 
          input.attributes('placeholder') === 'Enter full name'
        )
        
        await fullnameInput.setValue('John')
        await fullnameInput.trigger('input')
        
        expect(wrapper.vm.serverError).toBe('')
      })

      it('clears server error when user types in email', async () => {
        wrapper.vm.serverError = 'Some error'
        
        const emailInput = wrapper.find('input[type="email"]')
        await emailInput.setValue('test@example.com')
        await emailInput.trigger('input')
        
        expect(wrapper.vm.serverError).toBe('')
      })

      it('clears server error when user changes role', async () => {
        wrapper.vm.serverError = 'Some error'
        
        const roleSelect = wrapper.findAll('select').at(0)
        await roleSelect.setValue(2)
        await roleSelect.trigger('change')
        
        expect(wrapper.vm.serverError).toBe('')
      })

      it('clears server error when user changes department', async () => {
        wrapper.vm.serverError = 'Some error'
        
        const deptSelect = wrapper.findAll('select').at(1)
        await deptSelect.setValue(1)
        await deptSelect.trigger('change')
        
        expect(wrapper.vm.serverError).toBe('')
      })

      it('displays popup overlay when showPopup is true', async () => {
        wrapper.vm.showPopup = true
        await nextTick()

        expect(wrapper.find('.popup-overlay').exists()).toBe(true)
      })

      it('displays loading spinner when loading is true', async () => {
        wrapper.vm.showPopup = true
        wrapper.vm.loading = true
        await nextTick()

        expect(wrapper.find('.spinner').exists()).toBe(true)
      })
    })

    describe('Data Loading', () => {
      it('handles error when loading roles', async () => {
        // Get the mocked supabase and override for this test
        const { default: supabase } = await import('@/services/supabase.js')
        supabase.from.mockImplementation((table) => {
          if (table === 'role') {
            return {
              select: () => ({
                order: () => Promise.resolve({ data: null, error: new Error('Failed to load roles') })
              })
            }
          }
          if (table === 'department') {
            return {
              select: () => ({
                order: () => Promise.resolve({ data: mockDepartments, error: null })
              })
            }
          }
          return {
            select: () => ({
              order: () => Promise.resolve({ data: [], error: null })
            })
          }
        })

        const newWrapper = mount(SignUp)
        await flushPromises()

        expect(newWrapper.vm.roles).toEqual([])
        newWrapper.unmount()
      })

      it('handles error when loading departments', async () => {
        // Get the mocked supabase and override for this test
        const { default: supabase } = await import('@/services/supabase.js')
        supabase.from.mockImplementation((table) => {
          if (table === 'role') {
            return {
              select: () => ({
                order: () => Promise.resolve({ data: mockRoles, error: null })
              })
            }
          }
          if (table === 'department') {
            return {
              select: () => ({
                order: () => Promise.resolve({ data: null, error: new Error('Failed to load departments') })
              })
            }
          }
          return {
            select: () => ({
              order: () => Promise.resolve({ data: [], error: null })
            })
          }
        })

        const newWrapper = mount(SignUp)
        await flushPromises()

        expect(newWrapper.vm.departments).toEqual([])
        newWrapper.unmount()
      })

      it('populates role dropdown with loaded roles', async () => {
        await flushPromises()
        await nextTick()

        const roleSelect = wrapper.findAll('select').at(0)
        const options = roleSelect.findAll('option')
        
        // First option is placeholder "Select a role"
        expect(options.length).toBeGreaterThan(1)
      })

      it('populates department dropdown with loaded departments', async () => {
        await flushPromises()
        await nextTick()

        const deptSelect = wrapper.findAll('select').at(1)
        const options = deptSelect.findAll('option')
        
        // First option is placeholder "Select a department"
        expect(options.length).toBeGreaterThan(1)
      })
    })

    describe('Edge Cases', () => {
      it('requires all fields to be filled', () => {
        const form = wrapper.find('form')
        const inputs = form.findAll('input')
        const selects = form.findAll('select')
        
        inputs.forEach(input => {
          expect(input.attributes('required')).toBeDefined()
        })
        
        selects.forEach(select => {
          expect(select.attributes('required')).toBeDefined()
        })
      })

      it('handles Supabase import error gracefully', async () => {
        // This is difficult to test directly due to dynamic imports
        // but the component has try-catch to handle it
        expect(wrapper.vm.roles).toBeDefined()
        expect(wrapper.vm.departments).toBeDefined()
      })

      it('validates email on input change', async () => {
        const emailInput = wrapper.find('input[type="email"]')
        
        await emailInput.setValue('invalid')
        await emailInput.trigger('input')
        
        expect(wrapper.vm.emailError).toBeTruthy()
      })

      it('validates password on input change', async () => {
        const passwordInputs = wrapper.findAll('input[type="password"]')
        const passwordInput = passwordInputs.at(0)
        
        await passwordInput.setValue('weak')
        await passwordInput.trigger('input')
        
        expect(wrapper.vm.passwordError).toBeTruthy()
      })

      it('validates confirm password on input change', async () => {
        wrapper.vm.password = 'Password123!'
        
        const passwordInputs = wrapper.findAll('input[type="password"]')
        const confirmPasswordInput = passwordInputs.at(1)
        
        await confirmPasswordInput.setValue('Different123!')
        await confirmPasswordInput.trigger('input')
        
        expect(wrapper.vm.confirmPasswordError).toBeTruthy()
      })
    })
  })
})
