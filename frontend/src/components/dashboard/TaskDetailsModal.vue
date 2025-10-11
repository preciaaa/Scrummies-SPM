<template>
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered modal-lg">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Task Details</h5>
          <button type="button" class="btn-close" @click="$emit('close')"></button>
        </div>
        <div class="modal-body" v-if="task">
          <h6 class="mb-2">{{ task.title }}</h6>
          <p><strong>Description:</strong> {{ task.description || "No description provided." }}</p>
        
          <!-- Insert new fields below here -->
          <p><strong>Project:</strong> {{ task.project?.title || task.project?.name || "—" }}</p>
          <p><strong>Assigned To:</strong> {{ task.assignTo?.fullname || "Unassigned" }}</p>
          <p>
            <strong>Collaborators:</strong>
          <span v-for="collab in task.collaborators || []" :key="collab.id" class="badge bg-primary me-1">
            {{ collab.fullname || collab.name || "Unknown" }}
            <span
              v-if="canRemoveCollaborator(collab)"
              style="margin-left:4px; cursor:pointer;"
              @click="openRemoveCollaboratorModal(collab)"
            >
              ×
            </span>
          </span>
          </p>
        
          <p><strong>Due Date:</strong> {{ formatDate(task.deadline || task.dueDate) }}</p>
          <p><strong>Priority:</strong> 
            <span class="badge" :class="{
              'bg-danger': getPriorityLevel(task.priority) === 'high',
              'bg-warning text-dark': getPriorityLevel(task.priority) === 'medium',
              'bg-secondary': getPriorityLevel(task.priority) === 'low'
            }">{{ getPriorityLevel(task.priority) }}</span>
          </p>
          <p>
            <strong>Status:</strong>
            <span class="badge" :class="{
              'bg-success': task.status === 'completed',
              'bg-info': task.status === 'under review',
              'bg-warning text-dark': task.status === 'ongoing',
              'bg-secondary': task.status === 'unassigned'
            }">{{ task.status }}</span>
          </p>
          
          <hr>
          
          <!-- Subtasks Section -->
          <h6>Subtasks</h6>
          <div class="mb-3">
            <button 
              class="btn btn-sm btn-outline-primary mb-2" 
              @click="showSubtaskForm = !showSubtaskForm"
            >
              <span v-if="!showSubtaskForm">+ Add Subtask</span>
              <span v-else>Cancel</span>
            </button>
            
            <!-- Subtask Form -->
            <div v-if="showSubtaskForm" class="card mb-3">
              <div class="card-body">
                <div class="mb-2">
                  <label class="form-label small">Subtask Title<span class="text-danger">*</span></label>
                  <input v-model="subtaskForm.title" type="text" class="form-control form-control-sm" placeholder="Enter subtask title" />
                  <div v-if="subtaskErrors.title" class="text-danger small">{{ subtaskErrors.title }}</div>
                </div>

                <div class="mb-2">
                  <label class="form-label small">Description</label>
                  <textarea v-model="subtaskForm.description" class="form-control form-control-sm" rows="2" placeholder="Enter description..."></textarea>
                </div>

                <div class="row">
                  <div class="col-md-6 mb-2">
                    <label class="form-label small">Priority</label>
                    <select v-model="subtaskForm.priority" class="form-select form-select-sm">
                      <option v-for="n in 10" :key="n" :value="String(n)">{{ n }}</option>
                    </select>
                  </div>

                  <div class="col-md-6 mb-2">
                    <label class="form-label small">Due Date</label>
                    <input v-model="subtaskForm.dueDate" type="date" class="form-control form-control-sm" 
                      :max="task.deadline || ''" />
                    <div v-if="task.deadline" class="text-muted small mt-1">
                      <i class="bi bi-info-circle"></i> Parent deadline: {{ formatDate(task.deadline) }}
                    </div>
                    <div v-if="subtaskErrors.dueDate" class="text-danger small">{{ subtaskErrors.dueDate }}</div>
                  </div>
                </div>

                <!-- Assign To -->
                <div class="mb-2">
                  <label class="form-label small">Assign To</label>
                  <select
                    v-model="subtaskForm.assignedTo"
                    class="form-select form-select-sm"
                  >
                    <option :value="props.currentUser.id">Myself</option>

                    <!-- Director can assign to Managers & Employees -->
                    <option
                      v-if="props.currentUser.role_id === 1"
                      v-for="collab in (task.collaborators || []).filter(c => c.role_id === 2 || c.role_id === 3)"
                      :key="collab.id"
                      :value="collab.id"
                    >
                      {{ collab.fullname }}
                    </option>

                    <!-- Manager can assign to Employees -->
                    <option
                      v-if="props.currentUser.role_id === 2"
                      v-for="collab in (task.collaborators || []).filter(c => c.role_id === 3)"
                      :key="collab.id"
                      :value="collab.id"
                    >
                      {{ collab.fullname }} ({{ (collab.role_id) }})
                    </option>

                    <!-- Employee can only assign to themselves -->
                    <option v-if="props.currentUser.role_id === 3" disabled>
                      You can only assign to yourself
                    </option>
                  </select>
                </div>


                <!-- ✅ Invite Collaborators -->
                <div class="mb-3">
                  <label class="form-label small">Invite Collaborators</label>
                  <div v-if="task.collaborators && task.collaborators.length">
                    <div
                      v-for="collab in (task.collaborators || []).filter(c => c.id !== subtaskForm.assignedTo)"
                      :key="collab.id"
                      class="form-check"
                    >
                      <input
                        class="form-check-input"
                        type="checkbox"
                        :id="'subtask-collab-' + collab.id"
                        :value="collab.id"
                        v-model="subtaskForm.invitedCollaborators"
                      />
                      <label class="form-check-label small" :for="'subtask-collab-' + collab.id">
                        {{ collab.fullname }}
                        <span v-if="task.assignTo && task.assignTo.id === collab.id">(Owner)</span>
                      </label>
                    </div>
                  </div>
                  <div v-else class="text-muted small">No collaborators available to invite.</div>
                </div>

                <!-- Status -->
                <div class="mb-2">
                  <label class="form-label small">Status</label>

                  <!-- Employee: no select mounted at all -->
                  <input
                    v-if="props.currentUser.role_id === 3"
                    type="text"
                    class="form-control form-control-sm"
                    :value="subtaskForm.status"
                    disabled
                  />

                  <!-- Manager/Director: select with both options -->
                  <select
                    v-else
                    v-model="subtaskForm.status"
                    class="form-select form-select-sm"
                  >
                    <option value="ongoing">Ongoing</option>
                    <option
                      v-if="!subtaskForm.assignedTo || subtaskForm.assignedTo === props.currentUser.id"
                      value="unassigned"
                    >
                      Unassigned
                    </option>
                  </select>
                </div>

                <button 
                  class="btn btn-sm btn-primary w-100" 
                  @click="addSubtask"
                  :disabled="!subtaskForm.title.trim()"
                >
                  Create Subtask
                </button>
              </div>
            </div>

          <!-- Subtasks List -->
          <div v-if="subtasks.length > 0" class="list-group">
            <div 
              v-for="subtask in subtasks" 
              :key="subtask.id" 
              class="list-group-item py-2 px-3" 
              style="border-radius: 8px; margin-bottom:8px;"
            >
              <div class="d-flex justify-content-between align-items-start">
                <div class="flex-grow-1">
                  <div class="fw-semibold" style="font-size: 1rem;">{{ subtask.title }}</div>
                  <div class="mb-1 small text-muted" style="max-width:340px; word-break:break-word;">
                    {{ subtask.description || "No description" }}
                  </div>
                  <div style="display: flex; align-items: center; flex-wrap: wrap;">
                    <span 
                      class="badge me-2" 
                      :class="{
                        'bg-success': subtask.status === 'completed',
                        'bg-info': subtask.status === 'under review',
                        'bg-warning text-dark': subtask.status === 'ongoing',
                        'bg-secondary': subtask.status === 'unassigned'
                      }"
                    >
                      {{ subtask.status }}
                    </span>
                    <span 
                      class="badge me-2" 
                      :class="{
                        'bg-danger': getPriorityLevel(subtask.priority) === 'high',
                        'bg-warning text-dark': getPriorityLevel(subtask.priority) === 'medium',
                        'bg-secondary': getPriorityLevel(subtask.priority) === 'low'
                      }"
                    >
                      Priority: {{ subtask.priority }}
                    </span>
                    <span class="text-muted small">Due: {{ formatDate(subtask.deadline) }}</span>
                  </div>
          
                  <!-- Collaborators (if any) -->
                  <div class="mt-2" v-if="subtask.collaborators && subtask.collaborators.length">
                    <span 
                      v-for="subCollab in subtask.collaborators" 
                      :key="subCollab.id" 
                      class="badge bg-secondary me-1"
                    >
                      {{ subCollab.fullname || subCollab.name || "Unknown" }}
                      <span
                        v-if="currentUserCanRemoveSubtaskCollaborator(subtask, subCollab)"
                        style="margin-left:4px; cursor:pointer;"
                        @click="openRemoveSubtaskCollaboratorModal(subtask, subCollab)"
                      >
                        ×
                      </span>
                    </span>
                  </div>           
                </div> 
              </div> 
            </div>
          </div>
            
          <div v-else class="text-muted small">No subtasks added yet.</div>
          <!-- Remove Subtask Modal -->  
          <div v-if="showRemoveSubtaskModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
            <div class="modal-dialog modal-dialog-centered">
              <div class="modal-content">
                <div class="modal-header">
                  <h5 class="modal-title">Remove Collaborator from Subtask</h5>
                  <button type="button" class="btn-close" @click="closeRemoveSubtaskCollaboratorModal"></button>
                </div>
                <div class="modal-body">
                  Remove <strong>{{ selectedSubtaskCollaborator?.fullname }}</strong> from subtask: <strong>{{ selectedSubtask?.title }}</strong>?
                  <div class="alert alert-warning mt-2">Warning: This action cannot be undone.</div>
                </div>
                <div class="modal-footer">
                  <button class="btn btn-secondary" @click="closeRemoveSubtaskCollaboratorModal">Cancel</button>
                  <button class="btn btn-danger" @click="removeSubtaskCollaborator">Remove Collaborator</button>
                </div>
              </div>
            </div>
          </div>
        <hr>
          <h6>Activity History</h6>
          <div v-if="task.auditLog?.length">
            <div v-for="entry in task.auditLog" :key="entry.id" class="mb-2 p-2 border-bottom">
              <strong>{{ entry.userName }}</strong> <span class="text-muted">{{ entry.description }}</span><br>
              <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
            </div>
          </div>
          <div v-else class="text-muted">No activity history available.</div>
        </div>
        <div class="modal-body" v-else>
          <p class="text-center">Loading task details...</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="$emit('close')">Close</button>
        </div>
      </div>
    </div>
  </div>

  <div v-if="showRemoveModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Remove Collaborator</h5>
          <button type="button" class="btn-close" @click="closeRemoveCollaboratorModal"></button>
        </div>
        <div class="modal-body">
          Are you sure you want to remove <strong>{{ selectedCollaborator?.fullname }}</strong> from this task?<br>
          <div class="alert alert-warning mt-2">Warning: This action cannot be undone.</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeRemoveCollaboratorModal">Cancel</button>
          <button class="btn btn-danger" @click="removeCollaborator">Remove Collaborator</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch, toRef } from 'vue'
