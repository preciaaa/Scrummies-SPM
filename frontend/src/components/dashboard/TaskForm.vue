<template>
  <div class="card h-100">
    <div class="card-header">
      <h6 class="mb-0">Add New Task</h6>
    </div>
    <div class="card-body">
      <p class="text-muted mb-3">Create a new task for yourself</p>

      <!-- Title -->
      <div class="mb-3">
        <label class="form-label">Task Title<span class="text-danger">*</span></label>
        <input v-model="form.title" type="text" class="form-control" />
        <div v-if="errors.title" class="text-danger small">{{ errors.title }}</div>
      </div>

      <!-- Description -->
      <div class="mb-3">
        <label class="form-label">Description</label>
        <textarea v-model="form.description" class="form-control" rows="3" placeholder="Enter task description..."></textarea>
      </div>

      <!-- Project -->
      <div class="mb-3">
        <label class="form-label">Project</label>
        <select v-model="form.projectId" class="form-select">
          <option value="" disabled>Select project</option>
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.title }}
          </option>
        </select>
      </div>
      <!-- Priority -->
      <div class="mb-3">
        <label class="form-label">Priority (1 = Lowest, 10 = Highest)</label>
        <select v-model="form.priority" class="form-select">
          <option v-for="n in 10" :key="n" :value="String(n)">
            {{ n }}
          </option>
        </select>
      </div>

      <!-- Status -->
      <div class="mb-3">
        <label class="form-label">Status</label>
        <select v-model="form.status" class="form-select">
          <option value="unassigned" :disabled="form.assignedTo !== ''">Unassigned</option>
          <option value="ongoing">Ongoing</option>
        </select>
        <div v-if="form.assignedTo && form.status === 'unassigned'" class="text-danger small mt-1">
          Status cannot be 'Unassigned' when a task is assigned.
        </div>
      </div>
      
      <!-- Assign To - Conditionally disabled based on role_id -->
      <div class="mb-3">
        <label class="form-label">
          Assign To
          <span v-if="isAssignmentDisabled" class="text-muted small">(Not available for your role)</span>
          <span v-else-if="props.user.role_id === 2 && filteredCollaborators.length === 0" class="text-muted small">(No employees available)</span>
        </label>
        <select 
          v-model="form.assignedTo" 
          class="form-select" 
          data-test="assign-dropdown"
          :disabled="isAssignmentDisabled || (props.user.role_id === 2 && filteredCollaborators.length === 0)"
          :class="{ 'bg-light': isAssignmentDisabled }"
        >
          <option value="">Unassigned</option>

          <!-- Add 'Myself' option -->
          <option :value="props.user.id">{{ props.user.fullname }} (You)</option>

          <option v-for="c in filteredCollaborators" :key="c.id" :value="c.id">
            {{ c.fullname }}
            <span v-if="props.user.role_id === 1">({{ getRoleName(c.role_id) }})</span>
          </option>
        </select>
        <div v-if="isAssignmentDisabled" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> You will be the owner of the task
        </div>
        <div v-else-if="props.user.role_id === 2" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Managers can only assign tasks to employees ({{ filteredCollaborators.length }} available)
        </div>
      </div>
      
      <!-- Invite Collaborators -->
      <div class="mb-3">
        <label class="form-label">Invite Collaborators</label>
        <div v-if="!form.projectId" class="text-muted small">
          <i class="bi bi-info-circle"></i> Select a project to invite collaborators
        </div>
        <div v-else-if="allCollaboratorsWithUser.length > 0">
          <div 
            v-for="c in allCollaboratorsWithUser" 
            :key="c.id" 
            class="form-check"
          >
            <input 
              class="form-check-input"
              type="checkbox"
              :id="'collab-' + c.id"
              :value="c.id"
              v-model="form.invitedCollaborators"
              :checked="c.id === props.user.id"
              :disabled="c.id === props.user.id && form.assignedTo === props.user.id"
            />
            <label class="form-check-label" :for="'collab-' + c.id">
              {{ c.fullname }} ({{ getRoleName(c.role_id) }})
              <span v-if="c.id === props.user.id"> - You</span>
            </label>
          </div>
        </div>
        <div v-else-if="form.projectId" class="text-muted small">
          No collaborators available for this project
        </div>
      </div>
      <!-- Recurring Task -->
      <div class="mb-3">
        <div class="form-check">
          <input 
            class="form-check-input"
            type="checkbox"
            id="isRecurringTask"
            v-model="form.isRecurringTask"
          />
          <label class="form-check-label" for="isRecurringTask">
            Recurring Task
          </label>
        </div>

        <!-- Show number input when checked -->
        <div v-if="form.isRecurringTask" class="mt-2">
          <label class="form-label">Recurrence Interval (days)</label>
          <input
            v-model.number="form.setInterval"
            type="number"
            class="form-control"
            step="0.001"
            min="0.001"
            placeholder="Enter number of days (e.g. 0.1 = every 2.4 hours)"
          />
      
        </div>
      </div>

      <!-- Deadline -->
      <div class="mb-3">
        <label class="form-label">Due Date</label>
        <input v-model="form.dueDate" type="date" class="form-control" />
        <div v-if="errors.dueDate" class="text-danger small">{{ errors.dueDate }}</div>
      </div>

      <div v-if="[1, 2].includes(props.user.role_id)" class="alert alert-info py-2 mb-3">
        <small><i class="bi bi-info-circle"></i> You'll automatically be added as a collaborator.</small>
      </div>

      <button class="btn btn-primary w-100" @click="submit" :disabled="!form.title.trim()">+ Add Task</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted, watch, computed } from "vue"
