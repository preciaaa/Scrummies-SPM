<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'

const router = useRouter()

const fullname = ref('')
const email = ref('')
const password = ref('')
const role_id = ref('')
const department_id = ref('')
const message = ref('')

const roles = ref([])
const departments = ref([])
const showPopup = ref(false)
const loading = ref(false)

async function loadOptions() {
  try {
    const { data: rolesData } = await axios.get('http://localhost:5000/api/profiles/roles')
    roles.value = rolesData || []

    const { data: deptData } = await axios.get('http://localhost:5000/api/profiles/departments')
    departments.value = deptData || []
  } catch (error) {
    console.error("Error loading options:", error)
  }
}

async function handleSignUp() {
  try {
    const response = await axios.post('http://localhost:5000/api/profiles/signup', {
      fullname: fullname.value,
      email: email.value,
      password: password.value,
      role_id: role_id.value,
      department_id: department_id.value,
    });

    console.log("Signup response:", response.data);
    message.value = '✅ Account created!'

    // After success
    sessionStorage.setItem('isLoggedIn', 'true')
    sessionStorage.setItem('profile', JSON.stringify(response.data.profile))

    // clear form
    fullname.value = ''
    email.value = ''
    password.value = ''
    role_id.value = ''
    department_id.value = ''

    // Show popup with spinner
    showPopup.value = true
    loading.value = true

    // Redirect after 2s
    setTimeout(() => {
      loading.value = false
      router.push('/home')
    }, 2000)

  } catch (error) {
    console.error("Error during signup:", error)
    message.value = `❌ ${error.response?.data?.error || error.message}`
  }
}

onMounted(loadOptions)
</script>

<template>
  <div class="card">
    <h3 class="mb-1">Create Employee Account</h3>
    <p class="text-muted mb-3">Add a new employee to the system</p>

    <form @submit.prevent="handleSignUp">
      <div>
        <label>Full Name</label>
        <input v-model="fullname" type="text" placeholder="Enter full name" required />
      </div>

      <div>
        <label>Email</label>
        <input v-model="email" type="email" placeholder="Enter email address" required />
      </div>

      <div>
        <label>Role</label>
        <select v-model.number="role_id" required>
          <option disabled value="">Select a role</option>
          <option v-for="r in roles" :key="r.role_id" :value="r.role_id">
            {{ r.name }}
          </option>
        </select>
      </div>

      <div>
        <label>Department</label>
        <select v-model.number="department_id" required>
          <option disabled value="">Select a department</option>
          <option v-for="d in departments" :key="d.dept_id" :value="d.dept_id">
            {{ d.name }}
          </option>
        </select>
      </div>

      <div>
        <label>Password</label>
        <input v-model="password" type="password" placeholder="Create a password" required />
        <small>
          Password must be exactly 8 characters with 1 symbol, letters, and numbers. <br />
          No consecutive identical characters.
        </small>
      </div>

      <button type="submit" class="btn btn-dark">Create Account</button>
    </form>

    <!-- Login link -->
    <p class="mt-3 text-center">
      Already have an account?
      <router-link to="/login">Log in</router-link>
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

/* Popup styles */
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
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}
</style>
