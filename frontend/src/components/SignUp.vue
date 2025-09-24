<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'

const fullname = ref('')
const email = ref('')
const password = ref('')
const role_id = ref('')
const department_id = ref('')
const message = ref('')

const roles = ref([])
const departments = ref([])

async function loadOptions() {
  try {
    // Change from /api/roles to /api/profiles/roles
    const { data: rolesData } = await axios.get('http://localhost:5000/api/profiles/roles')
    console.log("Roles fetched:", rolesData)
    roles.value = rolesData || []

    // Change from /api/departments to /api/profiles/departments  
    const { data: deptData } = await axios.get('http://localhost:5000/api/profiles/departments')
    console.log("Departments fetched:", deptData)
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
    message.value = '✅ Account created!';

    // clear form
    fullname.value = '';
    email.value = '';
    password.value = '';
    role_id.value = '';
    department_id.value = '';
  } catch (error) {
    console.error("Error during signup:", error);
    message.value = `❌ ${error.response?.data?.error || error.message}`;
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

    <p class="mt-3 text-center" :class="message.startsWith('✅') ? 'text-success' : 'text-danger'">
      {{ message }}
    </p>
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
</style>