import axios from 'axios'

const props = defineProps<{ 
  taskId: number | null,
  currentUser: { id: string, fullname: string , role_id: number }
}>()
const emit = defineEmits(['close', 'collaboratorRemoved'])

const task = ref<any | null>(null)
const subtasks = ref<any[]>([])
const showRemoveModal = ref(false)
const selectedCollaborator = ref<any | null>(null)
const showSubtaskForm = ref(false)
const showRemoveSubtaskModal = ref(false)
const selectedSubtask = ref<any | null>(null)
const selectedSubtaskCollaborator = ref<any | null>(null)


const subtaskForm = reactive({
  title: "",
  description: "",
  priority: "5",
  status: "ongoing",
  dueDate: "",
  assignedTo: "",
  invitedCollaborators: [] as string[]
})
watch(
  () => props.currentUser.role_id,
  (newRole) => {
    // Always default to ongoing; role only affects which options are visible
    subtaskForm.status = "ongoing"
  },
  { immediate: true }
)
watch(
  () => subtaskForm.assignedTo,
  (newAssignedTo) => {
    // If not assigned to current user, force status = 'ongoing'
    if (newAssignedTo && newAssignedTo !== props.currentUser.id) {
      subtaskForm.status = 'ongoing';
    }
  }
);
const subtaskErrors = reactive({
  title: "",
  dueDate: ""
})

