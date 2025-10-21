<template>
  <div class="card h-100">
    <div class="card-header"><h6 class="mb-0">My Tasks</h6></div>
    <div class="card-body">
      <!-- Tabs -->
      <ul class="nav nav-tabs mb-3">
        <li class="nav-item" v-if="[1, 2].includes(props.roleId)">
          <button
            class="nav-link"
            :class="{ active: tab === 'unassigned', 'tab-active-primary': tab === 'unassigned' }"
            @click="tab = 'unassigned'"
            >
            Unassigned ({{ unassignedTasks.length }})
          </button>
        </li>
        <li class="nav-item">
          <button
            class="nav-link"
            :class="{ active: tab === 'ongoing', 'tab-active-warning': tab === 'ongoing' }"
            @click="tab = 'ongoing'"
            >
            Ongoing ({{ ongoingTasks.length }})
          </button>
        </li>
        <li class="nav-item">
          <button
            class="nav-link"
            :class="{ active: tab === 'underReview', 'tab-active-info': tab === 'underReview' }"
            @click="tab = 'underReview'"
            >
            Under Review ({{ underReviewTasks.length }})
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

      <!-- Unassigned Tasks -->
      <div v-if="tab === 'unassigned'">
        <div v-if="unassignedTasks.length === 0" class="alert alert-light text-center">
          🎉 No unassigned tasks!
        </div>

        <ul v-else class="list-group list-group-flush">
            <li
            v-for="t in visibleUnassignedTasks"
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
                <span v-if="getPriorityLabel(t)" class="badge bg-danger ms-2">
                    {{ getPriorityLabel(t) }}
                </span>
                <div class="small text-muted">
                    Created at: {{  formatDate(t.created_at) }}
                    Due: {{ formatDate(t.deadline) }}
                </div>
            </div>
            <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-info" @click="onEdit(t.id)" title="Edit task">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-outline-success" @click="onToggle(t)" title="Mark as complete">
                  <i class="bi bi-check-lg"></i>
                </button>
                <button v-if="t.owner === userId" class="btn btn-outline-danger" @click="onDelete(t)" title="Delete task">
                  <i class="bi bi-trash"></i>
                </button>
            </div>
            </li>
        </ul>

        <div v-if="unassignedTasks.length > sliceLimit" class="text-center mt-2">
          <button class="btn btn-link btn-sm" @click="showAllUnassigned = !showAllUnassigned">
            {{ showAllUnassigned ? "Show Less" : "Show More" }}
          </button>
        </div>
      </div>

      <!-- Ongoing Tasks -->
        <div v-else-if="tab === 'ongoing'">
        <div v-if="ongoingTasks.length === 0" class="alert alert-light text-center">
            ⏳ No pending tasks!
        </div>

        <ul v-else class="list-group list-group-flush">
            <li v-for="t in visibleOngoingTasks" :key="t.id"
            class="list-group-item d-flex justify-content-between align-items-start"
            :class="{ 'list-group-item-danger': isOverdue(t), 'list-group-item-warning': isDueSoon(t) }">
            <div>
                <a href="#" class="task-link" @click.prevent="onView(t.id)" @keydown.enter.prevent="onView(t.id)" role="button" tabindex="0">
                  <strong>{{ t.title }}</strong>
                </a>
                <span class="badge ms-2" :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'">
                {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <span v-if="getPriorityLabel(t)" class="badge bg-danger ms-2">
                    {{ getPriorityLabel(t) }}
                </span>
                <div class="small text-muted">Due: {{ formatDate(t.deadline) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-info" @click="onEdit(t.id)" title="Edit task">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-outline-success" @click="onToggle(t)" title="Mark as complete">
                  <i class="bi bi-check-lg"></i>
                </button>
                <button  v-if="t.owner === userId" class="btn btn-outline-danger" @click="onDelete(t)" title="Delete task">
                  <i class="bi bi-trash"></i>
                </button>
            </div>
            </li>
        </ul>

        <div v-if="ongoingTasks.length > sliceLimit" class="text-center mt-2">
            <button class="btn btn-link btn-sm" @click="showAllOngoing = !showAllOngoing">
            {{ showAllOngoing ? "Show Less" : "Show More" }}
            </button>
        </div>
        </div>

        <!-- Under Review Tasks -->
        <div v-else-if="tab === 'underReview'">
        <div v-if="underReviewTasks.length === 0" class="alert alert-light text-center">
            🚧 No tasks in review.
        </div>

        <ul v-else class="list-group list-group-flush">
            <li v-for="t in visibleUnderReviewTasks" :key="t.id"
                class="list-group-item d-flex justify-content-between align-items-start"
                :class="{ 'list-group-item-danger': isOverdue(t), 'list-group-item-warning': isDueSoon(t) }">
            <div>
                <a href="#" class="task-link" @click.prevent="onView(t.id)" @keydown.enter.prevent="onView(t.id)" role="button" tabindex="0">
                  <strong>{{ t.title }}</strong>
                </a>
                <span class="badge ms-2" :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'">
                {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <span v-if="getPriorityLabel(t)" class="badge bg-danger ms-2">
                    {{ getPriorityLabel(t) }}
                </span>
                <div class="small text-muted">Due: {{ formatDate(t.deadline) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-info" @click="onEdit(t.id)" title="Edit task">
                  <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-outline-success" @click="onToggle(t)" title="Mark as complete">
                  <i class="bi bi-check-lg"></i>
                </button>
                <button class="btn btn-outline-danger" @click="onDelete(t)" title="Delete task">
                  <i class="bi bi-trash"></i>
                </button>
            </div>
            </li>
        </ul>

        <div v-if="underReviewTasks.length > sliceLimit" class="text-center mt-2">
            <button class="btn btn-link btn-sm" @click="showAllUnderReview = !showAllUnderReview">
            {{ showAllUnderReview ? "Show Less" : "Show More" }}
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
              <a href="#" class="task-link" @click.prevent="onView(t.id)" @keydown.enter.prevent="onView(t.id)" role="button" tabindex="0">
                <strong>{{ t.title }}</strong>
              </a>
              <span
                    class="badge ms-2"
                    :class="t.owner === userId ? 'bg-primary' : 'bg-secondary'"
                >
                    {{ t.owner === userId ? 'Owner' : 'Collaborator' }}
                </span>
                <span v-if="getPriorityLabel(t)" class="badge bg-danger ms-2">
                    {{ getPriorityLabel(t) }}
                </span>
              <div class="small text-muted">Completed on: {{ formatDate(t.completed_datetime || t.deadline) }}</div>
            </div>
            <div class="btn-group btn-group-sm">
              <button class="btn btn-outline-warning" @click="onToggle(t)" title="Reopen task">
                <i class="bi bi-arrow-counterclockwise"></i>
              </button>
              <button class="btn btn-outline-danger" @click="onDelete(t)" title="Delete task">
                <i class="bi bi-trash"></i>
              </button>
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
       <div v-if="showModal">
        <div class="modal d-block" tabindex="-1" style="z-index: 1050;">
          <div class="modal-dialog modal-lg modal-dialog-centered">
            <div class="modal-content">
              <TaskEditModal
                :task="selectedTask"
                :all-profiles="allProfiles"
                :current-user-id="userId"
                @close="showModal = false"f
                @save="handleSave"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from "vue"
import TaskEditModal from "./TaskEditModal.vue"

const props = defineProps({
  unassignedTasks: { type: Array as () => Task[], default: () => [] },
  ongoingTasks: { type: Array as () => Task[], default: () => [] },
  underReviewTasks: { type: Array as () => Task[], default: () => [] },
  allProfiles: { type: Array as () => UserProfile[], default: () => [] },
  completedTasks: { type: Array as () => Task[], default: () => [] },
  userId: { type: [String], required: true },
  roleId: { type: [Number], required: true },
})


interface Task {
  id: number
  role_id: number
  title: string
  owner: string | number
  status: "unassigned" | "ongoing" | "under review" | "completed"
  deadline?: string
  created_at?: string
  start_datetime?: string
  completed_datetime?: string
  priority?: string
  [key: string]: any 
}

interface UserProfile {
  id: string | number
  fullname: string
  role_id: number
}

const emit = defineEmits<{
  (e: "view", id: number): void
  (e: "toggle", task: any): void
  (e: "delete", task: any): void
  (e: "save", task: any): void
  (e: "statusChanged", task: any): void
}>()

const tab = ref<"unassigned" | "ongoing" | "underReview" | "completed">("ongoing")
const showAllUnassigned = ref(false)
const showAllCompleted = ref(false)
const showAllOngoing = ref(false)
const showAllUnderReview = ref(false)

const sliceLimit = 10
const visibleUnassignedTasks = computed(() => {
  const tasks = showAllUnassigned.value
    ? props.unassignedTasks
    : props.unassignedTasks.slice(0, sliceLimit)
  return sortTasks(tasks)
})

const allProfiles = computed(() => props.allProfiles)

const visibleOngoingTasks = computed(() => {
  const sorted = sortTasks(props.ongoingTasks)
  return showAllOngoing.value ? sorted : sorted.slice(0, sliceLimit)
})


const visibleUnderReviewTasks = computed(() => {
  const tasks = showAllUnderReview.value
    ? props.underReviewTasks
    : props.underReviewTasks.slice(0, sliceLimit)
  return sortTasks(tasks)
})

const visibleCompletedTasks = computed(() => {
  const tasks = showAllCompleted.value
    ? props.completedTasks
    : props.completedTasks.slice(0, sliceLimit)
  return sortTasks(tasks)
})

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

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const aPriority = a.priority ? parseInt(a.priority) : 0
    const bPriority = b.priority ? parseInt(b.priority) : 0

    if (aPriority !== bPriority) return bPriority - aPriority

    const aOverdue = isOverdue(a)
    const bOverdue = isOverdue(b)
    if (aOverdue !== bOverdue) return aOverdue ? -1 : 1

    return a.title.localeCompare(b.title)
  })
}


function getPriorityLabel(task: Task) {
  if (!task.priority) return ''
  const numPriority = parseInt(task.priority)
  return numPriority > 7 ? 'High Priority' : ''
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
    props.unassignedTasks.find((t) => t.id === id) ||
    props.ongoingTasks.find((t) => t.id === id) ||
    props.underReviewTasks.find((t) => t.id === id) ||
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

/* Task item hover effect */
.list-group-item {
  transition: all 0.2s ease;
  cursor: pointer;
}

.list-group-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
  z-index: 1;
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
