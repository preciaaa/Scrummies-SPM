<template>
  <div class="card h-100">
    <div class="card-header"><h6 class="mb-0">My Tasks</h6></div>
    <div class="card-body">
      <!-- Tabs -->
        <ul class="nav nav-tabs mb-3">
            <li class="nav-item">
                <button
                class="nav-link"
                :class="{ active: tab === 'active', 'tab-active-primary': tab === 'active' }"
                @click="tab = 'active'"
                >
                Active ({{ activeTasks.length }})
                </button>
            </li>
            <li class="nav-item">
                <button
                class="nav-link"
                :class="{ active: tab === 'pending', 'tab-active-warning': tab === 'pending' }"
                @click="tab = 'pending'"
                >
                Pending ({{ pendingTasks.length }})
                </button>
            </li>
            <li class="nav-item">
                <button
                class="nav-link"
                :class="{ active: tab === 'inProgress', 'tab-active-info': tab === 'inProgress' }"
                @click="tab = 'inProgress'"
                >
                In Progress ({{ inProgressTasks.length }})
                </button>
            </li>
            <li class="nav-item">
                <button
                class="nav-link"
                :class="{ active: tab === 'completed', 'tab-active-success': tab === 'completed' }"
                @click="tab = 'completed'"
                >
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
                <a href="#" class="task-link" @click.prevent="onView(t.id)" @keydown.enter.prevent="onView(t.id)" role="button" tabindex="0">
                  <strong>{{ t.title }}</strong>
                </a>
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
                <button v-if="t.owner === userId" class="btn btn-outline-info" @click="onEdit(t.id)">✏️</button>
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

      <!-- Pending Tasks -->
        <div v-else-if="tab === 'pending'">
        <div v-if="pendingTasks.length === 0" class="alert alert-light text-center">
            ⏳ No pending tasks!
        </div>

        <ul v-else class="list-group list-group-flush">
            <li v-for="t in visiblePendingTasks" :key="t.id"
                class="list-group-item d-flex justify-content-between align-items-start">
            <div>
                <strong>{{ t.title }}</strong>
                <span class="badge ms-2" :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'">
                {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <div class="small text-muted">Created: {{ formatDate(t.created_at) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
                <button v-if="t.owner === userId" class="btn btn-outline-info" @click="onEdit(t.id)">✏️</button>
                <button class="btn btn-outline-success" @click="onToggle(t)">✔</button>
                <button class="btn btn-outline-danger" @click="onDelete(t)">✖</button>
            </div>
            </li>
        </ul>

        <div v-if="pendingTasks.length > sliceLimit" class="text-center mt-2">
            <button class="btn btn-link btn-sm" @click="showAllPending = !showAllPending">
            {{ showAllPending ? "Show Less" : "Show More" }}
            </button>
        </div>
        </div>

        <!-- In Progress Tasks -->
        <div v-else-if="tab === 'inProgress'">
        <div v-if="inProgressTasks.length === 0" class="alert alert-light text-center">
            🚧 No tasks in progress.
        </div>

        <ul v-else class="list-group list-group-flush">
            <li v-for="t in visibleInProgressTasks" :key="t.id"
                class="list-group-item d-flex justify-content-between align-items-start">
            <div>
                <strong>{{ t.title }}</strong>
                <span class="badge ms-2" :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'">
                {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <div class="small text-muted">Started: {{ formatDate(t.start_datetime || t.created_at) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
                <button v-if="t.owner === userId" class="btn btn-outline-info" @click="onEdit(t.id)">✏️</button>
                <button class="btn btn-outline-success" @click="onToggle(t)">✔</button>
                <button class="btn btn-outline-danger" @click="onDelete(t)">✖</button>
            </div>
            </li>
        </ul>

        <div v-if="inProgressTasks.length > sliceLimit" class="text-center mt-2">
            <button class="btn btn-link btn-sm" @click="showAllInProgress = !showAllInProgress">
            {{ showAllInProgress ? "Show Less" : "Show More" }}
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
  pendingTasks: any[]
  inProgressTasks: any[]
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

const tab = ref<"active" | "pending" | "inProgress" | "completed">("active")
const showAllActive = ref(false)
const showAllCompleted = ref(false)
const showAllPending = ref(false)
const showAllInProgress = ref(false)

const sliceLimit = 10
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

const visiblePendingTasks = computed(() =>
  showAllPending.value ? props.pendingTasks : props.pendingTasks.slice(0, sliceLimit)
)

const visibleInProgressTasks = computed(() =>
  showAllInProgress.value ? props.inProgressTasks : props.inProgressTasks.slice(0, sliceLimit)
)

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
  const task =
    props.activeTasks.find((t) => t.id === id) ||
    props.pendingTasks.find((t) => t.id === id) ||
    props.inProgressTasks.find((t) => t.id === id) ||
    props.completedTasks.find((t) => t.id === id)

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

<style scoped>
/* Active tab background overrides */
.tab-active-primary {
  background-color: #0d6efd !important; /* Bootstrap primary */
  color: #fff !important;
}

.tab-active-warning {
  background-color: #ffc107 !important; /* Bootstrap warning */
  color: #000 !important;
}

.tab-active-info {
  background-color: #0dcaf0 !important; /* Bootstrap info */
  color: #000 !important;
}

.tab-active-success {
  background-color: #198754 !important; /* Bootstrap success */
  color: #fff !important;
}
  
.task-link {
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}
.task-link:hover {
  text-decoration: underline;
}
</style>
