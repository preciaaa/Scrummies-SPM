<script setup>
// Your Vue component <script setup>
import { ref, onMounted } from 'vue'
import apiService from '@/services/apiService'

const profiles = ref([])
const loading = ref(true)
const error = ref(null)

// Replace your Supabase getprofiles function
async function getProfiles() {
    try {
        console.log('Fetching profiles from backend...')
        loading.value = true
        
        const response = await apiService.getProfiles()
        profiles.value = response.data.profiles || []
        console.log('API response:', response)
        console.log('Profiles.value:', profiles.value)
        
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
</script>

<template>
  <div>
    <div v-if="loading">Loading users...</div>
    <div v-else-if="error" style="color: red;">Error: {{ error }}</div>
    <div v-else-if="profiles.length === 0">No profiles found</div>
    <ul v-else>
      <li v-for="profile in profiles" :key="profile.id">
        ID: {{ profile.id }} - Name: {{ profile.fullname }} - Role id: {{ profile.role_id }}
      </li>
    </ul>
  </div>
</template>