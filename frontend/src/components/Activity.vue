<<script setup>
import { ref, computed, onMounted } from 'vue'
import axios from 'axios'

// --- State ---
const loading = ref(false)
const allActivities = ref([])
const filteredActivities = ref([])
const sortOrder = ref('desc') // 'desc' for newest first, 'asc' for oldest first
const userProfiles = ref({}) 

const filters = ref({
  searchTerm: '',
  activityType: '', 
  startDate: '',
  endDate: ''
})

// Define all possible activity types for the filter dropdown
const activityTypes = [
  { value: 'task_creation', label: 'Task Created' },
  { value: 'task_update', label: 'Task Updated/Edited' },
  { value: 'status_change', label: 'Status Change' },
  { value: 'task_assignment', label: 'Task Assigned' },
  { value: 'subtask_action', label: 'Subtask Action' },
  { value: 'project_invitation', label: 'Project Invite' },
  { value: 'deadline_warning', label: 'Upcoming Deadline' },
  { value: 'overdue_task', label: 'Overdue Deadline' },
]

// --- Data Fetching ---

async function fetchUserProfiles() {
    try {
        // Replace with your actual API endpoint for ALL users/profiles
        const response = await axios.get('http://localhost:5000/api/profiles') 
        
        const profileMap = {}
        if (response.data.profiles) {
             response.data.profiles.forEach(profile => {
                // Prioritize fullname, then email, then fallback to ID
                profileMap[profile.id] = profile.fullname || profile.email || `User #${profile.id}`
             })
        }
        userProfiles.value = profileMap
    } catch (error) {
        console.error('Error fetching user profiles:', error)
    }
}

async function fetchActivities() {
  loading.value = true
  try {
    await fetchUserProfiles() 
    
    const response = await axios.get('http://localhost:5000/api/activities') 
    allActivities.value = response.data.activities || []
    
    applyFilters()
  } catch (error) {
    console.error('Error fetching activities:', error)
    allActivities.value = []
  } finally {
    loading.value = false
  }
}

// --- Filtering and Sorting ---

function applyFilters() {
  let tempActivities = [...allActivities.value]
  const term = filters.value.searchTerm.toLowerCase().trim()
  const type = filters.value.activityType

  // 1. Search by Task/User ID
  if (term) {
    tempActivities = tempActivities.filter(activity => 
      String(activity.taskId).includes(term) || String(activity.userId).includes(term)
    )
  }

  // 2. Filter by Activity Type
  if (type) {
    tempActivities = tempActivities.filter(activity => activity.type === type)
  }

  // 3. Filter by Date Range
  const start = filters.value.startDate ? new Date(filters.value.startDate) : null
  const end = filters.value.endDate ? new Date(filters.value.endDate) : null

  if (end) {
    end.setHours(23, 59, 59, 999); 
  }

  if (start || end) {
    tempActivities = tempActivities.filter(activity => {
      const activityDate = new Date(activity.timestamp)
      
      const isAfterStart = !start || activityDate >= start
      const isBeforeEnd = !end || activityDate <= end
      
      return isAfterStart && isBeforeEnd
    })
  }

  // 4. Sort
  tempActivities.sort((a, b) => {
    const timeA = new Date(a.timestamp).getTime()
    const timeB = new Date(b.timestamp).getTime()
    
    return sortOrder.value === 'desc' ? timeB - timeA : timeA - timeB
  })

  filteredActivities.value = tempActivities
}


function resetFilters() {
  filters.value = {
    searchTerm: '',
    activityType: '',
    startDate: '',
    endDate: ''
  }
  sortOrder.value = 'desc'
  applyFilters()
}


function toggleSortOrder() {
  sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc'
  applyFilters()
}

// --- Display Helpers ---

function getUserNameFromId(userId) {
    if (!userId) return 'System'
    return userProfiles.value[userId] || `User #${userId}`
}

function formatDateTime(timestamp) {
  if (!timestamp) return 'N/A'
  
  const date = new Date(timestamp)
  if (isNaN(date.getTime())) return 'Invalid Date'
  
  const options = { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric', 
    hour: 'numeric', 
    minute: '2-digit',
    hour12: true
  }
  
  return new Intl.DateTimeFormat('en-US', options).format(date)
}

function getActivityTypeLabel(type) {
  const match = activityTypes.find(t => t.value === type)
  return match ? match.label : 'General Action'
}

function getActivityIcon(type) {
  switch (type) {
    case 'task_creation': return 'bi bi-file-earmark-plus'
    case 'task_update': return 'bi bi-pencil-square'
    case 'deadline_warning': return 'bi bi-bell'
    case 'overdue_task': return 'bi bi-exclamation-triangle-fill'
    case 'task_assignment': return 'bi bi-person-check'
    case 'status_change': return 'bi bi-check2-circle'
    case 'project_invitation': return 'bi bi-person-plus'
    case 'subtask_action': return 'bi bi-list-task'
    default: return 'bi bi-info-circle'
  }
}

function getActivityClass(type) {
  switch (type) {
    case 'overdue_task': return 'activity-error'
    case 'deadline_warning': return 'activity-warning'
    case 'status_change': return 'activity-success'
    case 'task_update': return 'activity-warning'
    case 'task_creation': 
    case 'task_assignment': return 'activity-creation'
    case 'project_invitation': return 'activity-success'
    default: return 'activity-default'
  }
}

