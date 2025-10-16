<template>
  <div class="min-vh-100 d-flex flex-column bg-light">
    <HeaderBar :user="user" :activeTab="activeTab" @switchTab="activeTab = $event" />

    <main class="container-fluid flex-grow-1 py-4">
      <ActivityLog v-if="activeTab === 'activity'" :entries="allAuditEntries" />
      <div v-else>
        <input
          type="text"
          v-model="searchQuery"
          class="form-control mb-3"
          placeholder="Search tasks..."
        />
        
        <TaskStats :cards="statsCards" />

        <TeamTasks
          v-if="showTeamTasks"
          :userId="props.user.id"
          :department="props.user.department"
          @view="viewTaskDetails"
        />

        <div class="row">
          <!-- Task creation form -->
          <div class="col-lg-5">
            <TaskForm 
              :collaborators="collaborators"
              :user="{ id: userProfile.id, role_id: userProfile.role_id}"
              :projects="projects"
              :project-id="currentProjectId"
              @add-task="addTask"
            />
          </div>

          <!-- Task list -->
          <div class="col-lg-7">
            <TaskList
              :unassigned-tasks="unassignedTasks"
              :ongoing-tasks="ongoingTasks"
              :under-review-tasks="underReviewTasks"
              :completed-tasks="completedTasks"
              :user-id="userProfile.id"
              :role-id="userProfile.role_id"
              :all-profiles="allProfiles"
              @view="viewTaskDetails"
              @toggle="toggleComplete"
              @delete="confirmDeleteTask"
              @save="updateTask"
              @statusChanged="moveTask"
            />
          </div>
        </div>
      </div>
    </main>

    <!-- Modals -->
    <TaskDetailsModal
        v-if="showDetailsModal && selectedTaskId"
        :task-id="selectedTaskId"
        :current-user="userProfile"
        :collaborators="collaborators"
        @close="closeDetails"
        @viewSubtask="selectedTaskId = $event; showDetailsModal = true"
    />

    <DeleteTaskModal
      v-if="showDeleteModal" 
      :task="taskToDelete"
      :loading="isDeleting"
      @cancel="cancelDelete"
      @confirm="deleteTask"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue"
import axios from "axios"

import HeaderBar from "@/components/dashboard/HeaderBar.vue"
import ActivityLog from "@/components/dashboard/ActivityLog.vue"
import TeamTasks from "@/components/dashboard/TeamTasks.vue"
import TaskStats from "@/components/dashboard/TaskStats.vue"
import TaskForm from "@/components/dashboard/TaskForm.vue"
import TaskList from "@/components/dashboard/TaskList.vue"
import TaskDetailsModal from "@/components/dashboard/TaskDetailsModal.vue"
import DeleteTaskModal from "@/components/dashboard/DeleteTaskModal.vue"

const props = defineProps({
  user: { type: Object, required: true },
  projectId: { type: Number, required: false, default: null }
})

/* ---------------- State ---------------- */
const employees = ref<any[]>([])
const tasks = ref<any[]>([])
const projects = ref<any[]>([])
const currentProjectId = ref<number | null>(props.projectId || null)
const collaborators = ref<Array<{ id: string, fullname: string }>>([])
const teamTasks = ref<any[]>([])
const allProfiles = ref<any[]>([])

const activeTab = ref<"tasks" | "activity">("tasks")
const searchQuery = ref("")

// Delete modal
const showDeleteModal = ref(false)
const taskToDelete = ref<any | null>(null)
const isDeleting = ref(false)

// Details modal
const showDetailsModal = ref(false)
const selectedTaskId = ref<number | null>(null)

const userProfile = ref({
  id: props.user.id || '',
  fullname: props.user.fullname || 'Unknown',
  role_id: props.user.role_id || 0,
  department_id: props.user.department_id || 0
})

function viewTaskDetails(taskId: number) {
  selectedTaskId.value = taskId
  showDetailsModal.value = true
}


/* ---------------- Lifecycle ---------------- */
onMounted(async () => {
  // load tasks/projects/collaborators on mount
  await fetchTasks()
  await fetchProjects()
  await fetchCollaborators()
  await fetchAllProfiles()
  updateTeamTasks()
  await loadUserProfile()
})

/* ---------------- API Calls ---------------- */
// In your Dashboard's onMounted or parent component
async function loadUserProfile() {
  try {
    const res = await axios.get(`http://localhost:5000/api/profiles/${props.user.id}`)
    console.log('Profile API response:', res.data.profile) // Debug log
    
    // Update userProfile with the fetched data
    userProfile.value = {
      id: res.data.profile.id || props.user.id,
      fullname: res.data.profile.fullname || props.user.fullname,
      role_id: res.data.profile.role_id || props.user.role_id,
      department_id: res.data.profile.department_id || props.user.department_id
    }
    
    console.log('Final userProfile:', userProfile.value)
  } catch (err) {
    console.error('Error loading profile:', err)
  }
}

async function fetchTasks() {
  try {
    const res = await axios.get(`http://localhost:5000/api/tasks/userTasksIncludingCollaborator?userId=${props.user.id}`)
    const rawTasks = res.data.task
    tasks.value = rawTasks
    console.log("Tasks loaded:", tasks.value)
  } catch (err) {
    console.error("Error fetching tasks:", err)
    tasks.value = []
  }
}

async function fetchProjects() {
  try {
    const res = await axios.get(`http://localhost:5000/api/projects/user/${props.user.id}`)
    projects.value = res.data.projects || [];
    console.log('Fetched projects:', projects.value);
    
    // Use props.projectId instead of first project
    if (props.projectId) {
      currentProjectId.value = props.projectId
      await fetchCollaborators()
    }
  } catch (err: any) {
    console.error("Error fetching projects:", err.response?.data || err);
    projects.value = [];
  }
}

