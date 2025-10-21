<template>
  <div>
    <!-- Task Details Sidebar -->
    <div class="task-sidebar-overlay" :class="{ 'active': true }" @click.self="handleClose">
      <div class="task-sidebar">
        <!-- Header -->
        <div class="task-sidebar-header d-flex justify-content-between align-items-center">
          <div class="d-flex align-items-center gap-2">
            <button 
              v-if="task?.parent_task_id" 
              class="btn btn-secondary btn-icon back-button"
              @click="backToParentTask"
              title="Back to parent task"
            >
              <i class="bi bi-arrow-left"></i>
            </button>
            <h5 class="task-title mb-0">
              {{ task?.parent_task_id ? 'Subtask Details' : 'Task Details' }}
            </h5>
          </div>
          <button type="button" class="btn-close" @click="handleClose"></button>
        </div>
        
        <!-- Body -->
        <div v-if="task" class="task-sidebar-body">
          <template v-if="currentView === 'task'">
            <!-- Task Details -->
            <h5 class="mb-3 fw-bold text-primary">{{ task.title }}</h5>
            <p><strong>Description:</strong> {{ task.description || "No description provided." }}</p>
            <p><strong>Project:</strong> {{ task.project?.title || task.project?.name || "—" }}</p>
            <p><strong>Assigned To:</strong> {{ task.assignTo?.fullname || "Unassigned" }}</p>
            <p>
              <strong>Collaborators:</strong>
              <span v-for="collab in task.collaborators || []" :key="collab.id" class="badge bg-primary me-1 collaborator-badge">
                {{ collab.fullname || collab.name || "Unknown" }}
                <button 
                  v-if="canRemoveCollaborator(collab)"
                  class="btn-remove-collab"
                  @click.stop="openTaskCollaboratorRemoval(collab)"
                  :title="`Remove ${collab.fullname || 'collaborator'}`"
                >
                  <i class="bi bi-x-lg"></i>
                </button>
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
            <div v-if="!task.parent_task_id && taskId">
              <SubtaskList 
                :taskId="taskId"
                :parentTask="task"
                :currentUser="currentUser"
                @viewSubtask="viewSubtaskDetails"
                @showToast="showToast"
                @editSubtask="handleEditSubtask"
              />
            </div>
            <hr v-if="!task.parent_task_id" />
            <!-- Activity History -->
            <h6>Activity History</h6>
            <div v-if="task.auditLog?.length">
              <div v-for="entry in task.auditLog" :key="entry.id" class="mb-2 p-2 border-bottom">
                <div class="d-flex justify-content-between">
                  <strong>{{ entry.user?.fullname || 'System' }}</strong>
                  <span class="text-muted">{{ formatDate(entry.created_at) }}</span>
                </div>
                <p class="mb-0 mt-1">{{ entry.description }}</p>
              </div>
            </div>
            <div v-else class="text-muted">No activity history available.</div>

            <hr />

            <!-- Comments Section -->
            <TaskComments 
              v-if="task?.id"
              :taskId="task.id"
              :currentUser="currentUser"
              :taskMembers="taskMembers"
              @showToast="showToast"
            />
          </template>
          <!-- Task Edit View -->
          <template v-else-if="currentView === 'editSubtask' && selectedSubtaskForEdit">
            <button class="btn btn-secondary btn-icon mb-3" @click="goBackToTask" title="Back to task">
              <i class="bi bi-arrow-left"></i> Back
            </button>
            <TaskEditModal 
              :task="selectedSubtaskForEdit" 
              :currentUserId="currentUser.id" 
              :parentTaskId="task?.id" 
              type="subtask"
              @close="goBackToTask"
              @save="handleSubtaskSave" 
            />
          </template>
        </div>
        
        <!-- Loading State -->
        <div v-else class="task-sidebar-body">
          <p class="text-center">Loading task details...</p>
        </div>
      </div>
    </div>
    
    <!-- Modals -->
    <Teleport to="body">
      <!-- Remove Task Collaborator Modal -->
      <div v-if="showRemoveModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Remove Collaborator</h5>
              <button type="button" class="btn-close" @click="closeTaskCollaboratorRemoval" aria-label="Close"></button>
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
      
      <!-- Toast Message -->
      <div class="position-fixed top-0 start-50 translate-middle-x mt-3" style="z-index: 1055">
        <div v-if="toastMessage" class="toast show align-items-center text-bg-success border-0" role="alert">
          <div class="d-flex">
            <div class="toast-body text-center" v-html="toastMessage"></div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" @click="toastMessage = ''"></button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
<script setup lang="ts">
import { ref, onMounted, watch, onBeforeUnmount } from 'vue'
import axios from 'axios'
import TaskEditModal from './TaskEditModal.vue'
import TaskComments from './TaskComments.vue'
import SubtaskList from './SubtaskList.vue'

const props = defineProps<{ 
  taskId: number | null,
  currentUser: { id: string, fullname: string, role_id: number },
}>()

const emit = defineEmits(['close'])

const task = ref<any | null>(null)
const taskMembers = ref<any[]>([])
const showRemoveModal = ref(false)
const selectedCollaborator = ref<any | null>(null)
const currentView = ref<'task' | 'editSubtask'>('task')
const selectedSubtaskForEdit = ref(null)
const toastMessage = ref('')

// Clean up on unmount
onBeforeUnmount(() => {
  task.value = null
  taskMembers.value = []
})

// Load task details on mount and when taskId changes
watch(() => props.taskId, async (newId) => {
  if (newId) {
    currentView.value = 'task'
    selectedSubtaskForEdit.value = null
    await loadTaskDetails()
  } else {
    task.value = null
  }
}, { immediate: true })

