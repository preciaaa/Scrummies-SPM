<template>
  <div class="card">
    <!-- Header -->
    <div class="card-header d-flex justify-content-between align-items-center">
      <h5 class="mb-0">{{ task?.id ? "Edit Task" : "New Task" }}</h5>
      <button type="button" class="btn-close" @click="close"></button>
    </div>

    <!-- Body -->
    <div class="card-body">
      <form @submit.prevent="save">
        <!-- Title -->
        <div class="mb-3">
          <label class="form-label">Title</label>
          <input
            v-model="form.title"
            type="text"
            class="form-control"
            :class="{ 'bg-light': !isOwner, 'is-invalid': titleError }"
            required
          />
        </div>
        <div v-if="titleError" class="text-danger small mt-1">
          {{ titleError }}
        </div>


        <!-- Description -->
        <div class="mb-3">
          <label class="form-label">Description</label>
          <textarea
            v-model="form.description"
            class="form-control"
            rows="3"
            placeholder="Enter task details"
          ></textarea>
        </div>

        <!-- Priority -->
        <div class="mb-3">
          <label class="form-label">Priority (1-10)</label>
          <select v-model="form.priority" class="form-select">
            <option value="1">1 - Lowest</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
            <option value="5">5 - Medium</option>
            <option value="6">6</option>
            <option value="7">7</option>
            <option value="8">8</option>
            <option value="9">9</option>
            <option value="10">10 - Highest</option>
          </select>
        </div>

        <!-- Deadline - Only editable by owner -->
        <div class="mb-3">
          <label class="form-label">
            Deadline
            <span v-if="!isOwner" class="text-muted small">(Owner only)</span>
          </label>
          <input
            v-model="form.deadline"
            data-test="deadline-input"
            type="date"
            class="form-control"
            :disabled="!isOwner"
            :class="{ 'bg-light': !isOwner, 'is-invalid': deadlineError }"
          />
          <div v-if="deadlineError" class="text-danger small mt-1">
            {{ deadlineError }}
          </div>
          <div v-if="!isOwner" class="text-muted small mt-1">
            <i class="bi bi-info-circle"></i> Only the task owner can change the deadline
          </div>
        </div>

        <!-- Status -->
        <div class="mb-3">
          <label class="form-label">Status</label>
          <select v-model="form.status" class="form-select" @change="onStatusChange">
            <option value="unassigned">Unassigned</option>
            <option value="ongoing">Ongoing</option>
            <option value="under review">Under Review</option>
            <option value="completed">Completed</option>
          </select>
          
          <!-- Warning when marking task as completed with subtasks -->
          <div v-if="showSubtaskWarning" class="alert alert-warning mt-2 py-2 small">
            <i class="bi bi-exclamation-triangle"></i>
            <strong>Note:</strong> Marking this task as completed will automatically complete all {{ subtaskCount }} subtask(s) under it.
          </div>
        </div>
          
        <!-- Collaborators - Only editable by owner -->
        <div v-if="(isSubtask && projectCollaborators.length > 0) || (!isSubtask && task?.project_id)" class="mb-3">
          <label class="form-label">
            Collaborators
            <span v-if="!isOwner" class="text-muted small">(Owner only)</span>
          </label>
          
          <div v-if="projectCollaborators.length > 0" class="border rounded p-3" style="max-height: 200px; overflow-y: auto;">
            <div 
              v-for="collab in projectCollaborators" 
              :key="collab.id"
              class="form-check"
            >
              <input
                class="form-check-input"
                data-test="checkbox"
                type="checkbox"
                :id="`collab-${collab.id}`"
                :value="collab.id"
                :checked="isCollaboratorSelected(collab.id)"
                @change="toggleCollaborator(collab.id)"
                :disabled="!isOwner || collab.id === currentUserId"
              />
              <label 
                class="form-check-label user-select-none" 
                :for="`collab-${collab.id}`"
                style="cursor: pointer;"
                @click.prevent="isOwner && collab.id !== currentUserId && toggleCollaborator(collab.id)"
              >
                {{ collab.fullname }} 
                <span class="text-muted small">({{ getRoleName(collab.role_id) }})</span>
                <span v-if="collab.id === currentUserId" class="badge bg-info ms-2">You</span>
              </label>
            </div>
          </div>
          <div v-else class="text-muted small">
            No project collaborators available
          </div>
            
          <div v-if="!isOwner" class="text-muted small mt-2">
            <i class="bi bi-info-circle"></i> Only the task owner can add or remove collaborators
          </div>
        </div>
        </form>
      </div>

      <!-- Footer -->
      <div class="card-footer d-flex justify-content-end">
        <button class="btn btn-secondary me-2" @click="close">Cancel</button>
        <button class="btn btn-primary" @click="save">Save</button>
      </div>
    </div>
