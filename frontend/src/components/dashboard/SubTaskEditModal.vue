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
          <h5 class="modal-title">Edit Subtask</h5>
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
                placeholder="Enter subtask details"
              ></textarea>
            </div>

            <!-- Priority -->
            <div class="mb-3">
              <label class="form-label">Priority (1-10)</label>
              <select v-model="form.priority" class="form-select">
                <option v-for="i in 10" :key="i" :value="String(i)">
                  {{ i }}
                </option>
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
                <option value="unassigned">Unassigned</option>
                <option value="ongoing">Ongoing</option>
                <option value="under review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </form>
        </div>

        <!-- Footer -->
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="close">Cancel</button>
          <button class="btn btn-primary" @click="save">Update</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch, ref } from "vue"

interface Subtask {
  id: number | string
  title: string
  description?: string
  priority?: string
  deadline: string
  status?: string
  task_id: number | string
  completed_datetime?: string
}

const props = defineProps<{
  visible: boolean
  subtask: Subtask | null
}>()

const emit = defineEmits<{
  (e: "close"): void
  (e: "save", subtask: Subtask): void
  (e: "statusChanged", subtask: Subtask): void
}>()

const form = reactive({
  title: "",
  description: "",
  priority: "5",
  deadline: "",
  status: "ongoing",
})

const originalStatus = ref("")

// Sync the passed subtask prop to form
watch(
  () => props.subtask,
  (s) => {
    if (s) {
      form.title = s.title
      form.description = s.description || ""
      form.priority = s.priority || "5"
      form.deadline = s.deadline ? s.deadline.split("T")[0] : ""
      form.status = s.status || "ongoing"
      originalStatus.value = form.status
    }
  },
  { immediate: true }
)

function close() {
  emit("close")
}

async function save() {
  if (!props.subtask?.id) {
    alert("❌ Cannot edit — subtask ID not found.")
    return
  }

  if (!form.title.trim()) {
    alert("⚠️ Please enter a subtask title.")
    return
  }

  try {
    const apiPayload = {
      title: form.title,
      description: form.description,
      priority: form.priority,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      status: form.status,
    }

    const endpoint = `http://localhost:5000/api/tasks/subtask/${props.subtask.id}`
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(apiPayload),
    })

    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Failed to update subtask: ${res.status} - ${text}`)
    }

    const data = await res.json()
    const updatedSubtask = data.subtask || { ...props.subtask, ...apiPayload }

    // If just marked completed → update timestamp
    if (form.status === "completed" && originalStatus.value !== "completed") {
      updatedSubtask.completed_datetime = new Date().toISOString()
      emit("statusChanged", updatedSubtask)
    }

    alert("✅ Subtask updated successfully")
    emit("save", updatedSubtask)
    close()
  } catch (err) {
    console.error("Update error:", err)
    alert(`❌ Failed to update subtask: ${err instanceof Error ? err.message : String(err)}`)
  }
}
</script>
