<template>
  <div>
    <h6>Subtasks</h6>
    <div class="mb-3">
      <button 
        class="btn btn-outline-primary btn-sm"
        @click="showSubtaskForm = true"
      >
        <i class="bi bi-plus-lg"></i> Add Subtask
      </button>
    </div>

    <!-- Create Subtask Form -->
    <div v-if="showSubtaskForm" class="card mb-3">
      <div class="card-body">
        <div class="mb-2">
          <label class="form-label small">Title</label>
          <input
            v-model="newSubtask.title"
            type="text"
            class="form-control form-control-sm"
            :class="{ 'is-invalid': titleError }"
            placeholder="Enter subtask title"
          />
          <div v-if="titleError" class="invalid-feedback">{{ titleError }}</div>
        </div>
        <div class="mb-2">
          <label class="form-label small">Description</label>
          <textarea
            v-model="newSubtask.description"
            class="form-control form-control-sm"
            rows="2"
            placeholder="Optional description"
          ></textarea>
        </div>
        <div class="row g-2 mb-3">
            <div class="col-3">
              <label class="form-label small">Priority</label>
              <select v-model="newSubtask.priority" class="form-select form-select-sm">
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
            <div class="col-3">
              <label class="form-label small">Status</label>
              <select v-model="newSubtask.status" class="form-select form-select-sm">
                <option value="unassigned">Unassigned</option>
                <option value="ongoing">Ongoing</option>
                <option value="under review">Under Review</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div class="col-3">
              <label class="form-label small">Assignee</label>
              <select v-model="newSubtask.owner" class="form-select form-select-sm">
                <option v-for="collab in parentTask?.collaborators || []" :key="collab.id" :value="collab.id">
                  {{ collab.fullname }}
                </option>
                <option v-if="parentTask?.assignTo" :value="parentTask.assignTo.id">
                  {{ parentTask.assignTo.fullname }} (Owner)
                </option>
              </select>
            </div>
            <div class="col-3">
            </div>
        </div>
        <div class="row mb-3">
          <div class="col-6">
            <label class="form-label small">Deadline</label>
            <input v-model="newSubtask.deadline" type="date" class="form-control form-control-sm" />
          </div>
        </div>
        <div class="d-flex justify-content-end gap-2">
          <button class="btn btn-sm btn-secondary" @click="cancelCreate" :disabled="saving">Cancel</button>
          <button class="btn btn-sm btn-primary" @click="createSubtask" :disabled="saving">
            <span v-if="saving" class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
            Create
          </button>
        </div>
      </div>
    </div>

    <!-- Subtasks List -->
    <div v-if="subtasks.length > 0" class="list-group">
      <div v-for="subtask in subtasks" :key="subtask.id" class="list-group-item py-2 px-3" style="border-radius: 8px; margin-bottom:8px;">
        <div class="d-flex justify-content-between align-items-start">
          <div class="flex-grow-1">
            <button class="btn btn-link p-0 fw-semibold text-start" style="font-size: 1rem;" @click="viewSubtaskDetails(subtask.id)">
              {{ subtask.title }}
            </button>
            <div class="mb-1 small text-muted" style="max-width:340px; word-break:break-word;">
              {{ subtask.description || "No description" }}
            </div>
            <div class="d-flex gap-2 align-items-center flex-wrap">
              <span class="badge" :class="{
                'bg-success': subtask.status === 'completed',
                'bg-info': subtask.status === 'under review',
                'bg-warning text-dark': subtask.status === 'ongoing',
                'bg-secondary': subtask.status === 'unassigned'
              }">{{ subtask.status }}</span>
              <span v-if="subtask.deadline" class="badge bg-danger">Due: {{ formatDate(subtask.deadline) }}</span>
              <span class="badge" :class="{
                'bg-danger': getPriorityLevel(subtask.priority) === 'high',
                'bg-warning text-dark': getPriorityLevel(subtask.priority) === 'medium',
                'bg-secondary': getPriorityLevel(subtask.priority) === 'low'
              }">{{ getPriorityLevel(subtask.priority) }}</span>
            </div>
          </div>
          <div class="d-flex gap-2 align-items-start">
            <button class="btn btn-outline-primary btn-sm" @click.stop="openEditSubtask(subtask)">
              <i class="bi bi-pencil"></i>
            </button>
            <button class="btn btn-outline-danger btn-sm" @click.stop="deleteSubtask(subtask.id)">
              <i class="bi bi-trash"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="text-muted small">No subtasks added yet.</div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch, onMounted } from 'vue'
