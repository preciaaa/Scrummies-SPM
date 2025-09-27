<template>
  <div class="card h-100">
    <div class="card-header">
      <h6 class="mb-0">+ Add New Task</h6>
    </div>
    <div class="card-body">
      <p class="text-muted mb-3">Create a new task for yourself</p>

      <!-- Title -->
      <div class="mb-3">
        <label class="form-label">Task Title<span class="text-danger">*</span></label>
        <input v-model="form.title" type="text" class="form-control" />
        <div v-if="errors.title" class="text-danger small">{{ errors.title }}</div>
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


      <!-- Status -->
      <div class="mb-3">
        <label class="form-label">Status</label>
        <select v-model="form.status" class="form-select">
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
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

      <!-- Deadline -->
      <div class="mb-3">
        <label class="form-label">Due Date</label>
        <input v-model="form.dueDate" type="date" class="form-control" />
        <div v-if="errors.dueDate" class="text-danger small">{{ errors.dueDate }}</div>
      </div>
      <!-- Project -->
      <div class="mb-3">
        <label class="form-label">Project</label>
        <select v-model="form.projectId" class="form-select">
          <option value="">NA</option>
          <option v-for="p in projects" :key="p.id" :value="p.id">
            {{ p.name }}
          </option>
        </select>
      </div>

      <div class="alert alert-info py-2 mb-3">
        <small><i class="bi bi-info-circle"></i> You’ll automatically be added as a collaborator.</small>
      </div>

      <button class="btn btn-primary w-100" @click="submit" :disabled="!form.title.trim()">Add Task</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from "vue"

const props = defineProps<{ 
  collaborators: { id: string, fullname: string }[], 
  user: { id: string, role_id: number }, 
  projects: { id: string, name: string }[]
}>()

const emit = defineEmits<{ (e: "addTask", task: any): void }>()

const form = reactive({
  title: "",
  description: "",
  priority: "medium",
  status: "pending", 
  dueDate: "",
  assignedTo: "",
  projectId: ""   // default = NA
})

const errors = reactive({
  title: "",
  dueDate: ""
})

function validate(): boolean {
  errors.title = form.title.trim() ? "" : "Task title is required."
  
  if (form.dueDate) {
    const chosen = new Date(form.dueDate)
    if (isNaN(chosen.getTime()) || chosen <= new Date()) {
      errors.dueDate = "Deadline must be a valid future date."
    } else {
      errors.dueDate = ""
    }
  } else {
    errors.dueDate = ""
  }

  return !errors.title && !errors.dueDate
}

function submit() {
  if (!validate()) return

  emit("addTask", {
    title: form.title.trim(),
    description: form.description.trim() || null,
    priority: form.priority,
    status: form.status,
    deadline: form.dueDate || null,
    createdBy: props.id,
    role_id: props.role_id,
    owner: form.assignedTo || null, // backend applies rules
    project_id: form.projectId || null   // send null if NA
  })

  // Reset form
  form.title = ""
  form.description = ""
  form.priority = "medium"
  form.status = "pending"
  form.dueDate = ""
  form.assignedTo = ""
  form.projectId = ""
}
</script>