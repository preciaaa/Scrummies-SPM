<template>
  <div class="modal fade" tabindex="-1" :class="{ show: visible }" style="display: block" v-show="visible">
    <div class="modal-dialog">
      <div class="modal-content">
        <!-- Header -->
        <div class="modal-header">
          <h5 class="modal-title">{{ task?.id ? "Edit Task" : "New Task" }}</h5>
          <button type="button" class="btn-close" @click="close"></button>
        </div>

        <!-- Body -->
        <div class="modal-body">
          <form @submit.prevent="save">
            <div class="mb-3">
              <label class="form-label">Title</label>
              <input v-model="form.title" type="text" class="form-control" required />
            </div>

            <div class="mb-3">
              <label class="form-label">Description</label>
              <textarea v-model="form.description" class="form-control" rows="3" placeholder="Enter task details"></textarea>
            </div>

            <div class="mb-3">
              <label class="form-label">Priority</label>
              <select v-model="form.priority" class="form-select">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div class="mb-3">
              <label class="form-label">Deadline</label>
              <input v-model="form.deadline" type="date" class="form-control" />
            </div>

            <div class="mb-3">
              <label class="form-label">Status</label>
              <select v-model="form.status" class="form-select">
                <option value="unassigned">Unassigned</option>
                <option value="ongoing">Ongoing</option>
                <option value="under review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            <div class="mb-3">
              <label class="form-label">Assign To</label>
              <select v-model="form.owner" class="form-select">
                <option v-for="profile in assignableOwners" :key="profile.id" :value="profile.id">
                  {{ profile.fullname }} ({{ getRoleName(profile.role_id) }})
                </option>
              </select>
              <div class="text-muted small mt-1">
                Changing task owner retains project and metadata.
              </div>
            </div>
          </form>
        </div>

        <!-- Footer -->
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="close">Cancel</button>
          <button class="btn btn-primary" @click="save">
            {{ task?.id ? "Update" : "Create" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch, computed } from "vue"

interface Task {
  id: number | string
  title: string
  description?: string
  priority?: string
  deadline?: string
  completed_datetime?: string | null
  owner: string
  status?: string
  project_id?: number
}

const props = defineProps<{
  visible: boolean
  task: Task | null
  allProfiles: Array<{ id: string | number; fullname: string; role_id: number }>
}>()

const emit = defineEmits<{
  (e: "close"): void
  (e: "save", task: Task): void
  (e: "statusChanged", task: Task): void
}>()

const defaultForm = {
  title: "",
  description: "",
  priority: "medium",
  deadline: "",
  status: "unassigned",
  owner: ""
}

const form = reactive({ ...defaultForm })
const originalStatus = reactive({ status: "" })

// Sync task -> form
watch(
  () => props.task,
  (task) => {
    if (task) {
      form.title = task.title
      form.description = task.description || ""
      form.priority = task.priority || "medium"
      form.deadline = task.deadline?.split("T")[0] || ""
      form.status = task.status || (task.completed_datetime ? "completed" : "unassigned")
      form.owner = task.owner
      originalStatus.status = form.status
    } else {
      Object.assign(form, defaultForm)
      originalStatus.status = defaultForm.status
    }
  },
  { immediate: true }
)

function close() {
  emit("close")
}

// Computed for assignable owners: all users excluding self
const assignableOwners = computed(() =>
  props.allProfiles.filter(p => p.id !== form.owner)
)

function getRoleName(roleId?: number) {
  const roles: Record<number, string> = { 1: "Director", 2: "Manager", 3: "Employee", 4: "Intern" }
  return roleId ? roles[roleId] || "Unknown" : "Unknown"
}

async function save() {
  if (!form.title.trim()) return alert("⚠️ Title is required")
  if (!form.description.trim()) return alert("⚠️ Description is required")
  if (!form.deadline) return alert("⚠️ Deadline is required")

  if (!props.task?.id) return alert("❌ Error: Task ID missing")

  const updatedTask: Task = {
    ...props.task,
    title: form.title,
    description: form.description,
    priority: form.priority,
    deadline: form.deadline,
    status: form.status,
    owner: form.owner,
    project_id: props.task.project_id,
    completed_datetime:
      form.status === "completed" && originalStatus.status !== "completed"
        ? new Date().toISOString()
        : form.status !== "completed" && originalStatus.status === "completed"
        ? null
        : props.task.completed_datetime || null
  }

  try {
    const res = await fetch(`http://localhost:5000/api/tasks/${updatedTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updatedTask)
    })
    if (!res.ok) throw new Error(`Failed to update task: ${res.status}`)
    const result = await res.json()
    const savedTask = result.task || updatedTask
    emit("save", savedTask)
    if (savedTask.status !== originalStatus.status) emit("statusChanged", savedTask)
    close()
  } catch (err: any) {
    console.error(err)
    alert(`❌ Failed to save task: ${err.message}`)
  }
}
</script>
