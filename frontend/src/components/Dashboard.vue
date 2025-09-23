<template>
  <div class="min-vh-100 bg-light d-flex flex-column">
    <!-- Header -->
    <header class="border-bottom bg-white">
      <div class="container-fluid py-2 d-flex justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-3">
          <button 
            v-if="activeTab === 'activity'" 
            class="btn btn-outline-secondary btn-sm d-flex align-items-center"
            @click="activeTab = 'tasks'"
          >
            ← Back
          </button>
          <div>
            <h5 class="mb-0">Task Dashboard</h5>
            <small class="text-muted">Welcome back, {{ user.fullname }}</small>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-primary">{{ user.role }}</span>
        </div> 
      </div>
    </header>

    <!-- Main -->
    <main class="container-fluid py-4 flex-grow-1">
      <!-- Activity View -->
      <div v-if="activeTab === 'activity'">
        <div class="card">
          <div class="card-header">
            <h6 class="mb-0">Recent Activity</h6>
          </div>
          <div class="card-body">
            <div v-if="allAuditEntries.length === 0" class="text-center text-muted py-4">
              <p>No recent activity found.</p>
            </div>
            <div v-for="entry in allAuditEntries" :key="entry.id" class="border rounded p-2 mb-2">
              <strong>{{ entry.userName }}</strong> {{ entry.description }}
              <br />
              <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
            </div>
          </div>
        </div>
      </div>

      <!-- Tasks View -->
      <div v-else>
        <div class="mb-3">
          <input 
            type="text" 
            class="form-control" 
            placeholder="Search tasks..." 
            v-model="searchQuery"
          />
        </div>

        <!-- Stats -->
        <div class="row mb-4">
          <div class="col-md-4 mb-3">
            <div class="card text-center">
              <div class="card-body">
                <h6>Active Tasks</h6>
                <h3>{{ activeTasks.length }}</h3>
              </div>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="card text-center">
              <div class="card-body">
                <h6>Completed</h6>
                <h3>{{ completedTasks.length }}</h3>
              </div>
            </div>
          </div>
          <div class="col-md-4 mb-3">
            <div class="card text-center">
              <div class="card-body">
                <h6>High Priority</h6>
                <h3>{{ highPriorityTasks.length }}</h3>
              </div>
            </div>
          </div>
        </div>

        <!-- Tasks List -->
        <div class="card mb-4">
          <div class="card-header">
            <h6 class="mb-0">My Tasks</h6>
          </div>
          <div class="card-body">
            <ul class="nav nav-tabs mb-3">
              <li class="nav-item">
                <button class="nav-link" :class="{ active: taskTab === 'active' }" @click="taskTab = 'active'">
                  Active ({{ activeTasks.length }})
                </button>
              </li>
              <li class="nav-item">
                <button class="nav-link" :class="{ active: taskTab === 'completed' }" @click="taskTab = 'completed'">
                  Completed ({{ completedTasks.length }})
                </button>
              </li>
            </ul>

            <div v-if="taskTab === 'active'">
              <div v-if="activeTasks.length === 0" class="text-muted text-center py-3">
                No active tasks.
              </div>
              <ul class="list-group">
                <li v-for="task in showAllActive ? activeTasks : activeTasks.slice(0,3)" 
                    :key="task.id" 
                    class="list-group-item d-flex justify-content-between">
                  <span>{{ task.title }}</span>
                  <button class="btn btn-sm btn-outline-success" @click="toggleComplete(task)">✔</button>
                </li>
              </ul>
              <div v-if="activeTasks.length > 3" class="text-center mt-2">
                <button class="btn btn-link btn-sm" @click="showAllActive = !showAllActive">
                  {{ showAllActive ? 'Show Less' : 'Show More' }}
                </button>
              </div>
            </div>

            <div v-if="taskTab === 'completed'">
              <div v-if="completedTasks.length === 0" class="text-muted text-center py-3">
                No completed tasks.
              </div>
              <ul class="list-group">
                <li v-for="task in showAllCompleted ? completedTasks : completedTasks.slice(0,3)" 
                    :key="task.id" 
                    class="list-group-item d-flex justify-content-between">
                  <span>{{ task.title }}</span>
                  <button class="btn btn-sm btn-outline-warning" @click="toggleComplete(task)">↺</button>
                </li>
              </ul>
              <div v-if="completedTasks.length > 3" class="text-center mt-2">
                <button class="btn btn-link btn-sm" @click="showAllCompleted = !showAllCompleted">
                  {{ showAllCompleted ? 'Show Less' : 'Show More' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Projects -->
        <div v-if="userProjects.length > 0" class="card">
          <div class="card-header">
            <h6 class="mb-0">My Projects</h6>
          </div>
          <div class="card-body row">
            <div v-for="proj in userProjects" :key="proj.id" class="col-md-4 mb-3">
              <div class="border rounded p-3 h-100">
                <h6>{{ proj.name }}</h6>
                <small class="text-muted">Owner: {{ getEmployeeName(proj.ownerId) }}</small>
              </div>
            </div>
          </div>
        </div>

      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'

const props = defineProps({
  user: { type: Object, required: true }
})

/* ---- State ---- */
const employees = ref([])
const tasks = ref([])
const projects = ref([])

const activeTab = ref<'tasks' | 'activity'>('tasks')
const taskTab = ref<'active' | 'completed'>('active')
const searchQuery = ref('')
const showAllActive = ref(false)
const showAllCompleted = ref(false)

/* ---- Fetch data on mount ---- */
onMounted(async () => {
  try {
    const token = localStorage.getItem('supabase.auth.token')

    // Employees
    const empRes = await fetch('/api/profiles', { 
      headers: { Authorization: `Bearer ${token}` } 
    })
    const empData = await empRes.json()
    employees.value = empData.profiles || []

    // Tasks for this user
    const taskRes = await fetch(`/api/tasks?userId=${props.user.id}`, { 
      headers: { Authorization: `Bearer ${token}` } 
    })
    const taskData = await taskRes.json()
    tasks.value = taskData.tasks || []

    // Projects for this user
    const projRes = await fetch(`/api/projects?userId=${props.user.id}`, { 
      headers: { Authorization: `Bearer ${token}` } 
    })
    const projData = await projRes.json()
    projects.value = projData.projects || []

  } catch (err) {
    console.error('Failed to fetch dashboard data', err)
  }
})

/* ---- Computed ---- */
const filteredTasks = computed(() =>
  tasks.value.filter(t => 
    !searchQuery.value || t.title.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
)

const activeTasks = computed(() => filteredTasks.value.filter(t => !t.completed))
const completedTasks = computed(() => filteredTasks.value.filter(t => t.completed))
const highPriorityTasks = computed(() => activeTasks.value.filter(t => t.priority === 'high'))

const userProjects = computed(() =>
  projects.value.filter(p => p.owner === props.user.id || p.teamMembers?.includes(props.user.id))
)

const allAuditEntries = computed(() =>
  tasks.value.flatMap(t => t.auditLog || []).slice(-10)
)

/* ---- Role-based ---- */
const canAccessCreateEmployee = computed(() => props.user.role === 'manager' || props.user.role === 'admin')
const canViewProjects = computed(() => props.user.role !== 'intern')

/* ---- Methods ---- */
function toggleComplete(task) {
  task.completed = !task.completed
}

function getEmployeeName(id) {
  const emp = employees.value.find(e => e.id === id)
  return emp?.fullname || 'Unknown'
}

function formatDate(date) {
  return new Date(date).toLocaleString()
}

function onLogout() { console.log('logout') }
function onNavigateToEmployeeList() { console.log('navigate to employees') }
function onNavigateToProjectManagement() { console.log('navigate to projects') }
</script>