onMounted(async () => {
  console.log('TaskDetailsModal mounted with taskId:', props.taskId)
  if (!props.taskId) return
  
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${props.taskId}`)
    console.log('Task data received:', res.data.task)
    task.value = res.data.task
    
    // Load subtasks
    await loadSubtasks()
  } catch (err) {
    console.error('Error fetching task details:', err)
  }
})

async function loadSubtasks() {
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${props.taskId}/subtasks`)
    subtasks.value = res.data.subtasks || []
    console.log('Loaded subtasks:', subtasks.value)
  } catch (err) {
    console.error('Error loading subtasks:', err)
  }
}

function validateSubtask(): boolean {
  subtaskErrors.title = subtaskForm.title.trim() ? "" : "Subtask title is required."

  if (subtaskForm.dueDate) {
    const chosen = new Date(subtaskForm.dueDate)
    const parentDeadline = task.value.deadline ? new Date(task.value.deadline) : null
    
    if (isNaN(chosen.getTime())) {
      subtaskErrors.dueDate = "Invalid date format."
    } else if (chosen <= new Date()) {
      subtaskErrors.dueDate = "Deadline must be a future date."
    } else if (parentDeadline && chosen > parentDeadline) {
      subtaskErrors.dueDate = `Deadline must be before parent task deadline (${formatDate(task.value.deadline)})`
    } else {
      subtaskErrors.dueDate = ""
    }
  } else {
    subtaskErrors.dueDate = ""
  }

  return !subtaskErrors.title && !subtaskErrors.dueDate
}

