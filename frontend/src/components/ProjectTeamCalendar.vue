<template>
  <div class="calendar-container" :class="{ 'modal-mode': isModal }">

    <!-- Top Navigation Bar -->
    <div class="calendar-header" v-if="!props.isModal">
      <div class="calendar-nav-left">
        <!-- Back button for standalone route -->
        <button v-if="props.projectId || route.params.id" class="back-button" @click="goBackToProject">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M19 12H5M12 19l-7-7 7-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>Back to Project</span>
        </button>
        
        <div class="calendar-branding">
          <h1 class="calendar-title">{{ headerTitle }}</h1>
        </div>
        <button class="btn today-btn" @click="goToToday">Today</button>
        <div class="month-nav">
          <div class="nav-arrows">
            <button class="btn nav-arrow" @click="goToPrevious">
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path d="M15 18L9 12L15 6" stroke="currentColor" stroke-width="2" fill="none"/>
              </svg>
            </button>
            <button class="btn nav-arrow" @click="goToNext">
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path d="M9 18L15 12L9 6" stroke="currentColor" stroke-width="2" fill="none"/>
              </svg>
            </button>
          </div>
          <h2 class="current-month">{{ currentDateTitle }}</h2>
        </div>
      </div>
      
      <div class="calendar-nav-right">
        <div class="search-container">
          <svg class="search-icon enhanced-search-icon" width="20" height="20" viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2" fill="none"/>
            <path d="21 21L16.65 16.65" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <input
            type="text"
            v-model="searchQuery"
            placeholder="Search tasks, assignees, or descriptions..."
            class="search-input"
            @input="applyFilters"
          />
        </div>
      </div>
    </div>

    <div class="calendar-content">
      <!-- Left Sidebar -->
      <div class="calendar-sidebar">
        <!-- Show sidebar content only when not loading and access granted -->
        <div v-if="!isLoading && !accessDenied">
          <!-- Tasks Due This Week Section (Project Calendar only) -->
        <div v-if="showTasksDueThisWeek" class="sidebar-section">
          <h6 class="sidebar-title mb-2">Tasks Due This Week</h6>
          <div class="task-list">
            <div
              v-for="user in taskSummary"
              :key="user.userId"
              class="task-item"
            >
              <div class="task-user">
                <span class="user-initial" :style="`background-color: ${getUserColor(user.name)}`">
                  {{ getUserInitial(user.name) }}
                </span>
                <span class="user-name">{{ user.name }}</span>
              </div>
              <span class="task-count">{{ user.count }}</span>
            </div>
            <div v-if="taskSummary.length === 0" class="empty-state">
              No tasks due this week
            </div>
          </div>
        </div>

        <!-- Status Filter Section -->
        <div class="sidebar-section">
          <h6 class="sidebar-title mb-2">Status</h6>
          <div class="filter-list">
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="statusFilters.ongoing"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark"></span>
              <span class="filter-label">Ongoing</span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="statusFilters.underReview"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark"></span>
              <span class="filter-label">Under Review</span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="statusFilters.completed"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark"></span>
              <span class="filter-label">Completed</span>
            </label>
          </div>
        </div>

        <!-- Task Type Filter Section -->
        <div class="sidebar-section">
          <h6 class="sidebar-title mb-2">Task Type</h6>
          <div class="filter-list">
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="ownershipFilters.owned"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark"></span>
              <span class="filter-label">Owned</span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="ownershipFilters.collaborated"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark"></span>
              <span class="filter-label">Collaborated</span>
            </label>
          </div>
        </div>

        <!-- Task Source Filter Section (Personal Calendar only) -->
        <div v-if="showTaskSourceFilter" class="sidebar-section">
          <h6 class="sidebar-title mb-2">Task Source</h6>
          <div class="filter-list scope-filter-list">
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="projectTypeFilters.project"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark scope-checkmark scope-checkmark--project"></span>
              <span class="filter-label">
                Project Tasks
              </span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="projectTypeFilters.nonProject"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark scope-checkmark scope-checkmark--non-project"></span>
              <span class="filter-label">
                Non-Project Tasks
              </span>
            </label>
          </div>
        </div>

        <!-- Priority Filter Section -->
        <div class="sidebar-section">
          <h6 class="sidebar-title mb-2">Priority</h6>
          <div class="filter-list priority-filter-list">
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="priorityFilters.low"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark priority-checkmark priority-checkmark--low"></span>
              <span class="filter-label">Low (1-4)</span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="priorityFilters.medium"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark priority-checkmark priority-checkmark--medium"></span>
              <span class="filter-label">Medium (5-7)</span>
            </label>
            <label class="filter-item">
              <input
                type="checkbox"
                v-model="priorityFilters.high"
                @change="applyFilters"
                class="filter-checkbox"
              />
              <span class="checkmark priority-checkmark priority-checkmark--high"></span>
              <span class="filter-label">High (8-10)</span>
            </label>
          </div>
        </div>

        <!-- Team Members Filter Section -->
        <div v-if="showTeamMemberFilter" class="sidebar-section">
          <div class="section-header">
            <h6 class="sidebar-title">Team Members</h6>
            <button class="select-all-btn" @click="selectAllMembers">{{ allMembersSelected ? 'Deselect All' : 'Select All' }}</button>
          </div>
          <div class="member-list">
            <label
              v-for="member in teamMembers"
              :key="member.id"
              class="member-item"
            >
              <input
                type="checkbox"
                v-model="member.selected"
                @change="applyFilters"
                class="member-checkbox"
              />
              <span class="member-checkmark" :style="`--member-color: ${member.colorCode}`"></span>
              <span class="member-name">{{ member.name }}</span>
            </label>
            <div v-if="teamMembers.length === 0" class="empty-state">
              No team members found
            </div>
          </div>
        </div>

        <!-- Department Team Members Filter Section -->
        <div v-if="showDepartmentTeamMemberFilter" class="sidebar-section">
          <div class="section-header">
            <h6 class="sidebar-title">Team Members</h6>
            <button class="select-all-btn" @click="selectAllMembers">{{ allMembersSelected ? 'Deselect All' : 'Select All' }}</button>
          </div>
          <div class="member-list">
            <label
              v-for="member in teamMembers"
              :key="member.id"
              class="member-item"
            >
              <input
                type="checkbox"
                v-model="member.selected"
                @change="applyFilters"
                class="member-checkbox"
              />
              <span class="member-checkmark" :style="`--member-color: ${member.colorCode}`"></span>
              <span class="member-name">{{ member.name }}</span>
            </label>
            <div v-if="teamMembers.length === 0" class="empty-state">
              No department members found
            </div>
          </div>
        </div>
        </div>
      </div>

      <!-- Main Calendar Area -->
      <div class="calendar-main" :class="{ 'is-filtering': isFiltering }">
        <!-- Loading State -->
        <div v-if="isLoading" class="calendar-loading">
          <div class="loading-spinner"></div>
          <p>Loading calendar data...</p>
        </div>
        
        <!-- Access Denied Message -->
        <div v-else-if="accessDenied" class="access-denied">
          <div class="access-denied-content">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" class="access-icon">
              <circle cx="12" cy="12" r="10" fill="#dc3545"/>
              <path d="M9 9l6 6m0-6l-6 6" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <h3>Access Restricted</h3>
            <p>{{ accessErrorMessage }}</p>
            <button class="btn retry-btn" @click="loadCalendarData">
              <svg width="16" height="16" viewBox="0 0 24 24">
                <path d="M1 4v6h6M23 20v-6h-6" stroke="currentColor" stroke-width="2" fill="none"/>
                <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" stroke="currentColor" stroke-width="2" fill="none"/>
              </svg>
              Retry
            </button>
          </div>
        </div>
        
        <!-- Calendar Component -->
        <FullCalendar
          v-else
          ref="fullCalendar"
          :options="calendarOptions"
        />
      </div>

      <!-- Task Details Floating Popover -->
      <div v-if="showTaskDetails" class="task-popover-overlay" @click="closeTaskDetails">
        <div 
          class="task-details-popover" 
          :style="popoverStyle"
          @click.stop
        >
          <div class="popover-header">
            <h4 class="task-title">
              <span class="task-title-text task-title-full">
                {{ selectedTaskFullTitle }}
              </span>
              <span
                v-if="selectedTask?.extendedProps?.isOverdue"
                class="overdue-indicator overdue-indicator--popover"
                aria-label="Overdue task"
                title="Overdue task"
              >
                <svg class="overdue-icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
                  <circle cx="9" cy="9" r="8" fill="#D93025"/>
                  <path d="M9 4.5c.414 0 .75.336.75.75v4.5a.75.75 0 0 1-1.5 0v-4.5c0-.414.336-.75.75-.75Zm0 7.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" fill="#fff"/>
                </svg>
              </span>
              <span
                v-if="selectedTask?.extendedProps?.isRecurring"
                class="recurring-indicator recurring-indicator--popover"
                aria-label="Recurring task"
                title="Recurring task"
              >
                <svg class="recurring-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                  <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" fill="currentColor"/>
                </svg>
              </span>
            </h4>
            <button class="close-btn" @click="closeTaskDetails">
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
          
          <div class="popover-content">
            <!-- Occurrence indicator for recurring tasks -->
            <div class="detail-row occurrence-info" v-if="selectedTask?.extendedProps?.isRecurring && selectedTask?.extendedProps?.occurrenceIndex !== undefined">
              <span class="occurrence-badge">
                Occurrence #{{ selectedTask.extendedProps.occurrenceIndex + 1 }}
              </span>
            </div>

            <!-- Description first -->
            <div class="detail-row" v-if="selectedTask?.extendedProps?.description">
              <span class="detail-label">📝 Description</span>
              <div class="detail-value description">
                {{ selectedTask.extendedProps.description }}
              </div>
            </div>

            <!-- Project Name -->
            <div class="detail-row" v-if="selectedTask?.extendedProps?.projectId || selectedTask?.extendedProps?.projectTitle">
              <span class="detail-label">📁 Project</span>
              <span class="detail-value project-name">{{ selectedTask.extendedProps.projectTitle || 'Project #' + selectedTask.extendedProps.projectId }}</span>
            </div>

            <!-- Then Deadline -->
            <div class="detail-row" v-if="selectedTask?.start">
              <span class="detail-label">📅 Deadline</span>
              <span class="detail-value">{{ formatTaskDateWithTime(selectedTask.start) }}</span>
            </div>

            <!-- Recurring task info -->
            <div class="detail-row" v-if="selectedTask?.extendedProps?.isRecurring && selectedTask?.extendedProps?.recurringInterval">
              <span class="detail-label">🔄 Recurring Task</span>
              <span class="detail-value recurring-info">
                Repeats every {{ formatInterval(selectedTask.extendedProps.recurringInterval) }}
              </span>
            </div>
            
            <!-- Status and Priority on same row -->
            <div class="detail-row inline" v-if="selectedTask?.extendedProps?.status || selectedTask?.extendedProps?.priority">
              <div class="detail-item" v-if="selectedTask?.extendedProps?.status">
                <span class="detail-label">📊 Status</span>
                <span class="detail-value status-badge" :class="`status-${selectedTask.extendedProps.status.toLowerCase().replace(/\s+/g, '-')}`">
                  {{ selectedTask.extendedProps.status }}
                </span>
              </div>
              <div class="detail-item" v-if="selectedTask?.extendedProps?.priority">
                <span class="detail-label">⚡ Priority</span>
                <span class="detail-value priority-badge" :class="`priority-${selectedTask.extendedProps.priority.toLowerCase()}`">
                  {{ selectedTask.extendedProps.priority }}
                </span>
              </div>
            </div>
            
            <div class="detail-row" v-if="selectedTask?.extendedProps?.assigneeName">
              <span class="detail-label">👤 Owner</span>
              <span class="detail-value">{{ selectedTask.extendedProps.assigneeName }}</span>
            </div>

            <!-- Completed Date -->
            <div class="detail-row" v-if="selectedTask?.extendedProps?.completedDatetime">
              <span class="detail-label">✅ Completed On</span>
              <span class="detail-value">{{ formatTaskDateWithTime(selectedTask.extendedProps.completedDatetime) }}</span>
            </div>
            
            <div class="detail-row">
              <span class="detail-label">👥 Collaborators 
                <span v-if="selectedTask?.extendedProps?.collaborators?.length > 0" class="collaborator-count">
                  ({{ selectedTask.extendedProps.collaborators.length }})
                </span>
              </span>
              <div v-if="selectedTask?.extendedProps?.collaborators?.length > 0" class="collaborators-list">
                <div v-for="collab in selectedTask.extendedProps.collaborators" :key="collab.id" class="collaborator-item">
                  <div class="collaborator-avatar">
                    {{ (collab.fullname || collab.name || 'U').charAt(0).toUpperCase() }}
                  </div>
                  <div class="collaborator-info">
                    <div class="collaborator-name">{{ collab.fullname || collab.name || 'Unknown' }}</div>
                    <div v-if="collab.role?.name" class="collaborator-role">{{ collab.role.name }}</div>
                  </div>
                </div>
              </div>
              <div v-else class="detail-value no-collaborators">
                No additional collaborators assigned
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, defineProps, defineEmits, defineExpose } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FullCalendar from '@fullcalendar/vue3'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import { useCalendarService } from '../services/calendarService.js'
import { authService } from '../services/supabase.js'
import supabase from '../services/supabase.js'