</template>

<script setup lang="ts">
import { reactive, watch, ref, computed } from "vue"

interface Task {
  id: number | string
  title: string
  description?: string
  priority?: string
  deadline: string
  completed_datetime?: string
  owner: string | { id: string }
  status?: string
  project_id?: string | number
}

interface Collaborator {
  id: string
  fullname: string
  role_id: number
}

const props = defineProps<{
  task: Task | null
  currentUserId: string
  type?: 'task' | 'subtask'
  parentTaskId?: string | number
}>()

const emit = defineEmits<{
  (e: "close"): void
  (e: "save", task: Task): void
  (e: "statusChanged", task: Task): void
}>()

const form = reactive({
  title: "",
  description: "",
  priority: "5",
  deadline: "",
  status: "ongoing",
})

const originalStatus = ref("")
const currentCollaborators = ref<Collaborator[]>([])
const projectCollaborators = ref<Collaborator[]>([])
const selectedCollaboratorIds = ref<Set<string>>(new Set())
const collaboratorsToAdd = ref<string[]>([])
const collaboratorsToRemove = ref<string[]>([])
const subtaskCount = ref(0)
const showSubtaskWarning = ref(false)
const isSubtask = computed(() => props.type === 'subtask')
const deadlineError = ref<string | null>(null)
const titleError = ref<string | null>(null)

const isOwner = computed(() => {
  if (!props.task || !props.currentUserId) return false
  
  // if backend returns owner as object, compare by ID
  if (typeof props.task.owner === "object") {
    return props.task.owner.id === props.currentUserId
  }

  // otherwise it's a plain string or number - convert both to strings for comparison
  return String(props.task.owner) === String(props.currentUserId)
})

// Helper function to get role name
function getRoleName(roleId: number | undefined): string {
  const roles: { [key: number]: string } = {
    1: 'Director',
    2: 'Manager',
    3: 'Employee'
  }
  return roleId ? roles[roleId] || 'Unknown' : 'Unknown'
}

// Load task collaborators
async function loadTaskCollaborators(taskId: string | number) {
  try {
    const res = await fetch(`/api/tasks/${taskId}/collaborators`)
    
    if (!res.ok) {
      if (res.status === 404) {
        console.warn('Task collaborators endpoint not found (404). Skipping collaborator load.')
        currentCollaborators.value = []
        selectedCollaboratorIds.value.clear()
        return
      }
      throw new Error(`HTTP error! status: ${res.status}`)
    }
    
    const data = await res.json()
    const collaborators = data.collaborators || []
    currentCollaborators.value = collaborators
    
    // Initialize selected collaborator IDs
    selectedCollaboratorIds.value.clear()
    collaborators.forEach(c => {
      selectedCollaboratorIds.value.add(c.id)
    })
    
   
  } catch (err) {
    console.error('Failed to load task collaborators:', err)
    currentCollaborators.value = []
    selectedCollaboratorIds.value.clear()
  }
}

