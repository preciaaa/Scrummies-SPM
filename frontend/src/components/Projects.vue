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
            <button class="btn-action" @click="viewDetails(project.id)">
              <span class="icon">💬</span> View Details
            </button>
          </div>
        </div>
      </div>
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
            <button class="btn-action" @click="viewDetails(project.id)">
              <span class="icon">💬</span> View Details
            </button>
          </div>
        </div>
      </div>
    </div>

    <ProjectView />
    <CreateProjectModal
      :visible="modalOpen"
      :currentUser="currentUser"
      @close="modalOpen = false"
      @create="handleCreate"
    />
  </div>
</template>

<script>
import CreateProjectModal from './project/createProjectModal.vue'

export default {
  components: { CreateProjectModal },
  data() {
    return {
      modalOpen: false,
      currentUser: null,
      projects: []
    }
  },
  mounted() {
    // Load current user when component mounts
    this.loadCurrentUser();
    this.fetchProjects();
  },
  methods: {
    async loadCurrentUser() {
      try {
        console.log('🔍 Loading current user...');
        
        // Option 1: Get from sessionStorage (if you store user there after login)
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
          
          // Save to sessionStorage for future use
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

    async handleCreate(data) {
      console.log('Creating project with data:', data);
      
      try {
        const response = await fetch('/api/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            title: data.name,
            description: data.description,
            teamMembers: data.teamMembers
          })
        });

        const result = await response.json();
        console.log('Project creation response:', result);
        const projectId = result.project.id;

        // Add team members
        if(data.teamMembers && data.teamMembers.length > 0) {
          for (const memberId of data.teamMembers) {
            try {
              const collabResponse = await fetch('/api/projects/project_collaborators', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  project_id: projectId,
                  collaborator_id: memberId
                })
              });
              
              if (collabResponse.ok) {
                console.log(`✅ Successfully invited member ID: ${memberId}`);
              }
            } catch (error) {
              console.error('❌ Error inviting collaborator:', error);
            }
          }
        }

        // Refresh the projects list to show the new project
        await this.fetchProjects();
        
        this.modalOpen = false;

        // At the end of handleCreate, replace the hard refresh line with:
        window.location.href = window.location.href.split('?')[0] + '?t=' + new Date().getTime();


      } catch (error) {
        console.error('❌ Error creating project:', error);
      }
    },

    formatDate(dateString) {
      if (!dateString) return 'N/A';
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        month: '2-digit', 
        day: '2-digit', 
        year: 'numeric' 
      });
    },

    getStatusClass(status) {
      return status ? status.toLowerCase() : 'active';
    },

    getPriorityClass(priority) {
      return priority ? priority.toLowerCase() : 'high';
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

.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(600px, 1fr));
  gap: 1.5rem;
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
