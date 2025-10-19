import { ref, computed } from 'vue'
import { authService, getUserProfile } from './supabase.js'

// Global authentication state
const user = ref(null)
const session = ref(null)
const loading = ref(true)
const initialized = ref(false)
const profile = ref(null) // Store the full profile from database

// Computed properties
const isAuthenticated = computed(() => !!session.value && !!user.value)
const userProfile = computed(() => profile.value || (user.value ? getUserProfile(user.value) : null))

// Authentication store
export const useAuthStore = () => {
  // Initialize auth state from Supabase
  const initializeAuth = async () => {
    if (initialized.value) return

    try {
      loading.value = true
      
      // Get current session
      const currentSession = await authService.getSession()
      
      if (currentSession) {
        session.value = currentSession
        user.value = currentSession.user
        
        // Fetch full profile data from database
        if (currentSession.user?.id) {
          const fullProfile = await authService.getProfile(currentSession.user.id)
          if (fullProfile) {
            profile.value = fullProfile
            // Update sessionStorage with full profile
            sessionStorage.setItem('isLoggedIn', 'true')
            sessionStorage.setItem('profile', JSON.stringify(fullProfile))
          } else {
            // Fallback to user metadata if profile not found
            const metadataProfile = getUserProfile(currentSession.user)
            profile.value = metadataProfile
            sessionStorage.setItem('isLoggedIn', 'true')
            sessionStorage.setItem('profile', JSON.stringify(metadataProfile))
          }
        }
      } else {
        // Clear storage if no session
        sessionStorage.removeItem('isLoggedIn')
        sessionStorage.removeItem('profile')
      }

      // Listen for auth changes
      authService.onAuthStateChange(async (event, newSession) => {
        console.log('Auth state change:', event, newSession)
        
        session.value = newSession
        user.value = newSession?.user || null

        if (newSession?.user) {
          // Fetch full profile from database
          const fullProfile = await authService.getProfile(newSession.user.id)
          if (fullProfile) {
            profile.value = fullProfile
            sessionStorage.setItem('profile', JSON.stringify(fullProfile))
          } else {
            profile.value = getUserProfile(newSession.user)
            sessionStorage.setItem('profile', JSON.stringify(getUserProfile(newSession.user)))
          }
          sessionStorage.setItem('isLoggedIn', 'true')
          window.dispatchEvent(new Event('login-success'))
        } else {
          profile.value = null
          sessionStorage.removeItem('isLoggedIn')
          sessionStorage.removeItem('profile')
          window.dispatchEvent(new Event('logout'))
        }
      })

      initialized.value = true
    } catch (error) {
      console.error('Error initializing auth:', error)
    } finally {
      loading.value = false
    }
  }

  // Login function
  const login = async (email, password) => {
    try {
      const authResponse = await authService.signIn(email, password)
      // Store the full profile data
      if (authResponse.profile) {
        profile.value = authResponse.profile
      }
      // State will be updated automatically via onAuthStateChange
      return authResponse
    } catch (error) {
      throw error
    }
  }

  // Signup function
  const signup = async (email, password, fullname, role_id, department_id) => {
    try {
      const authResponse = await authService.signUp(email, password, fullname, role_id, department_id)
      // Store the profile data
      if (authResponse.profile) {
        profile.value = authResponse.profile
      }
      // State will be updated automatically via onAuthStateChange
      return authResponse
    } catch (error) {
      throw error
    }
  }

  // Logout function
  const logout = async () => {
    try {
      await authService.signOut()
      profile.value = null
      // State will be updated automatically via onAuthStateChange
    } catch (error) {
      console.error('Logout error:', error)
      throw error
    }
  }

  // Check if user has specific role
  const hasRole = (roleName) => {
    if (!user.value) return false
    const userRole = user.value.user_metadata?.role_id
    // You can implement role checking logic here
    return true // Placeholder
  }

  // Get user's department
  const getUserDepartment = () => {
    if (!user.value) return null
    return user.value.user_metadata?.department_id
  }

  return {
    // State
    user: computed(() => user.value),
    session: computed(() => session.value),
    loading: computed(() => loading.value),
    isAuthenticated,
    userProfile,
    initialized: computed(() => initialized.value),

    // Actions
    initializeAuth,
    login,
    signup,
    logout,
    hasRole,
    getUserDepartment
  }
}

// Export reactive state for direct access
export const authState = {
  user,
  session,
  loading,
  isAuthenticated,
  userProfile,
  initialized
}