async function loadTaskDetails() {
  if (!props.taskId) return

  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${props.taskId}`)
    task.value = res.data.task
    await loadTaskMembers()
  } catch (err) {
    console.error('Error fetching task details:', err)
    task.value = null
  }
}

async function loadTaskMembers() {
  if (!task.value?.id) return

  try {
    const taskCollaborators = task.value.collaborators || []
    const taskOwner = task.value.assignTo || task.value.owner
    const members = []

    if (taskOwner) {
      members.push({
        id: taskOwner.id,
        fullname: taskOwner.fullname,
        email: taskOwner.email || null
      })
    }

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
  } catch (err) {
    console.error('Error loading task members:', err)
    taskMembers.value = []
  }
}

function handleClose() {
  task.value = null
  taskMembers.value = []
  emit('close')
}

async function viewSubtaskDetails(subtaskId) {
  if (!subtaskId) return

  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${subtaskId}`)
    task.value = res.data.task
    await loadTaskMembers()
  } catch (err) {
    console.error('Error loading subtask details:', err)
  }
}

async function backToParentTask() {
  if (task.value?.parent_task_id) {
    try {
      const res = await axios.get(`http://localhost:5000/api/tasks/${task.value.parent_task_id}`)
      task.value = res.data.task
      await loadTaskMembers()
    } catch (err) {
      console.error('Error loading parent task:', err)
    }
  }
}

function canRemoveCollaborator(collab) {
  if (!task.value || !collab) return false
  const isAssignee = task.value.assignTo && task.value.assignTo.fullname === props.currentUser.fullname
  const isCreator = props.currentUser.id === task.value.createdBy
  return (isAssignee || isCreator) && collab.id !== props.currentUser.id
}

function openTaskCollaboratorRemoval(collab: any) {
  if (!collab) return
  selectedCollaborator.value = collab
  showRemoveModal.value = true
}

function closeTaskCollaboratorRemoval() {
  selectedCollaborator.value = null
  showRemoveModal.value = false
}

async function removeTaskCollaborator() {
  if (!task.value?.id || !selectedCollaborator.value?.id) return

  try {
    await axios.delete(`http://localhost:5000/api/tasks/${task.value.id}/collaborators/${selectedCollaborator.value.id}`)
    task.value.collaborators = task.value.collaborators.filter(
      (c: any) => c.id !== selectedCollaborator.value.id
    )
    closeTaskCollaboratorRemoval()
    showToast('✅ Collaborator removed successfully!')
  } catch (err) {
    console.error('Error removing collaborator:', err)
    showToast('❌ Failed to remove collaborator')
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

function goBackToTask() {
  selectedSubtaskForEdit.value = null
  currentView.value = 'task'
}

function handleSubtaskSave(updatedSubtask) {
  goBackToTask()
  showToast('✅ Subtask updated successfully!')
}

function handleEditSubtask(subtask: any) {
  selectedSubtaskForEdit.value = subtask
  currentView.value = 'editSubtask'
}

function showToast(message: string, duration = 3000) {
  toastMessage.value = message
  setTimeout(() => toastMessage.value = '', duration)
}
</script>

<style scoped>
.task-sidebar-overlay {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 1040;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease, visibility 0.3s ease;
}

.task-sidebar-overlay.active {
  opacity: 1;
  visibility: visible;
}

.task-sidebar {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: 45%;
  max-width: 800px;
  min-width: 375px;
  background: white;
  box-shadow: 0 4px 24px rgba(26,35,64,0.10), -2px 0 8px rgba(0,0,0,0.10);
  border-radius: 12px 0 0 12px;
  transform: translateX(100%);
  transition: transform 0.3s ease;
  z-index: 1050;
  display: flex;
  flex-direction: column;
}

.task-sidebar-overlay.active .task-sidebar {
  transform: translateX(0);
}

.task-sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem;
  border-bottom: 1px solid #dee2e6;
  background: #f8f9fa;
}

.task-title {
  font-size: 1.25rem;
  color: #212529;
}

.back-button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid #dee2e6;
  background-color: white;
  border-radius: 8px;
  color: #1a2340;
  font-size: 1.25rem;
  transition: all 0.2s ease;
  padding: 0;
  cursor: pointer;
}

.back-button:hover {
  background-color: #f8f9fa;
  color: #212529;
  border-color: #ced4da;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05);
}

.task-sidebar-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem;
}

.task-sidebar-body::-webkit-scrollbar {
  width: 6px;
}

.task-sidebar-body::-webkit-scrollbar-thumb {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}

/* Unify button style with global .btn */
.btn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.375rem 0.75rem;
  font-size: 1.1rem;
  border-radius: 6px;
  background: none;
  border: none;
  color: #555;
  transition: background 0.15s, color 0.15s;
}
.btn-icon:hover, .btn-icon:focus {
  background: #f1f3f4;
  color: #18181b;
}

/* Collaborator badge with remove button */
.collaborator-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.35rem 0.5rem;
}

.btn-remove-collab {
  background: none;
  border: none;
  padding: 0;
  margin-left: 0.25rem;
  color: rgba(255, 255, 255, 0.8);
  cursor: pointer;
  font-size: 0.75rem;
  line-height: 1;
  transition: color 0.15s;
  display: inline-flex;
  align-items: center;
}

.btn-remove-collab:hover {
  color: rgba(255, 255, 255, 1);
}

@media (max-width: 768px) {
  .task-sidebar {
    width: 100%;
    max-width: none;
  }
}
</style>