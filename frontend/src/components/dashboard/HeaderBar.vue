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
        <span class="badge bg-primary">Role: {{ user.role_id }}</span>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
defineProps<{ user: any, activeTab: string }>()
defineEmits(['switchTab'])
</script>