async function fetchCollaborators() {
  if (!currentProjectId.value) {
    console.log('No project ID available')
    return
  }

  try {
    const res = await axios.get(`http://localhost:5000/api/projects/${currentProjectId.value}/collaborators`);
    collaborators.value = res.data.collaborators || [];
    console.log('Fetched collaborators:', collaborators.value)
  } catch (err: any) {
    console.error("Error fetching collaborators:", err.response?.data || err);
    collaborators.value = [];
  }
}

async function fetchAllProfiles() {
  try {
    const res = await axios.get(`http://localhost:5000/api/profiles`) // returns all staff
    allProfiles.value = res.data.profiles || []
    console.log("All profiles loaded:", allProfiles.value)
  } catch (err) {
    console.error("Error fetching profiles:", err)
  }
}

// Add this watch to handle project changes
watch(currentProjectId, async (newId) => {
  if (newId) {
    await fetchCollaborators()
  }
}, { immediate: true })

async function addTask(task: any) {
  try {

    const resolvedOwner = task.owner && task.owner.trim() !== "" ? task.owner : props.user.id;

    const payload = {
      ...task,
      createdBy: props.user.id,
      owner: resolvedOwner,
      project_id: currentProjectId.value,
    }
    
    console.log('Sending payload:', payload);
    
    const res = await axios.post("http://localhost:5000/api/tasks", payload)
    tasks.value.push(res.data.task)
  } catch (error) {
     console.error('Task creation error:', {
        message: error.message,
        statusCode: error.statusCode,
        details: error.details,
        stack: error.stack
      });
  }
}

async function toggleComplete(task: any) {
  // Define valid transitions
  const nextStatusMap: Record<string, string> = {
    unassigned: "ongoing",
    ongoing: "under review",
    "under review": "completed",
    completed: "ongoing" 
  };

  const nextStatus = nextStatusMap[task.status] || "ongoing";

  try {
    const payload: any = {
      status: nextStatus,
    };

    // If completed, set timestamp; otherwise clear it
    if (nextStatus === "completed") {
      payload.completed_datetime = new Date().toISOString();
    } else {
      payload.completed_datetime = null;
    }

    const res = await axios.patch(
      `http://localhost:5000/api/tasks/${task.id}`,
      payload
    );


    Object.assign(task, res.data.task);
  } catch (err) {
    console.error("Error updating task status:", err.response?.data || err.message);
  }
}

// move between active and completed
function moveTask(task: any) {
  const idx = tasks.value.findIndex((t) => t.id === task.id)
  if (idx !== -1) {
    tasks.value[idx] = { ...tasks.value[idx], status: task.status }
  }
}
async function deleteTask() {
  if (!taskToDelete.value) return
  isDeleting.value = true
  try {
    await axios.delete(`http://localhost:5000/api/tasks/${taskToDelete.value.id}`, {
      data: { userName: props.user.fullname },
    })
    tasks.value = tasks.value.filter((t) => t.id !== taskToDelete.value?.id)
    showDeleteModal.value = false
    taskToDelete.value = null
  } catch (err) {
    console.error("Error deleting task:", err)
  } finally {
    isDeleting.value = false
  }
}

/* ---------------- Computed ---------------- */
const filteredTasks = computed(() =>
  tasks.value.filter(t =>
    !searchQuery.value ||
    t.title.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    (t.description?.toLowerCase().includes(searchQuery.value.toLowerCase())) ||
    (collaborators.value.find(c => c.id === t.owner)?.fullname.toLowerCase().includes(searchQuery.value.toLowerCase()))
  )
)

const unassignedTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "unassigned")
)

const ongoingTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "ongoing")
)

const underReviewTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "under review")
)

const completedTasks = computed(() =>
  (filteredTasks.value || []).filter((t) => t.status === "completed")
)
const highPriorityTasks = computed(() =>
  ongoingTasks.value.filter((t) => t.priority>7)
)

const userProjects = computed(() =>
  projects.value.filter(
    (p) => p.owner === props.user.id || p.teamMembers?.includes(props.user.id)
  )
)
const allAuditEntries = computed(() =>
  tasks.value.flatMap((t) => t.auditLog || []).slice(-20)
)

const showTeamTasks = computed(() => {
  const isAuthorizedRole = [1,2].includes(userProfile.value.role_id)
  const isRelevantDepartment = [5,2].includes(userProfile.value.department_id)
  return isAuthorizedRole && isRelevantDepartment
})

const statsCards = computed(() => [
  {
    title: "Active Tasks",
    count: ongoingTasks.value.length,
  },
  { title: "Completed", count: completedTasks.value.length },
  { title: "High Priority", count: highPriorityTasks.value.length },
])

/* ---------------- Helpers ---------------- */
function closeDetails() {
  showDetailsModal.value = false
  selectedTaskId.value = null
}

function confirmDeleteTask(task: any) {
  taskToDelete.value = task
  showDeleteModal.value = true
}

function updateTask(task: any) {
  const idx = tasks.value.findIndex((t) => t.id === task.id)
  if (idx !== -1) {
    tasks.value[idx] = { ...tasks.value[idx], ...task }
  }
}

function cancelDelete() {
  showDeleteModal.value = false
  taskToDelete.value = null
  isDeleting.value = false
}

function getEmployeeName(id: number) {
  return employees.value.find((e) => e.id === id)?.fullname || "Unknown"
}

function updateTeamTasks() {
  teamTasks.value = tasks.value.filter(
    (t) => t.department === props.user.department
  )
}
</script>
