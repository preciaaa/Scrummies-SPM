<template>
  <div class="card h-100">
    <div class="card-header">
      <h6 class="mb-0">+ Add New Task</h6>
    </div>
    <div class="card-body">
      <p class="text-muted mb-3">Create a new task for yourself</p>

      <!-- Title -->
      <div class="mb-3">
        <label class="form-label">Task Title</label>
        <input v-model="form.title" type="text" class="form-control" placeholder="Enter task title..." />
      </div>

      <!-- Description -->
      <div class="mb-3">
        <label class="form-label">Description</label>
        <textarea v-model="form.description" class="form-control" rows="3" placeholder="Enter task description..."></textarea>
      </div>

      <!-- Priority -->
      <div class="mb-3">
        <label class="form-label">Priority</label>
        <select v-model="form.priority" class="form-select">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </div>

      <!-- Assign To -->
      <div class="mb-3">
        <label class="form-label">Assign To</label>
        <select v-model="form.assignedTo" class="form-select">
          <option value="">Unassigned</option>
          <option v-for="c in collaborators" :key="c.id" :value="c.id">{{ c.fullname }}</option>
        </select>
      </div>

      <!-- Due Date -->
      <div class="mb-3">
        <label class="form-label">Due Date</label>
        <input v-model="form.dueDate" type="date" class="form-control" />
      </div>

      <div class="alert alert-info py-2 mb-3">
        <small><i class="bi bi-info-circle"></i> You’ll automatically be added as a collaborator.</small>
      </div>

      <button class="btn btn-primary w-100" @click="submit" :disabled="!form.title.trim()">Add Task</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive } from "vue"

const props = defineProps<{ collaborators: { id: string, fullname: string }[] }>()
const emit = defineEmits<{
  (e: "addTask", task: any): void
}>()

const form = reactive({
  title: "",
  description: "",
  priority: "medium",
  dueDate: "",
  assignedTo: ""
})

function submit() {
  if (!form.title.trim()) return
  emit("addTask", { ...form })
  form.title = ""
  form.description = ""
  form.priority = "medium"
  form.dueDate = ""
  form.assignedTo = ""
}
</script>