async function loadParentTaskCollaborators(parentTaskId: string | number) {
  try {

    const res = await fetch(`/api/tasks/${parentTaskId}/collaborators`)
    const data = await res.json()
    projectCollaborators.value = data.collaborators || []

  } catch (err) {
    console.error('❌ Failed to load parent task collaborators:', err)
    projectCollaborators.value = []
  }
}


// Load project collaborators
async function loadProjectCollaborators(projectId: string | number) {
  try {
    const res = await fetch(`/api/projects/${projectId}/collaborators`)
    
    if (!res.ok) {
      if (res.status === 404) {
        console.warn('Project collaborators endpoint not found (404). Skipping collaborator load.')
        projectCollaborators.value = []
        return
      }
      throw new Error(`HTTP error! status: ${res.status}`)
    }
    
    const data = await res.json()
    projectCollaborators.value = data.collaborators || []
 
  } catch (err) {
    console.error('Failed to load project collaborators:', err)
    projectCollaborators.value = []
  }
}

// Load subtasks count
async function loadSubtasksCount(taskId: string | number) {
  try {
    const res = await fetch(`/api/tasks/${taskId}/subtasks`)
    
    if (!res.ok) {
      if (res.status === 404) {
        console.warn('Subtasks endpoint not found (404). Skipping subtask load.')
        subtaskCount.value = 0
        return
      }
      throw new Error(`HTTP error! status: ${res.status}`)
    }
    
    const data = await res.json()
    const subtasks = data.subtasks || []
    subtaskCount.value = subtasks.length
 
  } catch (err) {
    console.error('Failed to load subtasks:', err)
    subtaskCount.value = 0
  }
}

// Handle status change to show/hide warning
function onStatusChange() {
  if (form.status === 'completed' && originalStatus.value !== 'completed' && subtaskCount.value > 0) {
    showSubtaskWarning.value = true
  } else {
    showSubtaskWarning.value = false
  }
}

// Check if a collaborator is selected
function isCollaboratorSelected(collaboratorId: string): boolean {
  return selectedCollaboratorIds.value.has(collaboratorId)
}

// Toggle collaborator selection
function toggleCollaborator(collaboratorId: string) {
  if (!isOwner.value || collaboratorId === props.currentUserId) return
  
  if (selectedCollaboratorIds.value.has(collaboratorId)) {
    // Remove from selection
    selectedCollaboratorIds.value.delete(collaboratorId)
    
    // Check if this was an original collaborator
    const wasOriginal = currentCollaborators.value.some(c => c.id === collaboratorId)
    if (wasOriginal && !collaboratorsToRemove.value.includes(collaboratorId)) {
      collaboratorsToRemove.value.push(collaboratorId)
    }
    
    // Remove from add list if it was there
    const addIndex = collaboratorsToAdd.value.indexOf(collaboratorId)
    if (addIndex > -1) {
      collaboratorsToAdd.value.splice(addIndex, 1)
    }
  } else {
    // Add to selection
    selectedCollaboratorIds.value.add(collaboratorId)
    
    // Check if this was an original collaborator
    const wasOriginal = currentCollaborators.value.some(c => c.id === collaboratorId)
    if (!wasOriginal && !collaboratorsToAdd.value.includes(collaboratorId)) {
      collaboratorsToAdd.value.push(collaboratorId)
    }
    
    // Remove from remove list if it was there
    const removeIndex = collaboratorsToRemove.value.indexOf(collaboratorId)
    if (removeIndex > -1) {
      collaboratorsToRemove.value.splice(removeIndex, 1)
    }
  }
}
function getChangedFields(): string[] {
  const changes: string[] = []

  if (!props.task) return changes

  if (form.title !== props.task.title) changes.push('title')
  if ((form.description || '') !== (props.task.description || '')) changes.push('description')
  if (form.priority !== (props.task.priority || '5')) changes.push('priority')
  if (form.deadline !== (props.task.deadline?.split('T')[0] || '')) changes.push('deadline')
  if (form.status !== (props.task.status || 'ongoing')) changes.push('status')

  return changes
}

