<template>
  <div class="min-vh-100 d-flex flex-column bg-light">
    <!-- Header -->
    <header class="border-bottom bg-white">
      <div class="container-fluid py-2 d-flex justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-3">
          <button v-if="activeTab === 'activity'" class="btn btn-outline-secondary btn-sm" @click="activeTab = 'tasks'">
            ← Back
          </button>
          <div>
            <h5 class="mb-0">Task Dashboard</h5>
            <small class="text-muted">Welcome back, {{ user.fullname }}</small>
          </div>
        </div>
        <div class="d-flex align-items-center gap-2">
          <span class="badge bg-primary">Role: {{ user.role }}</span>
        </div>
      </div>
    </header>

    <!-- Main -->
    <main class="container-fluid flex-grow-1 py-4">
      <!-- Activity Tab -->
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

      <!-- Tasks Tab -->
      <div v-else>
        <!-- Search -->
        <div class="mb-3">
          <input type="text" class="form-control" placeholder="Search tasks..." v-model="searchQuery" />
        </div>

        <!-- Stats -->
        <div class="row mb-4">
            <div class="col-md-4 mb-3 d-flex" v-for="card in statsCards" :key="card.title">
                <div class="card text-center flex-fill h-100">
                    <div class="card-body d-flex flex-column justify-content-center">
                        <h6>{{ card.title }}</h6>
                        <h3>{{ card.count }}</h3>
                        <small v-if="card.subtitle" class="text-muted">{{ card.subtitle }}</small>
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

            <!-- Active Tasks -->
            <div v-if="taskTab === 'active'">
              <div v-if="activeTasks.length === 0" class="text-center text-muted py-3">
                No active tasks.
              </div>
              <ul class="list-group">
                <li v-for="task in showAllActive ? activeTasks : activeTasks.slice(0,3)" :key="task.id" class="list-group-item d-flex justify-content-between align-items-center">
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

            <!-- Completed Tasks -->
            <div v-if="taskTab === 'completed'">
              <div v-if="completedTasks.length === 0" class="text-center text-muted py-3">
                No completed tasks.
              </div>
              <ul class="list-group">
                <li v-for="task in showAllCompleted ? completedTasks : completedTasks.slice(0,3)" :key="task.id" class="list-group-item d-flex justify-content-between align-items-center">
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
                <small class="text-muted">Owner: {{ getEmployeeName(proj.owner) }}</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- Logout Modal -->
    <div class="modal fade" id="logoutModal" tabindex="-1" aria-hidden="true">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Confirm Sign Out</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            Are you sure you want to sign out? You will need to log in again to access your dashboard.
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-danger" @click="onLogout">Sign Out</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'

const props = defineProps({ user: { type: Object, required: true } })

const employees = ref([])
const tasks = ref([])
const projects = ref([])

const activeTab = ref<'tasks' | 'activity'>('tasks')
const taskTab = ref<'active' | 'completed'>('active')
const searchQuery = ref('')
const showAllActive = ref(false)
const showAllCompleted = ref(false)

onMounted(async () => {
  const token = localStorage.getItem('supabase.auth.token')
  // Fetch employees, tasks, projects (same as before)
})

const filteredTasks = computed(() =>
  tasks.value.filter(t => !searchQuery.value || t.title.toLowerCase().includes(searchQuery.value.toLowerCase()))
)
const activeTasks = computed(() => filteredTasks.value.filter(t => !t.completed))
const completedTasks = computed(() => filteredTasks.value.filter(t => t.completed))
const highPriorityTasks = computed(() => activeTasks.value.filter(t => t.priority === 'high'))
const userProjects = computed(() => projects.value.filter(p => p.owner === props.user.id || p.teamMembers?.includes(props.user.id)))
const allAuditEntries = computed(() => tasks.value.flatMap(t => t.auditLog || []).slice(-20))

const canAccessCreateEmployee = computed(() => ['manager','admin'].includes(props.user.role))
const canViewProjects = computed(() => props.user.role !== 'intern')

function toggleComplete(task) { task.completed = !task.completed }
function getEmployeeName(id) { return employees.value.find(e => e.id === id)?.fullname || 'Unknown' }
function formatDate(date) { return new Date(date).toLocaleString() }
function onLogout() { console.log('logout') }
function onNavigateToEmployeeList() { console.log('navigate to employees') }
function onNavigateToProjectManagement() { console.log('navigate to projects') }

const statsCards = computed(() => [
  { title: 'Active Tasks', count: activeTasks.value.length, subtitle: `${highPriorityTasks.value.length} high priority` },
  { title: 'Completed', count: completedTasks.value.length },
  { title: 'High Priority', count: highPriorityTasks.value.length },
])
</script>