async function addSubtask() {
  if (!validateSubtask()) return

  // Employees: enforce self + ongoing
  if (props.currentUser.role_id === 3) {
    subtaskForm.assignedTo = props.currentUser.id
    subtaskForm.status = 'ongoing'
  }

  // If there is an assignee, status cannot be unassigned
  if (subtaskForm.assignedTo && subtaskForm.status === 'unassigned') {
    subtaskForm.status = 'ongoing'
  }

  const subtaskData = {
    title: subtaskForm.title.trim(),
    description: subtaskForm.description.trim() || null,
    priority: parseInt(subtaskForm.priority),
    status: subtaskForm.status,
    deadline: subtaskForm.dueDate || null,
    parent_task_id: props.taskId,
    project_id: task.value.project_id || null,
    createdBy: props.currentUser.id,
    owner: subtaskForm.assignedTo || props.currentUser.id,
    collaborators: subtaskForm.invitedCollaborators
  };

  try {
    const res = await axios.post("http://localhost:5000/api/tasks", subtaskData);
    console.log("Subtask created successfully:", res.data);
    await loadSubtasks();

    Object.assign(subtaskForm, {
      title: "",
      description: "",
      priority: "5",
      status: "unassigned",
      dueDate: "",
      assignedTo: "",
      invitedCollaborators: []
    });
    showSubtaskForm.value = false;
  } catch (err) {
    console.error("Error creating subtask:", err);
    alert("Failed to create subtask.");
  }
}
async function deleteSubtask(subtaskId: number) {
  if (!confirm('Are you sure you want to delete this subtask?')) return

  try {
    await axios.delete(`http://localhost:5000/api/tasks/${subtaskId}`)
    await loadSubtasks()
  } catch (err) {
    console.error('Error deleting subtask:', err)
  }
}
// Check if current user can remove a collaborator (task-level)
function canRemoveCollaborator(collab) {
  if (!task.value) return false
  const isAssignee = task.value.assignTo && task.value.assignTo.fullname === props.currentUser.fullname
  const isCreator = props.currentUser.id === task.value.createdBy
  return (isAssignee || isCreator) && collab.id !== props.currentUser.id
}

