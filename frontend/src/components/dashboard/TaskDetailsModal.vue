like this?

<template>
  <!-- Main Task Details Modal -->
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered modal-lg">
      <div class="modal-content">

        <!-- Header -->
        <div class="modal-header">
          <h5 class="modal-title">{{ task?.parent_task_id ? 'Subtask Details' : 'Task Details' }}</h5>
          <button type="button" class="btn-close" @click="$emit('close')"></button>
        </div>

        <!-- Body -->
        <div class="modal-body">
          <template v-if="currentView === 'task' && task">
            <h6 class="mb-2">{{ task.title }}</h6>
            <p><strong>Description:</strong> {{ task.description || "No description provided." }}</p>
            <p><strong>Project:</strong> {{ task.project?.title || task.project?.name || "—" }}</p>
            <p><strong>Assigned To:</strong> {{ task.assignTo?.fullname || "Unassigned" }}</p>
            <p>
              <strong>Collaborators:</strong>
              <span v-for="collab in task.collaborators || []" :key="collab.id" class="badge bg-primary me-1">
                {{ collab.fullname || collab.name || "Unknown" }}
                <span v-if="canRemoveCollaborator(collab)"
                  style="cursor:pointer; margin-left:4px;"
                  @click="openTaskCollaboratorRemoval(collab)"
                >×</span>
              </span>
            </p>
            <p><strong>Due Date:</strong> {{ formatDate(task.deadline || task.dueDate) }}</p>
            <p><strong>Priority:</strong> {{ task.priority }}
              <span class="badge ms-1" :class="{
                'bg-danger': getPriorityLevel(task.priority) === 'high',
                'bg-warning text-dark': getPriorityLevel(task.priority) === 'medium',
                'bg-secondary': getPriorityLevel(task.priority) === 'low'
              }">{{ getPriorityLevel(task.priority) }}</span>
            </p>
            <p><strong>Status:</strong>
              <span class="badge" :class="{
                'bg-success': task.status === 'completed',
                'bg-info': task.status === 'under review',
                'bg-warning text-dark': task.status === 'ongoing',
                'bg-secondary': task.status === 'unassigned'
              }">{{ task.status }}</span>
            </p>
            <hr />

            <!-- Subtasks Section -->
            <div v-if="!task.parent_task_id">
              <h6>Subtasks</h6>
              <div class="mb-3">
                <button 
                  class="btn btn-sm btn-outline-primary mb-2" 
                  @click="showSubtaskForm = !showSubtaskForm">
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
                        <input v-model="subtaskForm.dueDate" type="date" class="form-control form-control-sm" :max="task.deadline || ''" />
                        <div v-if="task.deadline" class="text-muted small mt-1">
                          <i class="bi bi-info-circle"></i> Parent deadline: {{ formatDate(task.deadline) }}
                        </div>
                        <div v-if="subtaskErrors.dueDate" class="text-danger small">{{ subtaskErrors.dueDate }}</div>
                      </div>
                    </div>
                    <div class="mb-2">
                      <label class="form-label small">Assign To</label>
                      <select v-model="subtaskForm.assignedTo" class="form-select form-select-sm">
                        <option :value="props.currentUser.id">Myself</option>
                        <option v-if="props.currentUser.role_id === 1" v-for="collab in (task.collaborators || []).filter(c => c.role_id === 2 || c.role_id === 3)" :key="collab.id" :value="collab.id">{{ collab.fullname }}</option>
                        <option v-if="props.currentUser.role_id === 2" v-for="collab in (task.collaborators || []).filter(c => c.role_id === 3)" :key="collab.id" :value="collab.id">{{ collab.fullname }} ({{ collab.role_id }})</option>
                        <option v-if="props.currentUser.role_id === 3" disabled>You can only assign to yourself</option>
                      </select>
                    </div>
                    <div class="mb-3">
                      <label class="form-label small">Invite Collaborators</label>
                      <div v-if="task.collaborators && task.collaborators.length">
                        <div v-for="collab in (task.collaborators || []).filter(c => c.id !== subtaskForm.assignedTo)" :key="collab.id" class="form-check">
                          <input class="form-check-input" type="checkbox" :id="'subtask-collab-' + collab.id" :value="collab.id" v-model="subtaskForm.invitedCollaborators" />
                          <label class="form-check-label small" :for="'subtask-collab-' + collab.id">{{ collab.fullname }} <span v-if="task.assignTo && task.assignTo.id === collab.id">(Owner)</span></label>
                        </div>
                      </div>
                      <div v-else class="text-muted small">No collaborators available to invite.</div>
                    </div>
                    <div class="mb-2">
                      <label class="form-label small">Status</label>
                      <input v-if="props.currentUser.role_id === 3" type="text" class="form-control form-control-sm" :value="subtaskForm.status" disabled />
                      <select v-else v-model="subtaskForm.status" class="form-select form-select-sm">
                        <option value="ongoing">Ongoing</option>
                        <option v-if="!subtaskForm.assignedTo || subtaskForm.assignedTo === props.currentUser.id" value="unassigned">Unassigned</option>
                      </select>
                    </div>
                    <button class="btn btn-sm btn-primary w-100" @click="addSubtask" :disabled="!subtaskForm.title.trim()">Create Subtask</button>
                  </div>
                </div>
              </div>

              <!-- Subtasks List -->
              <div v-if="subtasks.length > 0" class="list-group">
                <div v-for="subtask in subtasks" :key="subtask.id" class="list-group-item py-2 px-3" style="border-radius: 8px; margin-bottom:8px;">
                  <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1">
                      <button class="btn btn-link p-0 fw-semibold text-start" style="font-size: 1rem;" @click="$emit('viewSubtask', subtask.id)">{{ subtask.title }}</button>
                      <div class="mb-1 small text-muted" style="max-width:340px; word-break:break-word;">
                        {{ subtask.description || "No description" }}
                      </div>
                      <div style="display: flex; align-items: center; flex-wrap: wrap;">
                        <span class="badge me-2" :class="{
                          'bg-success': subtask.status === 'completed',
                          'bg-info': subtask.status === 'under review',
                          'bg-warning text-dark': subtask.status === 'ongoing',
                          'bg-secondary': subtask.status === 'unassigned'
                        }">{{ subtask.status }}</span>
                        <span class="badge me-2" :class="{
                          'bg-danger': getPriorityLevel(subtask.priority) === 'high',
                          'bg-warning text-dark': getPriorityLevel(subtask.priority) === 'medium',
                          'bg-secondary': getPriorityLevel(subtask.priority) === 'low'
                        }">Priority: {{ subtask.priority }}</span>
                        <span class="text-muted small">Due: {{ formatDate(subtask.deadline) }}</span>
                      </div>
                      <div class="mt-2" v-if="subtask.collaborators && subtask.collaborators.length">
                        <span v-for="subCollab in subtask.collaborators" :key="subCollab.id" class="badge bg-secondary me-1">
                          {{ subCollab.fullname || subCollab.name || "Unknown" }}
                          <span v-if="canRemoveSubtaskCollaborator(subtask, subCollab)"
                            style="cursor:pointer; margin-left:4px;"
                            @click="openSubtaskCollaboratorRemoval(subtask, subCollab)">×</span>
                        </span>
                      </div>
                    </div>
                    <div class="d-flex align-items-center">
                      <button class="btn btn-sm btn-outline-primary me-2"
                        v-if="props.currentUser.id==subtask.owner"
                        @click="openEditSubtask(subtask)">
                        ✏️ Edit
                      </button>
                      <button
                        class="btn btn-link text-danger p-0 ms-2"
                        v-if="props.currentUser.id==subtask.owner"
                        title="Delete subtask"
                        @click="deleteSubtask(subtask.id)"
                      >🗑 Delete</button>
                    </div>
                  </div>
                </div>
              </div>
            <div v-else class="text-muted small">No subtasks added yet.</div>
            </div>
            <hr />

            <h6>Activity History</h6>
            <div v-if="task.auditLog?.length">
              <div v-for="entry in task.auditLog" :key="entry.id" class="mb-2 p-2 border-bottom">
                <strong>{{ entry.userName }}</strong> <span class="text-muted">{{ entry.description }}</span><br>
                <small class="text-muted">{{ formatDate(entry.timestamp) }}</small>
              </div>
            </div>
            <div v-else class="text-muted">No activity history available.</div>
            <hr />

            <!-- Comments Section -->
            <h6>Comments</h6>
            <div v-if="comments.length > 0" class="comments-container mb-3">
              <div class="comments-list">
                <div v-for="comment in comments" :key="comment.id" class="mb-3 p-2 border rounded">
                  <div class="d-flex justify-content-between align-items-start">
                    <div>
                      <strong>{{ comment.author?.fullname || 'Unknown' }}</strong>
                      <small class="text-muted ms-2">{{ formatDate(comment.created_at) }}</small>
                    </div>
                  </div>
                  <p class="mt-2 mb-0" v-html="highlightMentions(comment.content)"></p>
                </div>
              </div>
            </div>
            <div v-else class="text-muted small mb-3">No comments yet.</div>

            <!-- Add Comment Form -->
            <div class="mb-3">
              <label class="form-label small">Add a Comment</label>
              <div class="position-relative">
                <textarea
                  ref="commentTextarea"
                  v-model="newComment"
                  class="form-control form-control-sm"
                  rows="3"
                  placeholder="Write your comment here... Use @ to mention someone"
                  :disabled="isSubmittingComment"
                  @input="handleCommentInput"
                  @keydown="handleKeydown"
                ></textarea>
                <!-- Mention Suggestions Dropdown -->
                <div
                  v-if="showMentionSuggestions && mentionSuggestions.length > 0"
                  class="position-absolute bg-white border rounded shadow-sm"
                  style="bottom: 100%; left: 0; right: 0; z-index: 1000; max-height: 200px; overflow-y: auto;"
                >
                  <div
                    v-for="(suggestion, index) in mentionSuggestions"
                    :key="suggestion.id"
                    class="p-2 cursor-pointer"
                    @click="selectMention(suggestion)"
                    :class="{ 'bg-light': highlightedSuggestion === index }"
                    style="cursor: pointer;"
                  >
                    <strong>{{ suggestion.fullname }}</strong>
                    <small class="text-muted d-block">{{ suggestion.email }}</small>
                  </div>
                </div>
              </div>
              <div v-if="commentError" class="text-danger small mt-1">{{ commentError }}</div>
              <button
                class="btn btn-sm btn-primary mt-2"
                @click="addComment"
                :disabled="!newComment.trim() || isSubmittingComment"
              >
                <span v-if="isSubmittingComment">Posting...</span>
                <span v-else>Add Comment</span>
              </button>
            </div>
          </template>
          <template v-else-if="currentView === 'editSubtask' && selectedSubtaskForEdit">
            <button class="btn btn-link p-0 mb-3" @click="goBackToTask">← Back</button>
            <TaskEditModal 
              :task="selectedSubtaskForEdit" 
              :currentUserId="props.currentUser.id" 
              :parentTaskId="task?.id" 
              type="subtask"
              @close="goBackToTask"
              @save="updateSubtask" />
          </template>
          <template v-else>
            <p class="text-center">Loading task details...</p>
          </template>
        </div>

        <!-- Footer -->
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" @click="$emit('close')">Close</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Remove Subtask Collaborator Modal -->
  <div v-if="showRemoveSubtaskModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Remove Collaborator from Subtask</h5>
          <button type="button" class="btn-close" @click="closeSubtaskCollaboratorRemoval"></button>
        </div>
        <div class="modal-body">
          Remove <strong>{{ selectedSubtaskCollaborator?.fullname }}</strong> from subtask: <strong>{{ selectedSubtask?.title }}</strong>?
          <div class="alert alert-warning mt-2">Warning: This action cannot be undone.</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeSubtaskCollaboratorRemoval">Cancel</button>
          <button class="btn btn-danger" @click="removeSubtaskCollaborator">Remove Collaborator</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Remove Task Collaborator Modal -->
  <div v-if="showRemoveModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Remove Collaborator</h5>
          <button type="button" class="btn-close" @click="closeTaskCollaboratorRemoval"></button>
        </div>
        <div class="modal-body">
          Are you sure you want to remove <strong>{{ selectedCollaborator?.fullname }}</strong> from this task?<br>
          <div class="alert alert-warning mt-2">Warning: This action cannot be undone.</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="closeTaskCollaboratorRemoval">Cancel</button>
          <button class="btn btn-danger" @click="removeTaskCollaborator">Remove Collaborator</button>
        </div>
      </div>
    </div>
  </div>
  <div class="position-fixed top-0 start-50 translate-middle-x mt-3" style="z-index: 1055">
    <div v-if="toastMessage" class="toast show align-items-center text-bg-success border-0" role="alert">
      <div class="d-flex">
       <div class="toast-body text-center" v-html="toastMessage"></div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" @click="toastMessage = ''"></button>
      </div>
    </div>
  </div>

  <!-- Warning Modal for Invalid Mentions -->
  <div v-if="showWarningModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Invalid Mention</h5>
          <button type="button" class="btn-close" @click="closeWarningModal"></button>
        </div>
        <div class="modal-body">
          <p>{{ warningMessage }}</p>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" @click="closeWarningModal">OK</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch, toRef } from 'vue'
