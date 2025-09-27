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

        <TeamTasks v-if="showTeamTasks" :tasks="teamTasks" :department="user.department" />
        <TaskStats :cards="statsCards" />

        <div class="row">
          <!-- Task creation form -->
          <div class="col-lg-4">
            <TaskForm :collaborators="collaborators" @addTask="addTask" />
          </div>

          <!-- Task list -->
          <div class="col-lg-8">
            <TaskList
              :active-tasks="activeTasks"
              :completed-tasks="completedTasks"
              @view="viewTaskDetails"
              @toggle="toggleComplete"
              @delete="confirmDeleteTask"
            />
          </div>
        </div>

        <ProjectsList :projects="userProjects" :getEmployeeName="getEmployeeName" />
      </div>
    </main>

    <!-- Modals -->
    <TaskDetailsModal
      v-if="showDetailsModal"
      :task="selectedTask"
      @close="closeDetails"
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
import { ref, onMounted, computed } from "vue"
import axios from "axios"

import HeaderBar from "@/components/dashboard/HeaderBar.vue"
import ActivityLog from "@/components/dashboard/ActivityLog.vue"
import TeamTasks from "@/components/dashboard/TeamTasks.vue"
import TaskStats from "@/components/dashboard/TaskStats.vue"
import TaskForm from "@/components/dashboard/TaskForm.vue"
import TaskList from "@/components/dashboard/TaskList.vue"
import ProjectsList from "@/components/dashboard/ProjectsList.vue"
import TaskDetailsModal from "@/components/dashboard/TaskDetailsModal.vue"
import DeleteTaskModal from "@/components/dashboard/DeleteTaskModal.vue"

const props = defineProps({
  user: { type: Object, required: true },
  projectId: { type: Number, required: true },
})

/* ---------------- State ---------------- */
const employees = ref<any[]>([])
const tasks = ref<any[]>([])
const projects = ref<any[]>([])
const projectId = ref<number | null>(null)
const collaborators = ref<any[]>([])
const teamTasks = ref<any[]>([])

const activeTab = ref<"tasks" | "activity">("tasks")
const searchQuery = ref("")

// Delete modal
const showDeleteModal = ref(false)
const taskToDelete = ref<any | null>(null)
const isDeleting = ref(false)

// Details modal
const showDetailsModal = ref(false)
const selectedTask = ref<any | null>(null)

/* ---------------- Lifecycle ---------------- */
onMounted(async () => {
  // Sample tasks
  tasks.value = [
    {
      id: 1,
      title: "Complete project documentation",
      description: "Write comprehensive documentation for the new project",
      priority: "high",
      dueDate: "2025-09-30",
      completed: false,
      status: "active",
      assignedTo: props.user.id,
      department: props.user.department,
      auditLog: [
        {
          id: 1,
          userName: props.user.fullname,
          description: 'created task "Complete project documentation"',
          timestamp: new Date().toISOString(),
        },
      ],
    },
    {
      id: 2,
      title: "Review code changes",
      description: "Review pull requests from team members",
      priority: "medium",
      dueDate: "2025-09-25",
      completed: true,
      status: "completed",
      assignedTo: props.user.id,
      department: props.user.department,
      auditLog: [
        {
          id: 2,
          userName: props.user.fullname,
          description: 'completed task "Review code changes"',
          timestamp: new Date().toISOString(),
        },
      ],
    },
  ]

  // Sample team tasks
  teamTasks.value = [
    {
      id: 3,
      title: "Team Meeting Preparation",
      description: "Prepare agenda for weekly team meeting",
      priority: "medium",
      dueDate: "2025-09-28",
      completed: false,
      status: "active",
      assignedTo: "John Doe",
      assignedToName: "John Doe",
      department: "IT",
    },
    {
      id: 4,
      title: "Client Presentation",
      description: "Create presentation slides for client meeting",
      priority: "high",
      dueDate: "2025-09-27",
      completed: false,
      status: "active",
      assignedTo: "Jane Smith",
      assignedToName: "Jane Smith",
      department: "Sales",
    },
  ]

  await fetchUserProject()
  await fetchCollaborators()
})

