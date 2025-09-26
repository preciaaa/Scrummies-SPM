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

      <!-- Team Tasks -->
      <div v-if="showTeamTasks.value" class="mb-4">
        <h6 class="mb-2">Team Tasks</h6>
        <small class="text-muted d-block mb-3">{{ user.department }} department employees</small>
      
        <!-- Fallback message if no tasks -->
        <div v-if="teamTasks.length === 0">
          <p class="text-muted">No tasks found for your department.</p>
        </div>
        
        <!-- Scrollable container -->
        <div class="team-tasks-scroll">
          <div 
            v-for="task in teamTasks" 
            :key="task.id" 
            class="card mb-3 shadow-sm w-100"
          >
            <div class="card-body d-flex justify-content-between align-items-start flex-wrap">
              <div>
                <strong>{{ task.title }}</strong>
                <br>
                <small class="text-muted">Assigned to: {{ task.assignedToName }}</small>
              </div>
              <div class="text-end">
                <span class="badge mt-2" :class="{
                  'bg-success': task.status === 'completed',
                  'bg-warning text-dark': task.status === 'active',
                  'bg-secondary': task.status === 'pending'
                }">{{ task.status }}</span>
                <br>
                <small class="text-muted">Due: {{ formatDate(task.dueDate) }}</small>
              </div>
            </div>
          </div>
        </div>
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

      <!-- Team Tasks -->
     <div v-if="true" class="mb-4">
        <h6 class="mb-2">Team Tasks</h6>
        <small class="text-muted d-block mb-3">{{ user.department }} department employees</small>

        <!-- Scrollable container -->
        <div class="team-tasks-scroll">
          <div 
            v-for="task in teamTasks" 
            :key="task.id" 
            class="card mb-3 shadow-sm w-100"
          >
            <div class="card-body d-flex justify-content-between align-items-start flex-wrap">
              <div>
                <strong>{{ task.title }}</strong>
                <br>
                <small class="text-muted">Assigned to: {{ task.assignedToName }}</small>
              </div>
              <div class="text-end">
                <span class="badge mt-2" :class="{
                  'bg-success': task.status === 'completed',
                  'bg-warning text-dark': task.status === 'active',
                  'bg-secondary': task.status === 'pending'
                }">{{ task.status }}</span>
                <br>
                <small class="text-muted">Due: {{ formatDate(task.dueDate) }}</small>
              </div>
            </div>
          </div>
        </div>
      </div>

        <!-- Tasks and Task Creation Row -->
        <div class="row mb-4">
          <!-- Add Task Form Card -->
          <div class="col-lg-4 mb-3">
            <div class="card h-100">
              <div class="card-header">
                <h6 class="mb-0">+ Add New Task</h6>
              </div>
              <div class="card-body">
                <p class="text-muted mb-3">Create a new task for yourself</p>
                
                <div class="mb-3">
                  <label class="form-label">Task Title</label>
                  <input 
                    type="text" 
                    class="form-control" 
                    placeholder="Enter task title..." 
                    v-model="newTask.title"
                  />
                </div>

                <div class="mb-3">
                  <label class="form-label">Description</label>
                  <textarea 
                    class="form-control" 
                    rows="3" 
                    placeholder="Enter task description..." 
                    v-model="newTask.description"
                  ></textarea>
                </div>

                <div class="mb-3">
                  <label class="form-label">Priority</label>
                  <select class="form-select" v-model="newTask.priority">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div class="mb-3">
                  <label class="form-label">Assign To</label>
                  <select class="form-select" v-model="selectedCollaborator">
                    <option value="">Unassigned</option>
                    <option 
                      v-for="collaborator in collaborators" 
                      :key="collaborator.id" 
                      :value="collaborator.id"
                    >
                      {{ collaborator.fullname }}
                    </option>
                  </select>
                </div>

                <div class="mb-3">
                  <label class="form-label">Due Date</label>
                  <input 
                    type="date" 
                    class="form-control" 
                    v-model="newTask.dueDate"
                  />
                </div>

                <div class="alert alert-info py-2 mb-3">
                  <small>
                    <i class="bi bi-info-circle"></i>
                    This task will be assigned to you and you'll be added as a collaborator automatically.
                  </small>
                </div>

                <button 
                  class="btn btn-primary w-100" 
                  @click="addTask"
                  :disabled="!newTask.title.trim()"
                >
                  Add Task
                </button>
              </div>
            </div>
          </div>
          <!-- Tasks List Card -->
          <div class="col-lg-8 mb-3">
            <div class="card h-100">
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
                    <li v-for="task in showAllActive ? activeTasks : activeTasks.slice(0,3)" :key="task.id" class="list-group-item">
                      <div class="d-flex justify-content-between align-items-start">
                        <!-- Clickable task content -->
                        <div class="flex-grow-1 task-content" @click="viewTaskDetails(task.id)">
                          <div class="fw-bold text-primary">{{ task.title }}</div>
                          <small v-if="task.description" class="text-muted d-block">{{ task.description }}</small>
                          <div class="mt-1">
                            <span class="badge" :class="{
                              'bg-danger': task.priority === 'high',
                              'bg-warning text-dark': task.priority === 'medium',
                              'bg-secondary': task.priority === 'low'
                            }">{{ task.priority }}</span>
                            <span v-if="task.dueDate" class="badge bg-info ms-1">Due: {{ formatDate(task.dueDate) }}</span>
                          </div>
                        </div>
                        
                        <!-- Action buttons -->
                        <div class="d-flex gap-1 ms-2">
                          <button class="btn btn-sm btn-outline-primary" @click="viewTaskDetails(task.id)" title="View Details">
                            👁️
                          </button>
                          <button class="btn btn-sm btn-outline-success" @click="toggleComplete(task)" title="Mark Complete">
                            ✔
                          </button>
                          <button class="btn btn-sm btn-outline-danger" @click="confirmDeleteTask(task)" title="Delete Task">
                            🗑️
                          </button>
                        </div>
                      </div>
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
                    <li v-for="task in showAllCompleted ? completedTasks : completedTasks.slice(0,3)" :key="task.id" class="list-group-item">
                      <div class="d-flex justify-content-between align-items-start">
                        <!-- Clickable task content -->
                        <div class="flex-grow-1 task-content" @click="viewTaskDetails(task.id)">
                          <div class="fw-bold text-primary text-decoration-line-through">{{ task.title }}</div>
                          <small v-if="task.description" class="text-muted d-block">{{ task.description }}</small>
                          <div class="mt-1">
                            <span class="badge" :class="{
                              'bg-danger': task.priority === 'high',
                              'bg-warning text-dark': task.priority === 'medium',
                              'bg-secondary': task.priority === 'low'
                            }">{{ task.priority }}</span>
                            <span v-if="task.dueDate" class="badge bg-info ms-1">Due: {{ formatDate(task.dueDate) }}</span>
                          </div>
                        </div>
                        
                        <!-- Action buttons -->
                        <div class="d-flex gap-1 ms-2">
                          <button class="btn btn-sm btn-outline-primary" @click="viewTaskDetails(task.id)" title="View Details">
                            👁️
                          </button>
                          <button class="btn btn-sm btn-outline-warning" @click="toggleComplete(task)" title="Reopen Task">
                            ↺
                          </button>
                          <button class="btn btn-sm btn-outline-danger" @click="confirmDeleteTask(task)" title="Delete Task">
                            🗑️
                          </button>
                        </div>
                      </div>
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

    <!-- Task Details Modal (read-only) -->
    <div v-if="showDetailsModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Task Details</h5>
            <button type="button" class="btn-close" @click="closeDetails"></button>
          </div>
          <div class="modal-body">
            <div v-if="selectedTask">
              <h6 class="mb-2">{{ selectedTask.title }}</h6>
              <p><strong>Description:</strong> {{ selectedTask.description || 'No description provided.' }}</p>
              <p><strong>Due Date:</strong> {{ formatDate(selectedTask.dueDate) }}</p>
              <p>
                <strong>Status:</strong>
                <span class="badge" :class="{
                  'bg-danger': !selectedTask.completed && selectedTask.priority === 'high',
                  'bg-warning text-dark': !selectedTask.completed && selectedTask.priority === 'medium',
                  'bg-secondary': !selectedTask.completed && selectedTask.priority === 'low',
                  'bg-success': selectedTask.completed
                }">{{ selectedTask.completed ? 'Completed' : 'Active' }}</span>
              </p>
              <hr>
              <h6>Status History / Comments</h6>
              <div v-if="selectedTask.auditLog && selectedTask.auditLog.length">
                <div v-for="entry in selectedTask.auditLog" :key="entry.id" class="mb-2 p-2 border-bottom">
                  <strong>{{ entry.userName }}</strong> <span class="text-muted">{{ entry.description }}</span>
                  <br>
                  <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
                </div>
              </div>
              <div v-else class="text-muted">No history available.</div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="closeDetails">Close</button>
          </div>
        </div>
      </div>
    </div>
    <!-- Delete Confirmation Modal -->
    <div v-if="showDeleteModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title text-danger">Delete Task</h5>
            <button type="button" class="btn-close" @click="cancelDelete"></button>
          </div>
          <div class="modal-body">
            <p>Are you sure you want to delete the task <strong>"{{ taskToDelete?.title }}"</strong>?</p>
            <div class="alert alert-warning">
              <strong>Warning:</strong> This action cannot be undone. The task will be permanently deleted.
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="cancelDelete">Cancel</button>
            <button type="button" class="btn btn-danger" @click="deleteTask" :disabled="isDeleting">
              {{ isDeleting ? 'Deleting...' : 'Delete Task' }}
            </button>
          </div>
        </div>
      </div>
    </div>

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
import axios from 'axios'

