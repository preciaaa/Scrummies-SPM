<template>
  <div>
    <h6 class="mb-2">Team Tasks</h6>
    <small class="text-muted d-block mb-3">{{ department }} department employees</small>

    <div v-if="teamTasks.length === 0" class="text-muted">No tasks found.</div>

    <div class="team-tasks-scroll">
      <div
        v-for="task in teamTasks"
        :key="task.id"
        class="card mb-3 shadow-sm w-100"
        @click="viewTask(task.id)"
        style="cursor: pointer;"
      >
        <div class="card-body d-flex justify-content-between align-items-start flex-wrap">
          <div>
            <strong>{{ task.title }}</strong><br>
            <small class="text-muted">Assigned to: {{ task.assignedToName }}</small>
          </div>
          <div class="text-end">
            <span
              class="badge mt-2"
              :class="{
                'bg-success': task.status === 'completed',
                'bg-warning text-dark': task.status === 'active',
                'bg-secondary': task.status === 'pending'
              }"
            >
              {{ task.status }}
            </span><br>
            <small class="text-muted">Due: {{ formatDate(task.deadline) }}</small>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import axios from 'axios'

const props = defineProps<{ department: string, userId: string }>()
const emit = defineEmits(['view'])

const teamTasks = ref<any[]>([])

async function fetchTeamTasks() {
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/userTask?owner=${props.userId}`)
    // Filter tasks by department
    teamTasks.value = res.data.task.filter(t => t.department === props.department)
  } catch (err) {
    console.error('Error fetching team tasks:', err)
    teamTasks.value = []
  }
}

function viewTask(taskId: number) {
  emit('view', taskId)
}

function formatDate(date: string | null) {
  if (!date) return 'N/A'
  const d = new Date(date)
  return d.toLocaleDateString()
}

onMounted(() => {
  fetchTeamTasks()
})

// Optional: Refetch if department or userId changes
watch([() => props.department, () => props.userId], () => {
  fetchTeamTasks()
})
</script>

<style scoped>
.team-tasks-scroll {
  max-height: 400px;
  overflow-y: auto;
  padding-right: 8px;
}
</style>
