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
        <div v-if="activeTasks.length === 0" class="text-center text-muted py-3">
          No active tasks.
        </div>
        <ul class="list-group">
          <li
            v-for="t in showAllActive ? activeTasks : activeTasks.slice(0, 3)"
            :key="t.id"
            class="list-group-item"
          >
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <strong>{{ t.title }}</strong>
                <p class="mb-0 text-muted small">
                  Due: {{ formatDate(t.dueDate) }}
                </p>
              </div>
              <div class="btn-group btn-group-sm">
                <button class="btn btn-outline-info" @click="onEdit(t.id)">
                  ✏️
                </button>
                <button class="btn btn-outline-success" @click="onToggle(t)">
                  ✔
                </button>
                <button class="btn btn-outline-danger" @click="onDelete(t)">
                  ✖
                </button>
              </div>
            </div>
          </li>
        </ul>
        <div v-if="activeTasks.length > 3" class="text-center mt-2">
          <button class="btn btn-link btn-sm" @click="showAllActive = !showAllActive">
            {{ showAllActive ? "Show Less" : "Show More" }}
          </button>
        </div>
      </div>
      

      <!-- Completed Tasks -->
      <div v-else>
        <div v-if="completedTasks.length === 0" class="text-center text-muted py-3">
          No completed tasks.
        </div>
        <ul class="list-group">
          <li
            v-for="t in showAllCompleted ? completedTasks : completedTasks.slice(0, 3)"
            :key="t.id"
            class="list-group-item"
          >
            <div class="d-flex justify-content-between align-items-center">
              <div>
                <strong>{{ t.title }}</strong>
                <p class="mb-0 text-muted small">
                  Completed on: {{ formatDate(t.completedAt || t.dueDate) }}
                </p>
              </div>
              <div class="btn-group btn-group-sm">
               
                <button class="btn btn-outline-warning" @click="onToggle(t)">
                  ↺
                </button>
                <button class="btn btn-outline-danger" @click="onDelete(t)">
                  ✖
                </button>
              </div>
            </div>
          </li>
        </ul>
        
        <div v-if="completedTasks.length > 3" class="text-center mt-2">
          <button class="btn btn-link btn-sm" @click="showAllCompleted = !showAllCompleted">
            {{ showAllCompleted ? "Show Less" : "Show More" }}
          </button>
        </div>
        
      </div>
         <!-- Task Edit Modal -->
         <div>
        <TaskEditModal
          :visible="showModal"
          :task="selectedTask"
          @close="showModal = false"
          @save="handleSave"
          @statusChanged="handleStatusChange"
        />
        </div>
    </div>
  </div>


</template>

<script setup lang="ts">
import { ref } from "vue"
import TaskEditModal from "./TaskEditModal.vue"

const props = defineProps<{
  activeTasks: any[]
  completedTasks: any[]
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

function onView(id: number) {
  emit("view", id)
}
function onToggle(task: any) {
  emit("toggle", task)
}
function onDelete(task: any) {
  emit("delete", task)
}
function formatDate(d: string) {
  return new Date(d).toLocaleDateString()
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
