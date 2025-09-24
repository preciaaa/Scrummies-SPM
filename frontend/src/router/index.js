import { createRouter, createWebHistory } from 'vue-router'
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'landing',
      component: () => import('../components/Landing.vue'), 
    },
    {
      path: '/home',
      name: 'home',
      component: () => import('../views/HomeView.vue'), 
    },
    {
      path: '/signup',
      name: 'signup',
      component: () => import('../components/SignUp.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('../components/Login.vue'),
    },
    {
      path: '/activity',
      name: 'activity',
      component: () => import('../components/Activity.vue'),
    },
    {
      path: '/employees',
      name: 'employees',
      component: () => import('../components/Employees.vue'),
    },
    {
      path: '/projects',
      name: 'projects',
      component: () => import('../components/Projects.vue'),
    },
    {
      path: '/task/:id',
      name: 'taskdetails',
      component: () => import('../components/taskdetails.vue'),
      props: true
    },
  ],
})

// Add navigation guard for protected routes
router.beforeEach((to, from, next) => {
  const isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true'
  if (to.name === 'home' && !isLoggedIn) {
    next({ name: 'login' })
  } else if ((to.name === 'login' || to.name === 'signup') && isLoggedIn) {
    next({ name: 'home' })
  } else {
    next()
  }
})
export default router
