<template>
  <div class="project-view-container">
    <!-- Summary statistics -->
    <div class="stats-container">
      <div class="stat-card">
        <h3>{{ totalProjects }}</h3>
        <p>Total Projects</p>
      </div>
      <div class="stat-card">
        <h3>{{ ongoingProjects }}</h3>
        <p>Ongoing Projects</p>
      </div>
      <div class="stat-card">
        <h3>{{ avgTasksPerProject }}</h3>
        <p>Avg. Ongoing Tasks / Project</p>
      </div>
    </div>

    <hr />

    <!-- Project Cards -->
    <div v-if="projects.length === 0" class="empty-state">
      <p>No projects yet! 🎉</p>
    </div>

    <div class="project-grid">
      <div v-for="project in projects" :key="project.id" class="project-card" @click="goToProject(project)">
        <div class="card-header">
          <h4>{{ project.title }}</h4>
          <span class="badge" :class="getStatusClass(project.status)">
            {{ project.status }}
          </span>
        </div>
        <p class="description">{{ project.description || "No description" }}</p>
        <div class="card-footer">
          <p><strong>Tasks:</strong> {{ project.taskCount }}</p>
          <p><strong>Owner:</strong> {{ project.owner || "Unknown" }}</p>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
    import { ref, computed, onMounted } from 'vue'
    import { useRouter } from 'vue-router'

    const router = useRouter()
    const projects = ref([])
    const currentUser = ref(null)
    const isLoading = ref(true)

    // --- Fetch Projects + Task Info ---
    async function loadProjects() {
    try {
        const profileStr = sessionStorage.getItem('profile')
        if (!profileStr) {
        console.warn('⚠️ No user profile found in sessionStorage')
        isLoading.value = false
        return
        }

        currentUser.value = JSON.parse(profileStr)
        const userId = currentUser.value.id

        // Step 1: Fetch all projects
        const res = await fetch(`/api/projects/user/${userId}`)
        if (!res.ok) throw new Error('Failed to fetch projects')
        const data = await res.json()
        const baseProjects = data.projects || []

        // Step 2: For each project, get task count (in parallel)
        const projectsWithTasks = await Promise.all(
        baseProjects.map(async (proj) => {
            try {
            const taskRes = await fetch(
                `/api/tasks/userTaskByProject?projectId=${proj.id}`
            )
            if (!taskRes.ok) throw new Error('Task fetch failed')
            const taskData = await taskRes.json()
            const tasks = taskData.task || []

            const ongoingTasks = tasks.filter(
                (t) => t.status?.toLowerCase() === 'ongoing'
            ).length

            return {
                ...proj,
                taskCount: tasks.length,
                ongoingTasks,
            }
            } catch (err) {
            console.warn(`⚠️ Failed to fetch tasks for project ${proj.id}`, err)
            return { ...proj, taskCount: 0, ongoingTasks: 0 }
            }
        })
        )

        projects.value = projectsWithTasks
    } catch (err) {
        console.error('❌ Error loading projects:', err)
    } finally {
        isLoading.value = false
    }
    }

    // --- Computed Stats ---
    const totalProjects = computed(() => projects.value.length)

    const ongoingProjects = computed(() =>
    projects.value.filter((p) => p.status?.toLowerCase() === 'ongoing').length
    )

    const avgTasksPerProject = computed(() => {
    if (projects.value.length === 0) return 0
    const totalOngoingTasks = projects.value.reduce(
        (sum, p) => sum + (p.ongoingTasks || 0),
        0
    )
    return (totalOngoingTasks / projects.value.length).toFixed(1)
    })

    // --- Helpers ---
    function goToProject(project) {
        router.push({
            name: 'ProjectDetails',
            params: { id: project.id },
            state: { projectData: project } 
        })
    }


    function getStatusClass(status) {
      switch (status?.toLowerCase()) {
          case 'ongoing':
          return 'badge-warning'
          case 'completed':
          return 'badge-success'
          case 'planning':
          return 'badge-info'
          default:
          return 'badge-secondary'
      }
    }

    // Lifecycle hook
    onMounted(loadProjects)
</script>


<style scoped>
.project-view-container {
  padding: 1rem;
}

.stats-container {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.stat-card {
  flex: 1;
  background: #f9fafb;
  border-radius: 8px;
  padding: 1rem;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
}

.stat-card h3 {
  margin: 0;
  font-size: 1.8rem;
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}

.project-card {
  background: #fff;
  border-radius: 8px;
  padding: 1rem;
  box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.project-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 4px 8px rgba(0,0,0,0.15);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.description {
  color: #555;
  margin: 0.5rem 0;
}

.card-footer {
  font-size: 0.9rem;
  color: #666;
}

.badge {
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  text-transform: capitalize;
  font-size: 0.8rem;
}

.badge-warning {
  background-color: #ffc107;
  color: #000;
}
.badge-success {
  background-color: #28a745;
  color: #fff;
}
.badge-info {
  background-color: #17a2b8;
  color: #fff;
}
.badge-secondary {
  background-color: #6c757d;
  color: #fff;
}

.empty-state {
  text-align: center;
  color: #888;
  font-style: italic;
}
</style>
