<template>
  <div class="card h-100">
    <div class="card-header">
      <h6 class="mb-0">+ Add New Task</h6>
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
          <option value="">NA</option>
          <option v-for="p in projectsList" :key="p.id" :value="p.id">
            {{ p.title }}
          </option>
        </select>
      </div>
      <!-- Priority -->
      <div class="mb-3">
        <label class="form-label">Priority</label>
        <select v-model="form.priority" class="form-select">
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </div>

      <!-- Status -->
      <div class="mb-3">
        <label class="form-label">Status</label>
        <select v-model="form.status" class="form-select">
          <option v-if="!isAssignmentDisabled" value="unassigned">Unassigned</option>
          <option value="ongoing">Ongoing</option>
          <option value="under review">Under Review</option>
        </select>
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
          <option v-for="c in filteredCollaborators" :key="c.id" :value="c.id">
            {{ c.fullname }}
            <span v-if="props.user.role_id === 1">({{ getRoleName(c.role_id) }})</span>
          </option>
        </select>
        <div v-if="isAssignmentDisabled" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Employees can only create tasks for themselves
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
        <div v-else-if="projectCollaborators.length > 0">
          <div 
            v-for="c in projectCollaborators" 
            :key="c.id" 
            class="form-check"
          >
            <input 
              class="form-check-input"
              type="checkbox"
              :id="'collab-' + c.id"
              :value="c.id"
              v-model="form.invitedCollaborators"
            />
            <label class="form-check-label" :for="'collab-' + c.id">
              {{ c.fullname }} ({{ getRoleName(c.role_id) }})
            </label>
          </div>
        </div>
        <div v-else-if="form.projectId" class="text-muted small">
          No collaborators available for this project
        </div>
      </div>

      <!-- Deadline -->
      <div class="mb-3">
        <label class="form-label">Due Date</label>
        <input v-model="form.dueDate" type="date" class="form-control" />
        <div v-if="errors.dueDate" class="text-danger small">{{ errors.dueDate }}</div>
      </div>

      <div class="alert alert-info py-2 mb-3">
        <small><i class="bi bi-info-circle"></i> You'll automatically be added as a collaborator.</small>
      </div>

      <button class="btn btn-primary w-100" @click="submit" :disabled="!form.title.trim()">Add Task</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted, watch, computed } from "vue"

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
  priority: "medium",
  status: "ongoing", 
  dueDate: "",
  assignedTo: "",
  projectId: props.projectId?.toString() || "",
  invitedCollaborators: [] as string[]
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

  return !errors.title && !errors.dueDate
}

const projectCollaborators = ref<Array<{ id: string, fullname: string, role_id: number }>>([])

async function loadProjectCollaborators(projectId: string) {
  try {
    if (!projectId) {
      projectCollaborators.value = []
      form.invitedCollaborators = [] // Clear selected collaborators
      return
    }
    const res = await fetch(`/api/projects/${projectId}/collaborators`)
    const { collaborators } = await res.json()
    projectCollaborators.value = collaborators
    form.invitedCollaborators = [] // Clear selected collaborators when project changes
  } catch (err) {
    console.error("Failed to load project collaborators:", err)
  }
}

// Refresh collaborators when project changes
watch(() => form.projectId, (newId) => {
  loadProjectCollaborators(newId)
})


const projectsList = ref<Array<{ id: string, title: string }>>([])

async function loadProjects() {
  try {
    const res = await fetch(`/api/projects/collaborator/${props.user.id}`)
    const { projects } = await res.json()
    projectsList.value = projects
  } catch (err) {
    console.error("Failed to load projects:", err)
  }
}

onMounted(() => {
  loadProjects()
  // Load initial project collaborators if projectId is set
  if (form.projectId) {
    loadProjectCollaborators(form.projectId)
  }
})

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
    collaborators: form.invitedCollaborators   // <-- send to backend
  })

  // Reset form
  form.title = ""
  form.description = ""
  form.priority = "medium"
  form.status = "ongoing"
  form.dueDate = ""
  form.assignedTo = ""
  form.projectId = props.projectId?.toString() || ""
  form.invitedCollaborators = []
  projectCollaborators.value = []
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