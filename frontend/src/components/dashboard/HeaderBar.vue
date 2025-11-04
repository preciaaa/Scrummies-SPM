<template>
  <header class="border-bottom bg-white">
    <div class="container-fluid py-2 d-flex justify-content-between align-items-center">
      <div class="d-flex align-items-center gap-3">
        <button v-if="activeTab === 'activity'" class="btn btn-outline-secondary btn-sm" @click="$emit('switchTab', 'tasks')">
          ← Back
        </button>
        <div>
          <h5 class="mb-0">Task Dashboard</h5>
          <small class="text-muted">Welcome back, {{ user.fullname }}</small>
        </div>
      </div>
      <div class="d-flex align-items-center gap-2">
        <span class="badge bg-primary">Role: {{ roleMapping[user.role_id] || 'Unknown' }}</span>
      </div>
    </div>
  </header>
</template>

<script setup>
const props = defineProps({
  user: Object,
  activeTab: String
})

const emit = defineEmits(['switchTab'])

// Role mapping
const roleMapping = {
  1: 'Director',
  2: 'Manager',
  3: 'Employee',
  4: 'Human Resources'
}
</script>