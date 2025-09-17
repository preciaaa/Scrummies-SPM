<script setup>
import { ref, onMounted } from 'vue'
import { supabase } from './lib/supabaseClient'

const Users = ref([])

async function getUsers() {
  const { data } = await supabase.from('users').select()
  Users.value = data
}

onMounted(() => {
   getUsers()
})
</script>

<template>
  <ul>
    <li v-for="instrument in instruments" :key="instrument.id">{{ instrument.name }}</li>
  </ul>
</template>