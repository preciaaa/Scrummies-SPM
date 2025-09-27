import { vi } from 'vitest'

// Mock the router
vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

// Mock the auth store
vi.mock('@/services/authStore.js', () => ({
  useAuthStore: () => ({
    login: vi.fn(),
    logout: vi.fn(),
    isAuthenticated: false,
    userProfile: null,
    loading: false
  })
}))

// Setup DOM globals if needed
global.window = window
global.document = document
