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
          <option value="">No Project</option>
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
        <select 
          v-model="form.status" 
          class="form-select"
          :disabled="props.user.role_id === 3"
          :class="{ 'bg-light': props.user.role_id === 3 }"
        >
          <option value="unassigned">Unassigned</option>
          <option value="ongoing">Ongoing</option>
        </select>
        <div v-if="props.user.role_id === 3" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Employees can only create tasks with 'Ongoing' status
        </div>
      </div>
      
      <!-- Assign To - Conditionally disabled based on role_id -->
      <div class="mb-3">
        <label class="form-label">
          Assign To
          <span v-if="isAssignmentDisabled" class="text-muted small">(Not available for your role)</span>
          <span v-else-if="assignableUsers.length === 0" class="text-muted small">(No subordinates available)</span>
        </label>
        <select 
          v-model="form.assignedTo" 
          class="form-select" 
          data-test="assign-dropdown"
          :disabled="isAssignmentDisabled || assignableUsers.length === 0"
          :class="{ 'bg-light': isAssignmentDisabled }"
        >
          <option value="">Unassigned</option>

       

          <option v-for="c in assignableUsers" :key="c.id" :value="c.id">
            {{ c.fullname }}
            <span v-if="props.user.role_id === 1">({{ getRoleName(c.role_id) }})</span>
          </option>
        </select>
        <div v-if="isAssignmentDisabled" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Employees can only assign tasks to themselves
        </div>
        <div v-else-if="props.user.role_id === 2" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Managers can assign to themselves or employees in their department
        </div>
        <div v-else-if="props.user.role_id === 1 && !form.projectId" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Directors can assign to themselves, managers, or employees in their department
        </div>
        <div v-else-if="props.user.role_id === 1 && form.projectId" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Directors can assign to themselves, managers, or employees in the project
        </div>
      </div>
      
      <!-- Invite Collaborators -->
      <div class="mb-3">
        <label class="form-label">Invite Collaborators</label>
        <div v-if="allCollaboratorsWithUser.length > 0">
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
              :disabled="c.id === props.user.id && form.assignedTo === props.user.id || c.id === form.assignedTo"
            />
            <label class="form-check-label" :for="'collab-' + c.id">
              {{ c.fullname }} ({{ getRoleName(c.role_id) }})
              <span v-if="c.id === props.user.id"> - You</span>
            </label>
          </div>
        </div>
        <div v-else class="text-muted small">
          <i class="bi bi-info-circle"></i> No collaborators available
        </div>
        <div v-if="!form.projectId && [1, 2, 3].includes(props.user.role_id)" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Showing all department members
        </div>
        <div v-else-if="form.projectId" class="text-muted small mt-1">
          <i class="bi bi-info-circle"></i> Showing project members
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

interface TaskFormProps {
  collaborators: Array<{ id: string, fullname: string, role_id?: number }>
  user: { 
    id: string
    role_id: number 
    fullname: string
  }
  projects: Array<{ 
    id: string
    name: string 
  }>
  projectId: number | null
}

const userId = localStorage.getItem('userId')
const props = defineProps<TaskFormProps>()

const isAssignmentDisabled = computed(() => {
  return props.user.role_id === 3
})