const props = defineProps({ 
  user: { type: Object, required: true },
  projectId: { type: Number, required: true } 
})

const employees = ref([])
const tasks = ref([])
const projects = ref([])
const projectId = ref(null)
const collaborators = ref([]) // Sample project IDs as projects are not implemented yet
const selectedCollaborator = ref('')
console.log('Project ID:', projectId.value)



const activeTab = ref<'tasks' | 'activity'>('tasks')
const taskTab = ref<'active' | 'completed'>('active')
const searchQuery = ref('')
const showAllActive = ref(false)
const showAllCompleted = ref(false)

// Delete modal state
const showDeleteModal = ref(false)
const taskToDelete = ref(null)
const isDeleting = ref(false)

// New task form data
const newTask = ref({
  title: '',
  description: '',
  priority: 'medium',
  dueDate: '',
  assignedTo: ''
})

const teamTasks = ref([])

const showTeamTasks = computed(() => {
  const isAuthorizedRole = ['manager', 'director'].includes(props.user.role)
  const isRelevantDepartment = ['IT', 'Sales'].includes(props.user.department)
  return isAuthorizedRole && isRelevantDepartment
})

function updateTeamTasks() {
  if (!showTeamTasks.value) return

  teamTasks.value = tasks.value
    .filter(task => task.department === props.user.department)
    .sort((a, b) => a.title.localeCompare(b.title))
}

