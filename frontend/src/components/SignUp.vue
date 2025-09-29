<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../services/authStore.js'

const router = useRouter()

// form fields
const fullname = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const role_id = ref('')
const department_id = ref('')

// validation messages
const emailError = ref('')
const passwordError = ref('')
const confirmPasswordError = ref('')
const fullnameError = ref('')

// backend error
const serverError = ref('')

const message = ref('')
const roles = ref([])
const departments = ref([])
const showPopup = ref(false)
const loading = ref(false)

// Load roles and departments from Supabase tables
async function loadOptions() {
  try {
    // Import supabase here to use direct queries
    const { default: supabase } = await import('../services/supabase.js')
    
    // Fetch roles from database
    const { data: rolesData, error: rolesError } = await supabase
      .from('role')
      .select('*')
      .order('role_id')
    
    if (rolesError) {
      console.error("Error loading roles:", rolesError)
      // Fallback to empty array
      roles.value = []
    } else {
      console.log("Loaded roles:", rolesData)
      roles.value = rolesData || []
    }

    // Fetch departments from database  
    const { data: deptData, error: deptError } = await supabase
      .from('department')
      .select('*')
      .order('dept_id')
    
    if (deptError) {
      console.error("Error loading departments:", deptError)
      // Fallback to empty array
      departments.value = []
    } else {
      console.log("Loaded departments:", deptData)
      departments.value = deptData || []
    }

  } catch (error) {
    console.error("Error loading options:", error)
    // Set empty arrays as fallback
    roles.value = []
    departments.value = []
  }
}

// --------------------
// Dynamic Validation
// --------------------
function validateEmail() {
  if (!email.value.includes('@')) {
    emailError.value = 'Email must contain @'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    emailError.value = 'Email format is invalid'
  } else {
    emailError.value = ''
  }
}

function validatePassword() {
  const value = password.value
  if (value.length < 8) {
    passwordError.value = 'Password must be at least 8 characters'
  } else if (!/[A-Z]/.test(value)) {
    passwordError.value = 'Must contain at least 1 uppercase letter'
  } else if (!/[0-9]/.test(value)) {
    passwordError.value = 'Must contain at least 1 number'
  } else if (!/[!@#$%^&*]/.test(value)) {
    passwordError.value = 'Must contain at least 1 symbol (!@#$%^&*)'
  } else {
    passwordError.value = ''
  }
  validateConfirmPassword()
}

function validateConfirmPassword() {
  if (confirmPassword.value !== password.value) {
    confirmPasswordError.value = 'Passwords do not match'
  } else {
    confirmPasswordError.value = ''
  }
}

function validateFullname() {
  if (fullname.value.trim().length < 2) {
    fullnameError.value = 'Full name must be at least 2 characters'
  } else {
    fullnameError.value = ''
  }
}

// Use auth store
const { signup } = useAuthStore()

async function handleSignUp() {
  // reset server error
  serverError.value = ''

  // validate before submit
  validateEmail()
  validatePassword()
  validateConfirmPassword()
  validateFullname()

  if (emailError.value || passwordError.value || confirmPasswordError.value || fullnameError.value) {
    return // stop if errors
  }

  try {
    const authResponse = await signup(
      email.value,
      password.value,
      fullname.value,
      role_id.value,
      department_id.value
    )

    console.log("Signup response:", authResponse)
    message.value = '✅ Account created!'

    // clear form
    fullname.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''
    role_id.value = ''
    department_id.value = ''

    // Show popup with spinner
    showPopup.value = true
    loading.value = true

    setTimeout(() => {
      loading.value = false
      router.push('/home')
    }, 2000)
  } catch (error) {
    console.error("Error during signup:", error)
    serverError.value = error.message || "Signup failed. Please try again."
  }
}

onMounted(loadOptions)
</script>

<template>
  <div class="auth-form">
    <h3>Create Employee Account</h3>

    <form @submit.prevent="handleSignUp">
      <!-- Backend Error -->
      <div v-if="serverError" class="server-error">
        {{ serverError }}
      </div>

      <div class="form-grid">
        <!-- Full Name -->
        <div>
          <input v-model="fullname" @input="validateFullname(); serverError = ''" placeholder="Enter full name"
            required />
          <div v-if="fullnameError" class="error-msg">{{ fullnameError }}</div>
        </div>

        <!-- Email -->
        <div>
          <input v-model="email" @input="validateEmail(); serverError = ''" type="email" placeholder="Enter email"
            required />
          <div v-if="emailError" class="error-msg">{{ emailError }}</div>
        </div>

        <!-- Role -->
        <div>
          <select v-model.number="role_id" @change="serverError = ''" required>
            <option disabled value="">Select a role</option>
            <option v-for="r in roles" :key="r.role_id" :value="r.role_id">{{ r.name }}</option>
          </select>
        </div>

        <!-- Department -->
        <div>
          <select v-model.number="department_id" @change="serverError = ''" required>
            <option disabled value="">Select a department</option>
            <option v-for="d in departments" :key="d.dept_id" :value="d.dept_id">{{ d.name }}</option>
          </select>
        </div>

        <!-- Password -->
        <div>
          <input v-model="password" @input="validatePassword(); serverError = ''" type="password"
            placeholder="Create a password" required />
          <div v-if="passwordError" class="error-msg">{{ passwordError }}</div>
        </div>

        <!-- Confirm Password -->
        <div>
          <input v-model="confirmPassword" @input="validateConfirmPassword(); serverError = ''" type="password"
            placeholder="Re-enter password" required />
          <div v-if="confirmPasswordError" class="error-msg">{{ confirmPasswordError }}</div>
        </div>
      </div>
      <div class="d-flex justify-content-center mt-3">
        <button type="submit" class="btn btn-dark w-50">Create Account</button>
      </div>
    </form>

    <p class="mt-3 text-center">
      Already have an account?
      <a href="#" @click.prevent="$emit('switchTab', 'login')">Log in</a>
    </p>

    <!-- Popup modal -->
    <div v-if="showPopup" class="popup-overlay">
      <div class="popup">
        <p>{{ message }}</p>
        <div v-if="loading" class="spinner"></div>
        <small>Signing you in...</small>
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-form {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  padding: 1rem 1.25rem;
  height: 100%;
  box-sizing: border-box;
  overflow-y: auto;
}

.auth-form h3 {
  margin-bottom: 1.25rem;
  font-size: 1.2rem;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

input,
select {
  width: 100%;
  padding: 0.6rem;
  border: 1px solid #ddd;
  border-radius: 6px;
  outline: none;
  background: #fff;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  font-size: 0.9rem;
}

input:focus,
select:focus {
  border-color: #000;
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.1);
}

button {
  margin-top: 1rem;
  padding: 0.7rem;
  font-size: 0.95rem;
}

.error-msg {
  font-size: 0.75rem;
  color: red;
  margin-top: 0.25rem;
}

.server-error {
  background: #ffe6e6;
  color: #d00;
  padding: 0.6rem;
  border-radius: 6px;
  margin-bottom: 1rem;
  font-size: 0.9rem;
  font-weight: 500;
  border: 1px solid #f5c2c2;
}

/* ✅ Popup overlay + spinner */
.popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.popup {
  background: #fff;
  padding: 2rem;
  border-radius: 8px;
  text-align: center;
  width: 280px;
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