const assignableUsers = computed(() => {
  const userRole = props.user.role_id;
  const selfUser = {
    id: String(props.user.id), // normalize as string
    fullname: props.user.fullname,
    role_id: props.user.role_id
  };

  const normalize = (arr) =>
    arr.map(u => ({
      ...u,
      id: String(u.id), // normalize ID type to string
    }));

  const uniqueById = (arr) => {
    const seen = new Set();
    return arr.filter(u => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
  };

  const ensureSelfIncluded = (users, selfUser) => {
    const exists = users.some(u => String(u.id) === String(selfUser.id));
    return exists ? users : [selfUser, ...users];
  };

  // Case 1: No project selected — based on department
  if (!form.projectId && [1, 2].includes(userRole)) {
    const deptUsers = normalize(departmentMembers.value);

    if (userRole === 1) {
      const users = deptUsers.filter(m => [1, 2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }

    if (userRole === 2) {
      const users = deptUsers.filter(m => [2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }
  }

  // Case 2: Project selected — restrict to same dept + project
  if (form.projectId) {
    const projectUsers = normalize(projectCollaborators.value);
    const projectUserIds = new Set(projectUsers.map(u => u.id));
    const deptUsers = normalize(departmentMembers.value);

    const departmentAndProjectUsers = deptUsers.filter(m =>
      projectUserIds.has(m.id)
    );

    if (userRole === 1) {
      const users = departmentAndProjectUsers.filter(m => [1, 2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }

    if (userRole === 2) {
      const users = departmentAndProjectUsers.filter(m => [2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }

    if (userRole === 3) {
      return [selfUser];
    }
  }

  // Fallback
  return [selfUser];
});

// Initialize form with empty projectId by default (No Project)
const form = reactive({
  title: "",
  description: "",
  priority: "5",
  status: props.user.role_id === 3 ? "ongoing" : "ongoing",  // Force ongoing for employees
  dueDate: "",
  assignedTo: props.user.role_id === 3 ? props.user.id : "",  // Auto-assign to employee themselves
  projectId: "", 
  invitedCollaborators: [] as string[],
  isRecurringTask: false,
  setInterval: 7   
})

// Two-way sync between status and assignedTo
watch(
  () => form.assignedTo,
  (newAssignedTo, oldAssignedTo) => {
    if (newAssignedTo && form.status === 'unassigned') {
      form.status = 'ongoing'
    }
    if (!newAssignedTo && form.status !== 'unassigned') {
      form.status = 'unassigned'
    }

    // ✅ Automatically invite assigned person as collaborator
    if (newAssignedTo && !form.invitedCollaborators.includes(newAssignedTo)) {
      form.invitedCollaborators.push(newAssignedTo)
    }

    // Optionally, remove old assigned person if they were previously invited
    if (oldAssignedTo && oldAssignedTo !== newAssignedTo) {
      const idx = form.invitedCollaborators.indexOf(oldAssignedTo)
      if (idx !== -1) {
        form.invitedCollaborators.splice(idx, 1)
      }
    }
  }
)

watch(
  () => form.status,
  (newStatus) => {
    if (newStatus === 'unassigned' && form.assignedTo) {
      form.assignedTo = ""
    }
    if (newStatus === 'ongoing' && !form.assignedTo && !isAssignmentDisabled.value) {
      form.assignedTo = props.user.id
    }
  }
)

watch(() => props.projectId, (newId) => {
  if (newId && !form.title) {
    form.projectId = newId.toString()
  }
})

watch(() => props.user.role_id, (newRoleId) => {
  if (newRoleId === 3) {
    // Force employee to assign to themselves and set status to ongoing
    form.assignedTo = props.user.id
    form.status = "ongoing"
  }
})

onMounted(() => {
  console.log('TaskForm mounted with props:', {
    projectId: props.projectId,
    collaboratorsCount: props.collaborators?.length,
    user: props.user,
    projectsCount: props.projects?.length,
    isAssignmentDisabled: isAssignmentDisabled.value
  })
  
  // If user is an employee, force assign to themselves and set status to ongoing
  if (props.user.role_id === 3) {
    form.assignedTo = props.user.id
    form.status = "ongoing"
  }
})

const emit = defineEmits(['add-task'])

const errors = reactive({
  title: "",
  dueDate: ""
})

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
const departmentMembers = ref<Array<{ id: string, fullname: string, role_id: number }>>([])

const allCollaboratorsWithUser = computed(() => {
  // If no project selected, show ALL department members (no filtering by rank)
  const existing = form.projectId ? projectCollaborators.value : departmentMembers.value

  // Directors (1) and Managers (2) can see themselves and everyone
  if (props.user.role_id === 1 || props.user.role_id === 2) {
    const user = { id: props.user.id, fullname: props.user.fullname, role_id: props.user.role_id }
    const exists = existing.some(c => c.id === user.id)
    return exists ? existing : [user, ...existing]
  }

  // Employees (3) can see everyone except themselves when no project
  // When project is selected, they can see project members except themselves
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
      form.invitedCollaborators = []
      return
    }
    
    // Fetch project collaborators (now includes owner from backend)
    const res = await fetch(`/api/projects/${projectId}/collaborators`)
    const { collaborators } = await res.json()
    
    projectCollaborators.value = collaborators.map(c => ({
      id: c.id,
      fullname: c.fullname || c.name || c.email || "Unknown User",
      role_id: c.role_id || c.roleId || mapRoleStringToId(c.role)
    }))
    
    form.invitedCollaborators = []
    
    console.log('✅ Loaded project collaborators (including owner):', projectCollaborators.value)
  } catch (err) {
    console.error("Failed to load project collaborators:", err)
    projectCollaborators.value = []
  }
}

async function loadDepartmentMembers() {
  try {
    const res = await fetch(`/api/tasks/user/${props.user.id}/department`)
    
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}))
      console.error("Failed to fetch department members:", errorData)
      return
    }
    
    const data = await res.json()
    const users = data.users || []
    
    departmentMembers.value = users.map(u => ({
      id: u.id,
      fullname: u.fullname || u.name || u.email || "Unknown User",
      role_id: u.role_id || mapRoleStringToId(u.role)
    }))
    
    console.log('✅ Loaded department members:', departmentMembers.value)
  } catch (err) {
    console.error("Failed to load department members:", err)
    departmentMembers.value = []
  }
}

// Refresh collaborators when project changes
watch(() => form.projectId, (newId) => {
  if (newId) {
    loadProjectCollaborators(newId)
  } else {
    // Clear project collaborators and show department members
    projectCollaborators.value = []
    form.invitedCollaborators = []
  }
})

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
  loadDepartmentMembers()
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
    collaborators: form.invitedCollaborators,
    isRecurringTask: form.isRecurringTask,
    setInterval: form.isRecurringTask ? form.setInterval : null 
  })

  // Reset form
  form.title = ""
  form.description = ""
  form.priority = "5"
  form.status = props.user.role_id === 3 ? "ongoing" : "ongoing"
  form.dueDate = ""
  form.assignedTo = props.user.role_id === 3 ? props.user.id : ""
  form.projectId = ""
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