import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import SignUp from '@/components/SignUp.vue'

// Use fake timers for testing timeouts
vi.useFakeTimers()

// Mock the auth store
const mockSignup = vi.fn()
const mockRouter = { push: vi.fn() }

// Mock supabase
const mockSupabase = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      order: vi.fn(() => ({
        data: [],
        error: null
      }))
    }))
  }))
}

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => ({
    signup: mockSignup,
    isAuthenticated: false,
    userProfile: null,
    loading: false
  })
}))

vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}))

vi.mock('@/services/supabase.js', () => ({
  default: mockSupabase
}))

describe('SignUp.vue - Function Testing', () => {
  let wrapper

  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks()
    
    wrapper = mount(SignUp, {
      global: {
        stubs: {
          'router-link': true
        }
      }
    })
  })

  afterEach(() => {
    wrapper.unmount()
  })

  describe('Email Validation Function', () => {
    it('validates correct email formats - happy path', async () => {
      const validEmails = [
        'user@example.com',
        'test.user@domain.co.uk',
        'admin@company.org',
        'name+tag@subdomain.example.com',
        'user123@test-site.com'
      ]

      for (const email of validEmails) {
        wrapper.vm.email = email
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe('')
      }
    })

    it('rejects invalid email formats - negative path', async () => {
      const invalidEmails = [
        { email: 'invalid-email', expectedError: 'Email must contain @' },
        { email: 'user@', expectedError: 'Email format is invalid' },
        { email: '@example.com', expectedError: 'Email format is invalid' },
        { email: 'user name@example.com', expectedError: 'Email format is invalid' },
        { email: 'user@example', expectedError: 'Email format is invalid' },
        { email: '', expectedError: 'Email must contain @' }  // Empty string fails @ check first
      ]

      for (const { email, expectedError } of invalidEmails) {
        wrapper.vm.email = email
        wrapper.vm.validateEmail()
        expect(wrapper.vm.emailError).toBe(expectedError)
      }
    })

    it('handles missing @ symbol specifically', async () => {
      wrapper.vm.email = 'userexample.com'
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('Email must contain @')
    })
  })

  describe('Password Validation Function', () => {
    it('accepts strong passwords - happy path', async () => {
      const strongPasswords = [
        'Password123!',
        'MySecure@Pass1',
        'Complex&Pass99',
        'Strong$Word1',
        'ValidPass123#'
      ]

      for (const password of strongPasswords) {
        wrapper.vm.password = password
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe('')
      }
    })

    it('rejects weak passwords - negative path', async () => {
      const weakPasswords = [
        { password: 'short', expectedError: 'Password must be at least 8 characters' },
        { password: 'nouppercase123!', expectedError: 'Must contain at least 1 uppercase letter' },
        { password: 'NoNumbers!', expectedError: 'Must contain at least 1 number' },
        { password: 'NoSymbols123', expectedError: 'Must contain at least 1 symbol (!@#$%^&*)' },
        { password: '1234567', expectedError: 'Password must be at least 8 characters' }
      ]

      for (const { password, expectedError } of weakPasswords) {
        wrapper.vm.password = password
        wrapper.vm.validatePassword()
        expect(wrapper.vm.passwordError).toBe(expectedError)
      }
    })

    it('validates password length requirement', async () => {
      wrapper.vm.password = '1234567' // 7 characters
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')

      wrapper.vm.password = '12345678' // 8 characters
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).not.toBe('Password must be at least 8 characters')
    })

    it('validates uppercase letter requirement', async () => {
      wrapper.vm.password = 'lowercase123!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 uppercase letter')

      wrapper.vm.password = 'Uppercase123!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('')
    })

    it('validates number requirement', async () => {
      wrapper.vm.password = 'Password!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 number')

      wrapper.vm.password = 'Password1!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('')
    })

    it('validates symbol requirement', async () => {
      wrapper.vm.password = 'Password123'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('Must contain at least 1 symbol (!@#$%^&*)')

      wrapper.vm.password = 'Password123!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.passwordError).toBe('')
    })
  })

  describe('Confirm Password Validation Function', () => {
    it('validates matching passwords - happy path', async () => {
      const password = 'ValidPass123!'
      wrapper.vm.password = password
      wrapper.vm.confirmPassword = password
      wrapper.vm.validateConfirmPassword()
      expect(wrapper.vm.confirmPasswordError).toBe('')
    })

    it('rejects non-matching passwords - negative path', async () => {
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = 'DifferentPass123!'
      wrapper.vm.validateConfirmPassword()
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })

    it('handles empty confirm password', async () => {
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = ''
      wrapper.vm.validateConfirmPassword()
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })

    it('updates confirm password validation when password changes', async () => {
      // Set initial matching passwords
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = 'Password123!'
      wrapper.vm.validatePassword() // This should also call validateConfirmPassword
      expect(wrapper.vm.confirmPasswordError).toBe('')

      // Change password, confirm should now be invalid
      wrapper.vm.password = 'NewPassword123!'
      wrapper.vm.validatePassword()
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })
  })

  describe('Full Name Validation Function', () => {
    it('accepts valid full names - happy path', async () => {
      const validNames = [
        'John Doe',
        'Jane Smith',
        'Mary Johnson-Brown',
        'Dr. Robert Wilson',
        'Ana García',
        '李明'
      ]

      for (const name of validNames) {
        wrapper.vm.fullname = name
        wrapper.vm.validateFullname()
        expect(wrapper.vm.fullnameError).toBe('')
      }
    })

    it('rejects invalid full names - negative path', async () => {
      const invalidNames = [
        { name: '', expectedError: 'Full name must be at least 2 characters' },
        { name: 'A', expectedError: 'Full name must be at least 2 characters' },
        { name: ' ', expectedError: 'Full name must be at least 2 characters' },
        { name: '  ', expectedError: 'Full name must be at least 2 characters' }
      ]

      for (const { name, expectedError } of invalidNames) {
        wrapper.vm.fullname = name
        wrapper.vm.validateFullname()
        expect(wrapper.vm.fullnameError).toBe(expectedError)
      }
    })

    it('trims whitespace when validating', async () => {
      wrapper.vm.fullname = '  A  ' // Should be trimmed to 'A' (1 character)
      wrapper.vm.validateFullname()
      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')

      wrapper.vm.fullname = '  AB  ' // Should be trimmed to 'AB' (2 characters)
      wrapper.vm.validateFullname()
      expect(wrapper.vm.fullnameError).toBe('')
    })

    it('handles minimum length requirement', async () => {
      wrapper.vm.fullname = 'AB' // Exactly 2 characters
      wrapper.vm.validateFullname()
      expect(wrapper.vm.fullnameError).toBe('')

      wrapper.vm.fullname = 'ABC' // More than 2 characters
      wrapper.vm.validateFullname()
      expect(wrapper.vm.fullnameError).toBe('')
    })
  })

  describe('Data Loading Function', () => {
    it('loads roles and departments successfully - happy path', async () => {
      const mockRoles = [
        { role_id: 1, name: 'Admin' },
        { role_id: 2, name: 'Manager' },
        { role_id: 3, name: 'Employee' }
      ]
      
      const mockDepartments = [
        { dept_id: 1, name: 'Engineering' },
        { dept_id: 2, name: 'Marketing' },
        { dept_id: 3, name: 'Sales' }
      ]

      // Mock successful responses
      mockSupabase.from.mockImplementation((table) => ({
        select: () => ({
          order: () => ({
            data: table === 'role' ? mockRoles : mockDepartments,
            error: null
          })
        })
      }))

      await wrapper.vm.loadOptions()
      await nextTick()

      expect(wrapper.vm.roles).toEqual(mockRoles)
      expect(wrapper.vm.departments).toEqual(mockDepartments)
    })

    it('handles role loading errors - negative path', async () => {
      // Mock error for roles
      mockSupabase.from.mockImplementation((table) => ({
        select: () => ({
          order: () => ({
            data: null,
            error: table === 'role' ? new Error('Role loading failed') : null
          })
        })
      }))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await wrapper.vm.loadOptions()
      await nextTick()

      expect(wrapper.vm.roles).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith("Error loading roles:", expect.any(Error))
      
      consoleSpy.mockRestore()
    })

    it('handles department loading errors - negative path', async () => {
      const mockRoles = [{ role_id: 1, name: 'Admin' }]

      // Mock error for departments
      mockSupabase.from.mockImplementation((table) => ({
        select: () => ({
          order: () => ({
            data: table === 'role' ? mockRoles : null,
            error: table === 'department' ? new Error('Department loading failed') : null
          })
        })
      }))

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await wrapper.vm.loadOptions()
      await nextTick()

      expect(wrapper.vm.roles).toEqual(mockRoles)
      expect(wrapper.vm.departments).toEqual([])
      expect(consoleSpy).toHaveBeenCalledWith("Error loading departments:", expect.any(Error))
      
      consoleSpy.mockRestore()
    })

    it('handles complete loading failure - negative path', async () => {
      // Mock import failure
      vi.doMock('@/services/supabase.js', () => {
        throw new Error('Import failed')
      })

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      await wrapper.vm.loadOptions()
      await nextTick()

      expect(wrapper.vm.roles).toEqual([])
      expect(wrapper.vm.departments).toEqual([])
      
      consoleSpy.mockRestore()
    })
  })

  describe('Signup Authentication Function', () => {
    it('performs successful signup - happy path', async () => {
      const mockProfile = {
        id: '123',
        fullname: 'John Doe',
        email: 'john@example.com',
        role_id: 1,
        department_id: 2
      }

      mockSignup.mockResolvedValueOnce({
        user: { id: '123' },
        session: { access_token: 'fake-token' },
        profile: mockProfile
      })

      // Set valid form data
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      wrapper.vm.role_id = 1
      wrapper.vm.department_id = 2

      await wrapper.vm.handleSignUp()
      await flushPromises()

      // Verify signup was called with correct parameters
      expect(mockSignup).toHaveBeenCalledWith(
        'john@example.com',
        'ValidPass123!',
        'John Doe',
        1,
        2
      )

      // Verify success state
      expect(wrapper.vm.message).toBe('✅ Account created!')
      expect(wrapper.vm.showPopup).toBe(true)
      expect(wrapper.vm.loading).toBe(true)

      // Verify form is cleared
      expect(wrapper.vm.fullname).toBe('')
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
      expect(wrapper.vm.confirmPassword).toBe('')
      expect(wrapper.vm.role_id).toBe('')
      expect(wrapper.vm.department_id).toBe('')
    })

    it('handles signup validation errors - negative path', async () => {
      // Set invalid form data
      wrapper.vm.fullname = 'A' // Too short
      wrapper.vm.email = 'invalid-email' // Invalid format
      wrapper.vm.password = 'weak' // Too weak
      wrapper.vm.confirmPassword = 'different' // Doesn't match

      await wrapper.vm.handleSignUp()

      // Signup should not be called due to validation errors
      expect(mockSignup).not.toHaveBeenCalled()
      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
      expect(wrapper.vm.emailError).toBe('Email must contain @')
      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })

    it('handles signup authentication errors - negative path', async () => {
      const errorMessage = 'Email already exists'
      mockSignup.mockRejectedValueOnce(new Error(errorMessage))

      // Set valid form data
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'existing@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      wrapper.vm.role_id = 1
      wrapper.vm.department_id = 2

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.serverError).toBe(errorMessage)
      expect(wrapper.vm.showPopup).toBe(false)
    })

    it('handles network errors during signup - negative path', async () => {
      mockSignup.mockRejectedValueOnce(new Error())

      // Set valid form data
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      wrapper.vm.role_id = 1
      wrapper.vm.department_id = 2

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.serverError).toBe('Signup failed. Please try again.')
    })

    it('clears server errors on new validation', async () => {
      // Set an initial server error
      wrapper.vm.serverError = 'Previous error'

      // Trigger input event which should clear server error (this matches the actual behavior)
      await wrapper.find('input[placeholder="Enter full name"]').setValue('John Doe')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.serverError).toBe('')
    })
  })

  describe('Form State Management', () => {
    it('initializes with correct default values', () => {
      expect(wrapper.vm.fullname).toBe('')
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
      expect(wrapper.vm.confirmPassword).toBe('')
      expect(wrapper.vm.role_id).toBe('')
      expect(wrapper.vm.department_id).toBe('')
      expect(wrapper.vm.emailError).toBe('')
      expect(wrapper.vm.passwordError).toBe('')
      expect(wrapper.vm.confirmPasswordError).toBe('')
      expect(wrapper.vm.fullnameError).toBe('')
      expect(wrapper.vm.serverError).toBe('')
      expect(wrapper.vm.message).toBe('')
      expect(wrapper.vm.showPopup).toBe(false)
      expect(wrapper.vm.loading).toBe(false)
      expect(wrapper.vm.roles).toEqual([])
      expect(wrapper.vm.departments).toEqual([])
    })

    it('clears form after successful signup', async () => {
      mockSignup.mockResolvedValueOnce({
        user: { id: '123' },
        profile: { fullname: 'John Doe' }
      })

      // Set form data
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      wrapper.vm.role_id = 1
      wrapper.vm.department_id = 2

      await wrapper.vm.handleSignUp()
      await flushPromises()

      // All form fields should be cleared
      expect(wrapper.vm.fullname).toBe('')
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
      expect(wrapper.vm.confirmPassword).toBe('')
      expect(wrapper.vm.role_id).toBe('')
      expect(wrapper.vm.department_id).toBe('')
    })

    it('maintains error states correctly', async () => {
      // Set invalid data and validate
      wrapper.vm.email = 'invalid'
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('Email must contain @')

      // Fix the email
      wrapper.vm.email = 'valid@example.com'
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('')
    })

    it('handles multiple validation states simultaneously', async () => {
      // Set multiple invalid values
      wrapper.vm.fullname = 'A'
      wrapper.vm.email = 'invalid'
      wrapper.vm.password = 'weak'
      wrapper.vm.confirmPassword = 'different'

      // Validate all
      wrapper.vm.validateFullname()
      wrapper.vm.validateEmail()
      wrapper.vm.validatePassword()
      wrapper.vm.validateConfirmPassword()

      // All should have errors
      expect(wrapper.vm.fullnameError).toBeTruthy()
      expect(wrapper.vm.emailError).toBeTruthy()
      expect(wrapper.vm.passwordError).toBeTruthy()
      expect(wrapper.vm.confirmPasswordError).toBeTruthy()
    })
  })

  describe('Integration Testing', () => {
    it('validates all fields before attempting signup', async () => {
      // Set partially valid data (missing some validations)
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      // Missing role_id and department_id

      await wrapper.vm.handleSignUp()

      // Should perform validation
      expect(wrapper.vm.fullnameError).toBe('')
      expect(wrapper.vm.emailError).toBe('')
      expect(wrapper.vm.passwordError).toBe('')
      expect(wrapper.vm.confirmPasswordError).toBe('')

      // But signup should still be called (role/department not validated by these functions)
      expect(mockSignup).toHaveBeenCalled()
    })

    it('performs complete signup flow', async () => {
      const mockProfile = { fullname: 'John Doe', email: 'john@example.com' }
      mockSignup.mockResolvedValueOnce({
        user: { id: '123' },
        profile: mockProfile
      })

      // Set all valid data
      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'ValidPass123!'
      wrapper.vm.confirmPassword = 'ValidPass123!'
      wrapper.vm.role_id = 1
      wrapper.vm.department_id = 2

      // Perform signup
      await wrapper.vm.handleSignUp()
      await flushPromises()

      // Verify complete flow
      expect(mockSignup).toHaveBeenCalledWith(
        'john@example.com',
        'ValidPass123!',
        'John Doe',
        1,
        2
      )
      expect(wrapper.vm.message).toBe('✅ Account created!')
      expect(wrapper.vm.showPopup).toBe(true)
      expect(wrapper.vm.loading).toBe(true)
      
      // Form should be cleared
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
    })
  })
})
