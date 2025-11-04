<template>
  <div class="min-vh-100 d-flex flex-column bg-light">
    <HeaderBar :user="user" :activeTab="activeTab" @switchTab="activeTab = $event" />

    <main class="container-fluid flex-grow-1 py-4">
      <!-- <ActivityLog v-if="activeTab === 'activity'" :entries="allAuditEntries" />
      <div v-else> -->
        <TaskStats :cards="statsCards" />

        <!-- Enhanced Search and Filter Bar -->
        <div class="search-filter-container mb-4">
          <div class="search-box">
            <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.35-4.35"></path>
            </svg>
            <input
              type="text"
              v-model="searchQuery"
              class="search-input"
              placeholder="Search tasks by title, description, or assignee..."
            />
            <button v-if="searchQuery" @click="searchQuery = ''" class="clear-search">
              ×
            </button>
          </div>
          
          <div class="filter-controls">
            <div class="filter-group">
              <label class="filter-label">Status:</label>
              <select v-model="filterStatus" class="filter-select">
                <option value="all">All Status</option>
                <option value="unassigned">Unassigned</option>
                <option value="ongoing">Ongoing</option>
                <option value="under review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            
            <div class="filter-group">
              <label class="filter-label">Priority:</label>
              <select v-model="filterPriority" class="filter-select">
                <option value="all">All Priority</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
            
            <div class="filter-group">
              <label class="filter-label">Sort:</label>
              <select v-model="sortBy" class="filter-select">
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="priority-high">Priority (High → Low)</option>
                <option value="priority-low">Priority (Low → High)</option>
                <option value="deadline">Deadline</option>
              </select>
            </div>
            
            <button 
              v-if="filterStatus !== 'all' || filterPriority !== 'all' || sortBy !== 'newest'" 
              @click="resetFilters" 
              class="reset-filters-btn"
              title="Reset all filters"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="1 4 1 10 7 10"></polyline>
                <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
              </svg>
              Reset
            </button>
          </div>
          
          <!-- Active Filters Indicator -->
          <div v-if="activeFiltersCount > 0" class="active-filters-badge">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
            </svg>
            {{ activeFiltersCount }} filter{{ activeFiltersCount > 1 ? 's' : '' }} active
          </div>
        </div>

        <div class="row">
          <!-- Task creation form -->
          <div class="col-lg-5">
            <TaskForm 
              :collaborators="collaborators"
              :user="{ 
                id: userProfile.id, 
                role_id: userProfile.role_id,
                fullname: userProfile.fullname || userProfile.name || 'User',
                department_id: userProfile.department_id || 0 // Use 0 for MD fallback
              }"
              :all-profiles="allProfiles" :projects="projects"
              :project-id="currentProjectId"
              @add-task="addTask"
            />
          </div>

          <!-- Task list -->
          <div class="col-lg-7">
            <TaskList
              :unassigned-tasks="unassignedTasks"
              :ongoing-tasks="ongoingTasks"
              :under-review-tasks="underReviewTasks"
              :completed-tasks="completedTasks"
              :user-id="userProfile.id"
              :role-id="userProfile.role_id"
              :all-profiles="allProfiles"
              @view="viewTaskDetails"
              @toggle="toggleComplete"
              @delete="confirmDeleteTask"
              @save="updateTask"
              @statusChanged="moveTask"
            />
          </div>
        </div>
      <!-- </div> -->
    </main>

    <!-- Modals -->
    <TaskDetailsModal
        v-if="showDetailsModal && selectedTaskId"
        :task-id="selectedTaskId"
        :current-user="userProfile"
        :collaborators="collaborators"
        @close="closeDetails"
        @viewSubtask="selectedTaskId = $event; showDetailsModal = true"
    />

    <DeleteTaskModal
      v-if="showDeleteModal" 
      :task="taskToDelete"
      :loading="isDeleting"
      @cancel="cancelDelete"
      @confirm="deleteTask"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue"
import axios from "axios"

import HeaderBar from "@/components/dashboard/HeaderBar.vue"
// import ActivityLog from "@/components/dashboard/ActivityLog.vue"
import TaskStats from "@/components/dashboard/TaskStats.vue"
import TaskForm from "@/components/dashboard/TaskForm.vue"
import TaskList from "@/components/dashboard/TaskList.vue"
import TaskDetailsModal from "@/components/dashboard/TaskDetailsModal.vue"
import DeleteTaskModal from "@/components/dashboard/DeleteTaskModal.vue"

