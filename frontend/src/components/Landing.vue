<!-- <script setup>
// Your Vue component <script setup>
import { ref, onMounted } from 'vue'
import apiService from '@/services/apiService'
import Login from './views/LoginView.vue'

const profiles = ref([])
const loading = ref(true)
const error = ref(null)

// Replace your Supabase getprofiles function
async function getProfiles() {
    try {
        console.log('Fetching profiles from backend...')
        loading.value = true

        const response = await apiService.getProfiles()
        console.log()
        profiles.value = response.data.profiles || []
        // console.log('API response:', response)
        // console.log('Profiles.value:', profiles)

        console.log('profiles fetched:', profiles.value)
    } catch (err) {
        console.error('Error fetching profiles:', err)
        error.value = err.response?.data?.error || err.message
    } finally {
        loading.value = false
    }
}

// Add functions for other operations
async function createProfile(userData) {
    try {
        const response = await apiService.createProfile(userData)
        profiles.value.push(response.data.profile)
        return response.data.profile
    } catch (err) {
        console.error('Error creating user:', err)
        throw err
    }
}

async function updateProfile(id, userData) {
    try {
        const response = await apiService.updateProfile(id, userData)
        const index = profiles.value.findIndex(user => user.id === id)
        if (index !== -1) {
            profiles.value[index] = response.data.profile
        }
        return response.data.profile
    } catch (err) {
        console.error('Error updating user:', err)
        throw err
    }
}

async function deleteProfile(id) {
    try {
        await apiService.deleteProfile(id)
        profiles.value = profiles.value.filter(user => user.id !== id)
    } catch (err) {
        console.error('Error deleting user:', err)
        throw err
    }
}

onMounted(() => {
    getProfiles()
})
</script> -->

<template>
  <div class="landing">
    <h1>Welcome to Smart Task Management</h1>
    <p class="tagline">Manage your tasks, roles, and employees with ease.</p>

    <div class="actions">
      <router-link class="btn btn-dark" to="/login">Login</router-link>
      <router-link class="btn btn-light" to="/signup">Sign Up</router-link>
    </div>
  </div>
</template>

<style scoped>
.landing {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  min-height: 70vh;
  padding: 2rem;
}

h1 {
  font-size: 2rem;
  margin-bottom: 0.5rem;
}

.tagline {
  color: #555;
  margin-bottom: 2rem;
}

.actions {
  display: flex;
  gap: 1rem;
}

.btn {
  padding: 0.75rem 1.5rem;
  border-radius: 6px;
  text-decoration: none;
  font-weight: 600;
  transition: all 0.2s ease;
}

.btn-dark {
  background: #000;
  color: #fff;
}

.btn-dark:hover {
  background: #333;
}

.btn-light {
  background: #eee;
  color: #222;
}

.btn-light:hover {
  background: #ddd;
}
</style>
