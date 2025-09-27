import { createRouter, createWebHistory } from 'vue-router'
import { authService } from '../services/supabase.js'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'landing',
      component: () => import('../components/Landing.vue'),
      meta: { redirectIfAuthenticated: true }
    },
    {
      path: '/home',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/activity',
      name: 'activity',
      component: () => import('../components/Activity.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/employees',
      name: 'employees',
      component: () => import('../components/Employees.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/projects',
      name: 'projects',
      component: () => import('../components/Projects.vue'),
      meta: { requiresAuth: true }
    },
  ],
})

// Add navigation guard for protected routes using Supabase auth
router.beforeEach(async (to, from, next) => {
  const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
  const redirectIfAuthenticated = to.matched.some(record => record.meta.redirectIfAuthenticated)

  if (!requiresAuth && !redirectIfAuthenticated) {
    next()
    return
  }

  // Check if user is authenticated via Supabase
  const session = await authService.getSession()

  if (requiresAuth && !session) {
    // Not authenticated, redirect to landing
    next({ name: 'landing' })
    return
  }

  if (redirectIfAuthenticated && session) {
    // Already authenticated, send to home instead of showing login
    next({ name: 'home' })
    return
  }

  next()
})

export default router
