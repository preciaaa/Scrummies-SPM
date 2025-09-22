<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from '../lib/supabaseClient'
import { signUpEmployee } from '../lib/auth'

const fullname = ref('')
const email = ref('')
const password = ref('')
const role_id = ref('')
const department_id = ref('')
const message = ref('')

const roles = ref([])
const departments = ref([])

async function loadOptions() {
  const { data: rolesData, error: roleError } = await supabase.from('role').select()
  console.log("Roles fetched:", rolesData, roleError)
  roles.value = rolesData || []

  const { data: deptData, error: deptError } = await supabase.from('department').select()
  console.log("Departments fetched:", deptData, deptError)
  departments.value = deptData || []
}

async function handleSignUp() {
  try {
    await signUpEmployee({
      fullname: fullname.value,
      email: email.value,
      password: password.value,
      role_id: role_id.value,
      department_id: department_id.value,
    })
    message.value = '✅ Account created!'
    fullname.value = ''
    email.value = ''
    password.value = ''
    role_id.value = ''
    department_id.value = ''
  } catch (err) {
    message.value = `❌ ${err.message}`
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
        <select v-model="role_id" required>
          <option disabled value="">Select a role</option>
          <option v-for="r in roles" :key="r.role_id" :value="r.role_id">{{ r.name }}</option>
        </select>
      </div>

      <div>
        <label>Department</label>
        <select v-model="department_id" required>
          <option disabled value="">Select a department</option>
          <option v-for="d in departments" :key="d.dept_id" :value="d.dept_id">{{ d.name }}</option>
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