<template>
  <div class="card" v-if="projects.length > 0">
    <div class="card-header"><h6 class="mb-0">My Projects</h6></div>
    <div class="card-body row">
      <div v-for="p in projects" :key="p.id" class="col-md-4 mb-3">
        <div class="border rounded p-3 h-100">
          <h6>{{ p.name }}</h6>
          <small class="text-muted">Owner: {{ getEmployeeName(p.owner) }}</small>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{ projects: any[], getEmployeeName: (id: number) => string }>()
</script>
