<template>
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Task Details</h5>
          <button type="button" class="btn-close" @click="$emit('close')"></button>
        </div>
        <div class="modal-body" v-if="task">
          <h6 class="mb-2">{{ task.title }}</h6>
          <p><strong>Description:</strong> {{ task.description || "No description provided." }}</p>
          <p><strong>Due Date:</strong> {{ formatDate(task.dueDate) }}</p>
          <p>
            <strong>Status:</strong>
            <span class="badge" :class="{
              'bg-success': task.completed,
              'bg-danger': !task.completed && task.priority === 'high',
              'bg-warning text-dark': !task.completed && task.priority === 'medium',
              'bg-secondary': !task.completed && task.priority === 'low'
            }">{{ task.completed ? "Completed" : "Active" }}</span>
          </p>
          <hr>
          <h6>Status History / Comments</h6>
          <div v-if="task.auditLog?.length">
            <div v-for="entry in task.auditLog" :key="entry.id" class="mb-2 p-2 border-bottom">
              <strong>{{ entry.userName }}</strong> <span class="text-muted">{{ entry.description }}</span><br>
              <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
            </div>
          </div>
          <div v-else class="text-muted">No history available.</div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="$emit('close')">Close</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ task: any | null }>()
function formatDate(d: string) { return new Date(d).toLocaleString() }
</script>
