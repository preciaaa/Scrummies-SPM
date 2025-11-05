<template>
  <div class="project-details-container" v-if="!isLoading">
    <div v-if="project">
      <!-- Project Header with Mini Calendar -->
      <div class="project-header">
        <div class="header-content">
          <h2>{{ project.project.title }}</h2>
          <p class="description">{{ project.project.description || 'No description available.' }}</p>
          <div class="meta">
            <p><strong>Owner:</strong> {{ ownerName }}</p> 
          </div>
        </div>
        
        <!-- Mini Calendar Widget -->
        <div class="mini-calendar-section">
          <MiniCalendarWidget 
            :projectId="props.id"
            :upcomingTasks="upcomingTasks"
            @openCalendar="openCalendarModal"
          />
        </div>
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

  <!-- Calendar Modal -->
  <CalendarModal
    v-if="showCalendarModal"
    :isVisible="showCalendarModal"
    :projectId="props.id"
    :projectTitle="project.project.title"
    @close="closeCalendarModal"
  />
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'

import TaskList from '@/components/dashboard/TaskList.vue'
import TaskStats from '@/components/dashboard/TaskStats.vue'
import TaskDetailsModal from '@/components/dashboard/TaskDetailsModal.vue'
import MiniCalendarWidget from '../MiniCalendarWidget.vue'
import CalendarModal from '../CalendarModal.vue'

const props = defineProps({ id: String })  // route param
const project = ref(null)
const tasks = ref([])
const isLoading = ref(true)
const currentUser = ref(null)
const ownerName = ref('Loading...')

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

// Calendar modal
const showCalendarModal = ref(false)

function openCalendarModal(projectId) {
  console.log('Opening calendar for project:', projectId)
  showCalendarModal.value = true
}

function closeCalendarModal() {
  showCalendarModal.value = false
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

// Upcoming tasks for mini calendar
const upcomingTasks = computed(() => {
  const now = new Date()
  const oneWeekFromNow = new Date()
  oneWeekFromNow.setDate(now.getDate() + 7)
  
  return tasks.value.filter(task => {
    if (!task.deadline) return false
    const deadline = new Date(task.deadline)
    return deadline >= now && deadline <= oneWeekFromNow && task.status !== 'completed'
  })
})

async function fetchOwnerName(ownerId) {
    if (!ownerId) {
        ownerName.value = 'System/Unknown'
        return
    }

    try {
        // Use the suggested API endpoint to fetch the profile
        const res = await fetch(`http://localhost:5000/api/profiles/${ownerId}`)
        if (!res.ok) {
            // Include status code in error for better debugging
            throw new Error(`Failed to fetch profile for ID ${ownerId}. Status: ${res.status}`)
        }
        const profile = await res.json()
        // Use the full name or a suitable fallback
        ownerName.value = profile.profile.fullname
    } catch (err) {
        console.error('Error fetching owner profile:', err)
        ownerName.value = `Error: User ID ${ownerId}`
    }
}

// --- Fetch Project & Tasks ---
onMounted(async () => {
  try {
    // 1. Get current user
    const profileStr = sessionStorage.getItem('profile')
    if (!profileStr) throw new Error('No user profile found')
    currentUser.value = JSON.parse(profileStr) 

    // 2. Fetch project data
    if (history.state?.projectData) {
      project.value = history.state.projectData
    } else {
      const res = await fetch(`http://localhost:5000/api/projects/${props.id}`)
      project.value = await res.json()
    }
    
    // --- OWNER NAME FIX ---
    const projectData = project.value?.project
    // 🔑 REVISED: Use projectData.owner field as the ID.
    const projectOwnerId = projectData?.owner; 
    
    if (projectData && projectOwnerId) {
        // We now call the profile API with the ID obtained from the project data.
        await fetchOwnerName(projectOwnerId)
    } else {
        ownerName.value = 'Owner ID Missing in Project Data'
    }

    // 3. Fetch tasks (already fixed in previous step)
    const projectId = props.id;
    const userId = currentUser.value.id; 

    if (!userId) {
        console.error("Current User ID is missing, cannot fetch tasks.");
        tasks.value = [];
        return;
    }
    
    const tasksUrl = `http://localhost:5000/api/tasks/userTaskByProject?projectId=${projectId}&owner=${userId}&createdBy=${userId}`;
    
    const tasksRes = await fetch(tasksUrl);
    
    if (!tasksRes.ok) {
        const errorText = await tasksRes.text();
        console.error(`Task fetch failed with status ${tasksRes.status}.`, errorText);
        tasks.value = [];
        return;
    }
    
    const taskData = await tasksRes.json();
    tasks.value = taskData.task || [];

  } catch (err) {
    console.error('Error loading project or tasks:', err);
    ownerName.value = 'Error loading project';
    tasks.value = [];
  } finally {
    isLoading.value = false;
  }
})
</script>

<style scoped>
.project-details-container {
  padding: 1.5rem;
}

.project-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 2rem;
  margin-bottom: 1.5rem;
}

.header-content {
  flex: 1;
}

.mini-calendar-section {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
}

.description {
  color: #666;
  margin-bottom: 1rem;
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

/* Responsive design */
@media (max-width: 768px) {
  .project-header {
    flex-direction: column;
    gap: 1rem;
  }
  
  .mini-calendar-section {
    justify-content: center;
  }
  
  .meta {
    flex-direction: column;
    gap: 0.5rem;
  }
}
</style>