// Get route and router for accessing URL params and navigation
const route = useRoute()
const router = useRouter()

const MAX_DISPLAY_TITLE_LENGTH = 9
const OVERDUE_ICON_SVG = '<svg class="overdue-icon" width="14" height="14" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><circle cx="9" cy="9" r="8" fill="#D93025"/><path d="M9 4.5c.414 0 .75.336.75.75v4.5a.75.75 0 0 1-1.5 0v-4.5c0-.414.336-.75.75-.75Zm0 7.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" fill="#fff"/></svg>'
const RECURRING_ICON_SVG = '<svg class="recurring-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z" fill="currentColor"/></svg>'
const PROJECT_EVENT_COLOR = '#4285F4'
const PROJECT_EVENT_BORDER = '#3367D6'
const NON_PROJECT_EVENT_COLOR = '#4285F4'
const NON_PROJECT_EVENT_BORDER = '#3367D6'
const PERSONAL_EVENT_TEXT_COLOR = '#ffffff'

function normalizeMemberId(value) {
  if (value === null || value === undefined) return null
  return String(value)
}

function truncateTitle(title, maxLength = MAX_DISPLAY_TITLE_LENGTH) {
  if (!title) return ''
  const trimmed = String(title).trim()
  if (trimmed.length <= maxLength) {
    return trimmed
  }
  return `${trimmed.slice(0, maxLength).trimEnd()}...`
}

function getPriorityBucket(priority) {
  if (priority === null || priority === undefined || priority === '') {
    return 'none'
  }

  const numeric = Number(priority)
  if (Number.isFinite(numeric)) {
    if (numeric >= 8) return 'high'
    if (numeric >= 5) return 'medium'
    if (numeric >= 1) return 'low'
    return 'none'
  }

  if (typeof priority === 'string') {
    const normalized = priority.trim().toLowerCase()
    if (['high', 'medium', 'low'].includes(normalized)) {
      return normalized
    }
  }

  return 'none'
}

function getPriorityColors(priorityBucket) {
  switch (priorityBucket) {
    case 'high':
      return {
        backgroundColor: '#ea4335',
        borderColor: '#d33b2c',
        textColor: '#ffffff'
      }
    case 'medium':
      return {
        backgroundColor: '#fbbc04',
        borderColor: '#f9ab00',
        textColor: '#000000'
      }
    case 'low':
      return {
        backgroundColor: '#66bb6a',
        borderColor: '#5cae60',
        textColor: '#ffffff'
      }
    default: // none
      return {
        backgroundColor: '#9aa0a6',
        borderColor: '#80868b',
        textColor: '#ffffff'
      }
  }
}

// Component props
const props = defineProps({
  projectId: {
    type: [String, Number],
    default: null
  },
  isModal: {
    type: Boolean,
    default: false
  },
  isFullscreen: {
    type: Boolean,
    default: false
  },
  calendarTitle: {
    type: String,
    default: 'Project Calendar'
  },
  calendarContext: {
    type: String,
    default: 'project',
    validator: (value) => ['project', 'personal', 'department', 'team'].includes(value)
  }
})

// Component emits
const emit = defineEmits(['dateChanged'])

// Calendar reference
const fullCalendar = ref(null)

const headerTitle = computed(() => props.calendarTitle || 'Project Calendar')

const isPersonalCalendar = computed(() => props.calendarContext === 'personal')
const isDepartmentCalendar = computed(() => props.calendarContext === 'department')
const isTeamCalendar = computed(() => props.calendarContext === 'team')
const showTeamMemberFilter = computed(() => props.calendarContext === 'project' || props.calendarContext === 'team')
const showDepartmentTeamMemberFilter = computed(() => props.calendarContext === 'department')
const showTaskSourceFilter = computed(() => isPersonalCalendar.value)
const showTasksDueThisWeek = computed(() => props.calendarContext === 'project')

// Search and filters
const searchQuery = ref('')
const currentView = ref('dayGridMonth')
const currentDateTitle = ref('')

// Status filters
const statusFilters = ref({
  ongoing: true,
  underReview: true,
  completed: false
})

const ownershipFilters = ref({
  owned: true,
  collaborated: false
})

const priorityFilters = ref({
  low: true,
  medium: true,
  high: true,
  none: true
})

const projectTypeFilters = ref({
  project: true,
  nonProject: true
})

// Team members with color coding
const teamMembers = ref([])

// Task summary for sidebar
const taskSummary = ref([])

// Task details panel
const selectedTask = ref(null)
const selectedTaskOriginalTitle = computed(() =>
  selectedTask.value?.extendedProps?.originalTitle ||
  selectedTask.value?.title ||
  ''
)
const selectedTaskFullTitle = computed(() => {
  const originalTitle = selectedTaskOriginalTitle.value
  return originalTitle || 'Untitled Task'
})
const truncatedSelectedTaskTitle = computed(() =>
  truncateTitle(selectedTaskOriginalTitle.value)
)
const showTaskDetails = ref(false)
const popoverStyle = ref({})
const clickPosition = ref({ x: 0, y: 0 })

// Access control and loading states
const isLoading = ref(true)
const accessDenied = ref(false)
const accessErrorMessage = ref('')
const currentProjectId = ref(null)
const currentUserInfo = ref({ id: null, profile: null })

// Calendar service
const calendarService = useCalendarService()

// Calendar events (filtered)
const calendarEvents = ref([])
const allEvents = ref([])
const isFiltering = ref(false)

// Computed for select all functionality
const allMembersSelected = computed(() => {
  return teamMembers.value.length > 0 && teamMembers.value.every(member => member.selected)
})

const taskCollaboratorEntries = computed(() => {
  const event = selectedTask.value
  if (!event) return []

  const toEntry = (evt) => {
    const extended = evt.extendedProps || {}
    const collaborators = Array.isArray(extended.collaborators)
      ? extended.collaborators.filter(Boolean)
      : []

    return {
      id: evt.id,
      title: extended.originalTitle || evt.title,
      deadline: evt.start,
      status: extended.status || '',
      ownerName: extended.assigneeName || extended.ownerName || '',
      collaborators,
      isOverdue: !!extended.isOverdue
    }
  }

  const originals = event.extendedProps?.originalTasks
  if (Array.isArray(originals) && originals.length > 0) {
    return originals.map(toEntry)
  }

  return [toEntry(event)]
})

// Calendar options
const calendarOptions = computed(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: currentView.value,
  headerToolbar: false, // We handle navigation manually
  height: 'auto', // Auto height to fit content without extra space
  fixedWeekCount: false, // Show only weeks containing days of current month
  showNonCurrentDates: true, // Show dates from adjacent months (like Google Calendar)
  aspectRatio: 1.35, // Maintain good proportions
  dayMaxEvents: 3, // Show max 3 events, then "+X more" link
  dayMaxEventRows: 3, // Limit to 3 rows of events per day
  expandRows: false, // Don't expand rows, keep compact
  moreLinkClick: 'popover', // Show popover when clicking "+X more"
  events: calendarEvents.value,
  eventDisplay: 'block',
  eventClick: handleEventClick,
  dateClick: handleDateClick,
  eventDidMount: handleEventMount,
  datesSet: handleDatesSet,
  eventClassNames: (arg) => {
    // For personal, department, and team calendars, use priority-based colors
    if (isPersonalCalendar.value || isDepartmentCalendar.value || isTeamCalendar.value) {
      const priorityBucket = arg.event.extendedProps.priorityBucket || 'none'
      return [`event-priority-${priorityBucket}`]
    }
    
    // For project calendar, use member-based colors
    const displayMemberId = normalizeMemberId(
      arg.event.extendedProps.displayMemberId || arg.event.extendedProps.assigneeId
    )
    const member = displayMemberId
      ? teamMembers.value.find(m => m.id === displayMemberId)
      : null
    return member ? [`event-${member.color}`] : ['event-gray']
  },
  eventTimeFormat: {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    meridiem: 'short'   // renders "am" / "pm"
  },
}))

// Navigation methods
function goToToday() {
  const calendarApi = fullCalendar.value?.getApi()
  if (calendarApi) {
    calendarApi.today()
  }
}

function goToPrevious() {
  const calendarApi = fullCalendar.value?.getApi()
  if (calendarApi) {
    calendarApi.prev()
  }
}

function goToNext() {
  const calendarApi = fullCalendar.value?.getApi()
  if (calendarApi) {
    calendarApi.next()
  }
}

// Event handlers
function handleEventClick(clickInfo) {
  const event = clickInfo.event
  const jsEvent = clickInfo.jsEvent
  
  // Store click position for popover positioning
  clickPosition.value = {
    x: jsEvent.clientX,
    y: jsEvent.clientY
  }
  
  // Position popover near the clicked element
  const rect = jsEvent.target.getBoundingClientRect()
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const popoverWidth = 320
  const popoverMaxHeight = viewportHeight * 0.7 // 70vh
  
  let left = rect.right + 10
  let top = rect.top
  
  // Adjust horizontal position if popover would go off-screen
  if (left + popoverWidth > viewportWidth) {
    left = rect.left - popoverWidth - 10 // Show on left side
  }
  
  // Adjust vertical position if popover would go off-screen
  if (top + popoverMaxHeight > viewportHeight) {
    top = Math.max(10, viewportHeight - popoverMaxHeight - 10) // Keep 10px margin from bottom
  }
  
  // Ensure popover doesn't go above viewport
  if (top < 10) {
    top = 10
  }
  
  popoverStyle.value = {
    left: `${left}px`,
    top: `${top}px`
  }
  
  selectedTask.value = event
  showTaskDetails.value = true
}

function closeTaskDetails() {
  showTaskDetails.value = false
  selectedTask.value = null
  popoverStyle.value = {}
}