import axios from 'axios'
import TaskEditModal from './TaskEditModal.vue';

const props = defineProps<{ 
  taskId: number | null,
  currentUser: { id: string, fullname: string , role_id: number },
  collaborators?: Array<{ id: string, fullname: string }>
}>()
const emit = defineEmits(['close', 'collaboratorRemoved', 'viewSubtask'])

const task = ref<any | null>(null)
const subtasks = ref<any[]>([])
const comments = ref<any[]>([])
const taskMembers = ref<any[]>([])
const showRemoveModal = ref(false)
const selectedCollaborator = ref<any | null>(null)
const showSubtaskForm = ref(false)
const showRemoveSubtaskModal = ref(false)
const selectedSubtask = ref<any | null>(null)
const selectedSubtaskCollaborator = ref<any | null>(null)
const currentView = ref<'task' | 'editSubtask'>('task')
const selectedSubtaskForEdit = ref(null)
const toastMessage = ref('')
const newComment = ref('')
const commentError = ref('')
const isSubmittingComment = ref(false)
const commentTextarea = ref(null)
const showMentionSuggestions = ref(false)
const mentionSuggestions = ref([])
const mentionQuery = ref('')
const mentionStartIndex = ref(-1)
const highlightedSuggestion = ref(0)
const showWarningModal = ref(false)
const warningMessage = ref('')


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

