<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from './services/authStore.js'
import Notification from '@/components/notification/Notification.vue'

const router = useRouter()
const route = useRoute()
const { isAuthenticated, logout, initializeAuth, loading, userProfile } = useAuthStore()

// Initialize authentication when app loads
onMounted(async () => {
    await initializeAuth()
})

const roleMapping = {
    1: 'director',
    2: 'manager',
    3: 'employee',
    4: 'intern',
    5: 'hr'
}

const resolvedRole = computed(() => {
    const profile = userProfile.value

    if (!profile) {
        return null
    }

    // Priority 1: Check for role object from database (most reliable for old accounts)
    if (profile.role?.name) {
        return profile.role.name.toLowerCase()
    }

    // Priority 2: Check for role_id and map it
    const roleId = Number(profile.role_id ?? profile.roleId)
    if (!Number.isNaN(roleId) && roleMapping[roleId]) {
        return roleMapping[roleId]
    }

    // Priority 3: Check for string role
    if (typeof profile.role === 'string') {
        return profile.role.toLowerCase()
    }

    // Priority 4: Check for metadata role names
    const metadataRole = profile.role_name || profile.roleName
    if (typeof metadataRole === 'string') {
        return metadataRole.toLowerCase()
    }

    return null
})

const calendarMenu = computed(() => {
    const items = {
        personal: { label: 'Personal Schedule', name: 'PersonalCalendar' },
        department: { label: 'Department Schedule', name: 'DepartmentCalendar' },
        team: { label: 'Team Schedule', name: 'TeamCalendar' }
    }

    if (resolvedRole.value === 'director') {
        return {
            type: 'dropdown',
            items: [items.personal, items.department]
        }
    }

    if (resolvedRole.value === 'manager') {
        return {
            type: 'dropdown',
            items: [items.personal, items.team]
        }
    }

    return {
        type: 'link',
        name: items.personal.name
    }
})

const calendarMenuOpen = ref(false)

const isCalendarRouteActive = computed(() => {
    const current = route.name
    if (!current) return false

    if (calendarMenu.value.type === 'dropdown') {
        return calendarMenu.value.items.some(item => item.name === current)
    }

    return calendarMenu.value.name === current
})

watch(() => route.fullPath, () => {
    calendarMenuOpen.value = false
})

watch(() => calendarMenu.value.type, () => {
    calendarMenuOpen.value = false
})

function handleDropdownLeave() {
    // Add a small delay to prevent immediate closing when moving between elements
    setTimeout(() => {
        calendarMenuOpen.value = false
    }, 350)
}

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
                    <router-link to="/reports"> Reports </router-link>
                    <div v-if="calendarMenu.type === 'dropdown'" class="nav-dropdown"
                        @mouseenter="calendarMenuOpen = true" @mouseleave="handleDropdownLeave">
                        <button type="button" class="dropdown-toggle" :class="{ active: isCalendarRouteActive }"
                            @click="calendarMenuOpen = !calendarMenuOpen">
                            <span>Calendar</span>
                            <svg class="dropdown-icon" width="10" height="10" viewBox="0 0 12 12" aria-hidden="true"
                                :class="{ open: calendarMenuOpen }">
                                <path d="M2 4l4 4 4-4" stroke="currentColor" stroke-width="1.5" fill="none" />
                            </svg>
                        </button>
                        <div v-if="calendarMenuOpen" class="dropdown-menu" @mouseenter="calendarMenuOpen = true">
                            <router-link v-for="item in calendarMenu.items" :key="item.name" class="dropdown-item"
                                :class="{ active: route.name === item.name }" :to="{ name: item.name }"
                                @click="calendarMenuOpen = false">
                                {{ item.label }}
                            </router-link>
                        </div>
                    </div>
                    <router-link v-else :to="{ name: calendarMenu.name }"
                        :class="{ 'router-link-exact-active': isCalendarRouteActive }">
                        Calendar
                    </router-link>
                    <router-link to="/role-test" class="test-link">🧪 Role Test</router-link>
                    <span v-if="userProfile" class="user-greeting">Welcome, {{ userProfile.fullname }}!</span>
                    <Notification :user-id="userProfile.id" />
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
    background: #f8f5f2;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    font-size: 18px;
}

/* Header */
.app-header {
    background: #1a2340;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
    padding: 1rem 2rem;
    position: sticky;
    top: 0;
    z-index: 200;
}

.container {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.brand {
    font-size: 1.5rem;
    font-weight: 600;
    color: #fff;
    margin: 0;
}

/* Navigation */
.nav-links {
    display: flex;
    gap: 1.5rem;
    align-items: center;
}

.nav-dropdown {
    position: relative;
}

.dropdown-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: transparent;
    border: none;
    color: #fff;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    padding: 0;
    transition: color 0.2s ease;
    appearance: none;
}

.dropdown-toggle:hover,
.dropdown-toggle.active {
    color: #e0e7ff;
    font-weight: 600;
}

.dropdown-toggle::after {
    display: none;
}

.dropdown-icon {
    transition: transform 0.2s ease;
    flex-shrink: 0;
    margin-left: 2px;
    color: inherit;
}

.dropdown-icon.open {
    transform: rotate(180deg);
}

.dropdown-menu {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    background: #fff;
    border: 1px solid #e0e0e0;
    border-radius: 6px;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
    min-width: 200px;
    padding: 8px 0;
    display: flex;
    flex-direction: column;
    z-index: 300;
}

.dropdown-item {
    padding: 12px 16px;
    color: #1a2340;
    font-weight: 500;
    transition: background-color 0.2s ease, color 0.2s ease;
    cursor: pointer;
    white-space: nowrap;
    display: block;
}

.dropdown-item:hover {
    background-color: #e0e7ff;
    color: #1a2340;
}

.dropdown-item.active {
    background-color: #f1f3f4;
    color: #1a2340;
    font-weight: 600;
}

.dropdown-menu .dropdown-item,
.dropdown-menu .dropdown-item:link,
.dropdown-menu .dropdown-item:visited {
    color: #1a2340 !important;
}

.nav-links a {
    color: #fff;
    font-weight: 500;
    transition: color 0.2s ease;
}

.nav-links a:hover,
.nav-links a.router-link-exact-active {
    color: #e0e7ff;
    font-weight: 600;
}

.user-greeting {
    color: #fff;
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

.app-main {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
}

.app-main>* {
    flex: 1;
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
    0% {
        transform: rotate(0deg);
    }

    100% {
        transform: rotate(360deg);
    }
}

/* Responsive Design */
@media (max-width: 768px) {
    .app-header {
        padding: 0.75rem 1rem;
    }

    .brand {
        font-size: 1.25rem;
    }

    .nav-links {
        gap: 1rem;
        flex-wrap: wrap;
    }

    .dropdown-toggle {
        font-size: 0.9rem;
    }

    .dropdown-menu {
        min-width: 160px;
        left: auto;
        right: 0;
    }
}

@media (max-width: 480px) {
    .app-header {
        padding: 0.5rem 0.75rem;
    }

    .container {
        flex-direction: column;
        gap: 0.75rem;
        align-items: flex-start;
    }

    .brand {
        font-size: 1.1rem;
    }

    .nav-links {
        width: 100%;
        justify-content: space-between;
        gap: 0.5rem;
    }

    .dropdown-toggle {
        font-size: 0.85rem;
    }
}
</style>