// Task details modal state
const showDetailsModal = ref(false)
const selectedTask = ref(null)

onMounted(async () => {
  // Sample data for demonstration
  tasks.value = [
    {
      id: 1,
      title: 'Complete project documentation',
      description: 'Write comprehensive documentation for the new project',
      priority: 'high',
      dueDate: '2025-09-30',
      completed: false,
      status: 'active',
      assignedTo: props.user.id,
      department: props.user.department,
      auditLog: [{
        id: 1,
        userName: props.user.fullname,
        description: 'created task "Complete project documentation"',
        timestamp: new Date().toISOString()
      }]
    },
    {
      id: 2,
      title: 'Review code changes',
      description: 'Review pull requests from team members',
      priority: 'medium',
      dueDate: '2025-09-25',
      completed: true,
      status: 'completed',
      assignedTo: props.user.id,
      department: props.user.department,
      auditLog: [{
        id: 2,
        userName: props.user.fullname,
        description: 'completed task "Review code changes"',
        timestamp: new Date().toISOString()
      }]
    }
  ]
  
  // Add some sample team tasks directly
// Add some sample team tasks directly
teamTasks.value = [
  {
    id: 3,
    title: 'Team Meeting Preparation',
    description: 'Prepare agenda for weekly team meeting',
    priority: 'medium',
    dueDate: '2025-09-28',
    completed: false,
    status: 'active',
    assignedTo: 'John Doe', // Make sure this matches what your template expects
    assignedToName: 'John Doe', // Add this if your template looks for assignedToName
    department: 'IT'
  },
  {
    id: 4,
    title: 'Client Presentation',
    description: 'Create presentation slides for client meeting',
    priority: 'high',
    dueDate: '2025-09-27',
    completed: false,
    status: 'active',
    assignedTo: 'Jane Smith',
    assignedToName: 'Jane Smith',
    department: 'Sales'
  },
  {
    id: 5,
    title: 'Database Backup',
    description: 'Perform scheduled database backup',
    priority: 'low',
    dueDate: '2025-09-26',
    completed: true,
    status: 'completed',
    assignedTo: 'Mike Johnson',
    assignedToName: 'Mike Johnson',
    department: 'IT'
  }
]
  
  await fetchUserProject()
  await fetchCollaborators()
})