const editSubtaskErrors = reactive({
  title: "",
  deadline: ""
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

    // Load comments
    await loadComments()

    // Load task members for mention validation
    await loadTaskMembers()
  } catch (err) {
    console.error('Error fetching task details:', err)
  }
})

watch(() => props.taskId, async (newId) => {
  if (newId) {
    try {
      const res = await axios.get(`http://localhost:5000/api/tasks/${newId}`)
      console.log('Task data received for new taskId:', res.data.task)
      task.value = res.data.task

      // Load subtasks
      await loadSubtasks()

      // Load comments
      await loadComments()

      // Load task members for mention validation
      await loadTaskMembers()
    } catch (err) {
      console.error('Error fetching task details for new taskId:', err)
    }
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

function closeSubtaskModal() {
  showSubtaskForm.value = false;
}

function updateSubtask(updatedSubtask) {
  subtasks.value.push(updatedSubtask);
  showSubtaskForm.value = false;
}


async function loadComments() {
  try {
    const res = await axios.get(`http://localhost:5000/api/comments/${props.taskId}`)
    comments.value = res.data.comments || []
    console.log('Loaded comments:', comments.value)
  } catch (err) {
    console.error('Error loading comments:', err)
  }
}

async function loadTaskMembers() {
  if (!task.value?.id) return

  try {
    // Get task collaborators and owner
    const taskCollaborators = task.value.collaborators || []
    const taskOwner = task.value.assignTo || task.value.owner

    // Combine owner and collaborators
    const members = []

    // Add owner if exists
    if (taskOwner) {
      members.push({
        id: taskOwner.id,
        fullname: taskOwner.fullname,
        email: taskOwner.email || null
      })
    }

    // Add collaborators
    taskCollaborators.forEach(collab => {
      if (!members.find(m => m.id === collab.id)) {
        members.push({
          id: collab.id,
          fullname: collab.fullname,
          email: collab.email || null
        })
      }
    })

    taskMembers.value = members
    console.log('Loaded task members:', taskMembers.value)
  } catch (err) {
    console.error('Error loading task members:', err)
  }
}

async function addComment() {
  if (!newComment.value.trim()) {
    commentError.value = 'Comment cannot be blank.'
    return
  }

  // Validate mentions
  const invalidMentions = validateMentions(newComment.value.trim())
  if (invalidMentions.length > 0) {
    warningMessage.value = `The following users are not collaborators or assignee of this task: ${invalidMentions.join(', ')}. Please remove them or add them as collaborators first.`
    showWarningModal.value = true
    return
  }

  isSubmittingComment.value = true
  commentError.value = ''

  try {
    const res = await axios.post(`http://localhost:5000/api/comments/${props.taskId}`, {
      content: newComment.value.trim(),
      author_id: props.currentUser.id
    })
    comments.value.push(res.data.comment)
    newComment.value = ''
    showToast('✅ Comment added successfully!')
  } catch (err) {
    console.error('Error adding comment:', err)
    commentError.value = err.response?.data?.error || 'Failed to add comment.'
  } finally {
    isSubmittingComment.value = false
  }
}

function validateMentions(content: string): string[] {
  const mentionRegex = /@([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|@[a-zA-Z0-9._-\s]+)/g
  const mentions = []
  let match
  while ((match = mentionRegex.exec(content)) !== null) {
    mentions.push(match[1].trim())
  }

  const invalidMentions = []
  for (const mention of mentions) {
    const isValid = taskMembers.value.some(member =>
      member.fullname === mention ||
      member.email === mention ||
      (mention.startsWith('@') && member.fullname === mention.substring(1))
    )
    if (!isValid) {
      invalidMentions.push(mention.startsWith('@') ? mention : `@${mention}`)
    }
  }

  return invalidMentions
}

function closeWarningModal() {
  showWarningModal.value = false
  warningMessage.value = ''
  newComment.value = ''
}

function validateSubtask(): boolean {
  subtaskErrors.title = subtaskForm.title.trim() ? "" : "Subtask title is required."

  if (subtaskForm.dueDate) {
    const chosen = new Date(subtaskForm.dueDate)
    const parentDeadline = task.value?.deadline ? new Date(task.value.deadline) : null;
    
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

watch(() => selectedSubtaskForEdit.value?.deadline, (newVal) => {
  if (!newVal) {
    editSubtaskErrors.deadline = ""
    return
  }

  const chosenDate = new Date(newVal)
  if (isNaN(chosenDate.getTime())) {
    editSubtaskErrors.deadline = "Invalid date format."
  } else if (chosenDate < new Date(new Date().toDateString())) { // Compare only date part
    editSubtaskErrors.deadline = "Deadline cannot be in the past."
  } else {
    editSubtaskErrors.deadline = ""
  }
})

watch(() => selectedSubtaskForEdit.value?.title, (newVal) => {
  if (!newVal || !newVal.trim()) {
    editSubtaskErrors.title = "Title cannot be empty."
  } else {
    editSubtaskErrors.title = ""
  }
})

watch(() => props.taskId, () => {
  currentView.value = 'task';
  selectedSubtaskForEdit.value = null;
});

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
    deadline: subtaskForm.dueDate 
    ? (() => {
        const d = new Date(subtaskForm.dueDate);
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const year = d.getFullYear();
        return `${year}-${month}-${day}`;
      })()
    : null,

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
    const errorMessage = err.response?.data?.error || err.message || "Failed to create subtask.";
    alert(errorMessage);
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

function openEditSubtask(subtask) {
  const cloned = { ...subtask };

  // Format deadline to "yyyy-MM-dd" for the date input
  if (cloned.deadline) {
    const d = new Date(cloned.deadline);
    cloned.deadline = d.toISOString().split('T')[0]; // "2025-10-16"
  }

  selectedSubtaskForEdit.value = cloned;
  currentView.value = 'editSubtask';
}


function goBackToTask() {
  selectedSubtaskForEdit.value = null
  currentView.value = 'task'
}

async function saveEditedSubtask() {
  if (!selectedSubtaskForEdit.value?.id) return
  if (editSubtaskErrors.title || editSubtaskErrors.deadline) {
    showToast("❌ Please fix errors before saving.")
    return
  }

  const original = subtasks.value.find(s => s.id === selectedSubtaskForEdit.value.id)
  if (!original) return

  const changedFields = getChangedFields(original, selectedSubtaskForEdit.value)

  const payload = {
    id: selectedSubtaskForEdit.value.id,
    title: selectedSubtaskForEdit.value.title.trim(),
    description: selectedSubtaskForEdit.value.description,
    priority: selectedSubtaskForEdit.value.priority,
    status: selectedSubtaskForEdit.value.status,
    deadline: formatDateForBackend(selectedSubtaskForEdit.value.deadline),
    owner: selectedSubtaskForEdit.value.owner || props.currentUser.id
  }

  try {
    const res = await axios.patch(`http://localhost:5000/api/tasks/subtask/${payload.id}`, payload)
    const updatedSubtask = res.data.subtask || payload
    handleSubtaskSave(updatedSubtask)
    goBackToTask()

    if (changedFields.length) {
      showToast(`✅ Subtask updated successfully.<br>Changed: ${changedFields.join(', ')}`)
    } else {
      showToast('✅ Subtask updated successfully. No changes detected.')
    }
  } catch (err) {
    console.error('Error updating subtask:', err)
    showToast('❌ Failed to update subtask')
  }
}

function handleSubtaskSave(updatedSubtask) {
  // Replace the old subtask with the updated one in your subtasks list
  const index = subtasks.value.findIndex((s) => s.id === updatedSubtask.id)
  if (index !== -1) {
    subtasks.value[index] = updatedSubtask
  }
}

function formatDateForBackend(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return null
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  const year = d.getFullYear()
  return `${year}-${month}-${day}`
}

function showToast(message: string, duration = 3000) {
  toastMessage.value = message
  setTimeout(() => toastMessage.value = '', duration)
}

function getChangedFields(original: any, edited: any) {
  const fieldsToCheck = ['title', 'description', 'priority', 'status', 'deadline']
  const changed: string[] = []

  fieldsToCheck.forEach(field => {
    let oldVal = original[field] ?? ''
    let newVal = edited[field] ?? ''

    if (field === 'deadline') {
      oldVal = oldVal ? new Date(oldVal).toISOString().split('T')[0] : ''
      newVal = newVal ? new Date(newVal).toISOString().split('T')[0] : ''
    }

    if (oldVal !== newVal) {
      changed.push(field)
    }
  })

  return changed
}

function highlightMentions(content: string): string {
  // Regex to find @ followed by word characters, dots, or hyphens (for emails/names), allowing spaces in names
  const mentionRegex = /(@[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|@[a-zA-Z0-9._-\s]+)/g;
  return content.replace(mentionRegex, '<span class="text-primary fw-bold">$&</span>');
}

async function handleCommentInput(event: Event) {
  const textarea = event.target as HTMLTextAreaElement;
  const cursorPos = textarea.selectionStart;
  const text = textarea.value;

  // Find if we're in a mention (after @)
  const beforeCursor = text.substring(0, cursorPos);
  const atIndex = beforeCursor.lastIndexOf('@');

  if (atIndex !== -1) {
    const afterAt = beforeCursor.substring(atIndex + 1);
    // Check if there's a space before @ (valid mention start)
    const charBeforeAt = atIndex > 0 ? beforeCursor[atIndex - 1] : ' ';
    const isValidMentionStart = /\s/.test(charBeforeAt) || atIndex === 0;

    if (isValidMentionStart && !afterAt.includes(' ') && !afterAt.includes('\n')) {
      mentionQuery.value = afterAt;
      mentionStartIndex.value = atIndex;
      await loadMentionSuggestions();
      showMentionSuggestions.value = true;
      return;
    }
  }

  // Hide suggestions if not in a mention
  showMentionSuggestions.value = false;
  mentionSuggestions.value = [];
  mentionQuery.value = '';
  mentionStartIndex.value = -1;
  highlightedSuggestion.value = 0;
}

async function loadMentionSuggestions() {
  if (mentionQuery.value.length < 2) {
    mentionSuggestions.value = [];
    return;
  }

  try {
    // Filter task members based on the query
    const searchTerm = mentionQuery.value.toLowerCase();
    const filteredMembers = taskMembers.value.filter(member =>
      member.fullname.toLowerCase().includes(searchTerm) ||
      (member.email && member.email.toLowerCase().includes(searchTerm))
    );

    mentionSuggestions.value = filteredMembers.slice(0, 5); // Limit to 5 suggestions
  } catch (error) {
    console.error('Error loading mention suggestions:', error);
    mentionSuggestions.value = [];
  }
}

function selectMention(suggestion: any) {
  const textarea = commentTextarea.value;
  if (!textarea) return;

  const text = newComment.value;
  const beforeMention = text.substring(0, mentionStartIndex.value);
  const afterMention = text.substring(textarea.selectionStart);

  // Replace the @query with @fullname
  const newText = beforeMention + '@' + suggestion.fullname + ' ' + afterMention;
  newComment.value = newText;

  // Hide suggestions
  showMentionSuggestions.value = false;
  mentionSuggestions.value = [];
  mentionQuery.value = '';
  mentionStartIndex.value = -1;
  highlightedSuggestion.value = 0;

  // Focus back to textarea and set cursor position
  textarea.focus();
  const newCursorPos = beforeMention.length + suggestion.fullname.length + 2; // +2 for @ and space
  textarea.setSelectionRange(newCursorPos, newCursorPos);
}

function handleKeydown(event: KeyboardEvent) {
  if (!showMentionSuggestions.value || mentionSuggestions.value.length === 0) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    highlightedSuggestion.value = (highlightedSuggestion.value + 1) % mentionSuggestions.value.length;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    highlightedSuggestion.value = highlightedSuggestion.value <= 0 ? mentionSuggestions.value.length - 1 : highlightedSuggestion.value - 1;
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (highlightedSuggestion.value >= 0 && highlightedSuggestion.value < mentionSuggestions.value.length) {
      selectMention(mentionSuggestions.value[highlightedSuggestion.value]);
    }
  } else if (event.key === 'Escape') {
    event.preventDefault();
    showMentionSuggestions.value = false;
    mentionSuggestions.value = [];
    mentionQuery.value = '';
    mentionStartIndex.value = -1;
  }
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

.comments-container {
  max-height: 400px;
  overflow-y: auto;
}

.comments-container::-webkit-scrollbar {
  width: 6px;
}

.comments-container::-webkit-scrollbar-thumb {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}
</style>
