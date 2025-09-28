<template>
  <div class="card h-100">
    <div class="card-header"><h6 class="mb-0">My Tasks</h6></div>
    <div class="card-body">
      <!-- Tabs -->
      <ul class="nav nav-tabs mb-3">
        <li class="nav-item">
          <button class="nav-link" :class="{ active: tab === 'active' }" @click="tab = 'active'">
            Active ({{ activeTasks.length }})
          </button>
        </li>
        <li class="nav-item">
          <button class="nav-link" :class="{ active: tab === 'completed' }" @click="tab = 'completed'">
            Completed ({{ completedTasks.length }})
          </button>
        </li>
      </ul>

      <!-- Active Tasks -->
      <div v-if="tab === 'active'">
        <div v-if="activeTasks.length === 0" class="alert alert-light text-center">
          🎉 No active tasks!
        </div>

        <ul v-else class="list-group list-group-flush">
            <li
            v-for="t in visibleActiveTasks"
            :key="t.id"
            class="list-group-item d-flex justify-content-between align-items-start"
            :class="{ 'list-group-item-danger': isOverdue(t), 'list-group-item-warning': isDueSoon(t) }"
            >
            <div>
                <strong>{{ t.title }}</strong>
                <span
                class="badge ms-2"
                :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'"
                >
                {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <div class="small text-muted">
                Due: {{ formatDate(t.deadline) }}
                </div>
            </div>
            <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-primary" @click="onView(t.id)">
                <i class="bi bi-eye"></i>
                </button>
                <button class="btn btn-outline-info" @click="onEdit(t.id)">✏️</button>
                <button class="btn btn-outline-success" @click="onToggle(t)">✔</button>
                <button class="btn btn-outline-danger" @click="onDelete(t)">✖</button>
            </div>
            </li>
        </ul>

        <div v-if="activeTasks.length > sliceLimit" class="text-center mt-2">
          <button class="btn btn-link btn-sm" @click="showAllActive = !showAllActive">
            {{ showAllActive ? "Show Less" : "Show More" }}
          </button>
        </div>
      </div>

      <!-- Completed Tasks -->
      <div v-else>
        <div v-if="completedTasks.length === 0" class="alert alert-light text-center">
          ✅ No completed tasks yet.
        </div>

        <ul v-else class="list-group list-group-flush">
          <li
            v-for="t in visibleCompletedTasks"
            :key="t.id"
            class="list-group-item d-flex justify-content-between align-items-start"
          >
            <div>
              <strong>{{ t.title }}</strong>
              <span
                    class="badge ms-2"
                    :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'"
                >
                    {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
              <div class="small text-muted">Completed on: {{ formatDate(t.completed_datetime || t.deadline) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
              <button class="btn btn-outline-warning" @click="onToggle(t)">↺</button>
              <button class="btn btn-outline-danger" @click="onDelete(t)">✖</button>
            </div>
          </li>
        </ul>

        <div v-if="completedTasks.length > sliceLimit" class="text-center mt-2">
          <button class="btn btn-link btn-sm" @click="showAllCompleted = !showAllCompleted">
            {{ showAllCompleted ? "Show Less" : "Show More" }}
          </button>
        </div>
      </div>

      <!-- Task Edit Modal -->
      <TaskEditModal
        :visible="showModal"
        :task="selectedTask"
        @close="showModal = false"
        @save="handleSave"
        @statusChanged="handleStatusChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue"
import TaskEditModal from "./TaskEditModal.vue"

const props = defineProps<{
  activeTasks: any[]
  completedTasks: any[]
  userId: string
}>()

const emit = defineEmits<{
  (e: "view", id: number): void
  (e: "toggle", task: any): void
  (e: "delete", task: any): void
  (e: "save", task: any): void
  (e: "statusChanged", task: any): void
}>()

const tab = ref<"active" | "completed">("active")
const showAllActive = ref(false)
const showAllCompleted = ref(false)

const sliceLimit = 5
const visibleActiveTasks = computed(() => {
  const now = new Date()
  const tasks = showAllActive.value ? props.activeTasks : props.activeTasks.slice(0, sliceLimit)

  return [...tasks].sort((a, b) => {
    const aOverdue = isOverdue(a)
    const bOverdue = isOverdue(b)

    if (aOverdue && !bOverdue) return -1
    if (!aOverdue && bOverdue) return 1

    return a.title.localeCompare(b.title)
  })
})

const visibleCompletedTasks = computed(() =>
  showAllCompleted.value ? props.completedTasks : props.completedTasks.slice(0, sliceLimit)
)

function isOverdue(task: any) {
  return task.deadline && new Date(task.deadline) < new Date() && task.status !== "completed"
}

function isDueSoon(task: any) {
  if (!task.deadline) return false
  const now = new Date()
  const deadline = new Date(task.deadline)
  const diff = deadline.getTime() - now.getTime()
  return diff > 0 && diff < 48 * 60 * 60 * 1000 // due within 48h
}

function onView(id: number) {
  emit("view", id)
}
function onToggle(task: any) {
  emit("toggle", task)
}
function onDelete(task: any) {
  emit("delete", task)
}
function formatDate(d: string | null | undefined) {
  if (!d) return '—'
  const date = new Date(d)
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}
const selectedTask = ref<any | null>(null)
const showModal = ref(false)

function onEdit(id: number) {
  const task = props.activeTasks.find((t) => t.id === id) 
             || props.completedTasks.find((t) => t.id === id)
  selectedTask.value = task
  showModal.value = true
}
function handleSave(task: any) {
  emit("save", task)
  showModal.value = false
}

function handleStatusChange(task: any) {
  emit("statusChanged", task)
  showModal.value = false
}
</script>
