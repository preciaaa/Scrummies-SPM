<script setup>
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
</script>

<template>
    <div id="app">
        <!-- Header -->
        <header class="app-header">
            <div class="container">
                <h1 class="brand">Smart Task Management System</h1>
                <nav class="nav-links">
                    <router-link to="/">Home</router-link>
                    <router-link to="/signup">Sign Up</router-link>
                    <router-link to="/login">Login</router-link>
                </nav>
            </div>
        </header>

        <!-- Main Content
    <main class="app-main">
      <router-view />
    </main> -->

        <!-- <div>
            <div v-if="loading">Loading users...</div>
            <div v-else-if="error" style="color: red;">Error: {{ error }}</div>
            <div v-else-if="profiles.length === 0">No profiles found</div>
            <ul v-else>
                <li v-for="profile in profiles" :key="profile.id">
                    ID: {{ profile.id }} - Name: {{ profile.fullname }} - Email: {{ profile.email }}
                </li>
            </ul>
        </div> -->
        <Login/>
    </div>
</template>

<style scoped>
/* Reset default link styles */
a {
    text-decoration: none;
    color: inherit;
}

/* Layout */
#app {
    font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
    background: #f9f9fb;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
}

/* Header */
.app-header {
    background: #fff;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
    padding: 1rem 2rem;
    position: sticky;
    top: 0;
    z-index: 100;
}

.container {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.brand {
    font-size: 1.5rem;
    font-weight: 600;
    color: #222;
    margin: 0;
}

/* Navigation */
.nav-links {
    display: flex;
    gap: 1.5rem;
}

.nav-links a {
    color: #444;
    font-weight: 500;
    transition: color 0.2s ease;
}

.nav-links a:hover,
.nav-links a.router-link-exact-active {
    color: #000;
    font-weight: 600;
}

/* Main Content */
.app-main {
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding: 2rem 1rem;
}
</style>