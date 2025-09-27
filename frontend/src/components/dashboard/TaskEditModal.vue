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
            <div class="mb-3">
              <label class="form-label">Title</label>
              <input
                v-model="form.title"
                type="text"
                class="form-control"
                required
              />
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
              <input
                v-model="form.dueDate"
                type="date"
                class="form-control"
              />
            </div>

            <div class="mb-3">
              <label class="form-label">Status</label>
              <select v-model="form.status" class="form-select">
                <option value="pending">Pending</option>
                <option value="in-progress">In Progress</option>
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
import { reactive, watch, toRefs } from "vue"

const props = defineProps<{
  visible: boolean
  task: any | null
}>()

const emit = defineEmits<{
  (e: "close"): void
  (e: "save", task: any): void
}>()

const form = reactive({
  title: "",
  priority: "medium",
  dueDate: "",
  status: "pending",
})

// Sync props → form
watch(
  () => props.task,
  (t) => {
    if (t) {
      form.title = t.title
      form.priority = t.priority || "medium"
      form.dueDate = t.dueDate ? t.dueDate.split("T")[0] : ""
      form.status = t.status || "pending"
    } else {
      form.title = ""
      form.priority = "medium"
      form.dueDate = ""
      form.status = "pending"
    }
  },
  { immediate: true }
)

function close() {
  emit("close")
}



async function handleSave(updatedTask: any) {
  const res = await fetch(`http://localhost:5000/api/tasks/${updatedTask.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: updatedTask.title,
      priority: updatedTask.priority,
      deadline: updatedTask.deadline,
      status: updatedTask.status,
      owner: updatedTask.owner,
    }),
  })
  if (!res.ok) throw new Error("Failed to update task")
  const { task } = await res.json()
  console.log("Updated:", task)
}

async function save() {
  try {
    const updatedTask = { ...props.task, ...form }
    const res = await fetch(`http://localhost:5000/api/tasks/${updatedTask.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: updatedTask.title,
        priority: updatedTask.priority,
        deadline: updatedTask.deadline,
        status: updatedTask.status,
        owner: updatedTask.owner,
      }),
    })

    if (!res.ok) throw new Error("Failed to update task")

    const { task } = await res.json()
    console.log("Updated:", task)

    alert("✅ Task updated successfully")
    emit("close") // close modal
  } catch (err) {
    console.error(err)
    alert("❌ Failed to update task")
  }
}

</script>
