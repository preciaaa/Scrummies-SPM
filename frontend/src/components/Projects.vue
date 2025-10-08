<template>
  <div class="projects-container">
    <div class="header">
      <div>
        <h1 class="title">Your Projects</h1>
        <p class="subtitle">Projects you own or manage in the IT department</p>
      </div>
      <button class="create-project-btn" @click="modalOpen = true">
        <span class="plus-icon">+</span>
        Create Project
      </button>
    </div>

    <div class="projects-grid">
      <div 
        v-for="project in projects" 
        :key="project.id" 
        class="project-card"
      >
        <h2 class="project-title">{{ project.title }}</h2>
        <p class="project-description">{{ project.description }}</p>

        <div class="card-footer">
          <div class="team-members">
            <span v-if="project.team_member_name" class="member-tag">
              {{ project.team_member_name }}
            </span>
          </div>
          <div class="actions">
            <button class="btn-action" @click="openCollaboratorsModal(project.id)">
              <span class="icon">👥</span> View Collaborators
            </button>
            <button class="btn-action" @click="viewDetails(project.id)">
              <span class="icon">💬</span> View Details
            </button>
          </div>
        </div>
      </div>
    </div>

    <CreateProjectModal
      :visible="modalOpen"
      :currentUser="currentUser"
      @close="modalOpen = false"
      @create="handleCreate"
    />

    <CollaboratorListModal
      :visible="collaboratorModalOpen"
      :projectId="selectedProjectId"
      @close="collaboratorModalOpen = false"
      :currentUserId="currentUser ? currentUser.id : null"
      :currentUserDepartment="currentUser ? currentUser.department_id : null"
      :isOwner="isCurrentUserOwner"
    />
  </div>
</template>

<script>
import CreateProjectModal from './project/createProjectModal.vue'
import CollaboratorListModal from './project/collaboratorListModal.vue'

export default {
  components: { 
    CreateProjectModal,
    CollaboratorListModal 
  },
  data() {
    return {
      modalOpen: false,
      collaboratorModalOpen: false,
      selectedProjectId: null,
      selectedProject: null,
      currentUser: null,
      projects: []
    }
  },
  computed: {
    isCurrentUserOwner() {
      if (!this.selectedProject || !this.currentUser) {
        return false;
      }
      return this.selectedProject.owner === this.currentUser.id;
    }
  },
  mounted() {
    this.loadCurrentUser();
    this.fetchProjects();
  },
  methods: {
    async loadCurrentUser() {
      try {
        console.log('🔍 Loading current user...');
        
        const userStr = sessionStorage.getItem('profile');
        if (userStr) {
          this.currentUser = JSON.parse(userStr);
          console.log('✅ User loaded from sessionStorage:', this.currentUser);
          return;
        }

        const token = sessionStorage.getItem('profile');
        if (!token) {
          console.warn('⚠️ No token found. User may not be logged in.');
          return;
        }

        const response = await fetch('/api/profiles/auth/currentUser', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
        });

        if (response.ok) {
          const data = await response.json();
          this.currentUser = data.profile;
          console.log('✅ User loaded from API:', this.currentUser);
          
          sessionStorage.setItem('user', JSON.stringify(this.currentUser));
        } else {
          console.warn('⚠️ Failed to load user from API');
        }
      } catch (error) {
        console.error('❌ Error loading current user:', error);
      }
    },

    async fetchProjects() {
      try {
        const response = await fetch('/api/projects');
        if (response.ok) {
          const data = await response.json();
          this.projects = data.projects;
          console.log('✅ Projects loaded:', this.projects);
        }
      } catch (error) {
        console.error('❌ Error fetching projects:', error);
      }
    },

    async handleCreate(project) {
      console.log('Project created:', project);
      await this.fetchProjects();
      this.modalOpen = false;
    },

    async openCollaboratorsModal(projectId) {
      this.selectedProjectId = projectId;
      this.selectedProject = this.projects.find(p => p.id === projectId);
      console.log('🔍 Selected project:', this.selectedProject);
      console.log('👤 Current user:', this.currentUser);
      console.log('🔑 Is owner:', this.isCurrentUserOwner);
      this.collaboratorModalOpen = true;
    },

    viewDetails(projectId) {
      this.$router.push(`/projects/${projectId}`);
    }
  }
}
</script>

<style scoped>
.projects-container {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
}

.title {
  font-size: 1.875rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: #18181b;
}

.subtitle {
  font-size: 1rem;
  color: #71717a;
  margin: 0;
}

.create-project-btn {
  display: flex;
  align-items: center;
  background-color: #18181b;
  color: #fff;
  font-weight: 600;
  padding: 0.625rem 1.25rem;
  border-radius: 9999px;
  border: none;
  cursor: pointer;
  transition: background-color 0.2s;
}

.create-project-btn:hover {
  background-color: #27272a;
}

.plus-icon {
  font-size: 1.2em;
  margin-right: 0.5em;
}

/* UPDATED: 3 columns per line */
.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 1.5rem;
}

/* For exactly 3 columns on larger screens, use media query: */
@media (min-width: 1200px) {
  .projects-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.project-card {
  background: white;
  border: 1px solid #e4e4e7;
  border-radius: 0.75rem;
  padding: 1.5rem;
  transition: box-shadow 0.2s;
}

.project-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
}

.project-title {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0;
  color: #18181b;
}

.badges {
  display: flex;
  gap: 0.5rem;
}

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: lowercase;
}

.badge-status.active {
  background-color: #18181b;
  color: white;
}

.badge-status.planning {
  background-color: #e0e7ff;
  color: #3730a3;
}

.badge-priority.high {
  background-color: #fee2e2;
  color: #991b1b;
}

.badge-priority.medium {
  background-color: #fef3c7;
  color: #92400e;
}

.project-description {
  color: #52525b;
  font-size: 0.875rem;
  line-height: 1.5;
  margin-bottom: 1rem;
}

.project-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background-color: #fafafa;
  border-radius: 0.5rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.meta-label {
  font-size: 0.75rem;
  color: #71717a;
  font-weight: 500;
}

.meta-value {
  font-size: 0.875rem;
  color: #18181b;
  font-weight: 500;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
  border-top: 1px solid #e4e4e7;
}

.team-members {
  display: flex;
  gap: 0.5rem;
}

.member-tag {
  background-color: #f4f4f5;
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  color: #18181b;
}

.actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.btn-action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: 1px solid #e4e4e7;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font-size: 0.875rem;
  transition: background-color 0.2s;
}

.btn-action:hover {
  background-color: #f4f4f5;
}

.status-select {
  padding: 0.5rem 1rem;
  border: 1px solid #e4e4e7;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  cursor: pointer;
  background-color: white;
}

.btn-transfer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: 1px solid #e4e4e7;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-transfer:hover {
  background-color: #f4f4f5;
}

.icon {
  font-size: 1rem;
}
</style>
