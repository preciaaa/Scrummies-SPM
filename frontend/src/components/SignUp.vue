<script setup>
import { ref, onMounted, watch } from 'vue'
import { defineEmits } from 'vue'
const emit = defineEmits(['close'])

// Form fields
const fullname = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const role_id = ref('')
const department_id = ref('')

// Validation messages
const emailError = ref('')
const passwordError = ref('')
const confirmPasswordError = ref('')
const fullnameError = ref('')

// Backend error
const serverError = ref('')

// Success / failure popup
const popupMessage = ref('')
const showPopup = ref(false)
const popupSuccess = ref(false)

const roles = ref([])
const departments = ref([])

// Load roles and departments
async function loadOptions() {
  try {
    const { default: supabase } = await import('../services/supabase.js')
    const { data: rolesData } = await supabase.from('role').select('*').order('role_id')
    roles.value = rolesData || []

    const { data: deptData } = await supabase.from('department').select('*').order('dept_id')
    departments.value = deptData || []
  } catch (error) {
    console.error("Error loading options:", error)
    roles.value = []
    departments.value = []
  }
}

// Validation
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

watch(password, () => {
  if (confirmPassword.value) {
    validateConfirmPassword()
  }
})

function closeModal() { emit('close') }

async function handleSignUp() {
  // reset errors
  serverError.value = ''

  // validate
  validateEmail()
  validatePassword()
  validateConfirmPassword()
  validateFullname()

  if (emailError.value || passwordError.value || confirmPasswordError.value || fullnameError.value) return

  try {
    const response = await fetch('http://localhost:5000/api/profiles/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullname: fullname.value,
        email: email.value,
        password: password.value,
        role_id: role_id.value,
        department_id: department_id.value
      })
    });

    if (!response.ok) {
      const errData = await response.json()
      throw new Error(errData.message || 'Failed to create employee.')
    }

    // Success
    popupMessage.value = '✅ Employee account created successfully!'
    popupSuccess.value = true
    showPopup.value = true
    setTimeout(() => {
      showPopup.value = false
    }, 2500)

    // clear form
    fullname.value = ''
    email.value = ''
    password.value = ''
    confirmPassword.value = ''
    role_id.value = ''
    department_id.value = ''

  } catch (err) {
    // Failure
    console.error(err)
    popupMessage.value = '❌ ' + (err.message || 'Failed to create employee.')
    popupSuccess.value = false
    showPopup.value = true
    setTimeout(() => {
      showPopup.value = false
    }, 2500)
  }
}

onMounted(loadOptions)
</script>

<template>
  <!-- Signup Modal -->
  <div v-if="!showPopup" class="modal-overlay" @click.self="closeModal">
    <div class="modal-content">
      <header class="modal-header">
        <h3>Create Employee Account</h3>
        <button class="close-btn" @click="closeModal">&times;</button>
      </header>

      <form @submit.prevent="handleSignUp" class="auth-form">
        <div v-if="serverError" class="server-error">{{ serverError }}</div>

        <div class="form-grid">
          <!-- Full Name -->
          <div class="form-group">
            <label>Full Name</label>
            <input v-model="fullname" @input="validateFullname(); serverError=''" placeholder="Enter full name" required />
            <span v-if="fullnameError" class="error-msg">{{ fullnameError }}</span>
          </div>

          <!-- Email -->
          <div class="form-group">
            <label>Email</label>
            <input v-model="email" @input="validateEmail(); serverError=''" type="email" placeholder="Enter email" required />
            <span v-if="emailError" class="error-msg">{{ emailError }}</span>
          </div>

          <!-- Role -->
          <div class="form-group">
            <label>Role</label>
            <select v-model.number="role_id" required>
              <option disabled value="">Select a role</option>
              <option v-for="r in roles" :key="r.role_id" :value="r.role_id">{{ r.name }}</option>
            </select>
          </div>

          <!-- Department -->
          <div class="form-group">
            <label>Department</label>
            <select v-model.number="department_id" required>
              <option disabled value="">Select a department</option>
              <option v-for="d in departments" :key="d.dept_id" :value="d.dept_id">{{ d.name }}</option>
            </select>
          </div>

          <!-- Password -->
          <div class="form-group">
            <label>Password</label>
            <input v-model="password" @input="validatePassword(); serverError=''" type="password" placeholder="Create password" required />
            <span v-if="passwordError" class="error-msg">{{ passwordError }}</span>
          </div>

          <!-- Confirm Password -->
          <div class="form-group">
            <label>Confirm Password</label>
            <input v-model="confirmPassword" @input="validateConfirmPassword(); serverError=''" type="password" placeholder="Re-enter password" required />
            <span v-if="confirmPasswordError" class="error-msg">{{ confirmPasswordError }}</span>
          </div>
        </div>

        <button type="submit" class="btn-submit">Create Account</button>
      </form>
    </div>
  </div>

  <!-- Success / Failure Popup -->
  <div v-if="showPopup" class="popup-overlay">
    <div class="popup" :class="{ success: popupSuccess, failure: !popupSuccess }">
      <p>{{ popupMessage }}</p>
      <button class="btn-ok" @click="showPopup=false">OK</button>
    </div>
  </div>
</template>

<style scoped>
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.modal-content { background: #fff; border-radius: 12px; width: 400px; max-width: 90%; padding: 2rem; box-shadow: 0 8px 20px rgba(0,0,0,0.2); position: relative; }
.modal-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
.close-btn { background: transparent; border: none; font-size: 1.5rem; cursor: pointer; color: #555; }
.auth-form .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
.form-group { display: flex; flex-direction: column; }
label { font-size: 0.85rem; margin-bottom: 0.25rem; color: #333; }
input, select { padding: 0.6rem 0.75rem; border-radius: 8px; border: 1px solid #ccc; outline: none; font-size: 0.9rem; transition: 0.2s all ease; }
input:focus, select:focus { border-color: #007bff; box-shadow: 0 0 0 2px rgba(0,123,255,0.2); }
.btn-submit { margin-top: 1rem; width: 100%; padding: 0.75rem; background: #007bff; color: #fff; font-size: 1rem; border: none; border-radius: 8px; cursor: pointer; }
.btn-submit:hover { background: #0056b3; }
.error-msg { color: #d32f2f; font-size: 0.75rem; margin-top: 0.25rem; }
.server-error { background: #ffe6e6; color: #d32f2f; padding: 0.5rem 0.75rem; border-radius: 6px; margin-bottom: 1rem; font-size: 0.85rem; text-align: center; }
.popup-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1010; }
.popup { background: #fff; padding: 1.75rem; border-radius: 10px; text-align: center; width: 250px; box-shadow: 0 6px 15px rgba(0,0,0,0.2); }
.btn-ok { margin-top: 1rem; padding: 0.5rem 1rem; background: #007bff; color: #fff; border-radius: 6px; border: none; cursor: pointer; }
.btn-ok:hover { background: #0056b3; }
</style>
