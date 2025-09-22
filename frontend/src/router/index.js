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
  ],
})

export default router