/* ---------------- API Calls ---------------- */
async function fetchUserProject() {
  try {
    const response = await axios.get(
      `http://localhost:5000/api/projects/user/${props.user.id}`
    )
    if (response.data?.projects?.length > 0) {
      projectId.value = response.data.projects[0].project_id
      await fetchCollaborators()
    }
  } catch (err) {
    console.error("Error fetching user project:", err)
  }
}

async function fetchCollaborators() {
  if (!projectId.value) return
  try {
    const response = await axios.get(
      `http://localhost:5000/api/projects/${projectId.value}/collaborators`
    )
    collaborators.value = response.data.collaborators
  } catch (err) {
    console.error("Error fetching collaborators:", err)
  }
}

/* ---------------- Computed ---------------- */
const filteredTasks = computed(() =>
  tasks.value.filter(
    (t) =>
      !searchQuery.value ||
      t.title.toLowerCase().includes(searchQuery.value.toLowerCase())
  )
)
const activeTasks = computed(() =>
  filteredTasks.value.filter((t) => t.status !== "completed")
)
const completedTasks = computed(() =>
  filteredTasks.value.filter((t) => t.status === "completed")
)
const highPriorityTasks = computed(() =>
  activeTasks.value.filter((t) => t.priority === "high")
)
const userProjects = computed(() =>
  projects.value.filter(
    (p) =>
      p.owner === props.user.id || p.teamMembers?.includes(props.user.id)
  )
)
const allAuditEntries = computed(() =>
  tasks.value.flatMap((t) => t.auditLog || []).slice(-20)
)

const showTeamTasks = computed(() => {
  const isAuthorizedRole = ["manager", "director"].includes(props.user.role)
  const isRelevantDepartment = ["IT", "Sales"].includes(props.user.department)
  return isAuthorizedRole && isRelevantDepartment
})

const statsCards = computed(() => [
  {
    title: "Active Tasks",
    count: activeTasks.value.length,
    subtitle: `${highPriorityTasks.value.length} high priority`,
  },
  { title: "Completed", count: completedTasks.value.length },
  { title: "High Priority", count: highPriorityTasks.value.length },
])

/* ---------------- Methods ---------------- */
function addTask(task: any) {
  const newTask = {
    ...task,
    id: Date.now(),
    status: "active",
    completed: false,
    createdBy: props.user.id,
    createdAt: new Date().toISOString(),
    auditLog: [
      {
        id: Date.now(),
        userName: props.user.fullname,
        description: `created task "${task.title}"`,
        timestamp: new Date().toISOString(),
      },
    ],
  }
  tasks.value.push(newTask)
}

function toggleComplete(task: any) {
  const newStatus = task.status === "completed" ? "active" : "completed"
  changeTaskStatus(task, newStatus)
}

function changeTaskStatus(task: any, newStatus: string) {
  if (task.status === newStatus) return
  const auditEntry = {
    id: Date.now(),
    userName: props.user.fullname,
    description: `changed status from "${task.status}" to "${newStatus}"`,
    timestamp: new Date().toISOString(),
  }
  task.status = newStatus
  task.completed = newStatus === "completed"
  if (!task.auditLog) task.auditLog = []
  task.auditLog.push(auditEntry)
}

function viewTaskDetails(taskId: number) {
  selectedTask.value = tasks.value.find((t) => t.id === taskId) || null
  showDetailsModal.value = true
}

function closeDetails() {
  showDetailsModal.value = false
  selectedTask.value = null
}

function confirmDeleteTask(task: any) {
  taskToDelete.value = task
  showDeleteModal.value = true
}

function cancelDelete() {
  showDeleteModal.value = false
  taskToDelete.value = null
  isDeleting.value = false
}

async function deleteTask() {
  if (!taskToDelete.value) return
  isDeleting.value = true
  try {
    tasks.value = tasks.value.filter((t) => t.id !== taskToDelete.value.id)
    console.log("Task deleted:", taskToDelete.value.title)
    showDeleteModal.value = false
    taskToDelete.value = null
  } finally {
    isDeleting.value = false
  }
}

function getEmployeeName(id: number) {
  return employees.value.find((e) => e.id === id)?.fullname || "Unknown"
}

</script>
