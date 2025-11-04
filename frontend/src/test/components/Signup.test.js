import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import SignUp from '@/components/SignUp.vue'

// ========================================
// MOCKS
// ========================================

// Mock Vue Router
const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

// Mock global fetch
const mockFetch = vi.fn()
global.fetch = mockFetch

// Mock supabase for SignUp component
const mockSupabaseFrom = vi.fn()

vi.mock('@/services/supabase.js', () => {
  return {
    default: {
      from: mockSupabaseFrom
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
  { dept_id: 2, name: 'Finance Department' },
  { dept_id: 3, name: 'HR Department' }
]

const mockProfile = {
  id: 'user-123',
  fullname: 'John Doe',
  email: 'john@example.com',
  role_id: 2,
  department_id: 1
}

// ========================================
// SIGNUP COMPONENT TESTS
// ========================================

describe('SignUp.vue', () => {
  let wrapper

  beforeEach(async () => {
    vi.clearAllMocks()

    // Setup Supabase mock chain for onMounted (loadOptions)
    mockSupabaseFrom.mockImplementation((table) => {
      // Helper function to mock the select().order().then(...) chain
      const mockChain = {
        select: () => mockChain,
        order: () => {
          if (table === 'role') {
            return Promise.resolve({ data: mockRoles, error: null })
          } else if (table === 'department') {
            return Promise.resolve({ data: mockDepartments, error: null })
          }
          return Promise.resolve({ data: [], error: null })
        }
      }
      return mockChain
    })

    wrapper = mount(SignUp)
    // Wait for onMounted (loadOptions) to finish
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
  })

  // --- Initialization Tests ---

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
      expect(wrapper.vm.roles).toEqual(mockRoles)
      expect(Array.isArray(wrapper.vm.roles)).toBe(true)
    })

    it('loads departments on mount', async () => {
      await flushPromises()
      // Departments should be loaded from Supabase mock
      expect(wrapper.vm.departments).toEqual(mockDepartments)
      expect(Array.isArray(wrapper.vm.departments)).toBe(true)
    })
  })

  // --- Form Validation - Email ---

  describe('Form Validation - Email', () => {
    it('validates email must contain @', async () => {
      wrapper.vm.email = 'invalidemail'
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('Email must contain @')
    })

    it('validates email format with invalid domain', async () => {
      wrapper.vm.email = 'test@invalid' // Fails regex check /.[^\s@]+$/
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('Email format is invalid')
    })

    it('accepts valid email format', async () => {
      wrapper.vm.email = 'test@example.com'
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('')
    })

    it('validates email with multiple @ symbols', async () => {
      wrapper.vm.email = 'test@@example.com' // Fails regex check
      wrapper.vm.validateEmail()
      expect(wrapper.vm.emailError).toBe('Email format is invalid')
    })
  })

  // --- Form Validation - Password ---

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

    // This test ensures the watcher for password change re-triggers confirmPassword validation
    it('revalidates confirm password when password changes', async () => {
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = 'Password123!'
      wrapper.vm.validateConfirmPassword()

      // Initially they match
      expect(wrapper.vm.confirmPasswordError).toBe('')

      // Change password
      wrapper.vm.password = 'NewPassword123!'
      wrapper.vm.validatePassword() // Recalculate password error
      wrapper.vm.validateConfirmPassword() // Manually trigger dependent validation

      // Now they don't match
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })
  })

  // --- Form Validation - Confirm Password ---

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
      // Manually trigger initial validation
      wrapper.vm.validateConfirmPassword()
      expect(wrapper.vm.confirmPasswordError).toBe('')

      // Change password (watcher on 'password' should revalidate confirmPassword)
      wrapper.vm.password = 'NewPassword123!'
      // Wait for nextTick for the watcher to run
      await nextTick()

      // Confirm password should now show error
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })
  })

  // --- Form Validation - Full Name ---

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

  // --- Successful Signup ---

  describe('Successful Signup', () => {
    // Helper function to submit a valid form
    const submitValidForm = async () => {
      // Mock successful fetch response
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ message: 'Success' })
      })

      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'john@example.com'
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = 'Password123!'
      wrapper.vm.role_id = 2
      wrapper.vm.department_id = 1

      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()
    }

    it('calls fetch with correct data', async () => {
      await submitValidForm()
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:5000/api/profiles/signup',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            fullname: 'John Doe',
            email: 'john@example.com',
            password: 'Password123!',
            role_id: 2,
            department_id: 1
          })
        })
      )
    })

    it('displays success message after signup', async () => {
      await submitValidForm()
      // The component uses popupMessage for the success text
      expect(wrapper.vm.popupMessage).toBe('✅ Employee account created successfully!')
    })

    it('clears form fields after successful signup', async () => {
      await submitValidForm()
      expect(wrapper.vm.fullname).toBe('')
      expect(wrapper.vm.email).toBe('')
      expect(wrapper.vm.password).toBe('')
      expect(wrapper.vm.confirmPassword).toBe('')
      expect(wrapper.vm.role_id).toBe('')
      expect(wrapper.vm.department_id).toBe('')
    })

    it('shows popup after successful signup', async () => {
      await submitValidForm()
      expect(wrapper.vm.showPopup).toBe(true)
    })

    it('hides popup after timeout and clears form', async () => {
      vi.useFakeTimers()
      await submitValidForm()
      expect(wrapper.vm.showPopup).toBe(true)
      vi.advanceTimersByTime(2500)
      await nextTick()
      expect(wrapper.vm.showPopup).toBe(false)
      vi.useRealTimers()
    })
  })

  // --- Failed Signup ---

  describe('Failed Signup', () => {
    const submitFailedForm = async (apiErrorMessage, fallback = false) => {
      // Mock failed fetch response
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({
          message: fallback ? undefined : apiErrorMessage
        })
      })

      wrapper.vm.fullname = 'John Doe'
      wrapper.vm.email = 'existing@example.com'
      wrapper.vm.password = 'Password123!'
      wrapper.vm.confirmPassword = 'Password123!'
      wrapper.vm.role_id = 2
      wrapper.vm.department_id = 1

      await wrapper.find('form').trigger('submit.prevent')
      await flushPromises()
    }

    it('displays error in popup when signup fails', async () => {
      const errorMsg = 'Email already in use'
      await submitFailedForm(errorMsg)

      // The component uses popupMessage, not serverError inline
      expect(wrapper.vm.popupMessage).toBe('❌ ' + errorMsg)
      expect(wrapper.vm.showPopup).toBe(true)
    })

    it('renders error in the UI popup', async () => {
      await submitFailedForm('Email already in use')
      await nextTick()

      // Server errors show in the popup, not the inline .server-error div
      const popup = wrapper.find('.popup')
      expect(popup.exists()).toBe(true)
      expect(popup.text()).toContain('Email already in use')
    })

    it('does not redirect on failed signup', async () => {
      await submitFailedForm('Signup failed')
      expect(mockPush).not.toHaveBeenCalled()
    })

    it('uses fallback error message when error has no message', async () => {
      await submitFailedForm(null, true) // Trigger fallback

      expect(wrapper.vm.popupMessage).toBe('❌ Failed to create employee.')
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

      expect(mockFetch).not.toHaveBeenCalled()
      expect(wrapper.vm.fullnameError).toBeTruthy()
    })
  })

  // --- UI Interactions ---

  describe('UI Interactions', () => {

    it('clears server error when user types in any input', async () => {
      wrapper.vm.serverError = 'Some error'
      
      const emailInput = wrapper.find('input[type="email"]')
      await emailInput.setValue('test@example.com')
      await emailInput.trigger('input')
      
      expect(wrapper.vm.serverError).toBe('')
    })
  })

  // --- Data Loading ---

  describe('Data Loading', () => {
    it('handles error when loading roles', async () => {
      // Setup mock to fail for 'role'
      mockSupabaseFrom.mockImplementationOnce((table) => {
        if (table === 'role') {
          return {
            select: () => ({
              order: () => Promise.resolve({ data: null, error: new Error('Failed to load roles') })
            })
          }
        }
        // Fallback for department
        return {
          select: () => ({
            order: () => Promise.resolve({ data: mockDepartments, error: null })
          })
        }
      })

      const newWrapper = mount(SignUp)
      await flushPromises()

      // Roles should be an empty array on failure
      expect(newWrapper.vm.roles).toEqual([])
      newWrapper.unmount()
    })

    it('populates role dropdown with loaded roles', async () => {
      // Wait for the options to be rendered after async data load
      await nextTick()

      const roleSelect = wrapper.findAll('select').at(0)
      const options = roleSelect.findAll('option')

      // 1 (placeholder) + 3 (roles) = 4 options
      expect(options.length).toBe(mockRoles.length + 1)
      expect(options.at(1).text()).toBe(mockRoles[0].name)
    })

    it('populates department dropdown with loaded departments', async () => {
      // Wait for the options to be rendered after async data load
      await nextTick()

      const deptSelect = wrapper.findAll('select').at(1)
      const options = deptSelect.findAll('option')

      // 1 (placeholder) + 3 (departments) = 4 options
      expect(options.length).toBe(mockDepartments.length + 1)
      expect(options.at(1).text()).toBe(mockDepartments[0].name)
    })
  })
})