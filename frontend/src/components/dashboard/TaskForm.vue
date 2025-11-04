<template>
  <div class="card h-100">
    <div class="card-header">
      <h6 class="mb-0">Create New Task</h6>
    </div>
    <div class="card-body">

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
    department_id: number
  }
  projects: Array<{ 
    id: string
    name: string 
  }>
  projectId: number | null
  // The full list of staff is now passed from the parent
  allProfiles: Array<{ id: string, fullname: string, role_id: number, department_id: number }>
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

  const normalize = (arr: any[]) =>
    arr.map(u => ({
      ...u,
      id: String(u.id), // normalize ID type to string
    }));

  const uniqueById = (arr: any[]) => {
    const seen = new Set();
    return arr.filter(u => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
  };

  const ensureSelfIncluded = (users: any[], selfUser: any) => {
    const exists = users.some(u => String(u.id) === String(selfUser.id));
    return exists ? users : [selfUser, ...users];
  };

  // Case 1: No project selected — based on department/all staff
  if (!form.projectId && [1, 2].includes(userRole)) {
    // Use currentSourceMembers (which filters allProfiles by department or takes all)
    const sourceUsers = normalize(currentSourceMembers.value); 
    
    if (userRole === 1) { // Director 
      const users = sourceUsers.filter(m => [1, 2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }

    if (userRole === 2) { // Manager 
      const users = sourceUsers.filter(m => [2, 3].includes(m.role_id));
      return uniqueById(ensureSelfIncluded(users, selfUser));
    }
  }

  // Case 2: Project selected — restrict to same dept + project
  if (form.projectId) {
    const projectUsers = normalize(projectCollaborators.value);
    const projectUserIds = new Set(projectUsers.map(u => u.id));
    
    // 🔑 FIX: Get Department/All Staff from currentSourceMembers (which uses allProfiles)
    const sourceUsers = normalize(currentSourceMembers.value);

    // Filter the source list to only include members also found in the project collaborator list
    const departmentAndProjectUsers = sourceUsers.filter(m =>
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

// Initialize form
const form = reactive({
  title: "",
  description: "",
  priority: "5",
  status: props.user.role_id === 3 ? "ongoing" : "ongoing",
  dueDate: "",
  assignedTo: props.user.role_id === 3 ? props.user.id : "",
  projectId: "", 
  invitedCollaborators: [] as string[],
  isRecurringTask: false,
  setInterval: 7   
})

watch(() => form.assignedTo, (newVal, oldVal) => {
  // Ensure assigned user is NOT a collaborator
  if (newVal) {
    form.invitedCollaborators = form.invitedCollaborators.filter(id => id !== newVal)
  }

  // Remove the old assignee from collaborators too (in case they were added manually)
  if (oldVal && newVal !== oldVal) {
    form.invitedCollaborators = form.invitedCollaborators.filter(id => id !== oldVal)
  }

  // If a task was unassigned and now has an assignee, make it ongoing
  if (newVal && form.status === 'unassigned') {
    form.status = 'ongoing'
  }
})


watch(() => form.status, (newStatus) => {
  if (newStatus === 'ongoing' && !form.assignedTo && props.user.role_id !== 3) {
    form.assignedTo = props.user.id
  }
})

watch(() => props.user.role_id, (newRole) => {
  if (newRole === 3) {
    form.assignedTo = props.user.id
    form.status = 'ongoing'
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
    3: 'Employee'
  }
  return roleId ? roles[roleId] || 'Unknown' : 'Unknown'
}

function validate(): boolean {
  errors.title = form.title.trim() ? "" : "Task title is required."
  // ... rest of validate logic (unchanged)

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

// 🔑 Cleaned up Refs
const projectCollaborators = ref<Array<{ id: string, fullname: string, role_id: number }>>([])

// 🔑 Correctly uses the passed-in props
const currentSourceMembers = computed(() => {
  if (props.user.department_id === 0) {
    return props.allProfiles; // MD sees everyone (passed in)
  }
  // Others see department members (filtered from the passed-in list)
  return props.allProfiles.filter(p => p.department_id === props.user.department_id)
})

const allCollaboratorsWithUser = computed(() => {
  const existing = form.projectId ? projectCollaborators.value : currentSourceMembers.value 

  // ... rest of allCollaboratorsWithUser logic (unchanged)
  if (props.user.role_id === 1 || props.user.role_id === 2) {
    const user = { id: props.user.id, fullname: props.user.fullname, role_id: props.user.role_id }
    const exists = existing.some(c => c.id === user.id)
    return exists ? existing : [user, ...existing]
  }

  return existing.filter(c => c.id !== props.user.id)
})

function mapRoleStringToId(role: string | undefined): number | undefined {
  // ... (unchanged)
  if (!role) return undefined
  const normalized = role.toLowerCase()
  if (normalized.includes("director")) return 1
  if (normalized.includes("manager")) return 2
  if (normalized.includes("employee")) return 3
  return undefined
}

// 🛑 REMOVED: loadAllEmployees and loadDepartmentMembers functions

async function loadProjectCollaborators(projectId: string) {
  // ... (unchanged)
  try {
    if (!projectId) {
      projectCollaborators.value = []
      form.invitedCollaborators = []
      return
    }
    
    // Fetch project collaborators (now includes owner from backend)
    const res = await fetch(`/api/projects/${projectId}/collaborators`)
    const { collaborators } = await res.json()
    
    projectCollaborators.value = collaborators.map((c: any) => ({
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

// Refresh collaborators when project changes
watch(() => form.projectId, (newId) => {
  if (newId) {
    loadProjectCollaborators(newId)
  } else {
    projectCollaborators.value = []
    form.invitedCollaborators = []
  }
})

const projects = ref<Array<{ id: string, title: string }>>([])

async function loadProjects() {
  // ... (unchanged)
  try {
    const res = await fetch(`/api/projects/collaborator/${props.user.id}`)
    const { projects: fetched } = await res.json()
    projects.value = fetched.map((p: any) => ({ id: p.id, title: p.name || p.title }))
  } catch (err) {
    console.error("Failed to load projects:", err)
  }
}

onMounted(async () => {
  // ... initial console log (unchanged)
  
  // 1. Initial form state for employees
  if (props.user.role_id === 3) {
    form.assignedTo = props.user.id
    form.status = "ongoing"
  }
  
  // 2. Load projects
  await loadProjects()
  
  // 3. Load project collaborators if a project is pre-selected
  if (form.projectId) {
    await loadProjectCollaborators(form.projectId)
  }
  
  // 🛑 REMOVED: Duplicated form state logic
  console.log('TaskForm finished mounting data loads.')
})

function submit() {
  // ... submit logic (unchanged)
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