import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { supabase, authService, getUserProfile } from '../../services/supabase.js'

// Mock @supabase/supabase-js
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      getUser: vi.fn(),
      onAuthStateChange: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn()
    },
    from: vi.fn()
  }))
}))

describe('supabase service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('authService.signUp', () => {
    it('should successfully sign up a new user', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'newuser@example.com',
        user_metadata: {
          fullname: 'New User',
          role_id: 1,
          department_id: 2
        }
      }

      const mockSession = { access_token: 'token123' }

      supabase.auth.signUp.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null
      })

      const mockFrom = vi.fn(() => ({
        insert: vi.fn(() => ({
          error: null
        }))
      }))
      supabase.from = mockFrom

      const result = await authService.signUp(
        'newuser@example.com',
        'password123',
        'New User',
        1,
        2
      )

      expect(supabase.auth.signUp).toHaveBeenCalledWith({
        email: 'newuser@example.com',
        password: 'password123',
        options: {
          data: {
            fullname: 'New User',
            role_id: 1,
            department_id: 2
          }
        }
      })

      expect(result.user).toEqual(mockUser)
      expect(result.session).toEqual(mockSession)
      expect(result.profile.fullname).toBe('New User')
    })

    it('should handle sign up auth error', async () => {
      supabase.auth.signUp.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Email already registered' }
      })

      await expect(
        authService.signUp('existing@example.com', 'password', 'User', 1, 1)
      ).rejects.toThrow('Email already registered')
    })

    it('should handle profile creation error gracefully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'newuser@example.com'
      }

      supabase.auth.signUp.mockResolvedValue({
        data: { user: mockUser, session: {} },
        error: null
      })

      const mockFrom = vi.fn(() => ({
        insert: vi.fn(() => ({
          error: { message: 'Profile creation failed' }
        }))
      }))
      supabase.from = mockFrom

      // Should not throw even if profile creation fails
      const result = await authService.signUp('newuser@example.com', 'password', 'User', 1, 1)
      expect(result.user).toEqual(mockUser)
    })
  })

  describe('authService.signIn', () => {
    it('should successfully sign in with email and password', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {
          fullname: 'Test User',
          role_id: 2
        }
      }

      const mockSession = { access_token: 'token456' }

      const mockProfile = {
        id: 'user-123',
        fullname: 'Test User',
        email: 'test@example.com',
        role_id: 2,
        department_id: 3,
        role: { role_id: 2, name: 'Manager' },
        department: { dept_id: 3, name: 'Engineering' }
      }

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: mockSession },
        error: null
      })

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => ({
              data: mockProfile,
              error: null
            }))
          }))
        }))
      }))
      supabase.from = mockFrom

      const result = await authService.signIn('test@example.com', 'password123')

      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'test@example.com',
        password: 'password123'
      })

      expect(result.user).toEqual(mockUser)
      expect(result.session).toEqual(mockSession)
      expect(result.profile).toEqual(mockProfile)
    })

    it('should handle sign in error', async () => {
      supabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: null, session: null },
        error: { message: 'Invalid credentials' }
      })

      await expect(
        authService.signIn('test@example.com', 'wrongpassword')
      ).rejects.toThrow('Invalid credentials')
    })

    it('should fallback to user metadata if profile not found', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        user_metadata: {
          fullname: 'Test User',
          role_id: 2,
          department_id: 3
        }
      }

      supabase.auth.signInWithPassword.mockResolvedValue({
        data: { user: mockUser, session: {} },
        error: null
      })

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => ({
              data: null,
              error: { message: 'Profile not found' }
            }))
          }))
        }))
      }))
      supabase.from = mockFrom

      const result = await authService.signIn('test@example.com', 'password')

      expect(result.profile.fullname).toBe('Test User')
      expect(result.profile.role_id).toBe(2)
    })
  })

  describe('authService.signOut', () => {
    it('should successfully sign out', async () => {
      supabase.auth.signOut.mockResolvedValue({ error: null })

      await authService.signOut()

      expect(supabase.auth.signOut).toHaveBeenCalled()
    })

    it('should handle sign out error', async () => {
      supabase.auth.signOut.mockResolvedValue({
        error: { message: 'Sign out failed' }
      })

      await expect(authService.signOut()).rejects.toThrow('Sign out failed')
    })
  })

  describe('authService.getSession', () => {
    it('should get current session', async () => {
      const mockSession = { access_token: 'token123', user: { id: '123' } }

      supabase.auth.getSession.mockResolvedValue({
        data: { session: mockSession },
        error: null
      })

      const result = await authService.getSession()

      expect(result).toEqual(mockSession)
    })

    it('should return null on session error', async () => {
      supabase.auth.getSession.mockResolvedValue({
        data: { session: null },
        error: { message: 'Session error' }
      })

      const result = await authService.getSession()

      expect(result).toBe(null)
    })
  })

  describe('authService.getCurrentUser', () => {
    it('should get current user', async () => {
      const mockUser = { id: 'user-123', email: 'test@example.com' }

      supabase.auth.getUser.mockResolvedValue({
        data: { user: mockUser },
        error: null
      })

      const result = await authService.getCurrentUser()

      expect(result).toEqual(mockUser)
    })

    it('should return null on user error', async () => {
      supabase.auth.getUser.mockResolvedValue({
        data: { user: null },
        error: { message: 'User error' }
      })

      const result = await authService.getCurrentUser()

      expect(result).toBe(null)
    })
  })

  describe('authService.onAuthStateChange', () => {
    it('should set up auth state change listener', () => {
      const mockCallback = vi.fn()
      const mockUnsubscribe = vi.fn()

      supabase.auth.onAuthStateChange.mockReturnValue({
        data: { subscription: { unsubscribe: mockUnsubscribe } }
      })

      authService.onAuthStateChange(mockCallback)

      // Just verify it was called, don't check the exact callback reference
      expect(supabase.auth.onAuthStateChange).toHaveBeenCalled()
    })
  })

  describe('authService.resetPassword', () => {
    it('should send password reset email', async () => {
      supabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null })

      await authService.resetPassword('test@example.com')

      expect(supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith(
        'test@example.com',
        expect.objectContaining({
          redirectTo: expect.stringContaining('/reset-password')
        })
      )
    })

    it('should handle reset password error', async () => {
      supabase.auth.resetPasswordForEmail.mockResolvedValue({
        error: { message: 'Reset failed' }
      })

      await expect(authService.resetPassword('test@example.com')).rejects.toThrow('Reset failed')
    })
  })

  describe('authService.updatePassword', () => {
    it('should update user password', async () => {
      supabase.auth.updateUser.mockResolvedValue({ error: null })

      await authService.updatePassword('newpassword123')

      expect(supabase.auth.updateUser).toHaveBeenCalledWith({
        password: 'newpassword123'
      })
    })

    it('should handle update password error', async () => {
      supabase.auth.updateUser.mockResolvedValue({
        error: { message: 'Update failed' }
      })

      await expect(authService.updatePassword('newpass')).rejects.toThrow('Update failed')
    })
  })

  describe('authService.getProfile', () => {
    it('should get full profile data from database', async () => {
      const mockProfile = {
        id: 'user-123',
        fullname: 'Test User',
        email: 'test@example.com',
        role_id: 2,
        department_id: 3,
        role: { role_id: 2, name: 'Manager' },
        department: { dept_id: 3, name: 'Engineering' }
      }

      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => ({
              data: mockProfile,
              error: null
            }))
          }))
        }))
      }))
      supabase.from = mockFrom

      const result = await authService.getProfile('user-123')

      expect(result).toEqual(mockProfile)
    })

    it('should return null on profile error', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => ({
              data: null,
              error: { message: 'Profile not found' }
            }))
          }))
        }))
      }))
      supabase.from = mockFrom

      const result = await authService.getProfile('nonexistent')

      expect(result).toBe(null)
    })
  })

  describe('getUserProfile helper', () => {
    it('should extract profile from user object', () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        created_at: '2024-01-01',
        user_metadata: {
          fullname: 'Test User',
          role_id: 2,
          department_id: 3,
          custom_field: 'value'
        }
      }

      const result = getUserProfile(mockUser)

      expect(result).toEqual({
        id: 'user-123',
        email: 'test@example.com',
        fullname: 'Test User',
        role_id: 2,
        department_id: 3,
        created_at: '2024-01-01',
        custom_field: 'value'
      })
    })

    it('should handle user without metadata', () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        created_at: '2024-01-01'
      }

      const result = getUserProfile(mockUser)

      expect(result.fullname).toBe('test@example.com')
      expect(result.role_id).toBeUndefined()
    })

    it('should return null for null user', () => {
      const result = getUserProfile(null)

      expect(result).toBe(null)
    })

    it('should return null for undefined user', () => {
      const result = getUserProfile(undefined)

      expect(result).toBe(null)
    })
  })
})
