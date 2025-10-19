<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import Dashboard from '@/components/Dashboard.vue'

const storedProfile = sessionStorage.getItem('profile')
console.log(storedProfile)
const profile = ref(storedProfile ? JSON.parse(storedProfile) : null)
const router = useRouter()

onMounted(() => {
  if (sessionStorage.getItem('isLoggedIn') !== 'true') {
    router.push('/login')
  }
})
</script>

<template>
  <div class="home" style="min-height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center;">
    <Dashboard v-if="profile" :user="profile" :project-id="profile.default_project_id || 1"/>
  </div>
</template>