// Add this function to fetch project ID
async function fetchUserProject() {
  try {
    const response = await axios.get(`http://localhost:5000/api/projects/user/${props.user.id}`)
    if (response.data && response.data.projects && response.data.projects.length > 0) {
      projectId.value = response.data.projects[0].project_id // Get first project ID
      console.log('Found project ID:', projectId.value)
      // After getting project ID, fetch collaborators
      await fetchCollaborators()
    }
  } catch (error) {
    console.error('Error fetching user project:', error)
  }
}

// Separate function to fetch collaborators
async function fetchCollaborators() {
  if (!projectId.value) return
  
  try {
    const response = await axios.get(`http://localhost:5000/api/projects/${projectId.value}/collaborators`)
    collaborators.value = response.data.collaborators
    console.log('Fetched collaborators:', collaborators.value)
  } catch (error) {
    console.error('Error fetching collaborators:', error)
  }
}

const filteredTasks = computed(() =>
  tasks.value.filter(t => !searchQuery.value || t.title.toLowerCase().includes(searchQuery.value.toLowerCase()))
)
const activeTasks = computed(() => filteredTasks.value.filter(t => t.status !== 'completed'))
const completedTasks = computed(() => filteredTasks.value.filter(t => t.status === 'completed'))
const highPriorityTasks = computed(() => activeTasks.value.filter(t => t.priority === 'high'))
const userProjects = computed(() => projects.value.filter(p => p.owner === props.user.id || p.teamMembers?.includes(props.user.id)))
const allAuditEntries = computed(() => tasks.value.flatMap(t => t.auditLog || []).slice(-20))

const canAccessCreateEmployee = computed(() => ['manager','admin'].includes(props.user.role))
const canViewProjects = computed(() => props.user.role !== 'intern')

const subordinates = computed(() => {
  // Only managers/admins can assign tasks
  if (!['manager', 'admin'].includes(props.user.role)) return []
  // Filter employees who report to the current user
  return employees.value.filter(e => e.managerId === props.user.id)
})