// Sync props → form when editing existing task
watch(
  () => props.task,
  (t) => {
  
    if (t) {
      form.title = t.title
      form.description = t.description || ""
      form.priority = t.priority || "5"
      form.deadline = t.deadline ? t.deadline.split("T")[0] : ""
      
      // Handle status
      let taskStatus = "ongoing"
      if (t.status) {
        taskStatus = t.status
      } else if (t.completed_datetime) {
        taskStatus = "completed"
      }
      
      form.status = taskStatus
      originalStatus.value = taskStatus
      
      // Load collaborators if task has a project
      if (t.id) {
        loadTaskCollaborators(t.id)
        loadSubtasksCount(t.id)
      }
      
      if (isSubtask.value && props.parentTaskId) {
        loadParentTaskCollaborators(props.parentTaskId)
      } else if (t.project_id) {
        loadProjectCollaborators(t.project_id)
      }

      
      // Reset tracking arrays and warning
      collaboratorsToAdd.value = []
      collaboratorsToRemove.value = []
      showSubtaskWarning.value = false
    } else {
      form.title = ""
      form.description = ""
      form.priority = "5"
      form.deadline = ""
      form.status = "ongoing"
      originalStatus.value = "ongoing"
      currentCollaborators.value = []
      projectCollaborators.value = []
      selectedCollaboratorIds.value.clear()
      collaboratorsToAdd.value = []
      collaboratorsToRemove.value = []
      subtaskCount.value = 0
      showSubtaskWarning.value = false
    }
  },
  { immediate: true }
)

watch(() => form.deadline, (newDeadline) => {
  if (!newDeadline) {
    deadlineError.value = null
    return
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0) // ignore time

  const selectedDate = new Date(newDeadline)
  
  if (selectedDate < today) {
    deadlineError.value = "⚠️ Deadline cannot be in the past"
  } else {
    deadlineError.value = null
  }
})


watch(() => form.title, (newTitle) => {
  if (!newTitle || newTitle.trim() === "") {
    titleError.value = "⚠️ Title cannot be empty"
  } else {
    titleError.value = null
  }
})

function close() {
  emit("close")
}

