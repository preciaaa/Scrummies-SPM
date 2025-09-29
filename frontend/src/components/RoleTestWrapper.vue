<template>
  <div class="role-test-wrapper">
    <RoleAccessTest v-if="user" :user="user" />
    <div v-else class="loading-container">
      <div class="alert alert-info">
        <h5>Loading user data...</h5>
        <p>Please wait while we fetch your profile information.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import RoleAccessTest from './RoleAccessTest.vue'
import { authService } from '../services/supabase.js'
import { ROLES } from '../utils/rbac.js'

const user = ref(null)
const router = useRouter()

onMounted(async () => {
  try {
    // First check if user is authenticated
    const session = await authService.getSession()
    if (!session) {
      router.push('/')
      return
    }

    // Try to get user data from session storage first (for performance)
    const storedProfile = sessionStorage.getItem('profile')
    
    if (storedProfile) {
      const profile = JSON.parse(storedProfile)
      user.value = {
        ...profile,
        // Ensure we have a proper role string for RBAC
        role: mapRoleToString(profile)
      }
    } else {
      // Fallback to fetching from auth service
      const currentUser = await authService.getCurrentUser()
      if (currentUser) {
        const profile = await authService.getProfile(currentUser.id)
        if (profile) {
          user.value = {
            ...profile,
            role: mapRoleToString(profile)
          }
        } else {
          // Use basic user data if profile not found
          user.value = {
            id: currentUser.id,
            fullname: currentUser.user_metadata?.fullname || currentUser.email,
            email: currentUser.email,
            role: ROLES.EMPLOYEE // Default to employee if no role data
          }
        }
      }
    }
  } catch (error) {
    console.error('Error loading user data for role test:', error)
    // Provide a fallback test user
    user.value = {
      id: 'test-user',
      fullname: 'Test User (Error Loading)',
      email: 'test@example.com',
      role: ROLES.EMPLOYEE
    }
  }
})

// Helper function to map role data to string
function mapRoleToString(profile) {
  // Check for role object with name property
  if (profile?.role?.name) {
    return profile.role.name.toLowerCase()
  }
  
  // Check for direct role_id
  if (profile?.role_id) {
    // Map role_id to role name - corrected mapping based on backend
    const roleMapping = {
      1: ROLES.DIRECTOR,   // Director
      2: ROLES.MANAGER,    // Manager
      3: ROLES.EMPLOYEE,   // Employee
      4: ROLES.INTERN      // Intern
    }
    return roleMapping[profile.role_id] || ROLES.EMPLOYEE
  }
  
  // Check if role is directly stored as string
  if (profile?.role && typeof profile.role === 'string') {
    return profile.role.toLowerCase()
  }
  
  return ROLES.EMPLOYEE // Default fallback
}
</script>

<style scoped>
.role-test-wrapper {
  min-height: 400px;
}

.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.alert {
  max-width: 500px;
  text-align: center;
}
</style>