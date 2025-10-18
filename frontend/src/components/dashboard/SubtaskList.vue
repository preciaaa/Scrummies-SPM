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

const emit = defineEmits(['viewSubtask', 'showToast'])

const subtasks = ref<any[]>([])
const showSubtaskForm = ref(false)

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
</script>