function formatTaskDate(dateInput) {
  if (!dateInput) return 'No deadline set'
  
  const date = new Date(dateInput)
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

function formatTaskDateWithTime(dateInput) {
  if (!dateInput) return 'No deadline set'
  
  const date = new Date(dateInput)
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

function formatInterval(intervalDays) {
  if (!intervalDays) return 'unknown interval'
  
  const days = parseFloat(intervalDays)
  
  if (days < 1) {
    const hours = days * 24
    if (hours < 1) {
      const minutes = hours * 60
      return `${minutes.toFixed(1)} minute${minutes !== 1 ? 's' : ''}`
    }
    return `${hours.toFixed(1)} hour${hours !== 1 ? 's' : ''}`
  }
  
  if (days === 1) return '1 day'
  if (days === 7) return '1 week'
  if (days === 14) return '2 weeks'
  if (days === 30 || days === 31) return '1 month'
  
  if (days < 7) {
    return `${days} days`
  }
  
  if (days % 7 === 0) {
    const weeks = days / 7
    return `${weeks} week${weeks !== 1 ? 's' : ''}`
  }
  
  if (days >= 30) {
    const months = Math.floor(days / 30)
    const remainingDays = days % 30
    if (remainingDays === 0) {
      return `${months} month${months !== 1 ? 's' : ''}`
    }
    return `${months} month${months !== 1 ? 's' : ''} ${remainingDays} day${remainingDays !== 1 ? 's' : ''}`
  }
  
  return `${days} days`
}

function handleDateClick(dateInfo) {
  console.log('Date clicked:', dateInfo.dateStr)
  // Could open a "create task" modal for this date
}

// Navigation function
function goBackToProject() {
  const projectId = props.projectId || route.params.id
  if (projectId) {
    router.push(`/projects/${projectId}`)
  } else {
    router.push('/projects')
  }
}

// Select all members function
function selectAllMembers() {
  const shouldSelect = !allMembersSelected.value
  teamMembers.value.forEach(member => {
    member.selected = shouldSelect
  })
  applyFilters()
}

// Helper functions for user display
function getUserInitial(name) {
  return name ? name.charAt(0).toUpperCase() : '?'
}

function getUserColor(name) {
  const member = teamMembers.value.find(m => m.name === name || m.originalName === name)
  return member ? member.colorCode : '#6c757d'
}

function getAccessibleTextColor(hexColor) {
  if (!hexColor) {
    return '#ffffff'
  }

  let normalized = hexColor.replace('#', '')
  if (normalized.length === 3) {
    normalized = normalized.split('').map(char => char + char).join('')
  }

  const r = parseInt(normalized.substring(0, 2), 16)
  const g = parseInt(normalized.substring(2, 4), 16)
  const b = parseInt(normalized.substring(4, 6), 16)

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return '#ffffff'
  }

  const brightness = (r * 299 + g * 587 + b * 114) / 1000
  return brightness > 180 ? '#000000' : '#ffffff'
}

// Get member color information
function getMemberColorInfo(memberId) {
  const normalizedId = normalizeMemberId(memberId)
  const member = teamMembers.value.find(m => m.id === normalizedId)
  if (member) {
    const textColor = getAccessibleTextColor(member.colorCode)
    return {
      colorCode: member.colorCode,
      colorName: member.color,
      textColor
    }
  }
  const fallbackColor = '#6c757d'
  return {
    colorCode: fallbackColor,
    colorName: 'gray',
    textColor: getAccessibleTextColor(fallbackColor)
  }
}

function getMemberDisplayName(memberId) {
  const normalizedId = normalizeMemberId(memberId)
  const member = teamMembers.value.find(m => m.id === normalizedId)
  return member?.name || member?.originalName || null
}

function updateEventTitleContent(targetEl, originalTitle, isOverdue = false, isRecurring = false) {
  if (!targetEl) return ''

  const safeOriginal = originalTitle ? String(originalTitle).trim() : ''
  // Truncate at 9 characters for overdue tasks, 12 for normal tasks, 10 for recurring
  const maxLength = isOverdue ? 9 : (isRecurring ? 10 : 12)
  const displayTitle = truncateTitle(safeOriginal, maxLength)

  targetEl.dataset.originalTitle = safeOriginal
  targetEl.innerHTML = ''

  // Add overdue indicator before the title
  if (isOverdue) {
    const indicator = document.createElement('span')
    indicator.className = 'overdue-indicator overdue-indicator--event'
    indicator.setAttribute('aria-label', 'Overdue task')
    indicator.setAttribute('title', 'Overdue task')
    indicator.innerHTML = OVERDUE_ICON_SVG
    targetEl.appendChild(indicator)
  }

  // Add recurring indicator before the title (after overdue if present)
  if (isRecurring) {
    const indicator = document.createElement('span')
    indicator.className = 'recurring-indicator recurring-indicator--event'
    indicator.setAttribute('aria-label', 'Recurring task')
    indicator.setAttribute('title', 'Recurring task')
    indicator.innerHTML = RECURRING_ICON_SVG
    targetEl.appendChild(indicator)
  }

  const textSpan = document.createElement('span')
  textSpan.className = 'event-title-text'
  textSpan.textContent = displayTitle
  targetEl.appendChild(textSpan)

  targetEl.classList.add('event-title-content')
  targetEl.classList.toggle('event-title-content--overdue', isOverdue)
  targetEl.classList.toggle('event-title-content--recurring', isRecurring)

  return displayTitle
}

function toggleCollaboratorBadge(element, shouldShow) {
  if (!element) return

  const existingBadge = element.querySelector('.collaborator-badge')
  if (shouldShow) {
    if (!existingBadge) {
      const badge = document.createElement('span')
      badge.className = 'collaborator-badge'
      badge.textContent = 'C'
      badge.setAttribute('aria-label', 'Collaborated task')
      badge.setAttribute('title', 'Collaborated task')
      element.appendChild(badge)
    }
  } else if (existingBadge) {
    existingBadge.remove()
  }
}

function handleEventMount(info) {
  const element = info.el
  const event = info.event
  const isOverdue = !!event.extendedProps?.isOverdue
  const isRecurring = !!event.extendedProps?.isRecurring
  const originalTitle = event.extendedProps?.originalTitle || event.title || ''

  if (isOverdue) {
    element.classList.add('task-overdue')
  } else {
    element.classList.remove('task-overdue')
  }

  if (isRecurring) {
    element.classList.add('task-recurring')
  }

  const hasCollaboratorMatch = !!event.extendedProps?.hasCollaboratorMatch
  const highlightAsCollaborator = !!event.extendedProps?.isCollaboratorView

  element.classList.toggle('event-collaboration', hasCollaboratorMatch)
  element.classList.toggle('event-collaboration-primary', highlightAsCollaborator)
  toggleCollaboratorBadge(element, hasCollaboratorMatch)

  // Tooltip summarises key metadata for quick hover peek
  let tooltipText = originalTitle + '\nAssignee: ' + (event.extendedProps.assigneeName || 'Unassigned') + '\nStatus: ' + (event.extendedProps.status || 'Unknown')
  if (isRecurring) {
    tooltipText += '\n🔄 Recurring task'
  }
  element.title = tooltipText

  // Rebuild event body for week/day views to surface richer context
  if (info.view.type.startsWith('timeGrid')) {
    const mainEl = element.querySelector('.fc-event-main')

    if (mainEl) {
      const container = document.createElement('div')
      container.className = 'event-main-content'

      const headerRow = document.createElement('div')
      headerRow.className = 'event-header-row'

      if (info.timeText) {
        const normalisedTime = info.timeText.replace(/\s+/g, ' ').trim()
        if (normalisedTime) {
          const timeChip = document.createElement('span')
          timeChip.className = 'event-time-chip'
          timeChip.textContent = normalisedTime
          headerRow.appendChild(timeChip)
        }
      }

      const rawPriority = event.extendedProps.priority
      const priorityValue = rawPriority ? String(rawPriority).toLowerCase() : ''
      if (priorityValue) {
        const prettyPriority = String(rawPriority).replace(/_/g, ' ')
        const formattedPriority = prettyPriority.charAt(0).toUpperCase() + prettyPriority.slice(1)
        const priorityChip = document.createElement('span')
        priorityChip.className = 'event-priority event-priority-' + priorityValue
        priorityChip.textContent = formattedPriority
        headerRow.appendChild(priorityChip)
      }

      if (headerRow.children.length > 0) {
        container.appendChild(headerRow)
      }

      const titleEl = document.createElement('div')
      titleEl.className = 'event-main-title'
      updateEventTitleContent(titleEl, originalTitle, isOverdue, isRecurring)
      container.appendChild(titleEl)

      const metaItems = []
      if (event.extendedProps.assigneeName) {
        metaItems.push({ className: 'event-assignee', text: event.extendedProps.assigneeName })
      }

      const statusText = event.extendedProps.status
        ? event.extendedProps.status.toString().replace(/_/g, ' ')
        : ''
      if (statusText) {
        const niceStatus = statusText.charAt(0).toUpperCase() + statusText.slice(1)
        metaItems.push({ className: 'event-status', text: niceStatus })
      }

      if (metaItems.length > 0) {
        const metaRow = document.createElement('div')
        metaRow.className = 'event-main-meta'
        metaItems.forEach(item => {
          const span = document.createElement('span')
          span.className = item.className
          span.textContent = item.text
          metaRow.appendChild(span)
        })
        container.appendChild(metaRow)
      }

      mainEl.innerHTML = ''
      mainEl.appendChild(container)
    }
  } else {
    const titleEl = element.querySelector('.fc-event-title')
    updateEventTitleContent(titleEl, originalTitle, isOverdue, isRecurring)
  }

  // Add task count badge if there are multiple tasks
  const existingTaskCountBadge = element.querySelector('.task-count-badge')
  if (existingTaskCountBadge) {
    existingTaskCountBadge.remove()
  }

  if (event.extendedProps.taskCount && event.extendedProps.taskCount > 1) {
    const badge = document.createElement('span')
    badge.className = 'task-count-badge'
    badge.textContent = event.extendedProps.taskCount
    element.appendChild(badge)
  }
}


function handleDatesSet(dateInfo) {
  // Update the current date title when the view changes
  currentDateTitle.value = dateInfo.view.title
  // Emit the date change event for parent components (like modal)
  emit('dateChanged', dateInfo.view.title)
}

// Filter methods
function filterTasks() {
  const query = searchQuery.value.trim().toLowerCase()
  const hasQuery = query.length > 0

  const filteredEvents = []
  const seenEventIds = new Set()

  allEvents.value.forEach(originalEvent => {
    // Step 1: Check status filter
    if (!passesStatusFilter(originalEvent)) {
      return
    }

    // Step 2: Check project scope filters for personal calendar
    if (!passesProjectTypeFilter(originalEvent)) {
      return
    }

    // Step 3: Check priority filter
    if (!passesPriorityFilter(originalEvent)) {
      return
    }

    // Step 4: Check search query
    if (hasQuery && !matchesSearchQuery(originalEvent, query)) {
      return
    }

    // Step 5: Evaluate member contexts (ownership/collaboration)
    const contexts = evaluateMemberContexts(originalEvent)
    if (!Array.isArray(contexts) || contexts.length === 0) {
      return
    }

    // Step 6: Build events for each context
    contexts.forEach(context => {
      const eventForDisplay = buildEventWithMemberContext(originalEvent, context)
      if (seenEventIds.has(eventForDisplay.id)) {
        return
      }
      seenEventIds.add(eventForDisplay.id)
      filteredEvents.push(eventForDisplay)
    })
  })

  console.log(`Filtered ${filteredEvents.length} events from ${allEvents.value.length} base tasks`)
  return filteredEvents
}

function applyFilters() {
  isFiltering.value = true
  const filteredEvents = filterTasks()
  calendarEvents.value = filteredEvents
  nextTick(() => {
    const calendarApi = fullCalendar.value?.getApi()
    if (calendarApi) {
      calendarApi.batchRendering(() => {
        calendarApi.getEventSources().forEach(source => source.remove())
        calendarApi.removeAllEvents()
        calendarApi.addEventSource(filteredEvents)
        calendarApi.updateSize()
      })
    }

    const raf = typeof window !== 'undefined' ? window.requestAnimationFrame : null
    if (raf) {
      raf(() => {
        raf(() => {
          isFiltering.value = false
        })
      })
    } else {
      setTimeout(() => {
        isFiltering.value = false
      }, 250)
    }
  })
}

function passesStatusFilter(event) {
  const status = event.extendedProps.status?.toLowerCase()
  if (status === 'ongoing' || status === 'in progress') return statusFilters.value.ongoing
  if (status === 'under review' || status === 'review') return statusFilters.value.underReview
  if (status === 'completed' || status === 'done') return statusFilters.value.completed
  return true // Unknown status passes through
}

function passesProjectTypeFilter(event) {
  if (!isPersonalCalendar.value) {
    return true
  }

  const hasProject = event.extendedProps.projectId !== null && event.extendedProps.projectId !== undefined

  if (hasProject && !projectTypeFilters.value.project) {
    return false
  }

  if (!hasProject && !projectTypeFilters.value.nonProject) {
    return false
  }

  return true
}

function passesPriorityFilter(event) {
  const bucket = event.extendedProps.priorityBucket || 'none'

  switch (bucket) {
    case 'high':
      return priorityFilters.value.high
    case 'medium':
      return priorityFilters.value.medium
    case 'low':
      return priorityFilters.value.low
    default:
      // For department calendar, tasks without priority are always shown (no "No Priority" filter)
      if (isDepartmentCalendar.value) {
        return true
      }
      return priorityFilters.value.none
  }
}

function matchesSearchQuery(event, query) {
  if (!query) return true
  const title = (event.title || '').toLowerCase()
  const assignee = (event.extendedProps.assigneeName || '').toLowerCase()
  const description = (event.extendedProps.description || '').toLowerCase()
  return title.includes(query) || assignee.includes(query) || description.includes(query)
}

function evaluateMemberContexts(event) {
  if (isPersonalCalendar.value) {
    const contexts = []
    const member = teamMembers.value[0] || null
    const filters = ownershipFilters.value
    const isOwner = !!event.extendedProps.isOwner
    const isCollaborator = !!event.extendedProps.isCollaborator

    if (filters.owned && isOwner) {
      contexts.push({
        type: 'owned',
        member,
        relation: 'owner'
      })
    }

    if (filters.collaborated && isCollaborator) {
      contexts.push({
        type: 'collaborated',
        member,
        relation: 'collaborator'
      })
    }

    return contexts
  }

  // Special handling for department calendar
  if (isDepartmentCalendar.value) {
    const contexts = []
    const ownerId = normalizeMemberId(event.extendedProps.assigneeId)
    const ownerMember = ownerId
      ? teamMembers.value.find(member => member.id === ownerId)
      : null

    // Check if the task owner is selected in the team member filter
    if (ownerMember && ownerMember.selected) {
      contexts.push({
        type: 'owned',
        member: ownerMember,
        relation: 'owner'
      })
    }

    return contexts
  }

  // Special handling for team calendar
  if (isTeamCalendar.value) {
    const contexts = []
    const ownerId = normalizeMemberId(event.extendedProps.assigneeId)
    const ownerMember = ownerId
      ? teamMembers.value.find(member => member.id === ownerId)
      : null

    // Check if the task owner is selected in the team member filter
    if (ownerMember && ownerMember.selected) {
      contexts.push({
        type: 'owned',
        member: ownerMember,
        relation: 'owner'
      })
    }

    return contexts
  }

  const ownedEnabled = !!ownershipFilters.value.owned
  const collaboratedEnabled = !!ownershipFilters.value.collaborated

  if (!ownedEnabled && !collaboratedEnabled) {
    return []
  }

  const ownerId = normalizeMemberId(event.extendedProps.assigneeId)
  const ownerMember = ownerId
    ? teamMembers.value.find(member => member.id === ownerId)
    : null

  const selectedMembers = teamMembers.value.filter(member => member.selected)
  const selectedIds = new Set(selectedMembers.map(member => member.id))
  const ownerSelected = ownerMember ? selectedIds.has(ownerMember.id) : false

  const collaborators = Array.isArray(event.extendedProps.collaborators)
    ? event.extendedProps.collaborators.filter(Boolean)
    : []

  const contexts = []
  const processedKeys = new Set()

  const pushContext = (context) => {
    const keyMemberId = context.member ? normalizeMemberId(context.member.id) : null
    const key = `${context.type}-${keyMemberId || context.keySuffix || 'global'}`
    if (processedKeys.has(key)) return
    processedKeys.add(key)
    contexts.push(context)
  }

  if (ownedEnabled) {
    if (ownerMember && ownerSelected) {
      pushContext({
        type: 'owned',
        member: ownerMember,
        relation: 'owner'
      })
    } else if (!ownerId) {
      pushContext({
        type: 'owned',
        member: null,
        relation: 'owner',
        keySuffix: 'unassigned'
      })
    } else if (ownerId && !ownerMember) {
      pushContext({
        type: 'owned',
        member: null,
        relation: 'owner',
        keySuffix: ownerId
      })
    }
  }

  if (collaboratedEnabled && collaborators.length > 0) {
    const seenCollaboratorIds = new Set()
    collaborators.forEach(collaborator => {
      const collaboratorProfile = collaborator?.profiles || collaborator
      const collaboratorId = normalizeMemberId(
        collaboratorProfile?.id ?? collaborator?.collaborator_id
      )
      if (!collaboratorId || seenCollaboratorIds.has(collaboratorId)) {
        return
      }
      seenCollaboratorIds.add(collaboratorId)

      if (!selectedIds.has(collaboratorId)) {
        return
      }

      const member = teamMembers.value.find(m => m.id === collaboratorId)
      if (!member) {
        return
      }

      pushContext({
        type: 'collaborated',
        member,
        relation: 'collaborator',
        collaborator,
        keySuffix: collaboratorId
      })
    })
  }

  return contexts
}

function buildEventWithMemberContext(event, context) {
  const baseExtendedProps = event.extendedProps || {}
  const member = context.member || null
  const colorInfo = member ? getMemberColorInfo(member.id) : null
  const contextMemberId = member ? normalizeMemberId(member.id) : context.keySuffix || null
  const uniqueId = `${event.id}-${context.type}-${contextMemberId || 'global'}`
  const applyMemberColor = !isPersonalCalendar.value && !!colorInfo

  const clonedEvent = {
    ...event,
    id: String(uniqueId),
    title: baseExtendedProps.originalTitle || event.title,
    backgroundColor: applyMemberColor ? colorInfo.colorCode : event.backgroundColor,
    borderColor: applyMemberColor ? colorInfo.colorCode : event.borderColor,
    textColor: applyMemberColor ? colorInfo.textColor : event.textColor,
    extendedProps: {
      ...baseExtendedProps,
      matchType: context.type,
      contextType: context.type,
      relation: context.relation,
      displayMemberId: contextMemberId || baseExtendedProps.assigneeId,
      displayMemberName: member
        ? (member.name || member.originalName)
        : baseExtendedProps.assigneeName || null,
      hasCollaboratorMatch: context.type === 'collaborated',
      isCollaboratorView: context.type === 'collaborated',
      collaboratorContext: context.collaborator || null,
      baseEventId: baseExtendedProps.baseEventId || event.id
    }
  }

  return clonedEvent
}

// Calendar context loader
async function loadCalendarDataByContext(currentUser, currentProfile) {
  switch (props.calendarContext) {
    case 'personal':
      return await loadPersonalCalendarData(currentUser, currentProfile)
    case 'department':
      return await loadDepartmentCalendarData(currentUser, currentProfile)
    case 'team':
      return await loadTeamCalendarData(currentUser, currentProfile)
    case 'project':
    default:
      return await loadProjectCalendarData(currentUser)
  }
}

// Data loading
async function loadCalendarData() {
  try {
    isLoading.value = true
    accessDenied.value = false
    accessErrorMessage.value = ''
    console.log('Loading calendar data...')

    const currentUser = await authService.getCurrentUser()
    if (!currentUser?.id) {
      throw new Error('User not authenticated')
    }

    const currentProfile = await authService.getProfile(currentUser.id)
    currentUserInfo.value = {
      id: currentUser.id,
      profile: currentProfile
    }

    const loadSucceeded = await loadCalendarDataByContext(currentUser, currentProfile)

    if (!loadSucceeded) {
      calendarEvents.value = []
      allEvents.value = []
      return
    }

    calculateTaskSummary()
    applyFilters()
  } catch (error) {
    console.error('Error loading calendar data:', error)
    if (error.message && error.message.includes('Access denied')) {
      accessDenied.value = true
      accessErrorMessage.value = error.message
    } else {
      accessDenied.value = true
      accessErrorMessage.value = 'Unable to load calendar data. Please check your permissions or try again later.'
    }
  } finally {
    isLoading.value = false
  }
}

async function loadProjectCalendarData(currentUser) {
  ownershipFilters.value.owned = true
  ownershipFilters.value.collaborated = false
  priorityFilters.value.low = true
  priorityFilters.value.medium = true
  priorityFilters.value.high = true
  priorityFilters.value.none = true

  let projectId = props.projectId || route.params.id

  if (!projectId) {
    const userProjects = await calendarService.getUserProjects()
    console.log('User has access to projects:', userProjects)

    if (!userProjects || userProjects.length === 0) {
      accessDenied.value = true
      accessErrorMessage.value = 'You are not assigned to any projects. Please contact your administrator to be added to a project.'
      return false
    }

    projectId = userProjects[0].id
    console.log(`Using user's first project: ${projectId}`)
  } else {
    console.log(`Using provided project ID: ${projectId}`)
  }

  currentProjectId.value = projectId

  console.log(`Fetching team members for project ${projectId}...`)
  let members = await calendarService.getProjectTeamMembers(projectId)
  console.log('Raw team members data:', members)
  console.log(`Found ${members.length} team members`)

  members.forEach((member, index) => {
    console.log(`Member ${index + 1}:`, {
      id: member.id,
      name: member.fullname || member.name,
      email: member.email,
      role: member.role
    })
  })

  const currentUserIdNormalized = normalizeMemberId(currentUser?.id)

  const memberLookup = new Map()
  members.forEach(member => {
    memberLookup.set(normalizeMemberId(member.id), member)
  })

  const sortedMembers = [...members].sort((a, b) => {
    if (a.id === currentUser?.id) return -1
    if (b.id === currentUser?.id) return 1

    const roleOrder = { 'director': 1, 'manager': 2, 'employee': 3 }
    const aRole = (a.role || 'employee').toLowerCase()
    const bRole = (b.role || 'employee').toLowerCase()

    if (roleOrder[aRole] !== roleOrder[bRole]) {
      return (roleOrder[aRole] || 999) - (roleOrder[bRole] || 999)
    }

    const aName = (a.fullname || a.name || '').toLowerCase()
    const bName = (b.fullname || b.name || '').toLowerCase()
    return aName.localeCompare(bName)
  })

  teamMembers.value = sortedMembers.map((member, index) => {
    const normalizedId = normalizeMemberId(member.id)
    return {
      id: normalizedId,
      name: normalizedId === currentUserIdNormalized ? 'You' : (member.fullname || member.name),
      originalName: member.fullname || member.name,
      role: member.role,
      isCurrentUser: normalizedId === currentUserIdNormalized,
      color: getColorName(index),
      colorCode: getColorCode(index),
      selected: true
    }
  })

  console.log('Processed team members for UI:', teamMembers.value)

  console.log(`Loading tasks for project ${projectId}...`)
  const tasks = await calendarService.getProjectTasks(projectId)
  console.log('Loaded tasks:', tasks)

  const now = new Date()

  allEvents.value = tasks.map(task => {
    const assigneeId = normalizeMemberId(task.owner || task.createdBy)
    const assigneeName = getAssigneeName(task, memberLookup)
    const memberColorInfo = getMemberColorInfo(assigneeId)
    const ownerDisplayName = task.ownerName || getMemberDisplayName(task.owner) || assigneeName
    const creatorDisplayName = task.creatorName || getMemberDisplayName(task.createdBy) || assigneeName
    const priorityBucket = getPriorityBucket(task.priority)
    const priorityColors = getPriorityColors(priorityBucket)

    const rawTitle = typeof task.title === 'string' ? task.title : ''
    const trimmedTitle = rawTitle.trim()
    const originalTitle = trimmedTitle.length > 0 ? trimmedTitle : 'Untitled Task'
    console.log('Processing task:', originalTitle, 'deadline:', task.deadline, 'assignee:', assigneeName)

    const isCompleted = (task.status || '').toLowerCase() === 'completed'
    const deadline = task.deadline ? new Date(task.deadline) : null
    const isOverdue = deadline ? deadline < now && !isCompleted : false
    const eventClasses = ['task-source-project', `task-priority-${priorityBucket}`]
    if (isCompleted) {
      eventClasses.push('task-completed')
    }
    if (isOverdue) {
      eventClasses.push('task-overdue')
    }
    if (task.isRecurringTask) {
      eventClasses.push('task-recurring')
    }

    const isOwner = normalizeMemberId(task.owner) === currentUserIdNormalized
    const isCollaborator = Array.isArray(task.collaborators)
      ? task.collaborators.some(collab => normalizeMemberId(collab.id) === currentUserIdNormalized)
      : false

    return {
      id: task.id,
      title: originalTitle,
      start: task.deadline || task.created_at,
      backgroundColor: priorityColors.backgroundColor,
      borderColor: priorityColors.borderColor,
      textColor: priorityColors.textColor,
      className: eventClasses.join(' '),
      extendedProps: {
        description: task.description,
        status: task.status,
        priority: task.priority,
        priorityBucket,
        assigneeId: assigneeId,
        assigneeName: assigneeName,
        projectId: task.project_id,
        projectTitle: task.project?.title || null,
        taskCount: 1,
        collaborators: task.collaborators || [],
        createdBy: task.createdBy,
        owner: task.owner,
        creatorName: creatorDisplayName,
        ownerName: ownerDisplayName,
        isOverdue,
        originalTitle,
        taskSource: 'project',
        isOwner,
        isCollaborator,
        isRecurring: !!task.isRecurringTask,
        recurringInterval: task.setInterval,
        lastRecurredAt: task.last_recurred_at,
        completedDatetime: task.completed_datetime
      },
      _task: task // Keep reference to original task for recurring generation
    }
  })

  // Generate recurring occurrences for all events
  const eventsWithRecurring = []
  allEvents.value.forEach(event => {
    if (event._task && event._task.isRecurringTask) {
      const occurrences = generateRecurringOccurrences(event._task, event)
      eventsWithRecurring.push(...occurrences)
    } else {
      eventsWithRecurring.push(event)
    }
  })

  // Clean up _task reference
  eventsWithRecurring.forEach(event => {
    delete event._task
  })

  allEvents.value = eventsWithRecurring

  console.log('Converted calendar events:', allEvents.value)

  return true
}

async function loadPersonalCalendarData(currentUser, currentProfile) {
  ownershipFilters.value.owned = true
  ownershipFilters.value.collaborated = true
  projectTypeFilters.value.project = true
  projectTypeFilters.value.nonProject = true
  priorityFilters.value.low = true
  priorityFilters.value.medium = true
  priorityFilters.value.high = true
  priorityFilters.value.none = false

  currentProjectId.value = null

  const normalizedId = normalizeMemberId(currentUser?.id)
  const displayName = currentProfile?.fullname || currentUser?.user_metadata?.fullname || currentUser?.email || 'You'
  const roleName = currentProfile?.role?.name || currentProfile?.role_name || currentProfile?.roleName || 'employee'

  teamMembers.value = [{
    id: normalizedId,
    name: 'You',
    originalName: displayName,
    role: roleName,
    isCurrentUser: true,
    color: getColorName(0),
    colorCode: getColorCode(0),
    selected: true
  }]

  const ownedTasks = await calendarService.getTasksOwnedByUser(currentUser.id)
  const collaboratedTasks = await calendarService.getTasksCollaboratedByUser(currentUser.id)
  console.log('Loaded personal tasks:', {
    owned: ownedTasks,
    collaborated: collaboratedTasks
  })
  
  // Debug: Check for non-project tasks specifically
  const nonProjectOwnedTasks = ownedTasks.filter(task => task.project_id === null)
  const nonProjectCollaboratedTasks = collaboratedTasks.filter(task => task.project_id === null)
  console.log('Non-project tasks found:', {
    nonProjectOwned: nonProjectOwnedTasks,
    nonProjectCollaborated: nonProjectCollaboratedTasks
  })

  const mergeCollaborators = (existingList = [], newList = []) => {
    const unique = new Map()
    const addToMap = (collaborator) => {
      if (!collaborator) return
      const collaboratorId = normalizeMemberId(collaborator.id || collaborator.collaborator_id || collaborator?.profiles?.id)
      if (!collaboratorId) return
      if (!unique.has(collaboratorId)) {
        unique.set(collaboratorId, {
          id: collaboratorId,
          fullname: collaborator.fullname || collaborator.name || collaborator?.profiles?.fullname || collaborator?.profiles?.name || 'Unknown',
          email: collaborator.email || collaborator?.profiles?.email || null,
          role: collaborator.role?.name || collaborator?.profiles?.role?.name || null,
          department: collaborator.department?.name || collaborator?.profiles?.department?.name || null
        })
      }
    }

    existingList.forEach(addToMap)
    newList.forEach(addToMap)

    return Array.from(unique.values())
  }

  const taskMap = new Map()

  ownedTasks.forEach(task => {
    const normalizedOwnerId = normalizeMemberId(task.owner)
    taskMap.set(task.id, {
      ...task,
      isOwner: true,
      isCollaborator: false, // Owner tasks are not considered collaborated tasks
      collaborators: mergeCollaborators(task.collaborators)
    })
  })

  collaboratedTasks.forEach(task => {
    const existing = taskMap.get(task.id)
    const normalizedOwnerId = normalizeMemberId(task.owner)
    const mergedCollaborators = mergeCollaborators(existing?.collaborators, task.collaborators)
    if (existing) {
      // If task already exists as owned, keep it as owned, not collaborated
      taskMap.set(task.id, {
        ...existing,
        isOwner: existing.isOwner || normalizedOwnerId === normalizedId,
        isCollaborator: existing.isOwner ? false : true, // Only mark as collaborated if not owner
        collaborators: mergedCollaborators
      })
    } else {
      // This is a new task where user is only a collaborator
      taskMap.set(task.id, {
        ...task,
        isOwner: normalizedOwnerId === normalizedId,
        isCollaborator: normalizedOwnerId !== normalizedId, // Only collaborated if not owner
        collaborators: mergedCollaborators
      })
    }
  })

  const combinedTasks = Array.from(taskMap.values())

  const now = new Date()

  allEvents.value = combinedTasks.map(task => {
    const ownerId = normalizeMemberId(task.owner)
    const assigneeId = ownerId || normalizedId
    const isOwner = !!task.isOwner || assigneeId === normalizedId
    const isCollaborator = !!task.isCollaborator
    const assigneeName = isOwner ? 'You' : (task.ownerName || task.owner_profile?.fullname || 'Unassigned')
    const ownerDisplayName = isOwner ? displayName : (task.ownerName || task.owner_profile?.fullname || assigneeName)
    const creatorDisplayName = task.creatorName || getMemberDisplayName(task.createdBy) || ownerDisplayName

    const rawTitle = typeof task.title === 'string' ? task.title : ''
    const trimmedTitle = rawTitle.trim()
    const originalTitle = trimmedTitle.length > 0 ? trimmedTitle : 'Untitled Task'

    const isCompleted = (task.status || '').toLowerCase() === 'completed'
    const deadline = task.deadline ? new Date(task.deadline) : null
    const isOverdue = deadline ? deadline < now && !isCompleted : false
    const taskSource = task.project_id !== null && task.project_id !== undefined ? 'project' : 'non-project'
    const priorityBucket = getPriorityBucket(task.priority)
    const priorityColors = getPriorityColors(priorityBucket)
    const eventClasses = [`task-source-${taskSource}`, `task-priority-${priorityBucket}`]
    
    // Debug: Log task source assignment
    if (taskSource === 'non-project') {
      console.log('Non-project task found:', {
        id: task.id,
        title: originalTitle,
        project_id: task.project_id,
        taskSource,
        isOwner,
        isCollaborator
      })
    }
    if (isCompleted) {
      eventClasses.push('task-completed')
    }
    if (isOverdue) {
      eventClasses.push('task-overdue')
    }
    if (task.isRecurringTask) {
      eventClasses.push('task-recurring')
    }

    return {
      id: task.id,
      title: originalTitle,
      start: task.deadline || task.created_at,
      backgroundColor: priorityColors.backgroundColor,
      borderColor: priorityColors.borderColor,
      textColor: priorityColors.textColor,
      className: eventClasses.join(' '),
      extendedProps: {
        description: task.description,
        status: task.status,
        priority: task.priority,
        priorityBucket,
        assigneeId,
        assigneeName,
        projectId: task.project_id,
        projectTitle: task.project?.title || null,
        taskCount: 1,
        collaborators: task.collaborators || [],
        createdBy: task.createdBy,
        owner: task.owner,
        creatorName: creatorDisplayName,
        ownerName: ownerDisplayName,
        isOverdue,
        originalTitle,
        taskSource,
        isOwner,
        isCollaborator,
        isRecurring: !!task.isRecurringTask,
        recurringInterval: task.setInterval,
        lastRecurredAt: task.last_recurred_at,
        completedDatetime: task.completed_datetime
      },
      _task: task // Keep reference to original task for recurring generation
    }
  })

  // Generate recurring occurrences for all events
  const eventsWithRecurring = []
  allEvents.value.forEach(event => {
    if (event._task && event._task.isRecurringTask) {
      const occurrences = generateRecurringOccurrences(event._task, event)
      eventsWithRecurring.push(...occurrences)
    } else {
      eventsWithRecurring.push(event)
    }
  })

  // Clean up _task reference
  eventsWithRecurring.forEach(event => {
    delete event._task
  })

  allEvents.value = eventsWithRecurring

  return true
}

async function loadDepartmentCalendarData(currentUser, currentProfile) {
  // Department calendar works like ProjectTeamSchedule but with department members as the team
  ownershipFilters.value.owned = true
  ownershipFilters.value.collaborated = false
  priorityFilters.value.low = true
  priorityFilters.value.medium = true
  priorityFilters.value.high = true
  priorityFilters.value.none = true

  currentProjectId.value = null

  const normalizedId = normalizeMemberId(currentUser?.id)
  const displayName = currentProfile?.fullname || currentUser?.user_metadata?.fullname || currentUser?.email || 'You'
  const departmentId = currentProfile?.department_id

  if (!departmentId) {
    console.warn('No department ID found for director')
    allEvents.value = []
    teamMembers.value = []
    return true
  }

  // Get all users in the same department (including the director)
  try {
    const { data: departmentUsers, error: deptError } = await supabase
      .from('profiles')
      .select(`
        id,
        fullname,
        email,
        role:role_id (
          role_id,
          name
        ),
        department:department_id (
          dept_id,
          name
        )
      `)
      .eq('department_id', departmentId)

    if (deptError) throw deptError

    // Sort department users with current user first
    const sortedUsers = (departmentUsers || []).sort((a, b) => {
      if (a.id === currentUser.id) return -1
      if (b.id === currentUser.id) return 1

      const roleOrder = { 'director': 1, 'manager': 2, 'employee': 3}
      const aRole = (a.role?.name || 'employee').toLowerCase()
      const bRole = (b.role?.name || 'employee').toLowerCase()

      if (roleOrder[aRole] !== roleOrder[bRole]) {
        return (roleOrder[aRole] || 999) - (roleOrder[bRole] || 999)
      }

      const aName = (a.fullname || '').toLowerCase()
      const bName = (b.fullname || '').toLowerCase()
      return aName.localeCompare(bName)
    })

    teamMembers.value = sortedUsers.map((user, index) => ({
      id: normalizeMemberId(user.id),
      name: user.id === currentUser.id ? 'You' : user.fullname,
      originalName: user.fullname,
      role: user.role?.name || 'Unknown',
      isCurrentUser: user.id === currentUser.id,
      color: getColorName(index),
      colorCode: getColorCode(index),
      selected: true
    }))

    const userIds = departmentUsers.map(user => user.id)
    
    if (userIds.length === 0) {
      console.log('No department members found to display tasks for')
      allEvents.value = []
      return true
    }
    
    // Get ALL tasks owned by department members (both project and non-project)
    const { data: departmentTasks, error: tasksError } = await supabase
      .from('task')
      .select(`
        *,
        owner_profile:owner (
          id,
          fullname,
          email
        ),
        creator_profile:createdBy (
          id,
          fullname,
          email
        )
      `)
      .in('owner', userIds)
      .order('deadline', { ascending: true })

    if (tasksError) throw tasksError

    // Get collaborators for department tasks
    const taskIds = (departmentTasks || []).map(task => task.id)
    let collaboratorsByTask = []

    if (taskIds.length > 0) {
      const { data: collabData, error: collabError } = await supabase
        .from('task_collaborator')
        .select(`
          task_id,
          collaborator_id,
          profiles:collaborator_id (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          )
        `)
        .in('task_id', taskIds)

      if (!collabError && collabData) {
        collaboratorsByTask = collabData
      }
    }

    const now = new Date()
    allEvents.value = (departmentTasks || []).map(task => {
      const ownerId = normalizeMemberId(task.owner || task.createdBy)
      const isOwner = ownerId === normalizedId
      const assigneeName = isOwner ? 'You' : (task.owner_profile?.fullname || 'Unknown')
      const priorityBucket = getPriorityBucket(task.priority)
      const priorityColors = getPriorityColors(priorityBucket)

      const rawTitle = typeof task.title === 'string' ? task.title : ''
      const originalTitle = rawTitle.trim() || 'Untitled Task'

      const isCompleted = (task.status || '').toLowerCase() === 'completed'
      const deadline = task.deadline ? new Date(task.deadline) : null
      const isOverdue = deadline ? deadline < now && !isCompleted : false
      const taskSource = task.project_id !== null && task.project_id !== undefined ? 'project' : 'non-project'
      const eventClasses = [`task-source-${taskSource}`, `task-priority-${priorityBucket}`]

      if (isCompleted) {
        eventClasses.push('task-completed')
      }
      if (isOverdue) {
        eventClasses.push('task-overdue')
      }
      if (task.isRecurringTask) {
        eventClasses.push('task-recurring')
      }

      const collaborators = collaboratorsByTask
        .filter(tc => tc.task_id === task.id)
        .map(tc => tc.profiles || {
          id: tc.collaborator_id,
          fullname: 'Unknown',
          email: null
        })

      const isCollaborator = collaborators.some(collab => normalizeMemberId(collab.id) === normalizedId)

      return {
        id: task.id,
        title: originalTitle,
        start: task.deadline || task.created_at,
        backgroundColor: priorityColors.backgroundColor,
        borderColor: priorityColors.borderColor,
        textColor: priorityColors.textColor,
        className: eventClasses.join(' '),
        extendedProps: {
          description: task.description,
          status: task.status,
          priority: task.priority,
          priorityBucket,
          assigneeId: ownerId,
          assigneeName,
          projectId: task.project_id,
          projectTitle: task.project?.title || null,
          taskCount: 1,
          collaborators: collaborators,
          createdBy: task.createdBy,
          owner: task.owner,
          ownerName: assigneeName,
          creatorName: task.creator_profile?.fullname || 'Unknown',
          isOverdue,
          originalTitle,
          taskSource,
          isOwner,
          isCollaborator,
          isRecurring: !!task.isRecurringTask,
          recurringInterval: task.setInterval,
          lastRecurredAt: task.last_recurred_at,
          completedDatetime: task.completed_datetime
        },
        _task: task // Keep reference to original task for recurring generation
      }
    })

    // Generate recurring occurrences for all events
    const eventsWithRecurring = []
    allEvents.value.forEach(event => {
      if (event._task && event._task.isRecurringTask) {
        const occurrences = generateRecurringOccurrences(event._task, event)
        eventsWithRecurring.push(...occurrences)
      } else {
        eventsWithRecurring.push(event)
      }
    })

    // Clean up _task reference
    eventsWithRecurring.forEach(event => {
      delete event._task
    })

    allEvents.value = eventsWithRecurring

    return true
  } catch (error) {
    console.error('Error loading department calendar:', error)
    allEvents.value = []
    teamMembers.value = []
    return false
  }
}

async function loadTeamCalendarData(currentUser, currentProfile) {
  // 📅 Team calendar shows non-project tasks from manager and their direct reports
  ownershipFilters.value.owned = true
  ownershipFilters.value.collaborated = true
  projectTypeFilters.value.project = false
  projectTypeFilters.value.nonProject = true
  priorityFilters.value.low = true
  priorityFilters.value.medium = true
  priorityFilters.value.high = true
  priorityFilters.value.none = false

  currentProjectId.value = null

  const normalizedId = normalizeMemberId(currentUser?.id)
  const departmentId = currentProfile?.department_id

  if (!departmentId) {
    console.warn('No department ID found for manager')
    allEvents.value = []
    teamMembers.value = []
    return true
  }

  try {
    // 🔎 Get direct reports (employees)
    const { data: teamUsersRaw, error: teamError } = await supabase
      .from('profiles')
      .select(`
        id,
        fullname,
        email,
        role:role_id (
          role_id,
          name
        ),
        department:department_id (
          dept_id,
          name
        )
      `)
      .eq('department_id', departmentId)
      .in('role_id', [3]) // employees 

    if (teamError) throw teamError

    const teamUsers = teamUsersRaw || []

    // ✅ Also include the manager themselves
    teamUsers.push({
      id: normalizedId,
      fullname: currentProfile.fullname,
      email: currentProfile.email,
      role: { name: currentProfile.role?.name || 'Manager' },
      department: currentProfile.department
    })

    // 🧑‍💻 Build team member list for sidebar filter
    teamMembers.value = teamUsers.map((user, index) => ({
      id: normalizeMemberId(user.id),
      name: user.id === normalizedId ? 'You' : user.fullname,
      originalName: user.fullname,
      role: user.role?.name || 'Unknown',
      isCurrentUser: user.id === normalizedId,
      color: getColorName(index),
      colorCode: getColorCode(index),
      selected: true
    }))

    const userIds = teamUsers.map(user => user.id)

    if (userIds.length === 0) {
      console.log('No team members found for manager')
      allEvents.value = []
      return true
    }

    // 📌 Fetch all non-project tasks owned by manager + direct reports
    const { data: teamTasks, error: tasksError } = await supabase
      .from('task')
      .select(`
        *,
        owner_profile:owner (
          id,
          fullname,
          email
        ),
        creator_profile:createdBy (
          id,
          fullname,
          email
        )
      `)
      .in('owner', userIds)
      .is('project_id', null)
      .order('deadline', { ascending: true })

    if (tasksError) throw tasksError

    // 🧠 Convert tasks to calendar events
    const now = new Date()
    allEvents.value = (teamTasks || []).map(task => {
      const ownerId = normalizeMemberId(task.owner)
      const isOwner = ownerId === normalizedId
      const assigneeName = isOwner ? 'You' : (task.owner_profile?.fullname || 'Unknown')
      const priorityBucket = getPriorityBucket(task.priority)
      const priorityColors = getPriorityColors(priorityBucket)

      const rawTitle = typeof task.title === 'string' ? task.title : ''
      const originalTitle = rawTitle.trim() || 'Untitled Task'

      const isCompleted = (task.status || '').toLowerCase() === 'completed'
      const deadline = task.deadline ? new Date(task.deadline) : null
      const isOverdue = deadline ? deadline < now && !isCompleted : false
      const eventClasses = [`task-source-non-project`, `task-priority-${priorityBucket}`]

      if (isCompleted) {
        eventClasses.push('task-completed')
      }
      if (isOverdue) {
        eventClasses.push('task-overdue')
      }
      if (task.isRecurringTask) {
        eventClasses.push('task-recurring')
      }

      return {
        id: task.id,
        title: originalTitle,
        start: task.deadline || task.created_at,
        backgroundColor: priorityColors.backgroundColor,
        borderColor: priorityColors.borderColor,
        textColor: priorityColors.textColor,
        className: eventClasses.join(' '),
        extendedProps: {
          description: task.description,
          status: task.status,
          priority: task.priority,
          priorityBucket,
          assigneeId: ownerId,
          assigneeName,
          projectId: null,
          projectTitle: null,
          taskCount: 1,
          collaborators: [],
          createdBy: task.createdBy,
          owner: task.owner,
          ownerName: assigneeName,
          isOverdue,
          originalTitle,
          taskSource: 'non-project',
          isOwner,
          isCollaborator: false,
          isRecurring: !!task.isRecurringTask,
          recurringInterval: task.setInterval,
          lastRecurredAt: task.last_recurred_at,
          completedDatetime: task.completed_datetime
        },
        _task: task // Keep reference to original task for recurring generation
      }
    })

    // Generate recurring occurrences for all events
    const eventsWithRecurring = []
    allEvents.value.forEach(event => {
      if (event._task && event._task.isRecurringTask) {
        const occurrences = generateRecurringOccurrences(event._task, event)
        eventsWithRecurring.push(...occurrences)
      } else {
        eventsWithRecurring.push(event)
      }
    })

    // Clean up _task reference
    eventsWithRecurring.forEach(event => {
      delete event._task
    })

    allEvents.value = eventsWithRecurring

    return true
  } catch (error) {
    console.error('Error loading team calendar:', error)
    allEvents.value = []
    teamMembers.value = []
    return false
  }
}


function getColorName(index) {
  const colors = ['purple', 'blue', 'orange', 'darkgreen', 'brown', 'teal', 'pink', 'lightblue']
  return colors[index % colors.length]
}

function getColorCode(index) {
  const colorCodes = [
    '#6f42c1', // purple (dark)
    '#007bff', // blue (dark)
    '#fd7e14', // orange (dark)
    '#155724', // dark green
    '#8d4925', // brown (dark)
    '#17a2b8', // teal (dark)
    '#e83e8c', // pink (dark)
    '#87ceeb'  // light blue (light color - needs black text)
  ]
  return colorCodes[index % colorCodes.length]
}

function getTaskColor(task) {
  // Color based on priority or status
  if (task.priority === 'high') return '#dc3545' // red
  if (task.priority === 'medium') return '#fd7e14' // orange
  if (task.priority === 'low') return '#198754' // green
  
  // Fallback color based on status
  if (task.status === 'completed') return '#6c757d' // gray
  if (task.status === 'under review') return '#0dcaf0' // cyan
  
  return '#0d6efd' // default blue
}

function getAssigneeName(task, memberLookup) {
  const assigneeId = normalizeMemberId(task.owner || task.createdBy)
  if (!assigneeId) return 'Unassigned'

  const assignee = memberLookup.get(assigneeId)
  if (!assignee) return 'Unassigned'
  
  // Check if this assignee is the current user in teamMembers
  const teamMember = teamMembers.value.find(tm => tm.id === assigneeId)
  return teamMember?.name || assignee.fullname || assignee.name
}

// Generate recurring task occurrences
function generateRecurringOccurrences(task, baseEvent) {
  if (!task.isRecurringTask || !task.setInterval || task.setInterval <= 0) {
    return [baseEvent]
  }

  const occurrences = []
  const intervalDays = parseFloat(task.setInterval)
  const intervalMs = intervalDays * 24 * 60 * 60 * 1000

  // Start from last_recurred_at or created_at
  const startDate = task.last_recurred_at 
    ? new Date(task.last_recurred_at) 
    : new Date(task.created_at)

  // End at deadline if exists, otherwise calculate for 6 months
  const deadline = task.deadline ? new Date(task.deadline) : null
  const now = new Date()
  const sixMonthsFromNow = new Date(now.getTime() + (180 * 24 * 60 * 60 * 1000))
  const endDate = deadline || sixMonthsFromNow

  // Generate occurrences
  let currentDate = new Date(startDate)
  let occurrenceIndex = 0
  const maxOccurrences = 1000 // Safety limit to prevent infinite loops

  while (currentDate <= endDate && occurrences.length < maxOccurrences) {
    // Create an occurrence event
    const isCompleted = (task.status || '').toLowerCase() === 'completed'
    const isOverdue = currentDate < now && !isCompleted
    
    const occurrence = {
      ...baseEvent,
      id: `${baseEvent.id}-occurrence-${occurrenceIndex}`,
      start: currentDate.toISOString(),
      extendedProps: {
        ...baseEvent.extendedProps,
        isRecurring: true,
        recurringTaskId: task.id,
        occurrenceIndex,
        occurrenceDate: currentDate.toISOString(),
        isOverdue,
        baseEventId: task.id
      }
    }

    occurrences.push(occurrence)

    // Move to next occurrence
    currentDate = new Date(currentDate.getTime() + intervalMs)
    occurrenceIndex++
  }

  console.log(`Generated ${occurrences.length} occurrences for recurring task "${task.title}" (ID: ${task.id})`)

  return occurrences
}

function groupTasksByDateAndAssignee() {
  // Group tasks that happen on the same date by the same person
  const grouped = {}
  
  allEvents.value.forEach(event => {
    const dateKey = event.start.split('T')[0] // Get date part only
    const assigneeKey = event.extendedProps.assigneeId || 'unassigned'
    const key = `${dateKey}-${assigneeKey}`
    
    if (!grouped[key]) {
      grouped[key] = []
    }
    grouped[key].push(event)
  })

  // Merge events for same date/assignee
  const mergedEvents = []
  Object.keys(grouped).forEach(key => {
    const events = grouped[key]
    if (events.length === 1) {
      mergedEvents.push(events[0])
    } else {
      // Create a merged event
      const firstEvent = events[0]
      const taskTitles = events
        .map(e => e.extendedProps?.originalTitle || e.title)
        .join(', ')
      const totalTasks = events.length
      const mergedOriginalTitle = totalTasks > 1
        ? `${totalTasks} tasks`
        : (firstEvent.extendedProps?.originalTitle || firstEvent.title)
      
      mergedEvents.push({
        ...firstEvent,
        title: mergedOriginalTitle,
        extendedProps: {
          ...firstEvent.extendedProps,
          taskCount: totalTasks,
          originalTasks: events,
          description: `Multiple tasks: ${taskTitles}`,
          isOverdue: events.some(e => e.extendedProps?.isOverdue),
          originalTitle: mergedOriginalTitle
        }
      })
    }
  })

  allEvents.value = mergedEvents
}

function calculateTaskSummary() {
  // Get tasks due this week
  const today = new Date()
  const weekStart = new Date(today)
  weekStart.setDate(today.getDate() - today.getDay())
  weekStart.setHours(0, 0, 0, 0)

  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekStart.getDate() + 7)

  const thisWeekTasks = allEvents.value.filter(event => {
    const eventDate = new Date(event.start)
    return eventDate >= weekStart && eventDate < weekEnd
  })

  // Count tasks per user
  const userTaskCounts = new Map()

  const incrementTaskCount = (userId, userName, increment) => {
    if (!userName) {
      userName = 'Unassigned'
    }
    const key = userId || `name:${userName}`
    const existing = userTaskCounts.get(key) || { count: 0, id: userId || null, name: userName }
    existing.count += increment
    if (!existing.name) {
      existing.name = userName
    }
    userTaskCounts.set(key, existing)
  }

  thisWeekTasks.forEach(event => {
    const taskCount = event.extendedProps.taskCount || 1
    const assigneeId = event.extendedProps.assigneeId
    let assigneeName = event.extendedProps.assigneeName || 'Unassigned'

    // Normalize assigneeName from teamMembers if available to ensure consistent labels
    if (assigneeId) {
      const member = teamMembers.value.find(m => m.id === assigneeId)
      if (member) {
        assigneeName = member.name
      }
    }

    incrementTaskCount(assigneeId, assigneeName, taskCount)

    const collaborators = event.extendedProps.collaborators || []
    collaborators.forEach(collab => {
      let collabProfile = collab
      if (collab?.profiles) {
        collabProfile = collab.profiles
      }

      const collaboratorId = normalizeMemberId(collabProfile?.id || collab?.collaborator_id || null)
      const collaboratorName = collabProfile?.fullname || collabProfile?.name || collab?.fullname || collab?.name

      // Avoid double-counting the assignee if they also appear as a collaborator
      if (collaboratorId && collaboratorId === assigneeId) {
        return
      }

      incrementTaskCount(collaboratorId, collaboratorName || 'Collaborator', taskCount)
    })
  })

  taskSummary.value = Array.from(userTaskCounts.values()).map(entry => {
    const member = entry.id
      ? teamMembers.value.find(m => m.id === entry.id)
      : teamMembers.value.find(m => m.name === entry.name || m.originalName === entry.name)

    return {
      name: member?.name || entry.name,
      count: entry.count,
      userId: member?.id || entry.id || null
    }
  }).sort((a, b) => {
    // Get current user info
    const currentUserId = normalizeMemberId(currentUserInfo.value.id)
    const aUserId = normalizeMemberId(a.userId)
    const bUserId = normalizeMemberId(b.userId)
    
    // Check if 'a' is the current user
    const aIsCurrentUser = (currentUserId && aUserId === currentUserId) || a.name === 'You'
    // Check if 'b' is the current user  
    const bIsCurrentUser = (currentUserId && bUserId === currentUserId) || b.name === 'You'
    
    // Current user goes first
    if (aIsCurrentUser && !bIsCurrentUser) return -1
    if (!aIsCurrentUser && bIsCurrentUser) return 1
    
    // If neither or both are current user, sort by task count (descending)
    return b.count - a.count
  })
}