import axios from 'axios'
// Update props interface with required fields
interface TaskFormProps {
  collaborators: Array<{ id: string, fullname: string, role_id?: number }>
  user: { 
    id: string
    role_id: number 
  }
  projects: Array<{ 
    id: string
    name: string 
  }>
  projectId: number | null
}
const userId = localStorage.getItem('userId') // or get from store/auth context

const props = defineProps<TaskFormProps>()

// Computed property to check if assignment should be disabled
const isAssignmentDisabled = computed(() => {
  return props.user.role_id === 3
})

// Computed property to filter collaborators based on user role
const filteredCollaborators = computed(() => {
  // If user is a Manager (role_id === 2), only show Employees (role_id === 3)
  if (props.user.role_id === 2) {
    return props.collaborators.filter(c => c.role_id === 3)
  }
  // For other roles (Directors, etc.), show all collaborators
  return props.collaborators
})

// Initialize form with projectId from props
const form = reactive({
  title: "",
  description: "",
  priority: "5",
  status: "ongoing", 
  dueDate: "",
  assignedTo: "",
  projectId: props.projectId?.toString() || "",
  invitedCollaborators: [] as string[],
  isRecurringTask: false,
  setInterval: 7   
})

// Update projectId when props change
watch(() => props.projectId, (newId) => {
  if (newId) {
    form.projectId = newId.toString()
  }
})

// Watch role_id changes and reset assignedTo if user becomes restricted
watch(() => props.user.role_id, (newRoleId) => {
  if (newRoleId === 3) {
    form.assignedTo = ""
  }
})
// Automatically correct status if someone assigns a user while status is unassigned
watch(
  () => form.assignedTo,
  (newAssignedTo) => {
    if (newAssignedTo && form.status === 'unassigned') {
      form.status = 'ongoing' // fix invalid state
    }
  }
)
// Debug props on mount
onMounted(() => {
  console.log('TaskForm mounted with props:', {
    projectId: props.projectId,
    collaboratorsCount: props.collaborators?.length,
    filteredCollaboratorsCount: filteredCollaborators.value.length,
    user: props.user,
    projectsCount: props.projects?.length,
    isAssignmentDisabled: isAssignmentDisabled.value
  })
  
  console.log('All collaborators:', props.collaborators)
  console.log('Filtered collaborators for role_id', props.user.role_id, ':', filteredCollaborators.value)
  
  // Clear assignedTo if user has role_id 3
  if (isAssignmentDisabled.value) {
    form.assignedTo = ""
  }
})

const emit = defineEmits(['add-task'])

const errors = reactive({
  title: "",
  dueDate: ""
})

// Helper function to get role name for display
function getRoleName(roleId: number | undefined): string {
  const roles: { [key: number]: string } = {
    1: 'Director',
    2: 'Manager',
    3: 'Employee',
    4: 'Intern'
  }
  return roleId ? roles[roleId] || 'Unknown' : 'Unknown'
}
const availableStatuses = computed(() => {
  if (!selectedTask.value) return []
  
  const current = selectedTask.value.status
  
  if (current === 'unassigned') {
    return ['unassigned', 'ongoing', 'under review']
  } else if (['ongoing', 'under review'].includes(current)) {
    return ['ongoing', 'under review', 'completed', 'unassigned']
  } else if (current === 'completed') {
    return ['completed', 'ongoing', 'under review']
  }
  
  return []
})

function handleSave(task: Task) {
  const validation = validateStatusTransition(selectedTask.value, task.status)
  
  if (!validation.valid) {
    // Show error message in modal
    errorMessage.value = validation.error
    return
  }
  
  emit("save", task)
  showModal.value = false
}