// Check if current user can remove a collaborator (subtask-level)
function canRemoveSubtaskCollaborator(subtask: any, collab: any): boolean {
  if (!task.value || !subtask) return false
  const isAssignee = task.value.assignTo && task.value.assignTo.fullname === props.currentUser.fullname
  const isCreator = props.currentUser.id === task.value.createdBy
  return (isAssignee || isCreator) && collab.id !== props.currentUser.id
}

// Open modal to confirm removal of collaborator from subtask
function openSubtaskCollaboratorRemoval(subtask: any, collab: any) {
  selectedSubtask.value = subtask
  selectedSubtaskCollaborator.value = collab
  showRemoveSubtaskModal.value = true
}

// Close modal for subtask collaborator removal
function closeSubtaskCollaboratorRemoval() {
  selectedSubtask.value = null
  selectedSubtaskCollaborator.value = null
  showRemoveSubtaskModal.value = false
}

// Remove collaborator from subtask via API and update state
async function removeSubtaskCollaborator() {
  try {
    await axios.delete(`http://localhost:5000/api/tasks/${selectedSubtask.value.id}/collaborators/${selectedSubtaskCollaborator.value.id}`)
    selectedSubtask.value.collaborators = selectedSubtask.value.collaborators.filter(
      (c: any) => c.id !== selectedSubtaskCollaborator.value.id
    )
    closeSubtaskCollaboratorRemoval()
  } catch (err) {
    console.error('Error removing collaborator from subtask:', err)
  }
}

// Open modal to confirm removal of collaborator from parent task
function openTaskCollaboratorRemoval(collab: any) {
  selectedCollaborator.value = collab
  showRemoveModal.value = true
}

// Close modal for task collaborator removal
function closeTaskCollaboratorRemoval() {
  selectedCollaborator.value = null
  showRemoveModal.value = false
}

// Remove collaborator from parent task via API and update state
async function removeTaskCollaborator() {
  try {
    await axios.delete(`http://localhost:5000/api/tasks/${task.value.id}/collaborators/${selectedCollaborator.value.id}`)
    task.value.collaborators = task.value.collaborators.filter(
      (c: any) => c.id !== selectedCollaborator.value.id
    )
    emit('collaboratorRemoved', selectedCollaborator.value.id)
    closeTaskCollaboratorRemoval()
  } catch (err) {
    console.error('Error removing collaborator:', err)
  }
}
function getPriorityLevel(priority: string | number | undefined): string {
  if (!priority) return 'low'
  if (typeof priority === 'string') return priority
  const num = parseInt(priority.toString())
  if (num > 7) return 'high'
  if (num > 4) return 'medium'
  return 'low'
}

function formatDate(d: string | null | undefined) {
  if (!d) return '—'
  const date = new Date(d)
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

</script>

<style scoped>
.modal-lg {
  max-width: 700px;
}

.list-group-item {
  transition: background-color 0.2s;
}

.list-group-item:hover {
  background-color: #f8f9fa;
}
</style>
