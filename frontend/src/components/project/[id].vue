<template>
  <div class="project-details-container" v-if="!isLoading">
    <div v-if="project">
      <!-- Project Header -->
      <h2>{{ project.project.title }}</h2>
      <p class="description">{{ project.project.description || 'No description available.' }}</p>

      <div class="meta">
        <p><strong>Status:</strong> {{ project.project.status }}</p>
        <p><strong>Owner:</strong> {{ project.project.owner || 'Unknown' }}</p>
      </div>

      <hr />

      <!-- Task Stats -->
      <TaskStats :cards="statsCards" />

      <!-- Task List -->
      <div class="tasks-section">
        <h3>Tasks</h3>
        <div v-if="tasks.length === 0" class="empty-state">
          <p>No tasks found for this project.</p>
        </div>

        <TaskList
            :unassigned-tasks="unassignedTasks"
            :ongoing-tasks="ongoingTasks"
            :under-review-tasks="underReviewTasks"
            :completed-tasks="completedTasks"
            :user-id="currentUser.id"
            :role-id="currentUser.role_id"
            @view="viewTaskDetails"
        />
      </div>
    </div>

    <div v-else class="empty-state">
      <p>Project not found.</p>
    </div>
  </div>

  <div v-else class="loading">
    <p>Loading project details...</p>
  </div>

  <!-- Task Modal -->
  <TaskDetailsModal
    v-if="showDetailsModal && selectedTaskId"
    :taskId="selectedTaskId"
    :currentUser="currentUser"
    @close="closeDetails"
  />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'

import TaskList from '@/components/dashboard/TaskList.vue'
import TaskStats from '@/components/dashboard/TaskStats.vue'
import TaskDetailsModal from '@/components/dashboard/TaskDetailsModal.vue'

const props = defineProps({ id: String })  // route param
const project = ref(null)
const tasks = ref([])
const isLoading = ref(true)
const currentUser = ref(null)

// Task modal
const showDetailsModal = ref(false)
const selectedTaskId = ref(null)

function viewTaskDetails(taskId) {
  selectedTaskId.value = taskId
  showDetailsModal.value = true
}

function closeDetails() {
  showDetailsModal.value = false
  selectedTaskId.value = null
}

// --- Computed Stats ---
const unassignedTasks = computed(() => tasks.value.filter(t => t.status === 'unassigned'))
const ongoingTasks = computed(() => tasks.value.filter(t => t.status === 'ongoing'))
const underReviewTasks = computed(() => tasks.value.filter(t => t.status === 'under review'))
const completedTasks = computed(() => tasks.value.filter(t => t.status === 'completed'))


const statsCards = computed(() => [
    { title: 'Unassigned Tasks', count: unassignedTasks.value.length },
    { title: 'Ongoing Tasks', count: ongoingTasks.value.length },
    { title: 'Under Review Tasks', count: underReviewTasks.value.length },
    { title: 'Completed Tasks', count: completedTasks.value.length }
])

// --- Fetch Project & Tasks ---
onMounted(async () => {
  try {
    // Get current user from sessionStorage
    const profileStr = sessionStorage.getItem('profile')
    if (!profileStr) throw new Error('No user profile found')
    currentUser.value = JSON.parse(profileStr)

    // Fetch project data
    if (history.state?.projectData) {
      project.value = history.state.projectData
    } else {
      const res = await fetch(`/api/projects/${props.id}`)
      project.value = await res.json()
    }

    // Fetch tasks for this project
    const tasksRes = await fetch(`/api/tasks/userTaskByProject?projectId=${props.id}`)
    const taskData = await tasksRes.json()
    tasks.value = taskData.task || []

  } catch (err) {
    console.error('Error loading project:', err)
  } finally {
    isLoading.value = false
  }
})
</script>

<style scoped>
.project-details-container {
  padding: 1.5rem;
}

.description {
  color: #666;
}

.meta {
  display: flex;
  gap: 2rem;
  color: #555;
  margin-bottom: 1rem;
}

.tasks-section {
  margin-top: 1rem;
}

.empty-state {
  text-align: center;
  color: #888;
  font-style: italic;
}

.loading {
  text-align: center;
  color: #444;
}
</style>