// Initialize component
onMounted(async () => {
  await loadCalendarData()
  
  // Disable body scrolling if this is a modal
  if (props.isModal) {
    document.body.style.overflow = 'hidden'
  }
  
  // Set initial date title
  await nextTick()
  const calendarApi = fullCalendar.value?.getApi()
  if (calendarApi) {
    currentDateTitle.value = calendarApi.view.title
    // Emit initial date for modal
    emit('dateChanged', calendarApi.view.title)
  }
})

// Cleanup on unmount
onUnmounted(() => {
  // Re-enable body scrolling when component is destroyed
  if (props.isModal) {
    document.body.style.overflow = ''
  }
})

// Expose methods for parent components
defineExpose({
  goToToday,
  goToPrevious,
  goToNext,
  currentDateTitle
})
</script>

<style scoped>
.calendar-container {
  min-height: 100vh;
  background: #fafbfc;
  margin: 0;
  padding: 0;
  font-family: 'Google Sans', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
  color: #202124;
  line-height: 1.5;
}

.calendar-header {
  background: rgba(255, 255, 255, 0.98);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid #e8eaed;
  padding: 16px 32px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 72px;
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.calendar-nav-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.back-button {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border: 1px solid #dadce0;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  color: #3c4043;
  font-weight: 500;
  transition: all 0.15s ease;
  cursor: pointer;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.back-button:hover {
  background-color: #f8f9fa;
  border-color: #4285f4;
  color: #4285f4;
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(66, 133, 244, 0.15);
}



.calendar-branding {
  display: flex;
  align-items: center;
  gap: 12px;
}

.calendar-icon {
  flex-shrink: 0;
  filter: drop-shadow(0 1px 2px rgba(66, 133, 244, 0.2));
}

.calendar-title {
  font-size: 24px;
  color: #202124;
  margin: 0;
  font-weight: 500;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.today-btn {
  background: #ffffff;
  border: 1px solid #dadce0;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  color: #3c4043;
  font-weight: 500;
  transition: all 0.15s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.today-btn:hover {
  background-color: #f8f9fa;
  border-color: #4285f4;
  color: #4285f4;
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(66, 133, 244, 0.15);
}

.month-nav {
  display: flex;
  align-items: center;
  gap: 12px;
}

.nav-arrows {
  display: flex;
  gap: 4px;
  background: #ffffff;
  border: 1px solid #c4c7cc;
  border-radius: 9999px;
  padding: 4px;
  box-shadow: 0 2px 6px rgba(26, 115, 232, 0.08);
}

.nav-arrow {
  background: none;
  border: 1px solid transparent;
  padding: 8px;
  border-radius: 9999px;
  color: #1a73e8;
  transition: all 0.2s ease;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-arrow:hover {
  background-color: #e8f0fe;
  border-color: #1a73e8;
  color: #0b57d0;
  box-shadow: 0 2px 6px rgba(26, 115, 232, 0.2);
}

.nav-arrow:focus-visible {
  outline: 2px solid rgba(26, 115, 232, 0.6);
  outline-offset: 2px;
}

.nav-arrow:active {
  transform: translateY(1px) scale(0.97);
  box-shadow: 0 1px 3px rgba(26, 115, 232, 0.2);
}

.current-month {
  font-size: 22px;
  color: #1f1f1f;
  margin: 0;
  font-weight: 600;
  white-space: nowrap;
  min-width: 0;
}

.calendar-nav-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-container {
  position: relative;
  display: flex;
  align-items: center;
  background: #f8f9fa;
  border: 1px solid #e8eaed;
  border-radius: 24px;
  padding: 10px 18px;
  transition: all 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.search-container:focus-within {
  background: white;
  border-color: #4285f4;
  box-shadow: 0 2px 12px rgba(66, 133, 244, 0.15);
}

.search-container:hover {
  border-color: #dadce0;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.search-icon {
  color: #5f6368;
  margin-right: 8px;
  flex-shrink: 0;
}

.enhanced-search-icon {
  transition: all 0.2s ease;
  color: #4285f4;
}

.search-container:hover .enhanced-search-icon {
  color: #1a73e8;
  transform: scale(1.1);
}

.search-container:focus-within .enhanced-search-icon {
  color: #1a73e8;
}

.search-input {
  background: transparent;
  border: none;
  font-size: 14px;
  width: 240px;
  outline: none;
  color: #3c4043;
}

.search-input::placeholder {
  color: #5f6368;
}

.calendar-content {
  display: flex;
  height: calc(100vh - 72px);
  overflow: hidden;
}

.calendar-container.modal-mode .calendar-content {
  height: 100%;
}

.calendar-sidebar {
  width: 280px;
  background: linear-gradient(135deg, #ffffff 0%, #fafbfc 100%);
  border-right: 1px solid #e8eaed;
  padding: 24px;
  overflow-y: auto;
  height: calc(100vh - 72px);
  position: sticky;
  top: 72px;
  box-shadow: inset -1px 0 0 rgba(0, 0, 0, 0.05);
  max-height: calc(100vh - 72px);
}

.calendar-container.modal-mode .calendar-sidebar {
  height: 100%;
  max-height: 100%;
  top: 0;
  position: static;
}

.sidebar-section {
  margin-bottom: 32px;
  padding: 0px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.sidebar-title {
  font-size: 15px;
  font-weight: 600;
  color: #202124;
  margin: 0;
  letter-spacing: -0.01em;
  line-height: 1.2;
}

.select-all-btn {
  background: none;
  border: none;
  color: #1a73e8;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.select-all-btn:hover {
  background-color: #f8f9ff;
}

.task-list,
.filter-list,
.member-list {
  display: flex;
  flex-direction: column;
  /* gap: 8px; */
}

.task-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
}

.task-user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-initial {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
}

.user-name {
  font-size: 14px;
  color: #3c4043;
}

.task-count {
  font-size: 12px;
  color: #5f6368;
  background: #f1f3f4;
  padding: 2px 8px;
  border-radius: 12px;
  font-weight: 500;
}

.filter-item,
.member-item {
  position: relative;
  display: grid;
  grid-template-columns: 20px 1fr;
  align-items: center;
  column-gap: 12px;
  padding: 6px 4px;
  cursor: pointer;
  user-select: none;
  width: 100%;
}

.filter-checkbox,
.member-checkbox {
  position: absolute;
  opacity: 0;
  cursor: pointer;
  inset: 0;
}

.filter-item .checkmark,
.member-item .member-checkmark {
  justify-self: start;
}

.checkmark {
  width: 16px;
  height: 16px;
  border: 2px solid #dadce0;
  border-radius: 2px;
  position: relative;
  transition: all 0.2s;
}

.filter-checkbox:checked + .checkmark {
  background-color: #4285f4;
  border-color: #4285f4;
}

.filter-checkbox:checked + .checkmark::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.scope-filter-list .filter-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}


.scope-checkmark {
  border-color: #dadce0;
}

.scope-checkmark--project {
  border-color: #4285f4;
}

.scope-checkmark--non-project {
  border-color: #4285f4;
}

.filter-checkbox:checked + .scope-checkmark--project {
  background-color: #4285f4;
  border-color: #4285f4;
}

.filter-checkbox:checked + .scope-checkmark--non-project {
  background-color: #4285f4;
  border-color: #4285f4;
}

.priority-filter-list .filter-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.priority-checkmark--low {
  border-color: #66bb6a;
}

.priority-checkmark--medium {
  border-color: #fbbc04;
}

.priority-checkmark--high {
  border-color: #ea4335;
}

.priority-checkmark--none {
  border-color: #9aa0a6;
}

.filter-checkbox:checked + .priority-checkmark--low {
  background-color: #66bb6a;
  border-color: #66bb6a;
}

.filter-checkbox:checked + .priority-checkmark--medium {
  background-color: #fbbc04;
  border-color: #fbbc04;
}

.filter-checkbox:checked + .priority-checkmark--high {
  background-color: #ea4335;
  border-color: #ea4335;
}

.filter-checkbox:checked + .priority-checkmark--none {
  background-color: #9aa0a6;
  border-color: #9aa0a6;
}

.member-checkmark {
  width: 16px;
  height: 16px;
  border: 2px solid #dadce0;
  border-radius: 2px;
  position: relative;
  transition: all 0.2s;
  background-color: var(--member-color);
  opacity: 0.3;
}

.member-checkbox:checked + .member-checkmark {
  opacity: 1;
  border-color: var(--member-color);
}

.member-checkbox:checked + .member-checkmark::after {
  content: '';
  position: absolute;
  left: 4px;
  top: 1px;
  width: 4px;
  height: 8px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}

.filter-label,
.member-name {
  font-size: 14px;
  color: #3c4043;
  justify-self: start;
}

.empty-state {
  font-size: 12px;
  color: #9aa0a6;
  font-style: italic;
  padding: 12px 0;
}

/* Task Details Side Panel */
/* Floating popover overlay */
.task-popover-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(2px);
  z-index: 1000;
  animation: fadeIn 0.2s ease;
}

/* Floating popover card */
.task-details-popover {
  position: fixed;
  width: 320px;
  max-width: 90vw;
  max-height: 70vh;
  background: white;
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  z-index: 1001;
  animation: popoverSlideIn 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  border: 1px solid #e8eaed;
  display: flex;
  flex-direction: column;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes popoverSlideIn {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(-10px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.popover-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 12px 16px 10px 16px;
  border-bottom: 1px solid #e8eaed;
  gap: 12px;
  background: #f8f9fa;
  flex-shrink: 0;
}

.task-title {
  font-size: 16px;
  font-weight: 600;
  color: #1a73e8;
  margin: 0;
  line-height: 1.3;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-title-text {
  flex: 1 1 auto;
  min-width: 0;
  word-wrap: break-word;
  overflow-wrap: break-word;
  line-height: 1.4;
}

.task-title-full {
  max-width: none !important;
  white-space: normal !important;
  word-break: break-word;
}

.overdue-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.overdue-indicator--popover {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.overdue-indicator--popover .overdue-icon {
  width: 18px;
  height: 18px;
}

:deep(.event-title-content) {
  display: flex !important;
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;
  overflow: visible !important;
}

:deep(.event-title-text) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
  max-width: 15ch;
}

:deep(.event-title-content--overdue .overdue-indicator--event) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 4px;
}

:deep(.event-title-content--overdue .overdue-indicator--event .overdue-icon) {
  width: 14px;
  height: 14px;
}

/* Recurring task indicator styling */
.recurring-indicator {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #1a73e8;
}

.recurring-indicator--popover {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.recurring-indicator--popover .recurring-icon {
  width: 18px;
  height: 18px;
}

:deep(.event-title-content--recurring .recurring-indicator--event) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-right: 4px;
}

:deep(.event-title-content--recurring .recurring-indicator--event .recurring-icon) {
  width: 14px;
  height: 14px;
  color: #1a73e8;
}

:deep(.task-recurring) {
  border-left: 3px solid #1a73e8 !important;
}

.close-btn {
  background: none;
  border: none;
  padding: 6px;
  border-radius: 50%;
  color: #5f6368;
  cursor: pointer;
  transition: all 0.2s;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-btn:hover {
  background-color: #f1f3f4;
  color: #1a73e8;
  transform: scale(1.1);
}

.popover-content {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
  max-height: none;
}

.detail-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
}

.detail-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.detail-row.inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-row.inline .detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.detail-label {
  font-size: 12px;
  font-weight: 500;
  color: #5f6368;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detail-value {
  font-size: 14px;
  color: #3c4043;
  line-height: 1.4;
}

.description {
  white-space: pre-wrap;
  background: #f8f9fa;
  padding: 12px;
  border-radius: 8px;
  border-left: 4px solid #4285f4;
}

.recurring-info {
  background: #e8f0fe;
  padding: 8px 12px;
  border-radius: 6px;
  color: #1a73e8;
  font-weight: 500;
  display: inline-block;
  border-left: 3px solid #1a73e8;
}

.occurrence-info {
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 2px solid #e8eaed;
}

.occurrence-badge {
  background: linear-gradient(135deg, #1a73e8, #4285f4);
  color: white;
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  display: inline-block;
  letter-spacing: 0.3px;
  box-shadow: 0 2px 4px rgba(26, 115, 232, 0.2);
}

.project-name {
  background: #f8f9fa;
  padding: 8px 12px;
  border-radius: 6px;
  color: #5f6368;
  font-weight: 500;
  display: inline-block;
  border-left: 3px solid #34a853;
}

.status-badge,
.priority-badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 16px;
  font-size: 12px;
  font-weight: 500;
  text-transform: capitalize;
}

.status-ongoing { background: #e3f2fd; color: #1976d2; }
.status-under-review { background: #fff3e0; color: #f57c00; }
.status-completed { background: #e8f5e8; color: #388e3c; }

.priority-high { background: #ffebee; color: #d32f2f; }
.priority-medium { background: #fff3e0; color: #f57c00; }
.priority-low { background: #e8f5e8; color: #388e3c; }

.collaborators-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.collaborator-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e9ecef;
  transition: all 0.2s;
}

.collaborator-item:hover {
  background: #e3f2fd;
  border-color: #4285f4;
}

.collaborator-avatar {
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, #4285f4, #34a853);
  color: white;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}

.collaborator-info {
  flex: 1;
  min-width: 0;
}

.collaborator-name {
  font-size: 13px;
  font-weight: 500;
  color: #3c4043;
  line-height: 1.2;
}

.collaborator-role {
  font-size: 11px;
  color: #5f6368;
  text-transform: capitalize;
  margin-top: 2px;
}

.collaborator-count {
  font-size: 11px;
  color: #5f6368;
  font-weight: normal;
}

.no-collaborators {
  color: #9aa0a6;
  font-style: italic;
  font-size: 13px;
}

.collaborator-tag {
  background: #f1f3f4;
  color: #3c4043;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

.calendar-main {
  flex: 1;
  background: #ffffff;
  padding: 0;
  overflow-y: auto;
  overflow-x: hidden;
  min-width: 0; /* Prevent flex item overflow */
  height: 100%;
  border-radius: 12px 0 0 0;
  margin: 0;
  box-shadow: inset 0 1px 0 rgba(0, 0, 0, 0.05);
  position: relative;
}

.calendar-main :deep(.fc-event) {
  transition: opacity 0.25s ease;
}

.calendar-main.is-filtering :deep(.fc-event) {
  opacity: 0;
}

.calendar-main .fc {
  padding: 24px 32px;
  background: #ffffff;
}

.calendar-container.modal-mode .calendar-main {
  border-radius: 0;
}

/* FullCalendar custom styles */
:deep(.fc) {
  font-family: 'Google Sans', 'Roboto', Arial, sans-serif;
  font-size: 14px;
  width: 100%;
  overflow: visible;
  min-height: 100%;
}

:deep(.fc-daygrid) {
  height: 100% !important;
}

:deep(.fc-view-harness) {
  height: 100% !important;
}

:deep(.fc-daygrid-body-balanced) {
  height: 100% !important;
}

:deep(.fc-scrollgrid-section-body) {
  height: 100% !important;
}

:deep(.fc-toolbar) {
  display: none; /* We handle navigation in our custom header */
}

:deep(.fc-daygrid) {
  font-size: 14px;
  width: 100%;
}

:deep(.fc-daygrid-body) {
  width: 100%;
}

:deep(.fc-scrollgrid) {
  border: 1px solid #e8eaed;
  border-radius: 8px;
}

:deep(.fc-scrollgrid-sync-table) {
  width: 100% !important;
  table-layout: fixed !important; /* Force equal column widths */
  height: 100% !important;
}

:deep(.fc-scrollgrid-section-header) {
  background: #ffffff !important;
  position: sticky;
  top: 0;
  z-index: 10;
}

/* Ensure proper column distribution */
:deep(.fc-col-header-cell),
:deep(.fc-daygrid-day) {
  width: calc(100% / 7) !important;
  min-width: 0 !important;
  max-width: none !important;
}

:deep(.fc-daygrid-body) {
  height: 100% !important;
}

:deep(.fc-daygrid-body table) {
  height: 100% !important;
}

:deep(.fc-daygrid-body tr) {
  height: 100px !important;
}

:deep(.fc-col-header) {
  width: 100%;
  background: #ffffff !important;
  position: sticky;
  top: 0;
  z-index: 10;
}

:deep(.fc-daygrid-day-events) {
  min-height: 16px;
  margin-top: 2px;
  padding: 0 2px;
}

:deep(.fc-daygrid-day-events) {
  min-height: 16px;
  margin-top: 2px;
  padding: 0 2px;
}

:deep(.fc-daygrid-body-unbalanced .fc-daygrid-day-events) {
  min-height: 16px;
}

:deep(.fc-col-header-cell) {
  background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%) !important;
  border: 1px solid #e8eaed;
  border-bottom: 2px solid #e8eaed;
  padding: 12px 4px;
  width: 14.28571429% !important; /* Ensure equal width for all 7 days */
  min-width: 0;
  text-align: center;
  box-sizing: border-box;
  position: sticky;
  top: 0;
  z-index: 10;
}

/* Fix daygrid day cells to have equal widths */
:deep(.fc-daygrid-day) {
  width: 14.28571429% !important; /* 100/7 = 14.28571429% */
  min-width: 0;
  box-sizing: border-box;
  border: 1px solid #e8eaed !important;
  background: #ffffff;
  transition: all 0.2s ease;
}

:deep(.fc-col-header-cell-cushion) {
  color: #3c4043;
  font-weight: 600;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  text-decoration: none;
}

:deep(.fc-daygrid-day) {
  border: 1px solid #e8eaed;
  min-height: 100px !important;
  max-height: 100px !important;
  height: 100px !important;
  width: 14.28571429% !important; /* Ensure equal width for all 7 days */
  min-width: 120px; /* Minimum width to prevent Saturday cutoff */
  box-sizing: border-box;
  overflow: visible; /* Allow content to be fully visible */
  vertical-align: top;
  position: relative;
}

:deep(.fc-daygrid-day:hover) {
  background-color: #f8f9fa !important;
  border-color: #dadce0 !important;
}

:deep(.fc-daygrid-day-number) {
  color: #3c4043;
  font-size: 14px;
  font-weight: 500;
  padding: 8px 12px;
  text-decoration: none;
  position: sticky;
  top: 0;
  z-index: 1;
  background: inherit;
  border-radius: 6px;
  transition: all 0.2s ease;
}

:deep(.fc-daygrid-day-number:hover) {
  background-color: #f1f3f4;
  color: #1a73e8;
}

:deep(.fc-day-today) {
  background-color: #e8f0fe !important;
}

:deep(.fc-day-today .fc-daygrid-day-number) {
  background-color: #4285f4;
  color: white;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 4px;
  font-weight: 600;
  box-shadow: 0 2px 4px rgba(66, 133, 244, 0.3);
}

/* Make adjacent month dates appear normal (not greyed out) */
:deep(.fc-day-other .fc-daygrid-day-number) {
  color: #3c4043 !important;
  opacity: 1 !important;
}

:deep(.fc-day-other) {
  background-color: #ffffff !important;
  opacity: 1 !important;
}

:deep(.fc-event) {
  position: relative;
}

:deep(.event-collaboration) {
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.6);
}

:deep(.event-collaboration-primary) {
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.8);
}

:deep(.collaborator-badge) {
  position: absolute;
  top: -5px;
  right: -5px; /* moved from left → right */
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, #34a853, #4285f4);
  color: #fff;
  font-size: 10px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  text-transform: uppercase;
  pointer-events: none;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  z-index: 2;
}

:deep(.collaborator-badge:hover) {
  transform: scale(1.1);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
}

:deep(.fc-daygrid .fc-event) {
  border: none !important;
  border-radius: 6px;
  margin: 2px 3px;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  padding: 2px 6px;
  line-height: 1.2;
  white-space: nowrap;
  overflow: visible;
  text-overflow: clip;
  height: 18px !important;
  display: flex;
  align-items: center;
  min-width: 0;
  width: calc(100% - 6px);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

/* Time-grid (week/day view) styling */
:deep(.fc-timegrid) {
  --fc-page-bg-color: #f4f6fb;
  --fc-neutral-bg-color: #f4f6fb;
}

:deep(.fc-timegrid .fc-scrollgrid) {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid #edf1f7;
}

:deep(.fc-timegrid-allday) {
  background-color: #f8f9fc;
  border-bottom: 1px solid #e4e8f0;
}

:deep(.fc-timegrid-allday .fc-scroller-harness) {
  margin-bottom: 8px;
}

:deep(.fc-timegrid-col-frame) {
  background-color: #ffffff;
}

:deep(.fc-timegrid-slot) {
  height: 56px;
}

:deep(.fc-timegrid-slot-lane) {
  border-color: #edf1f7;
}

:deep(.fc-timegrid-slot-minor) {
  border-top-style: dotted;
  border-color: #f1f3f8;
}

:deep(.fc-timegrid-slot-label) {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  color: #5f6368;
  padding: 8px 12px;
}

:deep(.fc-timegrid-axis) {
  background: #f8fafc;
  color: #5f6368;
  font-weight: 600;
}

:deep(.fc-timegrid-axis-cushion) {
  padding: 8px 12px;
}

:deep(.fc-timegrid-divider) {
  display: none;
}

:deep(.fc-timegrid-col.fc-day-today .fc-timegrid-col-frame) {
  background: rgba(66, 133, 244, 0.08);
  box-shadow: inset 0 0 0 1px rgba(66, 133, 244, 0.15);
  border-radius: 8px;
}

:deep(.fc-timegrid-col.fc-day-sat .fc-timegrid-col-frame),
:deep(.fc-timegrid-col.fc-day-sun .fc-timegrid-col-frame) {
  background-color: #f9fbff;
}

:deep(.fc-timegrid-event) {
  border: none !important;
  border-radius: 12px;
  box-shadow: 0 8px 18px rgba(17, 24, 39, 0.08);
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

:deep(.fc-timegrid-event:hover) {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(15, 23, 42, 0.18);
}

:deep(.fc-timegrid-now-indicator-line) {
  border-color: #ea4335;
}

:deep(.fc-timegrid-now-indicator-arrow) {
  border-color: transparent transparent #ea4335 transparent;
}

:deep(.fc-timegrid-event .fc-event-main) {
  padding: 10px 12px;
}

:deep(.event-header-row) {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

:deep(.event-time-chip) {
  background: rgba(255, 255, 255, 0.25);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

:deep(.event-priority) {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: rgba(255, 255, 255, 0.25);
}

:deep(.event-priority-high) {
  background: rgba(234, 67, 53, 0.25);
}

:deep(.event-priority-medium) {
  background: rgba(251, 188, 5, 0.25);
}

:deep(.event-priority-low) {
  background: rgba(52, 168, 83, 0.25);
}

:deep(.event-main-title) {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.3;
}

:deep(.event-main-meta) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  opacity: 0.85;
}

:deep(.event-main-meta span) {
  display: flex;
  align-items: center;
}

:deep(.event-main-meta span:not(:last-child))::after {
  content: '\2022';
  margin-left: 6px;
  opacity: 0.6;
}

:deep(.event-yellow .event-time-chip),
:deep(.event-yellow .event-priority) {
  background: rgba(0, 0, 0, 0.08);
  color: #202124;
}

:deep(.event-yellow .event-main-title),
:deep(.event-yellow .event-main-meta) {
  color: #202124;
}
:deep(.fc-event.task-completed .event-main-title) {
  text-decoration: line-through;
  opacity: 0.85;
}

:deep(.fc-event.task-completed .event-main-meta) {
  opacity: 0.6;
}

/* Completed task styling */
:deep(.fc-event.task-completed) {
  opacity: 0.6;
  position: relative;
}

:deep(.fc-event.task-completed .fc-event-title) {
  text-decoration: line-through;
}

:deep(.fc-event.task-completed::after) {
  content: '';
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: 1px;
  background-color: rgba(0, 0, 0, 0.4);
  transform: translateY(-50%);
}

:deep(.fc-event:hover) {
  transform: translateY(-1px);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.2);
  z-index: 10;
}

:deep(.fc-daygrid .fc-event-title) {
  font-weight: 500;
  color: white;
  white-space: nowrap;
  width: 100%;
  display: block;
}

:deep(.fc-daygrid-event) {
  border-radius: 3px;
  padding: 1px 3px;
  width: 100% !important;
  box-sizing: border-box;
}

:deep(.fc-daygrid-event-harness) {
  margin-bottom: 1px;
  width: 100% !important;
}

:deep(.fc-more-link) {
  color: #1a73e8;
  font-size: 10px;
  font-weight: 500;
  text-decoration: none;
  padding: 1px 4px;
  margin: 1px 2px;
  border-radius: 2px;
  background: #f8f9fa;
  border: 1px solid #e8eaed;
  transition: all 0.2s;
}

:deep(.fc-more-link:hover) {
  background: #e8f0fe;
  border-color: #4285f4;
}

:deep(.task-count-badge) {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #ea4335;
  color: white;
  border-radius: 50%;
  font-size: 10px;
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  border: 2px solid white;
}

/* Team member color classes */
:deep(.event-purple) { background-color: #6f42c1 !important; color: white !important; }
:deep(.event-blue) { background-color: #007bff !important; color: white !important; }
:deep(.event-orange) { background-color: #fd7e14 !important; color: white !important; }
:deep(.event-darkgreen) { background-color: #155724 !important; color: white !important; }
:deep(.event-brown) { background-color: #8d4925 !important; color: white !important; }
:deep(.event-teal) { background-color: #17a2b8 !important; color: white !important; }
:deep(.event-pink) { background-color: #e83e8c !important; color: white !important; }
:deep(.event-lightblue) { background-color: #87ceeb !important; color: black !important; }

/* Ensure light blue events have black text for all child elements */
:deep(.event-lightblue .fc-event-title),
:deep(.event-lightblue .fc-event-time),
:deep(.event-lightblue .event-title-text) {
  color: black !important;
}

/* Priority-based color classes for personal/department/team calendars */
:deep(.event-priority-high) { 
  background-color: #ea4335 !important; 
  border-color: #d33b2c !important;
  color: white !important; 
}
:deep(.event-priority-medium) { 
  background-color: #fbbc04 !important; 
  border-color: #f9ab00 !important;
  color: black !important; 
}
:deep(.event-priority-low) { 
  background-color: #66bb6a !important; 
  border-color: #5cae60 !important;
  color: white !important; 
}
:deep(.event-priority-none) { 
  background-color: #9aa0a6 !important; 
  border-color: #80868b !important;
  color: white !important; 
}

/* Ensure medium priority events have black text for all child elements */
:deep(.event-priority-medium .fc-event-title),
:deep(.event-priority-medium .fc-event-time),
:deep(.event-priority-medium .event-title-text) {
  color: black !important;
}

/* Responsive design */
@media (max-width: 1024px) {
  .calendar-nav-left {
    gap: 16px;
  }
  
  .calendar-nav-right {
    gap: 12px;
  }
  
  .search-input {
    width: 180px;
  }
}

@media (max-width: 768px) {
  .calendar-header {
    flex-direction: column;
    height: auto;
    padding: 12px 16px;
    gap: 12px;
  }
  
  .calendar-nav-left {
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px;
  }
  
  .calendar-nav-right {
    justify-content: center;
    flex-wrap: wrap;
  }
  
  .calendar-content {
    flex-direction: column;
    height: auto;
    overflow: visible;
  }
  
  .calendar-sidebar {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid #e8eaed;
    max-height: 300px;
    height: auto;
    position: static;
  }
  
  .search-input {
    width: 200px;
  }
  
  .current-month {
    order: 1;
    width: 100%;
    text-align: center;
    margin: 8px 0;
  }
}

@media (max-width: 576px) {
  .calendar-container {
    padding: 0;
  }
  
  .calendar-header {
    padding: 8px 12px;
  }
  
  .calendar-sidebar,
  .calendar-main {
    padding: 12px;
  }
  
  .calendar-branding .calendar-title {
    display: none;
  }
  
  .search-input {
    width: 160px;
  }
  
  .calendar-nav-left {
    gap: 8px;
  }
  
  :deep(.fc-daygrid-day) {
    min-height: 70px !important;
    max-height: 70px !important;
    height: 70px !important;
  }
  
  /* Mobile popover adjustments */
  .task-details-popover {
    width: calc(100vw - 24px);
    max-width: calc(100vw - 24px);
    left: 12px !important;
    right: 12px !important;
    top: 50% !important;
    transform: translateY(-50%);
  }
  
  .popover-content {
    max-height: 50vh;
  }
  
  .sidebar-section {
    margin-bottom: 16px;
  }
}

/* Loading and Access Control Styles */
.calendar-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  color: #6c757d;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #4285f4;
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.access-denied {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 400px;
  background-color: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e9ecef;
}

.access-denied-content {
  text-align: center;
  max-width: 400px;
  padding: 32px;
}

.access-icon {
  margin-bottom: 16px;
  opacity: 0.7;
}

.access-denied h3 {
  color: #dc3545;
  margin-bottom: 12px;
  font-weight: 600;
}

.access-denied p {
  color: #6c757d;
  margin-bottom: 20px;
  line-height: 1.5;
}

.retry-btn {
  background-color: #4285f4;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 auto;
  cursor: pointer;
  transition: background-color 0.2s;
}

.retry-btn:hover {
  background-color: #3367d6;
}

.retry-btn svg {
  flex-shrink: 0;
}
</style>