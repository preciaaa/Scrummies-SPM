<template>
  <div>
    <h6 class="mb-2">Team Tasks</h6>
    <small class="text-muted d-block mb-3">{{ department }} department employees</small>

    <div v-if="tasks.length === 0" class="text-muted">No tasks found.</div>

    <div class="team-tasks-scroll">
      <div v-for="task in tasks" :key="task.id" class="card mb-3 shadow-sm w-100">
        <div class="card-body d-flex justify-content-between align-items-start flex-wrap">
          <div>
            <strong>{{ task.title }}</strong><br>
            <small class="text-muted">Assigned to: {{ task.assignedToName }}</small>
          </div>
          <div class="text-end">
            <span class="badge mt-2" :class="{
              'bg-success': task.status === 'completed',
              'bg-warning text-dark': task.status === 'active',
              'bg-secondary': task.status === 'pending'
            }">{{ task.status }}</span><br>
            <small class="text-muted">Due: {{ formatDate(task.dueDate) }}</small>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ tasks: any[], department: string }>()
function formatDate(date: string) { return new Date(date).toLocaleDateString() }
</script>

<style scoped>
.team-tasks-scroll {
  max-height: 400px;
  overflow-y: auto;
  padding-right: 8px;
}
</style>
