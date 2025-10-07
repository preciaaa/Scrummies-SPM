<script setup>
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from './services/authStore.js'

const router = useRouter()
const { isAuthenticated, logout, initializeAuth, loading, userProfile } = useAuthStore()

// Initialize authentication when app loads
onMounted(async () => {
  await initializeAuth()
})

async function handleLogout() {
    if (window.confirm('Are you sure you want to log out?')) {
        try {
            await logout()
            router.push('/')
        } catch (error) {
            console.error('Logout error:', error)
            // Fallback: clear storage and redirect anyway
            sessionStorage.removeItem('isLoggedIn')
            sessionStorage.removeItem('profile')
            router.push('/')
        }
    }
}
</script>

<template>
    <div id="app">
        <!-- Header -->
        <header v-if="isAuthenticated && !loading" class="app-header">
            <div class="container">
                <h1 class="brand">Smart Task Management System</h1>
                <nav class="nav-links">
                    <router-link to="/home">Home</router-link>
                    <router-link to="/activity"> Activity </router-link>
                    <router-link to="/employees"> Employees </router-link>
                    <router-link to="/projects"> Projects </router-link>
                    <router-link to="/calendar"> 📅 Calendar </router-link>
                    <router-link to="/role-test" class="test-link">🧪 Role Test</router-link>
                    <span v-if="userProfile" class="user-greeting">Welcome, {{ userProfile.fullname }}!</span>
                    <a href="#" @click.prevent="handleLogout">Logout</a>
                </nav>
            </div>
        </header>

        <!-- Loading State -->
        <div v-if="loading" class="loading-container">
            <div class="spinner"></div>
            <p>Loading...</p>
        </div>

        <!-- Main Content -->
        <main v-else class="app-main">
            <router-view />
        </main>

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
    align-items: center;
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

.user-greeting {
    color: #666;
    font-size: 0.9rem;
    font-style: italic;
}

.test-link {
    background: linear-gradient(45deg, #ff6b6b, #4ecdc4);
    color: white !important;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    font-size: 0.8rem;
    font-weight: 600;
}

/* Main Content */
/* After main.css is loaded */

.app-main > * {
    justify-content: flex-center;
    width: 100%;
}

/* Loading State */
.loading-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    gap: 1rem;
}

.spinner {
    border: 4px solid #f3f3f3;
    border-top: 4px solid #000;
    border-radius: 50%;
    width: 40px;
    height: 40px;
    animation: spin 1s linear infinite;
}

@keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
}
</style>