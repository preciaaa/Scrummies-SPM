<template>
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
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
          <span v-for="collab in task.collaborators" :key="collab.id" class="badge bg-primary me-1">
            {{ collab.fullname || collab.name || "Unknown" }}
            <span
              v-if="task.assignTo && task.assignTo.fullname === currentUser.fullname && 
              collab && collab.fullname !== currentUser.fullname"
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
import { ref, onMounted } from 'vue'
import axios from 'axios'

const props = defineProps<{ 
  taskId: number | null,
  currentUser: { fullname: string }
}>()
const emit = defineEmits(['close', 'collaboratorRemoved'])

const task = ref<any | null>(null)
const showRemoveModal = ref(false)
const selectedCollaborator = ref<any | null>(null)

onMounted(async () => {
  console.log('TaskDetailsModal mounted with taskId:', props.taskId)
  if (!props.taskId) return
  
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${props.taskId}`)
    console.log('Task data received:', res.data.task)
    task.value = res.data.task
  } catch (err) {
    console.error('Error fetching task details:', err)
  }
})

function openRemoveCollaboratorModal(collab: any) {
  selectedCollaborator.value = collab
  showRemoveModal.value = true
}

function closeRemoveCollaboratorModal() {
  selectedCollaborator.value = null
  showRemoveModal.value = false
}

async function removeCollaborator() {
  try {
    await axios.delete(`http://localhost:5000/api/tasks/${task.value.id}/collaborators/${selectedCollaborator.value.id}`)
    task.value.collaborators = task.value.collaborators.filter(
      (c: any) => c.id !== selectedCollaborator.value.id
    )
    emit('collaboratorRemoved', selectedCollaborator.value.id)
    closeRemoveCollaboratorModal()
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
