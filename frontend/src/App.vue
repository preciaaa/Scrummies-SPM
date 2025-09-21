<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from './lib/supabaseClient'
import apiService from '@/services/apiService';

const users = ref([])
const loading = ref(true)
const error = ref(null)

async function getUsers() {
  try {
    console.log('Fetching users...')
    const { data, error: supabaseError } = await supabase.from('users').select()
    
    console.log('Supabase response:', { data, error: supabaseError })
    
    if (supabaseError) {
      console.error('Supabase error:', supabaseError)
      error.value = supabaseError.message
      return
    }
    
    users.value = data || []
    console.log('Users set:', users.value)
  } catch (err) {
    console.error('Error fetching users:', err)
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function checkBackendHealth() {
  try {
    const response = await apiService.checkHealth()
    backendStatus.value = response.data.message
    console.log('Backend status:', backendStatus.value)
  } catch (err) {
    console.error('Backend connection error:', err)
    backendStatus.value = 'Backend unavailable'
  }
}

onMounted(() => {
  getUsers()
  checkBackendHealth()
})
</script>

<template>
  <div>
    <div v-if="loading">Loading users...</div>
    <div v-else-if="error" style="color: red;">Error: {{ error }}</div>
    <div v-else-if="users.length === 0">No users found</div>
    <ul v-else>
      <li v-for="user in users" :key="user.id">
        ID: {{ user.id }} - Name: {{ user.fullname }} - Email: {{ user.email }}
      </li>
    </ul>
  </div>
</template>