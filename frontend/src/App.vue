<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()
const isLoggedIn = ref(sessionStorage.getItem('isLoggedIn') === 'true')

function handleLogout() {
    if (window.confirm('Are you sure you want to log out?')) {
        sessionStorage.removeItem('isLoggedIn')
        isLoggedIn.value = false
        router.push('/login')
    }
}

function updateLoginState() {
    isLoggedIn.value = sessionStorage.getItem('isLoggedIn') === 'true'
}

window.addEventListener('storage', updateLoginState)
window.addEventListener('login-success', updateLoginState)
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
                        <template v-if="!isLoggedIn">
                            <router-link to="/login">Login</router-link>
                        </template>
                        <template v-else>
                            <router-link to="/activity"> Activity </router-link>
                            <router-link to="/employees"> Employees </router-link>
                            <router-link to="/projects"> Projects </router-link>
                            <a href="#" @click.prevent="handleLogout">Logout</a>
                        </template>
                </nav>
            </div>
        </header>

        <!-- Main Content -->
    <main class="app-main">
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