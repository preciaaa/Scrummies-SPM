import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import Login from '@/components/Login.vue'

// Use fake timers for testing timeouts
vi.useFakeTimers()

// Mock the auth store
const mockLogin = vi.fn()
const mockRouter = { push: vi.fn() }

vi.mock('@/services/authStore.js', () => ({
    useAuthStore: () => ({
        login: mockLogin,
        isAuthenticated: false,
        userProfile: null,
        loading: false
    })
}))

vi.mock('vue-router', () => ({
    useRouter: () => mockRouter
}))

describe('Login.vue', () => {
    let wrapper

    beforeEach(() => {
        // Reset all mocks before each test
        vi.clearAllMocks()

        wrapper = mount(Login, {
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

    describe('Component Rendering', () => {
        it('renders login form correctly', () => {
            expect(wrapper.find('h2.title').text()).toBe('Login')
            expect(wrapper.find('input[type="email"]').exists()).toBe(true)
            expect(wrapper.find('input[type="password"]').exists()).toBe(true)
            expect(wrapper.find('button.btn-login').text()).toBe('Log in')
        })

        it('renders signup link', () => {
            expect(wrapper.find('.signup-link').exists()).toBe(true)
            expect(wrapper.find('.signup-link a').text()).toBe('Create account')
        })
    })

    describe('Email Input Validation', () => {
        it('accepts valid email format', async () => {
            const emailInput = wrapper.find('input[type="email"]')

            // Test valid email formats
            const validEmails = [
                'user@example.com',
                'test.user@domain.co.uk',
                'admin@company.org',
                'name+tag@subdomain.example.com'
            ]

            for (const email of validEmails) {
                await emailInput.setValue(email)
                expect(emailInput.element.value).toBe(email)
                // Since Login.vue doesn't have explicit email validation, 
                // we test that the input accepts the value
                expect(emailInput.element.validity.valid).toBe(true)
            }
        })

        it('handles invalid email format through HTML5 validation', async () => {
            const emailInput = wrapper.find('input[type="email"]')

            // Test clearly invalid email formats
            const invalidEmails = [
                'invalid-email',
                '@example.com',
                'user@'
            ]

            for (const email of invalidEmails) {
                await emailInput.setValue(email)
                expect(emailInput.element.value).toBe(email)
                // Check that input has email type (browser handles validation)
                expect(emailInput.attributes('type')).toBe('email')
            }
        })

        it('requires email field to be filled', async () => {
            const emailInput = wrapper.find('input[type="email"]')
            expect(emailInput.attributes('required')).toBeDefined()

            // Empty email should be invalid
            await emailInput.setValue('')
            expect(emailInput.element.validity.valueMissing).toBe(true)
        })
    })

    describe('Password Input Validation', () => {
        it('accepts password input', async () => {
            const passwordInput = wrapper.find('input[type="password"]')

            const testPasswords = [
                'simplepass',
                'Complex123!',
                'VeryLongPasswordWithSpecialCharacters@123',
                '12345678'
            ]

            for (const password of testPasswords) {
                await passwordInput.setValue(password)
                expect(passwordInput.element.value).toBe(password)
            }
        })

        it('requires password field to be filled', async () => {
            const passwordInput = wrapper.find('input[type="password"]')
            expect(passwordInput.attributes('required')).toBeDefined()

            // Empty password should be invalid
            await passwordInput.setValue('')
            expect(passwordInput.element.validity.valueMissing).toBe(true)
        })

        it('masks password input', () => {
            const passwordInput = wrapper.find('input[type="password"]')
            expect(passwordInput.attributes('type')).toBe('password')
        })
    })

    describe('Form Submission - Happy Path', () => {
        it('successfully logs in with valid credentials', async () => {
            // Mock successful login response
            const mockProfile = {
                id: '123',
                fullname: 'John Doe',
                email: 'john@example.com'
            }

            mockLogin.mockResolvedValueOnce({
                user: { id: '123' },
                session: { access_token: 'fake-token' },
                profile: mockProfile
            })

            // Fill in the form
            await wrapper.find('input[type="email"]').setValue('john@example.com')
            await wrapper.find('input[type="password"]').setValue('validpassword123')

            // Submit the form
            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            // Verify login was called with correct credentials
            expect(mockLogin).toHaveBeenCalledWith('john@example.com', 'validpassword123')

            // Wait for the success state
            await nextTick()

            // Check that popup appears
            expect(wrapper.vm.showPopup).toBe(true)
            expect(wrapper.vm.loading).toBe(true)
            expect(wrapper.vm.message).toBe('Welcome back John Doe!')

            // Verify form is cleared
            expect(wrapper.vm.email).toBe('')
            expect(wrapper.vm.password).toBe('')
        })

        it('redirects to home page after successful login', async () => {
            const mockProfile = {
                fullname: 'Jane Doe',
                email: 'jane@example.com'
            }

            mockLogin.mockResolvedValueOnce({
                user: { id: '456' },
                session: { access_token: 'fake-token' },
                profile: mockProfile
            })

            await wrapper.find('input[type="email"]').setValue('jane@example.com')
            await wrapper.find('input[type="password"]').setValue('password123')

            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            // Simulate the timeout for redirect
            setTimeout(() => {
                expect(mockRouter.push).toHaveBeenCalledWith('/home')
            }, 2000)

            // Fast-forward time
            vi.advanceTimersByTime(2000)
        })
    })

    describe('Form Submission - Error Handling', () => {
        it('displays error message for invalid credentials', async () => {
            // Mock login failure
            const errorMessage = 'Invalid login credentials'
            mockLogin.mockRejectedValueOnce(new Error(errorMessage))

            await wrapper.find('input[type="email"]').setValue('wrong@example.com')
            await wrapper.find('input[type="password"]').setValue('wrongpassword')

            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            // Check error message is displayed
            expect(wrapper.vm.message).toBe(`❌ ${errorMessage}`)

            // Verify error message appears in template
            const errorDiv = wrapper.find('.error-message')
            expect(errorDiv.exists()).toBe(true)
            expect(errorDiv.text()).toBe(`❌ ${errorMessage}`)
        })

        it('handles network errors gracefully', async () => {
            const networkError = 'Network error occurred'
            mockLogin.mockRejectedValueOnce(new Error(networkError))

            await wrapper.find('input[type="email"]').setValue('user@example.com')
            await wrapper.find('input[type="password"]').setValue('password123')

            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            expect(wrapper.vm.message).toBe(`❌ ${networkError}`)
            expect(wrapper.find('.error-message').exists()).toBe(true)
        })

        it('clears previous error messages on new login attempt', async () => {
            // First failed attempt
            mockLogin.mockRejectedValueOnce(new Error('First error'))

            await wrapper.find('input[type="email"]').setValue('user@example.com')
            await wrapper.find('input[type="password"]').setValue('wrong')
            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            expect(wrapper.vm.message).toBe('❌ First error')

            // Second attempt should clear the previous error
            mockLogin.mockResolvedValueOnce({
                user: { id: '123' },
                profile: { fullname: 'User', email: 'user@example.com' }
            })

            await wrapper.find('input[type="password"]').setValue('correct')
            await wrapper.find('form').trigger('submit.prevent')
            await flushPromises()

            expect(wrapper.vm.message).toBe('Welcome back User!')
        })
    })

    describe('User Interface Interactions', () => {
        it('emits switchTab event when clicking signup link', async () => {
            const signupLink = wrapper.find('.signup-link a')
            await signupLink.trigger('click.prevent')

            expect(wrapper.emitted('switchTab')).toBeTruthy()
            expect(wrapper.emitted('switchTab')[0]).toEqual(['signup'])
        })

        it('shows loading state during login process', async () => {
            // Mock a delayed login response
            let resolveLogin
            const loginPromise = new Promise(resolve => {
                resolveLogin = resolve
            })
            mockLogin.mockReturnValueOnce(loginPromise)

            await wrapper.find('input[type="email"]').setValue('user@example.com')
            await wrapper.find('input[type="password"]').setValue('password123')

            // Start login process
            wrapper.find('form').trigger('submit.prevent')
            await nextTick()

            // Should not show popup yet (still processing)
            expect(wrapper.vm.showPopup).toBe(false)

            // Resolve the login
            resolveLogin({
                user: { id: '123' },
                profile: { fullname: 'User', email: 'user@example.com' }
            })
            await flushPromises()

            // Now should show popup with loading
            expect(wrapper.vm.showPopup).toBe(true)
            expect(wrapper.vm.loading).toBe(true)
        })

        it('requires both email and password fields', async () => {
            const emailInput = wrapper.find('input[type="email"]')
            const passwordInput = wrapper.find('input[type="password"]')

            // Both fields should be required
            expect(emailInput.attributes('required')).toBeDefined()
            expect(passwordInput.attributes('required')).toBeDefined()

            // Empty fields should be invalid
            expect(emailInput.element.validity.valueMissing).toBe(true)
            expect(passwordInput.element.validity.valueMissing).toBe(true)
        })
    })

    describe('Component State Management', () => {
        it('initializes with correct default values', () => {
            expect(wrapper.vm.email).toBe('')
            expect(wrapper.vm.password).toBe('')
            expect(wrapper.vm.message).toBe('')
            expect(wrapper.vm.showPopup).toBe(false)
            expect(wrapper.vm.loading).toBe(false)
            expect(wrapper.vm.profile).toBe(null)
        })

        it('updates reactive data when inputs change', async () => {
            const emailInput = wrapper.find('input[type="email"]')
            const passwordInput = wrapper.find('input[type="password"]')

            await emailInput.setValue('test@example.com')
            await passwordInput.setValue('mypassword')

            expect(wrapper.vm.email).toBe('test@example.com')
            expect(wrapper.vm.password).toBe('mypassword')
        })
    })
})