async function save() {
  if (titleError.value || deadlineError.value) {
    alert("⚠️ Please fix the errors before saving.")
    return
  }

  if (!props.task?.id) {
    alert("❌ Error: No task ID provided")
    return
  }

  // Confirmation if completing task with subtasks
  if (form.status === 'completed' && originalStatus.value !== 'completed' && subtaskCount.value > 0) {
    const confirmed = confirm(
      `⚠️ This task has ${subtaskCount.value} subtask(s).\n\n` +
      `Marking it as completed will automatically complete all subtasks.\n\n` +
      `Do you want to continue?`
    )
    if (!confirmed) return
  }

  try {
    const updatedTask: Task = {
      ...props.task,
      title: form.title,
      description: form.description,
      priority: form.priority,
      deadline: form.deadline,
      status: form.status,
    }

    if (form.status === "completed" && originalStatus.value !== "completed") {
      updatedTask.completed_datetime = new Date().toISOString()
    } else if (form.status !== "completed" && originalStatus.value === "completed") {
      updatedTask.completed_datetime = undefined
    } else {
      updatedTask.completed_datetime = props.task.completed_datetime
    }

    const apiPayload = {
      title: form.title,
      description: form.description,
      priority: form.priority,
      deadline: isOwner.value && form.deadline ? new Date(form.deadline).toISOString() : (props.task.deadline || null),
      status: form.status,
      completed_datetime: updatedTask.completed_datetime,
      owner: props.task.owner
    }

    // Use correct endpoint based on task type
    const endpoint = isSubtask.value 
      ? `/api/tasks/subtask/${updatedTask.id}`
      : `/api/tasks/${updatedTask.id}`;

    // Add updatedBy as a query parameter instead of in the body to avoid database schema issues
    const urlWithUser = `${endpoint}?updatedBy=${encodeURIComponent(props.currentUserId)}`;

    const res = await fetch(urlWithUser, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(apiPayload),
    })

    if (!res.ok) {
      const errorText = await res.text()
      throw new Error(`Failed to update task: ${res.status} - ${errorText}`)
    }

    const response = await res.json()
    const savedTask = response.task || updatedTask

    // ✅ Update collaborators if owner and there are changes
    if (isOwner.value && (collaboratorsToAdd.value.length > 0 || collaboratorsToRemove.value.length > 0)) {
      try {
        await updateCollaborators(savedTask.id)
        console.log('✅ Collaborators updated successfully')
      } catch (collabError) {
        console.error('Failed to update collaborators:', collabError)
        alert('⚠️ Task updated but failed to update collaborators')
      }
    }

    // Send notifications for field changes
    const changedFields = getChangedFields()
    const finalCollaboratorIds = Array.from(selectedCollaboratorIds.value).map(String)
    let notifyIds: string[] = []
    if (!isOwner.value) {
      const ownerId = typeof props.task.owner === 'object' ? String(props.task.owner.id) : String(props.task.owner)
      notifyIds = Array.from(new Set([...finalCollaboratorIds, ownerId]))
    } else {
      notifyIds = finalCollaboratorIds
    }

    notifyIds = notifyIds.filter(id => id !== String(props.currentUserId))
    for (const field of changedFields) {
      let message = ''
      switch (field) {
        case 'title': message = `Task "${form.title}" title was updated.`; break
        case 'description': message = `Task "${form.title}" description was updated.`; break
        case 'priority': message = `Task "${form.title}" priority changed to ${form.priority}.`; break
        case 'deadline': message = `Task "${form.title}" deadline changed to ${form.deadline}.`; break
        case 'status': message = `Task "${form.title}" status changed to ${form.status}.`; break
      }

      for (const receivedBy of notifyIds) {
        try {
          await fetch('/api/notifications', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              notification: message,
              type: 'task update',
              received_by: receivedBy,
              read_status: false
            })
          })
        } catch (err) {
          console.error(`Failed to send notification to ${receivedBy}:`, err)
        }
      }
    }

    emit("save", savedTask)
    if ((form.status === "completed" || originalStatus.value === "completed") && form.status !== originalStatus.value) {
      emit("statusChanged", savedTask)
    }

    // Success message
    if (form.status === 'completed' && subtaskCount.value > 0) {
      alert(`✅ Task updated successfully!\n${subtaskCount.value} subtask(s) have been marked as completed.`)
    } else {
      alert("✅ Task updated successfully")
    }

    close()
  } catch (err) {
    console.error("Save error:", err)
    alert(`❌ Failed to update task: ${err instanceof Error ? err.message : String(err)}`)
  }
}

async function updateCollaborators(taskId: string | number) {
  try {
    console.log('🔄 Updating collaborators...', {
      toAdd: collaboratorsToAdd.value,
      toRemove: collaboratorsToRemove.value
    })

    // Remove collaborators
    for (const collaboratorId of collaboratorsToRemove.value) {
      const res = await fetch(`/api/tasks/${taskId}/collaborators/${collaboratorId}`, {
        method: 'DELETE'
      })
      if (!res.ok) {
        console.error(`Failed to remove collaborator ${collaboratorId}`)
      }
    }

    // Add collaborators with inviter ID
    if (collaboratorsToAdd.value.length > 0) {
      const res = await fetch(`/api/tasks/${taskId}/collaborators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          collaborators: collaboratorsToAdd.value,
          inviterId: props.currentUserId  // Pass current user as inviter
        })
      })

      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(`Failed to add collaborators: ${errorText}`)
      }
    }

    // Reset tracking arrays after successful update
    collaboratorsToAdd.value = []
    collaboratorsToRemove.value = []
    
  } catch (err) {
    console.error('Failed to update collaborators:', err)
    throw err
  }
}
</script>

<style scoped>
.user-select-none {
  user-select: none;
}
</style>