import axios from 'axios'


const props = defineProps<{
  taskId: number | null,
  parentTask: any,
  currentUser: { id: string, fullname: string, role_id: number }
}>()

const emit = defineEmits(['viewSubtask', 'showToast', 'editSubtask'])

const subtasks = ref<any[]>([])
const showSubtaskForm = ref(false)
const saving = ref(false)
const newSubtask = reactive({
  title: '',
  description: '',
  priority: '5',
  status: 'unassigned',
  owner: '',
  deadline: '' as string | null
})
const titleError = ref<string | null>(null)

onMounted(async () => {
  if (props.taskId) {
    await loadSubtasks()
  }
})

watch(() => props.taskId, async (newId) => {
  if (newId) {
    await loadSubtasks()
  } else {
    subtasks.value = []
  }
})

async function loadSubtasks() {
  if (!props.taskId) return

  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/${props.taskId}/subtasks`)
    subtasks.value = res.data.subtasks || []
  } catch (err) {
    console.error('Error loading subtasks:', err)
    subtasks.value = []
  }
}

function viewSubtaskDetails(subtaskId) {
  emit('viewSubtask', subtaskId)
}

function getPriorityLevel(priority) {
  if (!priority) return 'low'
  const num = parseInt(priority.toString())
  if (num > 7) return 'high'
  if (num > 4) return 'medium'
  return 'low'
}

function formatDate(d) {
  if (!d) return '—'
  const date = new Date(d)
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

function openEditSubtask(subtask) {
  emit('editSubtask', subtask)
}

async function deleteSubtask(subtaskId) {
  if (!confirm('Are you sure you want to delete this subtask? This action cannot be undone.')) {
    return
  }

  try {
    await axios.delete(`http://localhost:5000/api/tasks/${subtaskId}`)
    subtasks.value = subtasks.value.filter(s => s.id !== subtaskId)
    emit('showToast', '✅ Subtask deleted successfully!')
  } catch (err) {
    console.error('Error deleting subtask:', err)
    emit('showToast', '❌ Failed to delete subtask')
  }
}

function resetForm() {
  newSubtask.title = ''
  newSubtask.description = ''
  newSubtask.priority = '5'
  newSubtask.status = 'unassigned'
  newSubtask.owner = ''
  newSubtask.deadline = ''
  titleError.value = null
}

function cancelCreate() {
  showSubtaskForm.value = false
  resetForm()
}

async function createSubtask() {
  // Basic validation
  if (!newSubtask.title || newSubtask.title.trim() === '') {
    titleError.value = 'Title is required'
    return
  } else {
    titleError.value = null
  }

  if (!props.taskId) return

  saving.value = true
  try {
    const payload = {
      title: newSubtask.title.trim(),
      description: newSubtask.description || null,
      priority: newSubtask.priority || '5',
      status: newSubtask.status || 'unassigned',
      deadline: newSubtask.deadline ? new Date(newSubtask.deadline).toISOString() : null,
      createdBy: props.currentUser.id,
      owner: newSubtask.owner || props.currentUser.id,
      project_id: props.parentTask?.project_id || null,
      parent_task_id: props.taskId
    }

    const res = await axios.post('http://localhost:5000/api/tasks', payload)
    const created = res.data?.task
    if (created) {
      subtasks.value.push(created)
      emit('showToast', '✅ Subtask created successfully!')
      cancelCreate()
    } else {
      emit('showToast', '⚠️ Subtask created but response was unexpected')
      await loadSubtasks()
      cancelCreate()
    }
  } catch (err) {
    console.error('Error creating subtask:', err)
    emit('showToast', '❌ Failed to create subtask')
  } finally {
    saving.value = false
  }
}
</script>