const props = defineProps({
  user: { type: Object, required: true },
  projectId: { type: Number, required: false, default: null }
})

/* ---------------- State ---------------- */
const employees = ref<any[]>([])
const tasks = ref<any[]>([])
const projects = ref<any[]>([])
const currentProjectId = ref<number | null>(props.projectId || null)
const collaborators = ref<Array<{ id: string, fullname: string }>>([])
const allProfiles = ref<any[]>([])

const activeTab = ref<"tasks" | "activity">("tasks")
const searchQuery = ref("")
const filterStatus = ref("all")
const filterPriority = ref("all")
const sortBy = ref("newest")

// Delete modal
const showDeleteModal = ref(false)
const taskToDelete = ref<any | null>(null)
const isDeleting = ref(false)

// Details modal
const showDetailsModal = ref(false)
const selectedTaskId = ref<number | null>(null)

const userProfile = ref({
  id: props.user.id || '',
  fullname: props.user.fullname || 'Unknown',
  role_id: props.user.role_id || 0,
  department_id: props.user.department_id || 0
})

function viewTaskDetails(taskId: number) {
  selectedTaskId.value = taskId
  showDetailsModal.value = true
}


/* ---------------- Lifecycle ---------------- */
onMounted(async () => {
  // load tasks/projects/collaborators on mount
  await fetchTasks()
  await fetchProjects()
  await fetchCollaborators()
  await fetchAllProfiles()
  await loadUserProfile()
})

/* ---------------- API Calls ---------------- */
// In your Dashboard's onMounted or parent component
async function loadUserProfile() {
  try {
    const res = await axios.get(`http://localhost:5000/api/profiles/${props.user.id}`)
    console.log('Profile API response:', res.data.profile) // Debug log
    
    // Update userProfile with the fetched data
    userProfile.value = {
      id: res.data.profile.id || props.user.id,
      fullname: res.data.profile.fullname || props.user.fullname,
      role_id: res.data.profile.role_id || props.user.role_id,
      department_id: res.data.profile.department_id || props.user.department_id
    }
    
    console.log('Final userProfile:', userProfile.value)
  } catch (err) {
    console.error('Error loading profile:', err)
  }
}

async function fetchTasks() {
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/userTasksIncludingCollaborator?userId=${props.user.id}`)
    const rawTasks = res.data.task
    tasks.value = rawTasks
    console.log("Tasks loaded:", tasks.value)
  } catch (err) {
    console.error("Error fetching tasks:", err)
    tasks.value = []
  }
}

async function fetchProjects() {
  try {
    const res = await axios.get(`http://localhost:5000/api/projects/user/${props.user.id}`)
    projects.value = res.data.projects || [];
    console.log('Fetched projects:', projects.value);
    
    // Use props.projectId instead of first project
    if (props.projectId) {
      currentProjectId.value = props.projectId
      await fetchCollaborators()
    }
  } catch (err: any) {
    console.error("Error fetching projects:", err.response?.data || err);
    projects.value = [];
  }
}

async function fetchCollaborators() {
  if (!currentProjectId.value) {
    console.log('No project ID available')
    return
  }

  try {
    const res = await axios.get(`http://localhost:5000/api/projects/${currentProjectId.value}/collaborators`);
    collaborators.value = res.data.collaborators || [];
    console.log('Fetched collaborators:', collaborators.value)
  } catch (err: any) {
    console.error("Error fetching collaborators:", err.response?.data || err);
    collaborators.value = [];
  }
}

async function fetchAllProfiles() {
  try {
    const res = await axios.get(`http://localhost:5000/api/profiles`) // returns all staff
    allProfiles.value = res.data.profiles || []
    console.log("All profiles loaded:", allProfiles.value)
  } catch (err) {
    console.error("Error fetching profiles:", err)
  }
}

// Add this watch to handle project changes
watch(currentProjectId, async (newId) => {
  if (newId) {
    await fetchCollaborators()
  }
}, { immediate: true })

async function addTask(taskData) {
  console.log('Sending POST request to /api/tasks');
  console.log('Task data:', taskData);
  
  try {
    const response = await fetch('http://localhost:5000/api/tasks', { 
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(taskData)
    });
    
    console.log('Response status:', response.status);
    const data = await response.json();
    console.log('Response data:', data);
    
    if (!response.ok) {
      throw new Error(data.error || 'Failed to create task');
    }

    if (data.task) {
        tasks.value.push(data.task); 
        console.log('New task added to local state:', data.task);
    }
    
    // Handle success
  } catch (error) {
    console.error('Error creating task:', error);
  }
}

