<template>
  <div
    class="modal fade"
    tabindex="-1"
    :class="{ show: visible }"
    style="display: block"
    v-if="visible"
  >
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
            <!-- Title -->
            <div class="mb-3">
              <label class="form-label">Title</label>
              <input
                v-model="form.title"
                type="text"
                class="form-control"
                required
              />
            </div>

            <!-- Description -->
            <div class="mb-3">
              <label class="form-label">Description</label>
              <textarea
                v-model="form.description"
                class="form-control"
                rows="3"
                placeholder="Enter task details"
              ></textarea>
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

            <!-- Deadline -->
            <div class="mb-3">
              <label class="form-label">Deadline</label>
              <input
                v-model="form.deadline"
                type="date"
                class="form-control"
              />
            </div>

            <!-- Status -->
            <div class="mb-3">
              <label class="form-label">Status</label>
              <select v-model="form.status" class="form-select">
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
              </select>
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
import { reactive, watch, ref } from "vue"

interface Task {
  id: number | string
  title: string
  description?: string
  priority?: string
  deadline: string
  completed_datetime?: string
  owner: string
  status?: string
}

const props = defineProps<{
  visible: boolean
  task: Task | null
}>()

const emit = defineEmits<{
  (e: "close"): void
  (e: "save", task: Task): void
  (e: "statusChanged", task: Task): void
}>()

const form = reactive({
  title: "",
  description: "",
  priority: "medium",
  deadline: "",
  status: "pending",
})

const originalStatus = ref("")

// Sync props → form when editing existing task
watch(
  () => props.task,
  (t) => {
    console.log("TaskEditModal received task:", t)
    if (t) {
      form.title = t.title
      form.description = t.description || ""
      form.priority = t.priority || "medium"
      form.deadline = t.deadline ? t.deadline.split("T")[0] : ""
      
      // Handle status - check for different possible field names
      let taskStatus = "pending"
      if (t.status) {
        taskStatus = t.status
      } else if (t.completed_datetime) {
        taskStatus = "completed"
      } else {
        // Fallback logic based on completed_datetime
        taskStatus = "active"
      }
      
      form.status = taskStatus
      originalStatus.value = taskStatus
      
      console.log("Set form status to:", taskStatus)
      console.log("Original status:", taskStatus)
    } else {
      form.title = ""
      form.description = ""
      form.priority = "medium"
      form.deadline = ""
      form.status = "pending"
      originalStatus.value = "pending"
    }
  },
  { immediate: true }
)

function close() {
  emit("close")
}

async function save() {
  if (!props.task?.id) {
    console.error("No task ID provided")
    alert("❌ Error: No task ID provided")
    return
  }

  try {
    console.log("Saving task with ID:", props.task.id)
    console.log("Form data:", form)
    console.log("Original status:", originalStatus.value)
    console.log("New status:", form.status)
    
    // Create updated task object
    const updatedTask: Task = {
      ...props.task,
      title: form.title,
      description: form.description,
      priority: form.priority,
      deadline: form.deadline,
      status: form.status,
    }

    // Handle completion timestamp logic
    let statusChanged = false
    
    if (form.status === "completed" && originalStatus.value !== "completed") {
      // Task is being marked as completed
      updatedTask.completed_datetime = new Date().toISOString()
      statusChanged = true
      console.log("Task marked as completed, setting completed_datetime:", updatedTask.completed_datetime)
    } else if (form.status !== "completed" && originalStatus.value === "completed") {
      // Task is being marked as not completed
      updatedTask.completed_datetime = null
      statusChanged = true
      console.log("Task unmarked from completed, removing completed_datetime")
    } else if (form.status === "completed" && originalStatus.value === "completed") {
      // Task stays completed, keep existing timestamp
      updatedTask.completed_datetime = props.task.completed_datetime
      console.log("Task stays completed, keeping existing timestamp:", updatedTask.completed_datetime)
    }

    // Prepare API payload
    const apiPayload = {
      title: form.title,
      description: form.description,
      priority: form.priority,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      status: form.status,
      completed_datetime: updatedTask.completed_datetime,
      owner: props.task.owner,
    }

    console.log("API Payload:", apiPayload)

    // Update in database via API
    const res = await fetch(`http://localhost:5000/api/tasks/${updatedTask.id}`, {
      method: "PATCH",
      headers: { 
        "Content-Type": "application/json",
      },
      body: JSON.stringify(apiPayload),
    })

    console.log("API Response status:", res.status)

    if (!res.ok) {
      const errorText = await res.text()
      console.error("API Error Response:", errorText)
      throw new Error(`Failed to update task: ${res.status} - ${errorText}`)
    }

    const response = await res.json()
    console.log("API Success Response:", response)
    
    // Use the response from API or fallback to our updated task
    const savedTask = response.task || updatedTask
    console.log("Final saved task:", savedTask)

    // Always emit save first
    emit("save", savedTask)
    
    // If status changed to/from completed, emit special event for immediate UI update
    if (statusChanged) {
      console.log("Status changed - emitting statusChanged event")
      emit("statusChanged", savedTask)
    }

    alert("✅ Task updated successfully")
    close()
  } catch (err) {
    console.error("Save error:", err)
    alert(`❌ Failed to update task: ${err.message}`)
  }
}
</script>