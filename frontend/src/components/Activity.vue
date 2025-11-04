<script setup>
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
  { value: 'project_creation', label: 'Project Created' },
  { value: 'task_update', label: 'Task Updated/Edited' },
  { value: 'status_change', label: 'Status Change' },
  { value: 'task_assignment', label: 'Task Assigned' },
  { value: 'subtask_action', label: 'Subtask Action' },
  { value: 'project_invitation', label: 'Project Invite' },
]
// --- Data Fetching ---

async function fetchUserProfiles() {
    try {
        const response = await axios.get('http://localhost:5000/api/profiles') 
        
        const profileMap = {}
        if (response.data.profiles) {
             response.data.profiles.forEach(profile => {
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

  // 1. Search by Task/User ID or description
  if (term) {
    tempActivities = tempActivities.filter(activity => 
      String(activity.taskId).includes(term) || 
      String(activity.userId).includes(term) ||
      activity.description?.toLowerCase().includes(term) ||
      getUserNameFromId(activity.userId).toLowerCase().includes(term)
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
  
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  
  return date.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
  })
}

function getActivityTypeLabel(type) {
  const match = activityTypes.find(t => t.value === type)
  return match ? match.label : 'General Action'
}

function getActivityIcon(type) {
  switch (type) {
    case 'task_creation': return 'bi bi-plus-circle'
    case 'project_creation': return 'bi bi-folder-plus' // ✅ Add this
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
    case 'subtask_action': return 'activity-subtask';
    case 'deadline_warning': return 'activity-warning'
    case 'status_change': return 'activity-success'
    case 'task_update': return 'activity-info'
    case 'task_creation': 
    case 'project_creation': 
    case 'task_assignment': return 'activity-creation'
    case 'project_invitation': return 'activity-success'
    default: return 'activity-default'
  }
}

function generateMessage(activity) {
  const userName = activity.userName || getUserNameFromId(activity.userId);

  if (activity.type === 'overdue_task') {
      const taskTitle = activity.taskTitle || 'a task';
      return `Task "${taskTitle}" is now overdue`;
  }
  
  return activity.description || `Activity by ${userName}. Details unavailable.`;
}

// --- Lifecycle Hook ---
onMounted(() => {
  fetchActivities()
})
</script>

<template>
  <div class="activity-container">
    <div class="header">
      <div>
        <h1 class="title">Activity Log</h1>
        <p class="subtitle">A permanent, chronological record of all task and user actions</p>
      </div>
    </div>

    <!-- Search and Filter Bar -->
    <div class="search-filter-bar">
      <div class="search-box">
        <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.35-4.35"></path>
        </svg>
        <input 
          type="text" 
          v-model="filters.searchTerm"
          placeholder="Search by user, task ID, or description..."
          class="search-input"
          @input="applyFilters"
        />
        <button v-if="filters.searchTerm" @click="filters.searchTerm = ''; applyFilters()" class="clear-search">
          ×
        </button>
      </div>
      
      <select v-model="filters.activityType" class="sort-select" @change="applyFilters">
        <option value="">All Activity Types</option>
        <option v-for="type in activityTypes" :key="type.value" :value="type.value">
          {{ type.label }}
        </option>
      </select>

      <button @click="toggleSortOrder" class="sort-button" :title="`Sort: ${sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}`">
        <svg v-if="sortOrder === 'desc'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 6h18M7 12h14M11 18h10"></path>
        </svg>
        <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 6h10M7 12h14M3 18h18"></path>
        </svg>
        {{ sortOrder === 'desc' ? 'Newest' : 'Oldest' }}
      </button>
    </div>

    <!-- Date Range Filter -->
    <div class="date-filter-bar">
      <div class="date-input-group">
        <label for="startDate" class="date-label">From</label>
        <input 
          type="date" 
          id="startDate" 
          v-model="filters.startDate"
          class="date-input"
          @change="applyFilters"
        />
      </div>
      <div class="date-input-group">
        <label for="endDate" class="date-label">To</label>
        <input 
          type="date" 
          id="endDate" 
          v-model="filters.endDate"
          class="date-input"
          @change="applyFilters"
        />
      </div>
      <button 
        v-if="filters.startDate || filters.endDate || filters.activityType" 
        @click="resetFilters" 
        class="reset-button"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"></path>
        </svg>
        Clear Filters
      </button>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-state">
      <div class="spinner"></div>
      <p>Loading activity history...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredActivities.length === 0" class="empty-state">
      <svg class="empty-icon" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
      </svg>
      <h3 class="empty-title">No activities found</h3>
      <p class="empty-description">
        {{ filters.searchTerm || filters.activityType || filters.startDate || filters.endDate 
          ? 'Try adjusting your filters' 
          : 'Activity will appear here as actions are performed' }}
      </p>
    </div>

    <!-- Activity Feed -->
    <div v-else class="activity-feed">
      <div class="results-header">
        <span class="results-count">Showing {{ filteredActivities.length }} {{ filteredActivities.length === 1 ? 'entry' : 'entries' }}</span>
      </div>

      <div 
        v-for="activity in filteredActivities" 
        :key="activity.id" 
        class="activity-card"
        :class="getActivityClass(activity.type)"
      >
        <div class="activity-icon-wrapper">
          <i :class="getActivityIcon(activity.type)" class="activity-icon"></i>
        </div>

        <div class="activity-content">
          <div class="activity-header">
            <span class="user-name">{{ getUserNameFromId(activity.userId) }}</span>
            <span class="activity-description" v-html="generateMessage(activity)"></span>
          </div>
          
          <div class="activity-footer">
            <span class="timestamp">{{ formatDateTime(activity.timestamp) }}</span>
            <span v-if="activity.taskId" class="task-tag">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
              </svg>
              Task #{{ activity.taskId }}
            </span>
          </div>
        </div>

        <div class="activity-badge">
          {{ getActivityTypeLabel(activity.type) }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.activity-container {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.header {
  margin-bottom: 2rem;
}

.title {
  font-size: 1.875rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: #18181b;
}

.subtitle {
  font-size: 1rem;
  color: #71717a;
  margin: 0;
}

/* Search and Filter Bar */
.search-filter-bar {
  display: flex;
  gap: 1rem;
  margin-bottom: 1rem;
  align-items: center;
  flex-wrap: wrap;
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 300px;
}

.search-icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem 0.75rem 3rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  transition: all 0.2s;
  background: white;
}

.search-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.clear-search {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: #e5e7eb;
  border: none;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1.25rem;
  color: #6b7280;
  transition: all 0.2s;
}

.clear-search:hover {
  background: #d1d5db;
  color: #374151;
}

.sort-select {
  padding: 0.75rem 1rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  min-width: 200px;
}

.sort-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.sort-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  background: white;
  color: #374151;
  font-size: 0.95rem;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.sort-button:hover {
  border-color: #d1d5db;
  background: #f9fafb;
}

.sort-button svg {
  flex-shrink: 0;
}

/* Date Filter Bar */
.date-filter-bar {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  align-items: center;
  flex-wrap: wrap;
}

.date-input-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.date-label {
  font-size: 0.875rem;
  color: #52525b;
  font-weight: 500;
  white-space: nowrap;
}

.date-input {
  padding: 0.625rem 0.875rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  background: white;
  transition: all 0.2s;
  cursor: pointer;
}

.date-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.reset-button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 1rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  background: white;
  color: #6b7280;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.reset-button:hover {
  border-color: #d1d5db;
  background: #fef2f2;
  color: #dc2626;
}

/* Loading State */
.loading-state {
  text-align: center;
  padding: 4rem 2rem;
  background: white;
  border-radius: 0.75rem;
  border: 1px solid #e4e4e7;
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #e5e7eb;
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.loading-state p {
  color: #71717a;
  margin: 0;
}

/* Empty State */
.empty-state {
  text-align: center;
  padding: 4rem 2rem;
  background: white;
  border-radius: 0.75rem;
  border: 1px solid #e4e4e7;
}

.empty-icon {
  color: #d1d5db;
  margin: 0 auto 1rem;
  stroke-width: 1.5;
}

.empty-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 0.5rem 0;
}

.empty-description {
  color: #71717a;
  font-size: 0.95rem;
  margin: 0;
}

/* Results Header */
.results-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.results-count {
  font-size: 0.875rem;
  color: #71717a;
  font-weight: 500;
}

/* Activity Feed */
.activity-feed {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.activity-card {
  background: white;
  border: 1px solid #e4e4e7;
  border-left: 4px solid #3b82f6;
  border-radius: 0.75rem;
  padding: 1.25rem;
  display: flex;
  gap: 1rem;
  align-items: flex-start;
  transition: all 0.2s;
}

.activity-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  border-color: #d4d4d8;
}

.activity-icon-wrapper {
  width: 40px;
  height: 40px;
  border-radius: 0.5rem;
  background: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.activity-icon {
  font-size: 1.25rem;
  color: #3b82f6;
}

.activity-content {
  flex: 1;
  min-width: 0;
}

.activity-header {
  margin-bottom: 0.5rem;
  line-height: 1.5;
}

.user-name {
  font-weight: 600;
  color: #18181b;
  margin-right: 0.25rem;
}

.activity-description {
  color: #52525b;
  font-size: 0.95rem;
}

.activity-footer {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.timestamp {
  font-size: 0.875rem;
  color: #71717a;
}

.task-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  background: #f4f4f5;
  padding: 0.25rem 0.625rem;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  color: #52525b;
}

.task-tag svg {
  flex-shrink: 0;
}

.activity-badge {
  padding: 0.375rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
  flex-shrink: 0;
  background: #f4f4f5;
  color: #52525b;
}

/* Activity Type Styles */
.activity-creation {
  border-left-color: #06b6d4;
}

.activity-creation .activity-icon-wrapper {
  background: #ecfeff;
}

.activity-creation .activity-icon {
  color: #06b6d4;
}

.activity-creation .activity-badge {
  background: #cffafe;
  color: #0e7490;
}

.activity-success {
  border-left-color: #10b981;
}

.activity-success .activity-icon-wrapper {
  background: #d1fae5;
}

.activity-success .activity-icon {
  color: #10b981;
}

.activity-success .activity-badge {
  background: #d1fae5;
  color: #065f46;
}

.activity-info {
  border-left-color: #8b5cf6;
}

.activity-info .activity-icon-wrapper {
  background: #ede9fe;
}

.activity-info .activity-icon {
  color: #8b5cf6;
}

.activity-info .activity-badge {
  background: #ede9fe;
  color: #5b21b6;
}

.activity-warning {
  border-left-color: #f59e0b;
}

.activity-warning .activity-icon-wrapper {
  background: #fef3c7;
}

.activity-warning .activity-icon {
  color: #f59e0b;
}

.activity-warning .activity-badge {
  background: #fef3c7;
  color: #92400e;
}

.activity-error {
  border-left-color: #ef4444;
}

.activity-error .activity-icon-wrapper {
  background: #fee2e2;
}

.activity-error .activity-icon {
  color: #ef4444;
}

.activity-error .activity-badge {
  background: #fee2e2;
  color: #991b1b;
}

.activity-default {
  border-left-color: #6b7280;
}

.activity-default .activity-icon-wrapper {
  background: #f3f4f6;
}

.activity-default .activity-icon {
  color: #6b7280;
}

/* Responsive Design */
@media (max-width: 768px) {
  .activity-container {
    padding: 1rem;
  }

  .search-filter-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    min-width: 100%;
  }

  .sort-select,
  .sort-button {
    width: 100%;
  }

  .date-filter-bar {
    flex-direction: column;
    align-items: stretch;
  }

  .date-input-group {
    width: 100%;
  }

  .date-input {
    flex: 1;
  }

  .reset-button {
    width: 100%;
    justify-content: center;
  }

  .activity-card {
    flex-wrap: wrap;
  }
  .activity-subtask {
    border-left: 4px solid #9b59b6; /* purple accent */
    background: rgba(155, 89, 182, 0.1);
  }

  .activity-badge {
    order: -1;
    margin-left: auto;
  }

  .activity-content {
    width: 100%;
  }
}

@media (max-width: 480px) {
  .activity-container {
    padding: 0.75rem;
  }

  .title {
    font-size: 1.5rem;
  }

  .activity-card {
    padding: 1rem;
  }

  .activity-icon-wrapper {
    width: 36px;
    height: 36px;
  }

  .activity-icon {
    font-size: 1.125rem;
  }
}
</style>