async function toggleComplete(task: any) {
  // Define valid transitions
  const nextStatusMap: Record<string, string> = {
    unassigned: "ongoing",
    ongoing: "under review",
    "under review": "completed",
    completed: "ongoing" 
  };

  const nextStatus = nextStatusMap[task.status] || "ongoing";

  try {
    const payload: any = {
      status: nextStatus,
    };

    // If completed, set timestamp; otherwise clear it
    if (nextStatus === "completed") {
      payload.completed_datetime = new Date().toISOString();
    } else {
      payload.completed_datetime = null;
    }

    const res = await axios.patch(
      `http://localhost:5000/api/tasks/${task.id}`,
      payload
    );


    Object.assign(task, res.data.task);
  } catch (err) {
    console.error("Error updating task status:", err.response?.data || err.message);
  }
}

// move between active and completed
function moveTask(task: any) {
  const idx = tasks.value.findIndex((t) => t.id === task.id)
  if (idx !== -1) {
    tasks.value[idx] = { ...tasks.value[idx], status: task.status }
  }
}
async function deleteTask() {
  if (!taskToDelete.value) return
  isDeleting.value = true
  try {
    await axios.delete(`http://localhost:5000/api/tasks/${taskToDelete.value.id}`, {
      data: { userName: props.user.fullname },
    })
    tasks.value = tasks.value.filter((t) => t.id !== taskToDelete.value?.id)
    showDeleteModal.value = false
    taskToDelete.value = null
  } catch (err) {
    console.error("Error deleting task:", err)
  } finally {
    isDeleting.value = false
  }
}

/* ---------------- Computed ---------------- */
const filteredTasks = computed(() => {
  let filtered = tasks.value.filter(t =>
    !searchQuery.value ||
    t.title.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    (t.description?.toLowerCase().includes(searchQuery.value.toLowerCase())) ||
    (collaborators.value.find(c => c.id === t.owner)?.fullname.toLowerCase().includes(searchQuery.value.toLowerCase()))
  )

  // Apply status filter
  if (filterStatus.value !== 'all') {
    filtered = filtered.filter(t => t.status === filterStatus.value)
  }

  // Apply priority filter
  if (filterPriority.value !== 'all') {
    filtered = filtered.filter(t => {
      const priority = getPriorityLevel(t.priority)
      return priority === filterPriority.value
    })
  }

  // Apply sorting
  switch(sortBy.value) {
    case 'newest':
      filtered.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
      break
    case 'oldest':
      filtered.sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime())
      break
    case 'priority-high':
      filtered.sort((a, b) => (b.priority || 0) - (a.priority || 0))
      break
    case 'priority-low':
      filtered.sort((a, b) => (a.priority || 0) - (b.priority || 0))
      break
    case 'deadline':
      filtered.sort((a, b) => {
        const dateA = new Date(a.deadline || a.dueDate || '9999-12-31').getTime()
        const dateB = new Date(b.deadline || b.dueDate || '9999-12-31').getTime()
        return dateA - dateB
      })
      break
  }

  return filtered
})

function getPriorityLevel(priority: string | number | undefined): string {
  if (!priority) return 'low'
  if (typeof priority === 'string') return priority
  const num = parseInt(priority.toString())
  if (num > 7) return 'high'
  if (num > 4) return 'medium'
  return 'low'
}

function resetFilters() {
  searchQuery.value = ''
  filterStatus.value = 'all'
  filterPriority.value = 'all'
  sortBy.value = 'newest'
}

const activeFiltersCount = computed(() => {
  let count = 0
  if (filterStatus.value !== 'all') count++
  if (filterPriority.value !== 'all') count++
  if (sortBy.value !== 'newest') count++
  return count
})

const unassignedTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "unassigned")
)

const ongoingTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "ongoing")
)

const underReviewTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "under review")
)

const completedTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "completed")
)
const highPriorityTasks = computed(() =>
  ongoingTasks.value.filter((t) => t.priority>7)
)

const userProjects = computed(() =>
  projects.value.filter(
    (p) => p.owner === props.user.id || p.teamMembers?.includes(props.user.id)
  )
)
const allAuditEntries = computed(() =>
  tasks.value.flatMap((t) => t.auditLog || []).slice(-20)
)