function generateMessage(activity) {
  
  // Use the helper to get the name, but rely on the backend description primarily
  const userName = activity.userName || getUserNameFromId(activity.userId);

  // Check for the critical case first
  if (activity.type === 'overdue_task') {
      const taskTitle = activity.taskTitle || 'a task';
      return `🚨 Task <strong>"${taskTitle}"</strong> is now **OVERDUE**!`;
  }
  
  // Fallback: Use the raw description provided by the backend.
  return activity.description || `Activity by <strong>${userName}</strong>. Details unavailable.`;
}

// --- Lifecycle Hook ---
onMounted(() => {
  fetchActivities()
})
</script>

<template>
    <div class="header-section mb-4">     
      <h1 class="mb-0"><i class="bi bi-journal-check"></i> Activity Log</h1>
      <p class="subtitle text-muted">A permanent, chronological record of all task and user actions.</p>
    </div>

  <div class="container py-4 activity-log-container">
    <div class="row">
      <aside class="col-lg-4">
        <div class="card activity-filters sticky-top mb-4">
          <div class="card-body">
            <h3 class="card-title h5"><i class="bi bi-funnel me-2"></i>Filters</h3>
            
            <div class="mb-3">
              <label for="searchId" class="form-label small">Search Task/User ID</label>
              <input 
                type="text" 
                id="searchId" 
                v-model="filters.searchTerm"
                placeholder="Enter Task or User ID"
                class="form-control form-control-sm"
                @input="applyFilters"
              />
            </div>
            <div class="row g-2 mb-3">
              <div class="col">
                <label for="startDate" class="form-label small">Start Date</label>
                <input 
                  type="date" 
                  id="startDate" 
                  v-model="filters.startDate"
                  class="form-control form-control-sm"
                  @change="applyFilters"
                />
              </div>
              <div class="col">
                <label for="endDate" class="form-label small">End Date</label>
                <input 
                  type="date" 
                  id="endDate" 
                  v-model="filters.endDate"
                  class="form-control form-control-sm"
                  @change="applyFilters"
                />
              </div>
            </div>

            <button @click="resetFilters" class="btn btn-outline-secondary btn-sm w-100">
              <i class="bi bi-x-circle me-1"></i> Reset Filters
            </button>
          </div>
        </div>
      </aside>
      
      <main class="col-lg-8">
        
        <div v-if="loading" class="alert alert-info" role="alert">
          <i class="bi bi-arrow-clockwise me-2"></i> Loading activity history and user data...
        </div>
        <div v-else-if="filteredActivities.length === 0" class="alert alert-warning" role="alert">
          <i class="bi bi-exclamation-triangle me-2"></i> No activities found for the current filters.
        </div>
        
        <div v-else class="log-list">
          <div class="d-flex justify-content-between align-items-center mb-3">
             <span class="text-muted small">Showing **{{ filteredActivities.length }}** entries.</span>
             <button class="btn btn-link btn-sm text-decoration-none" @click="toggleSortOrder" title="Toggle chronological order">
                <i :class="sortOrder === 'desc' ? 'bi bi-sort-down' : 'bi bi-sort-up'" class="me-1"></i>
                Newest **{{ sortOrder === 'desc' ? 'First' : 'Last' }}**
             </button>
          </div>

          <div 
            v-for="activity in filteredActivities" 
            :key="activity.id" 
            class="card mb-2 shadow-sm activity-item" 
            :class="getActivityClass(activity.type)"
          >
            <div class="card-body py-3 d-flex">
              <div class="activity-icon flex-shrink-0 me-3">
                <i :class="getActivityIcon(activity.type)"></i>
              </div>
              
              <div class="activity-details flex-grow-1">
                <div class="d-flex justify-content-between align-items-center mb-1">
                    <small class="activity-timestamp text-muted">
                        {{ formatDateTime(activity.timestamp) }} 
                    </small>
                    <span class="badge rounded-pill bg-light text-secondary activity-type-badge">
                        {{ getActivityTypeLabel(activity.type) }}
                    </span>
                </div>

                <p class="activity-message mb-2">
                  <span v-html="activity.messageHtml || generateMessage(activity)"></span>
                </p>

                <div class="activity-meta small text-muted">
                  <span v-if="activity.userId" class="me-3">User: **{{ getUserNameFromId(activity.userId) }}**</span>
                  <span v-if="activity.taskId">Task ID: **#{{ activity.taskId }}**</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.activity-log-container {
  max-width: 1400px;
}

.subtitle {
    color: #6c757d;
    font-size: 0.9em;
}
.activity-filters {
  top: 20px; 
}

.activity-item {
  transition: all 0.2s ease;
  border-left: 5px solid #007bff;
}

.activity-item:hover {
    box-shadow: 0 4px 8px rgba(0,0,0,0.08) !important;
}

.activity-icon {
  font-size: 1.5rem;
  padding-top: 3px;
  color: #007bff; 
}

.activity-error { border-left-color: #dc3545; }
.activity-error .activity-icon { color: #dc3545; }

.activity-warning { border-left-color: #ffc107; }
.activity-warning .activity-icon { color: #ffc107; }

.activity-success { border-left-color: #28a745; }
.activity-success .activity-icon { color: #28a745; }

.activity-creation { border-left-color: #17a2b8; }
.activity-creation .activity-icon { color: #17a2b8; }

.activity-default { border-left-color: #6c757d; }
.activity-default .activity-icon { color: #6c757d; }

.activity-type-badge {
    font-weight: normal; 
}
</style>>