// Universal status change function
function changeTaskStatus(task, newStatus) {
  if (task.status !== newStatus) {
    const auditEntry = {
      id: Date.now(),
      userName: props.user.fullname,
      description: `changed status from "${task.status}" to "${newStatus}"`,
      timestamp: new Date().toISOString()
    }
    if (!task.auditLog) task.auditLog = []
    task.auditLog.push(auditEntry)
    task.status = newStatus
    task.completed = (newStatus === "completed")
  }
}

// Toggle completion status via status change
function toggleComplete(task) { 
  const newStatus = task.status === 'completed' ? 'active' : 'completed'
  changeTaskStatus(task, newStatus)
}

function getEmployeeName(id) { return employees.value.find(e => e.id === id)?.fullname || 'Unknown' }

function formatDate(date) { 
  if (!date) return ''
  return new Date(date).toLocaleDateString() 
}

function onLogout() { console.log('logout') }
function onNavigateToEmployeeList() { console.log('navigate to employees') }
function onNavigateToProjectManagement() { console.log('navigate to projects') }

// Add task with initial status and audit log
function addTask() {
  if (!newTask.value.title.trim()) return
  
  const task = {
    id: Date.now(),
    title: newTask.value.title,
    description: newTask.value.description,
    priority: newTask.value.priority,
    dueDate: newTask.value.dueDate,
    completed: false,
    status: 'active', // <-- set status
    assignedTo: props.user.id,
    createdBy: props.user.id,
    createdAt: new Date().toISOString(),
    auditLog: [{
      id: Date.now(),
      userName: props.user.fullname,
      description: `created task "${newTask.value.title}"`,
      timestamp: new Date().toISOString()
    }]
  }
  
  tasks.value.push(task)
  
  // Reset form
  newTask.value = {
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
    assignedTo: ''
  }
}

// Task details modal logic
function viewTaskDetails(taskId) {
  selectedTask.value = tasks.value.find(t => t.id === taskId)
  showDetailsModal.value = true
}
function closeDetails() {
  showDetailsModal.value = false
  selectedTask.value = null
}

// Delete logic
function confirmDeleteTask(task) {
  taskToDelete.value = task
  showDeleteModal.value = true
}

function cancelDelete() {
  showDeleteModal.value = false
  taskToDelete.value = null
  isDeleting.value = false
}

async function deleteTask() {
  if (!taskToDelete.value) return
  
  isDeleting.value = true
  
  try {
    // Remove from local array
    const index = tasks.value.findIndex(t => t.id === taskToDelete.value.id)
    if (index > -1) {
      tasks.value.splice(index, 1)
    }
    
    // Add audit entry for deletion
    const auditEntry = {
      id: Date.now(),
      userName: props.user.fullname,
      description: `deleted task "${taskToDelete.value.title}"`,
      timestamp: new Date().toISOString()
    }
    
    // Optionally, push this to a global audit log
    console.log('Task deleted:', auditEntry)
    
    showDeleteModal.value = false
    taskToDelete.value = null
    
  } catch (error) {
    console.error('Error deleting task:', error)
    alert('Failed to delete task. Please try again.')
  } finally {
    isDeleting.value = false
  }
}

const statsCards = computed(() => [
  { title: 'Active Tasks', count: activeTasks.value.length, subtitle: `${highPriorityTasks.value.length} high priority` },
  { title: 'Completed', count: completedTasks.value.length },
  { title: 'High Priority', count: highPriorityTasks.value.length },
])
</script>

<style scoped>
.task-content {
  cursor: pointer;
}

.task-content:hover .text-primary {
  text-decoration: underline;
}
.team-tasks-scroll {
  max-height: 400px;
  overflow-y: auto;
  padding-right: 8px;
  display: block;
}

.team-tasks-scroll::-webkit-scrollbar {
  width: 6px;
}

</style>
