<template>
  <div class="card">
    <div class="card-header"><h6 class="mb-0">Recent Activity</h6></div>
    <div class="card-body">
      <div v-if="entries.length === 0" class="text-center text-muted py-4">
        <p>No recent activity found.</p>
      </div>
      <div v-for="entry in entries" :key="entry.id" class="border rounded p-2 mb-2">
        <strong>{{ entry.userName }}</strong> {{ entry.description }}
        <br />
        <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ entries: any[] }>()
function formatDate(date: string) { return new Date(date).toLocaleString() }
</script>
