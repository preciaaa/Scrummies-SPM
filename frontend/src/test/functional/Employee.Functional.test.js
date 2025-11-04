import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import SignUp from '@/components/SignUp.vue'

// ========================================
// MOCKS
// ========================================

// Mock router
const mockRouter = {
  push: vi.fn()
}
vi.mock('vue-router', () => ({
  useRouter: () => mockRouter
}))

// Mock global.fetch
// We will mock this in beforeEach to set a default success response
// and override it in specific tests for failure cases.
global.fetch = vi.fn()

// ========================================
// FACTORY FUNCTIONS
// ========================================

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

const setupSignUp = (roles = mockRoles, departments = mockDepartments) => {
  // Mock the supabase import (this part was correct)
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

  // Use vi.doMock for dynamic imports
  vi.doMock('@/services/supabase.js', () => ({
    default: mockSupabase
  }))

  return mount(SignUp, {
    global: {
      mocks: {
        $router: mockRouter
      },
      // Note: SignUp.vue doesn't use provide/inject for router, 
      // but this is good practice if it did.
      provide: {
        [Symbol.for('router')]: mockRouter
      }
    }
  })
}

// Form-filling helper (this was correct)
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
    vi.clearAllMocks() // Clears mockRouter.push and fetch calls
    
    // Set a default *successful* fetch mock
    global.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ message: 'Employee account created successfully!' }),
    })
    
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  // ========================================
  // SIGNUP - SUCCESSFUL REGISTRATION
  // ========================================

  describe('SignUp - Successful Registration', () => {
    
    const validUserData = {
      fullname: 'John Doe',
      email: 'john@company.com',
      password: 'Pass123!@#', // Matches length > 8
      confirmPassword: 'Pass123!@#',
      role_id: 3,
      department_id: 10
    }

    it('should call fetch with valid data', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, validUserData)

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:5000/api/profiles/signup',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullname: 'John Doe',
            email: 'john@company.com',
            password: 'Pass123!@#',
            role_id: 3,
            department_id: 10
          })
        })
      )
    })

    it('should show success message and popup after signup', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, validUserData)

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(wrapper.vm.popupMessage).toBe('✅ Employee account created successfully!')
      expect(wrapper.vm.popupSuccess).toBe(true)
      expect(wrapper.vm.showPopup).toBe(true)
    })

    it('should clear form fields after successful signup', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, validUserData)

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
  // SIGNUP - EMAIL VALIDATION (Updated to match component)
  // ========================================

  describe('SignUp - Email Validation', () => {
    it('should validate email contains @', async () => {
      const wrapper = setupSignUp()
      wrapper.vm.email = 'invalidemail'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('Email must contain @')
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
        email: 'invalidemail', // Invalid email
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(global.fetch).not.toHaveBeenCalled()
      expect(wrapper.vm.emailError).toBe('Email must contain @')
    })
  })

  // ========================================
  // SIGNUP - PASSWORD VALIDATION (Updated to match component)
  // ========================================

  describe('SignUp - Password Validation', () => {
    it('should validate password minimum length', async () => {
      const wrapper = setupSignUp()
      wrapper.vm.password = 'Short' // Length < 8
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
    })

    it('should clear password error for valid password', async () => {
      const wrapper = setupSignUp()
      wrapper.vm.password = 'ValidPass123!' // Length >= 8
      wrapper.vm.validatePassword()
      await nextTick()

      expect(wrapper.vm.passwordError).toBe('')
    })

    it('should prevent signup with invalid password', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'weak', // Invalid password
        confirmPassword: 'weak',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(global.fetch).not.toHaveBeenCalled()
      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
    })
  })

  // ========================================
  // SIGNUP - CONFIRM PASSWORD VALIDATION (This was correct)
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

    it('should prevent signup when passwords do not match', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, {
        fullname: 'John Doe',
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Different123!', // Mismatch
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(global.fetch).not.toHaveBeenCalled()
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
    })
  })

  // ========================================
  // SIGNUP - FULLNAME VALIDATION (This was correct)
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

    it('should prevent signup with invalid fullname', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, {
        fullname: 'A', // Invalid fullname
        email: 'john@company.com',
        password: 'Pass123!@#',
        confirmPassword: 'Pass123!@#',
        role_id: 3,
        department_id: 10
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      expect(global.fetch).not.toHaveBeenCalled()
      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
    })
  })

  // ========================================
  // SIGNUP - SERVER ERRORS (Updated to match component)
  // ========================================

  describe('SignUp - Server Errors', () => {
    beforeEach(() => {
      // Mock a failed fetch response for this block
      global.fetch.mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ message: 'Email already exists' }),
      })
    })

    it('should display failure popup on signup failure', async () => {
      const wrapper = setupSignUp()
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

      // Component shows a popup with the error, it does not set serverError
      expect(wrapper.vm.serverError).toBe('') // This ref is never set
      expect(wrapper.vm.popupMessage).toBe('❌ Email already exists')
      expect(wrapper.vm.popupSuccess).toBe(false)
      expect(wrapper.vm.showPopup).toBe(true)
    })

    it('should NOT clear form on signup failure', async () => {
      const wrapper = setupSignUp()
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

      // Form data should be preserved so the user can fix it
      expect(wrapper.vm.fullname).toBe('John Doe')
      expect(wrapper.vm.email).toBe('existing@company.com')
    })

    it('should clear serverError ref on input change', async () => {
      const wrapper = setupSignUp()
      
      // Note: This test is only valuable if serverError is used, 
      // but it tests the template binding `@input="serverError=''"`.
      wrapper.vm.serverError = 'Previous error'
      await nextTick()
      
      // Simulate user typing in the email input
      await wrapper.find('input[type="email"]').setValue('new@company.com')
      
      expect(wrapper.vm.serverError).toBe('')
    })
  })

  // ========================================
  // EDGE CASES AND SPECIAL SCENARIOS
  // ========================================

  describe('Edge Cases and Special Scenarios', () => {
    it('should validate all fields before signup attempt', async () => {
      const wrapper = setupSignUp()
      fillSignUpForm(wrapper, {
        fullname: 'A',
        email: 'invalid',
        password: 'weak',
        confirmPassword: 'different'
        // role and department are empty
      })

      await wrapper.vm.handleSignUp()
      await flushPromises()

      // Check that all validation errors match the component's logic
      expect(wrapper.vm.fullnameError).toBe('Full name must be at least 2 characters')
      expect(wrapper.vm.emailError).toBe('Email must contain @')
      expect(wrapper.vm.passwordError).toBe('Password must be at least 8 characters')
      expect(wrapper.vm.confirmPasswordError).toBe('Passwords do not match')
      
      // Most importantly, no API call was made
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it('should handle special characters in email (as long as @ is present)', async () => {
      const wrapper = setupSignUp()
      wrapper.vm.email = 'user+test@company.com'
      wrapper.vm.validateEmail()
      await nextTick()

      expect(wrapper.vm.emailError).toBe('')
    })
  })
})