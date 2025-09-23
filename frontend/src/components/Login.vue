<script setup>
import { ref } from 'vue'
import axios from 'axios'
import { useRouter } from 'vue-router'

const email = ref('')
const password = ref('')
const message = ref('')
const router = useRouter()
const profile = ref(null) // reactive profile

async function handleSignIn() {
  try {
    const response = await axios.post('http://localhost:5000/api/profiles/auth', {
      email: email.value,
      password: password.value,
    })

    console.log(response.data)
    profile.value = response.data.profile   // ✅ assign to the ref

    // clear form
    email.value = ''
    password.value = ''

    // Save session
    sessionStorage.setItem('isLoggedIn', 'true')
    sessionStorage.setItem('profile', JSON.stringify(profile.value)) 
    window.dispatchEvent(new Event('login-success'))
    
    message.value = `Welcome back ${profile.value.fullname}! You are now logged in.`

    setTimeout(() => {
      router.push({ name: 'home' })
    }, 1200)
  } catch (error) {
    console.error('Error during sign-in:', error)
    message.value = `❌ ${error.response?.data?.error || error.message}`
  }
}
</script>

<template>
  <div class="card">
    <h3 class="mb-1">Sign In</h3>
    <p class="text-muted mb-3">
      Enter your email and password to access your dashboard
    </p>

    <form @submit.prevent="handleSignIn">
      <div>
        <label>Email</label>
        <input v-model="email" type="email" placeholder="Enter your email" required />
      </div>

      <div>
        <label>Password</label>
        <input v-model="password" type="password" placeholder="Enter your password" required />
      </div>

      <button type="submit" class="btn btn-dark">Sign In</button>
    </form>

    <p class="mt-3 text-center text-muted">
      <router-link to="/signup"><strong>Create new employee account</strong></router-link>
    </p>

    <p class="mt-3 text-center" :class="message.startsWith('Welcome') ? 'text-success' : 'text-danger'">
      {{ message }}
    </p>

    <div v-if="profile" class="profile-info mt-3">
      <p><strong>Name:</strong> {{ profile.fullname }}</p>
      <p><strong>Role:</strong> {{ profile.role_id }}</p>
      <p><strong>Department:</strong> {{ profile.department_id }}</p>
    </div>
  </div>
</template>

<style scoped>
.mb-1 {
  margin-bottom: 0.5rem;
}

.mb-3 {
  margin-bottom: 1rem;
}

.mt-3 {
  margin-top: 1rem;
}

.text-muted {
  color: var(--vt-c-text-light-2);
}

.profile-info {
  padding: 1rem;
  border-radius: 6px;
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
}
</style>