function validateStatusTransition(task: Task, newStatus: string): { valid: boolean; error?: string } {
  const currentStatus = task.status
  
  // Rule: If not unassigned, can only be ongoing or under review
  if (currentStatus === 'unassigned') {
    // From unassigned, can go to ongoing or under review only
    if (!['ongoing', 'under review'].includes(newStatus)) {
      return {
        valid: false,
        error: 'Tasks must be moved to Ongoing or Under Review before completion'
      }
    }
  } else if (['ongoing', 'under review'].includes(currentStatus)) {
    // From ongoing/under review, can go to completed or back to unassigned
    if (!['completed', 'unassigned', 'ongoing', 'under review'].includes(newStatus)) {
      return {
        valid: false,
        error: 'Invalid status transition'
      }
    }
  }
  
  return { valid: true }
}
function validate(): boolean {
  errors.title = form.title.trim() ? "" : "Task title is required."

  if (form.dueDate) {
    const chosen = new Date(form.dueDate)
    if (isNaN(chosen.getTime()) || chosen <= new Date()) {
      errors.dueDate = "Deadline must be a valid future date."
    } else {
      errors.dueDate = ""
    }
  } else {
    errors.dueDate = ""
  }

  // Prevent invalid combination: assigned but unassigned status
  if (form.assignedTo && form.status === "unassigned") {
    errors.title = "Cannot mark as 'Unassigned' when a user is assigned."
    return false
  }

  return !errors.title && !errors.dueDate
}
const projectCollaborators = ref<Array<{ id: string, fullname: string, role_id: number }>>([])
const allCollaboratorsWithUser = computed(() => {
  const existing = projectCollaborators.value || []

  // Directors (1) and Managers (2) can see themselves
  if (props.user.role_id === 1 || props.user.role_id === 2) {
    const user = { id: props.user.id, fullname: props.user.fullname, role_id: props.user.role_id }
    const exists = existing.some(c => c.id === user.id)
    return exists ? existing : [user, ...existing]
  }

  // Employees (3) and Interns (4) cannot see or invite themselves
  return existing.filter(c => c.id !== props.user.id)
})
function mapRoleStringToId(role: string | undefined): number | undefined {
      if (!role) return undefined
      const normalized = role.toLowerCase()
      if (normalized.includes("director")) return 1
      if (normalized.includes("manager")) return 2
      if (normalized.includes("employee")) return 3
      if (normalized.includes("intern")) return 4
      return undefined
}
async function loadProjectCollaborators(projectId: string) {
  try {
    if (!projectId) {
      projectCollaborators.value = []
      form.invitedCollaborators = [] // Clear selected collaborators
      return
    }
    const res = await fetch(`/api/projects/${projectId}/collaborators`)
    const { collaborators } = await res.json()
   
    projectCollaborators.value = collaborators.map(c => ({
      id: c.id,
      fullname: c.fullname || c.name || c.email || "Unknown User",  // ✅ fallback to email/name
      role_id: c.role_id || c.roleId || mapRoleStringToId(c.role)
    }))
    form.invitedCollaborators = [] // Clear selected collaborators when project changes
  } catch (err) {
    console.error("Failed to load project collaborators:", err)
  }
}

// Refresh collaborators when project changes
watch(() => form.projectId, (newId) => {
  loadProjectCollaborators(newId)
})
async function updateTaskStatus(taskId: number, newStatus: string) {
  try {
    const response = await fetch(`/api/tasks/${taskId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    })
    
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Invalid status transition')
    }
    
    return await response.json()
  } catch (error) {
    console.error('Status update failed:', error)
    throw error
  }
}

const projects = ref<Array<{ id: string, title: string }>>([])

async function loadProjects() {
  try {
    const res = await fetch(`/api/projects/collaborator/${props.user.id}`)
    const { projects: fetched } = await res.json()
    projects.value = fetched
  } catch (err) {
    console.error("Failed to load projects:", err)
  }
}


onMounted(() => {
  loadProjects()
  console.log('✅ Loaded projects:', projects.value)
  // Load initial project collaborators if projectId is set
  if (form.projectId) {
    loadProjectCollaborators(form.projectId)
  }
})
function onToggle(task: Task) {
  // Determine next status based on current status
  let nextStatus: string
  
  if (task.status === 'unassigned') {
    nextStatus = 'ongoing' // Default transition from unassigned
  } else if (task.status === 'ongoing' || task.status === 'under review') {
    nextStatus = 'completed'
  } else if (task.status === 'completed') {
    nextStatus = 'ongoing' // Reopen task
  }
  
  const validation = validateStatusTransition(task, nextStatus)
  
  if (!validation.valid) {
    alert(validation.error) // Or use a better notification system
    return
  }
  
  emit("toggle", { ...task, status: nextStatus })
}
function submit() {
  if (!validate()) return

  console.log('🚀 Submitting task with collaborators:', form.invitedCollaborators)

  emit('add-task', {
    title: form.title.trim(),
    description: form.description.trim() || null,
    priority: form.priority,
    status: form.status,
    deadline: form.dueDate || null,
    createdBy: props.user.id,
    role_id: props.user.role_id,
    owner: form.assignedTo,
    project_id: form.projectId || null,
    collaborators: form.invitedCollaborators,
    isRecurringTask: form.isRecurringTask,
    setInterval: form.isRecurringTask ? form.setInterval : null 
  })

  // Reset form
  form.title = ""
  form.description = ""
  form.priority = "5"
  form.status = "ongoing"
  form.dueDate = ""
  form.assignedTo = ""
  form.projectId = props.projectId?.toString() || ""
  form.invitedCollaborators = []
  projectCollaborators.value = []
  form.isRecurringTask = false
  form.setInterval = 7
}
</script>

<style scoped>
.form-select:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.bg-light {
  background-color: #e9ecef !important;
}
</style>