const showTeamTasks = computed(() => {
  const isAuthorizedRole = [1,2].includes(userProfile.value.role_id)
  const isRelevantDepartment = [5,2].includes(userProfile.value.department_id)
  return isAuthorizedRole && isRelevantDepartment
})

const statsCards = computed(() => [
  {
    title: "Active Tasks",
    count: ongoingTasks.value.length,
  },
  { title: "Completed", count: completedTasks.value.length },
  { title: "High Priority", count: highPriorityTasks.value.length },
])

/* ---------------- Helpers ---------------- */
function closeDetails() {
  showDetailsModal.value = false
  selectedTaskId.value = null
}

function confirmDeleteTask(task: any) {
  taskToDelete.value = task
  showDeleteModal.value = true
}

function updateTask(task: any) {
  const idx = tasks.value.findIndex((t) => t.id === task.id)
  if (idx !== -1) {
    tasks.value[idx] = { ...tasks.value[idx], ...task }
  }
}

function cancelDelete() {
  showDeleteModal.value = false
  taskToDelete.value = null
  isDeleting.value = false
}

function getEmployeeName(id: number) {
  return employees.value.find((e) => e.id === id)?.fullname || "Unknown"
}


</script>

<style scoped>
/* Enhanced Search and Filter Bar */
.search-filter-container {
  background: white;
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.search-box {
  position: relative;
  margin-bottom: 1rem;
}

.search-icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
  pointer-events: none;
  stroke-width: 2;
}

.search-input {
  width: 100%;
  padding: 0.875rem 3rem 0.875rem 3rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  transition: all 0.2s;
  background: #f9fafb;
}

.search-input:focus {
  outline: none;
  border-color: #3b82f6;
  background: white;
  box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
}

.clear-search {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: #e5e7eb;
  border: none;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1.5rem;
  color: #6b7280;
  transition: all 0.2s;
  line-height: 1;
}

.clear-search:hover {
  background: #d1d5db;
  color: #374151;
}

.filter-controls {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
  align-items: flex-end;
}

.filter-group {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.filter-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #6b7280;
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.filter-select {
  padding: 0.625rem 1rem;
  border: 2px solid #e5e7eb;
  border-radius: 10px;
  font-size: 0.9rem;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  color: #374151;
  font-weight: 500;
  min-width: 160px;
}

.filter-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.filter-select:hover {
  border-color: #cbd5e1;
}

.active-filters-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: #dbeafe;
  color: #1e40af;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  margin-top: 0.5rem;
}

.active-filters-badge svg {
  stroke-width: 2.5;
}

.reset-filters-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 1rem;
  background: #fee2e2;
  color: #dc2626;
  border: 2px solid #fecaca;
  border-radius: 10px;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-filters-btn:hover {
  background: #fecaca;
  border-color: #fca5a5;
  transform: translateY(-1px);
}

.reset-filters-btn svg {
  stroke-width: 2.5;
}

/* Responsive adjustments */
@media (max-width: 1200px) {
  .search-filter-container {
    padding: 1.25rem;
  }
  
  .filter-select {
    min-width: 140px;
  }
}

@media (max-width: 992px) {
  .row {
    flex-direction: column;
  }
  
  .col-lg-5,
  .col-lg-7 {
    width: 100%;
    max-width: 100%;
  }
}

@media (max-width: 768px) {
  .search-filter-container {
    padding: 1rem;
    border-radius: 12px;
  }

  .search-box {
    margin-bottom: 1rem;
  }

  .search-input {
    padding: 0.75rem 2.5rem 0.75rem 2.5rem;
    font-size: 0.9rem;
  }

  .filter-controls {
    flex-direction: column;
    gap: 0.75rem;
  }
  
  .filter-group {
    width: 100%;
  }

  .filter-select {
    width: 100%;
    min-width: 100%;
  }
  
  .reset-filters-btn {
    width: 100%;
    justify-content: center;
  }

  .active-filters-badge {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .search-filter-container {
    padding: 0.75rem;
  }

  .search-input {
    padding: 0.625rem 2.25rem;
    font-size: 0.85rem;
  }

  .filter-label {
    font-size: 0.75rem;
  }

  .filter-select {
    padding: 0.5rem 0.75rem;
    font-size: 0.85rem;
  }

  .reset-filters-btn {
    padding: 0.5rem 0.75rem;
    font-size: 0.85rem;
  }
}
</style>
