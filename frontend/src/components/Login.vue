<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../services/authStore.js'

const email = ref('')
const password = ref('')
const message = ref('')
const router = useRouter()
const profile = ref(null)

// popup + spinner state
const showPopup = ref(false)
const loading = ref(false)

// Use auth store
const { login } = useAuthStore()

async function handleSignIn() {
  try {
    // Clear any previous error messages
    message.value = ''

    const authResponse = await login(email.value, password.value)
    
    console.log('Auth response:', authResponse)
    profile.value = authResponse.profile

    // clear form
    email.value = ''
    password.value = ''

    message.value = `Welcome back ${profile.value.fullname}!`

    // Show popup with spinner
    showPopup.value = true
    loading.value = true

    setTimeout(() => {
      router.push('/home') // redirect after 2s
    }, 2000)
  } catch (error) {
    console.error('Error during sign-in:', error)
    message.value = `❌ ${error.message}`
  }
}
</script>

<template>
  <div class="login-form">
    <h2 class="title">Login</h2>

    <form @submit.prevent="handleSignIn" class="form">
      <!-- Error Message Display -->
      <div v-if="message && message.includes('❌')" class="error-message">
        {{ message }}
      </div>

      <div class="form-group">
        <input v-model="email" type="email" placeholder="Email" required />
      </div>

      <div class="form-group">
        <input v-model="password" type="password" placeholder="Password" required />
      </div>

      <button type="submit" class="btn-login">Log in</button>
    </form>

    <!-- <p class="signup-link">
      Don’t have an account yet?
      <a href="#" @click.prevent="$emit('switchTab', 'signup')">Create account</a>
    </p> -->

    <!-- Popup modal -->
    <div v-if="showPopup" class="popup-overlay">
      <div class="popup">
        <p>{{ message }}</p>
        <div v-if="loading" class="spinner"></div>
        <small>Logging you in...</small>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-form {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  background: transparent;
  padding: 2rem 0;
}

.title {
  font-size: 1.5rem;
  margin-bottom: 1.5rem;
}

.form {
  width: 100%;
  max-width: 350px;
}

.form-group {
  margin-bottom: 1rem;
}

input {
  width: 100%;
  padding: 0.75rem;
  border: none;
  border-bottom: 2px solid #ddd;
  outline: none;
  background: #fff;
  transition: border-color 0.2s ease;
}

input:focus {
  border-bottom: 2px solid #000;
}

.btn-login {
  width: 100%;
  padding: 0.85rem;
  background: #333;
  color: #fff;
  border: none;
  border-radius: 6px;
  font-weight: bold;
  cursor: pointer;
}

.btn-login:hover {
  background: #000;
}

.error-message {
  background: #ffe6e6;
  color: #d00;
  padding: 0.6rem;
  border-radius: 6px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  font-weight: 500;
  border: 1px solid #f5c2c2;
  text-align: center;
}

.signup-link {
  margin-top: 1.5rem;
  font-size: 0.9rem;
}

.signup-link a {
  color: #007bff;
  text-decoration: none;
}

.signup-link a:hover {
  text-decoration: underline;
}

/* ✅ Popup styles (copied from SignUp.vue) */
.popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
}

.popup {
  background: white;
  padding: 2rem;
  border-radius: 12px;
  text-align: center;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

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
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}
</style>
