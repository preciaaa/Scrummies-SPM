
<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
const fullname = ref(sessionStorage.getItem('fullname') || '')
const router = useRouter()

onMounted(() => {
  if (sessionStorage.getItem('isLoggedIn') !== 'true') {
    router.push('/login')
  }
})
</script>

<template>
  <div class="home">
    <h1>Dashboard</h1>
    <p>Welcome back {{ fullname }}! You are now logged in.</p>
  </div>
</template>

<style scoped>
.home {
  padding: 2rem;
}
</style>
