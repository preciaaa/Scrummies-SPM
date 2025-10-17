import { createRouter, createWebHistory } from 'vue-router'
import { authService } from '../services/supabase.js'
import { canAccessRoute } from '../utils/rbac.js'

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
   {
    path: '/projects/:id',
    name: 'ProjectDetails',
    component: () => import('../components/project/[id].vue'),
    meta: { requiresAuth: true },
    props: true
  },
    {
      path: '/projects/:id/calendar',
      name: 'ProjectCalendar',
      component: () => import('../components/ProjectTeamCalendar.vue'),
      meta: { requiresAuth: true },
      props: true
    },
    {
      path: '/calendar/personal',
      name: 'PersonalCalendar',
      component: () => import('../views/calendar/PersonalCalendar.vue'),
      meta: { requiresAuth: true, allowedRoles: ['director', 'manager', 'employee', 'intern', 'hr'] }
    },
    {
      path: '/calendar/department',
      name: 'DepartmentCalendar',
      component: () => import('../views/calendar/DepartmentCalendar.vue'),
      meta: { requiresAuth: true, allowedRoles: ['director'] }
    },
    {
      path: '/calendar/team',
      name: 'TeamCalendar',
      component: () => import('../views/calendar/TeamCalendar.vue'),
      meta: { requiresAuth: true, allowedRoles: ['director', 'manager'] }
    },
    {
      path: '/reports',
      name: 'reports',
      component: () => import('../components/Reports.vue'),
      meta: { requiresAuth: true, allowedRoles: ['director', 'manager', 'hr', 'employee'] }
    },
    {
      path: '/role-test',
      name: 'role-test',
      component: () => import('../components/RoleTestWrapper.vue'),
      meta: { requiresAuth: true }
    },
  ],
})

// Add navigation guard for protected routes using Supabase auth and RBAC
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

  // Additional role-based access control for authenticated routes
  if (requiresAuth && session) {
    try {
      // Get current user and their profile data
      const user = await authService.getCurrentUser()
      if (user?.id) {
        const userProfile = await authService.getProfile(user.id)
        
        // Extract role from profile data - check both role object and role_id
        let userRole = null
        if (userProfile?.role?.name) {
          userRole = userProfile.role.name.toLowerCase()
        } else if (userProfile?.role_id) {
          // Map role_id to role name - corrected mapping based on backend
          const roleMapping = { 1: 'director', 2: 'manager', 3: 'employee', 4: 'intern' }
          userRole = roleMapping[userProfile.role_id]
        }
        
        const allowedRoles = to.matched.reduce((roles, record) => {
          if (Array.isArray(record.meta?.allowedRoles)) {
            return record.meta.allowedRoles
          }
          return roles
        }, undefined)

        if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
          if (!userRole || !allowedRoles.includes(userRole)) {
            console.warn(`Access denied: User with role '${userRole}' cannot access '${to.name}' route (role restricted)`)
            next({ name: 'home' })
            return
          }
        }

        // Check if user has permission to access this route
        if (userRole && !canAccessRoute(userRole, to.name)) {
          console.warn(`Access denied: User with role '${userRole}' cannot access '${to.name}' route`)
          // Redirect to home if user doesn't have permission
          next({ name: 'home' })
          return
        }
      }
    } catch (error) {
      console.error('Error checking route permissions:', error)
      // On error, allow access but log the issue for debugging
    }
  }

  next()
})

export default router
