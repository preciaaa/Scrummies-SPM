import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Login from '@/components/Login.vue'

// Mock Vue Router
const mockPush = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: mockPush
  })
}))

// Mock authStore
const mockLogin = vi.fn()
const mockLogout = vi.fn()
const mockInitializeAuth = vi.fn()

vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => ({
    login: mockLogin,
    logout: mockLogout,
    initializeAuth: mockInitializeAuth,
    isAuthenticated: { value: false },
    user: { value: null },
    loading: { value: false }
  })
}))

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
})
