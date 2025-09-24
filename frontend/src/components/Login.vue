<script setup>
import { ref } from 'vue'
import axios from 'axios'
import { useRouter } from 'vue-router'

const email = ref('')
const password = ref('')
const message = ref('')
const router = useRouter()
const profile = ref(null)

// popup + spinner state
const showPopup = ref(false)
const loading = ref(false)

async function handleSignIn() {
  try {
    const response = await axios.post('http://localhost:5000/api/profiles/auth', {
      email: email.value,
      password: password.value,
    })

    console.log(response.data)
    profile.value = response.data.profile

    // clear form
    email.value = ''
    password.value = ''

    // Save session
    sessionStorage.setItem('isLoggedIn', 'true')
    sessionStorage.setItem('profile', JSON.stringify(profile.value))
    window.dispatchEvent(new Event('login-success'))

    message.value = `Welcome back ${profile.value.fullname}! Logging you in...`

    // Show popup with spinner
    showPopup.value = true
    loading.value = true

    setTimeout(() => {
      loading.value = false
      router.push('/home') // ✅ redirect after 2s
    }, 2000)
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

    <!-- Popup modal -->
    <div v-if="showPopup" class="popup-overlay">
      <div class="popup">
        <p>{{ message }}</p>
        <div v-if="loading" class="spinner"></div>
        <small>Redirecting to dashboard...</small>
      </div>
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

/* Popup styles */
.popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0,0,0,0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.popup {
  background: white;
  padding: 2rem;
  border-radius: 12px;
  text-align: center;
  box-shadow: 0 4px 12px rgba(0,0,0,0.2);
}

/* Simple CSS spinner */
.spinner {
  margin: 1rem auto;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #000;
  border-radius: 50%;
  width: 30px;
  height: 30px;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>
