import { createClient } from '@supabase/supabase-js'

// Initialize Supabase client
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Authentication service
export const authService = {
  // Sign up with email and password
  async signUp(email, password, fullname, role_id, department_id) {
    try {
      // First, create the auth user
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            fullname,
            role_id,
            department_id,
          }
        }
      })

      if (error) throw error

      // If user was created successfully and we have a user ID, create profile
      if (data.user && data.user.id) {
        try {
          // Insert into profiles table
          const { error: profileError } = await supabase
            .from('profiles')
            .insert({
              id: data.user.id,  // Use auth user ID as profile ID
              fullname,
              email,
              role_id: parseInt(role_id),
              department_id: parseInt(department_id),
              created_at: new Date().toISOString()
            })

          if (profileError) {
            console.error('Profile creation error:', profileError)
            // Don't throw here - auth user was created successfully
            // You might want to handle this differently based on your needs
          }
        } catch (profileError) {
          console.error('Error creating profile:', profileError)
        }
      }

      return {
        user: data.user,
        session: data.session,
        profile: {
          id: data.user?.id,
          fullname,
          email,
          role_id,
          department_id,
          ...data.user?.user_metadata
        }
      }
    } catch (error) {
      console.error('Sign up error:', error)
      throw new Error(error.message || 'Sign up failed')
    }
  },

  // Sign in with email and password
  async signIn(email, password) {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) throw error

      // Fetch full profile data from profiles table
      let profile = null
      if (data.user?.id) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select(`
            *,
            role:role_id(role_id, name),
            department:department_id(dept_id, name)
          `)
          .eq('id', data.user.id)
          .single()

        if (!profileError && profileData) {
          profile = profileData
        } else {
          // Fallback to user metadata if profile not found
          profile = {
            id: data.user.id,
            fullname: data.user?.user_metadata?.fullname || data.user?.email,
            email: data.user?.email,
            role_id: data.user?.user_metadata?.role_id,
            department_id: data.user?.user_metadata?.department_id,
            ...data.user?.user_metadata
          }
        }
      }

      return {
        user: data.user,
        session: data.session,
        profile
      }
    } catch (error) {
      console.error('Sign in error:', error)
      throw new Error(error.message || 'Sign in failed')
    }
  },

  // Sign out
  async signOut() {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } catch (error) {
      console.error('Sign out error:', error)
      throw new Error(error.message || 'Sign out failed')
    }
  },

  // Get current session
  async getSession() {
    try {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error) throw error
      return session
    } catch (error) {
      console.error('Get session error:', error)
      return null
    }
  },

  // Get current user
  async getCurrentUser() {
    try {
      const { data: { user }, error } = await supabase.auth.getUser()
      if (error) throw error
      return user
    } catch (error) {
      console.error('Get user error:', error)
      return null
    }
  },

  // Listen to auth state changes
  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session)
    })
  },

  // Reset password
  async resetPassword(email) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      })
      if (error) throw error
    } catch (error) {
      console.error('Reset password error:', error)
      throw new Error(error.message || 'Password reset failed')
    }
  },

  // Update password
  async updatePassword(newPassword) {
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      })
      if (error) throw error
    } catch (error) {
      console.error('Update password error:', error)
      throw new Error(error.message || 'Password update failed')
    }
  },

  // Get full profile data from profiles table
  async getProfile(userId) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          *,
          role:role_id(role_id, name),
          department:department_id(dept_id, name)
        `)
        .eq('id', userId)
        .single()

      if (error) throw error
      return data
    } catch (error) {
      console.error('Get profile error:', error)
      return null
    }
  }
}

// Helper function to get profile data from user
export const getUserProfile = (user) => {
  if (!user) return null
  
  return {
    id: user.id,
    email: user.email,
    fullname: user.user_metadata?.fullname || user.email,
    role_id: user.user_metadata?.role_id,
    department_id: user.user_metadata?.department_id,
    created_at: user.created_at,
    ...user.user_metadata
  }
}

export default supabase