<template>
  <div class="projects-container">
    <!-- Debug Info - Always show for testing -->
    <!-- <div style="background: #fff3cd; padding: 15px; margin-bottom: 20px; border-radius: 4px; font-size: 13px; border: 2px solid #ffc107;">
      <strong>🔍 Debug Info:</strong><br>
      Current User ID: {{ currentUser?.id || 'Not loaded' }}<br>
      User Profile Loaded: {{ userProfile ? 'Yes ✅' : 'No ❌' }}<br>
      User Profile Role ID: {{ userProfile?.role_id || 'Not available' }}<br>
      Is Director Check: {{ isDirector ? 'Yes ✅' : 'No ❌' }}<br>
      Button Should Show: {{ isDirector ? 'YES ✅' : 'NO ❌' }}<br>
      <button @click="manualFetchProfile" class="btn btn-primary mt-2">
        🔄 Refresh Profile
      </button>
    </div> -->

    <div class="header">
      <div>
        <h1 class="title">Your Projects</h1>
        <p class="subtitle">Projects you own or manage in the IT department</p>
      </div>
      <div class="header-actions">
        <!-- Export Projects Overview Report Component -->
        <ExportProjectsOverview :is-director="isDirector" />
        
        <button class="btn btn-primary create-project-btn" @click="modalOpen = true">
          <span class="plus-icon">+</span>
          Create Project
        </button>
      </div>
    </div>

    <!-- Search and Filter Bar -->
    <div class="search-filter-bar">
      <div class="search-box">
        <svg class="search-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <circle cx="11" cy="11" r="8"></circle>
          <path d="m21 21-4.35-4.35"></path>
        </svg>
        <input 
          type="text" 
          v-model="searchQuery"
          placeholder="Search projects by name or description..."
          class="search-input"
        />
        <button v-if="searchQuery" @click="searchQuery = ''" class="clear-search">
          ×
        </button>
      </div>
      <select v-model="sortBy" class="sort-select">
        <option value="newest">Newest First</option>
        <option value="oldest">Oldest First</option>
        <option value="name-asc">Name (A-Z)</option>
        <option value="name-desc">Name (Z-A)</option>
      </select>
    </div>

    <div class="projects-grid">
      <div 
        v-for="project in filteredProjects" 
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
            <button class="btn btn-outline-secondary btn-sm btn-action" @click="openCollaboratorsModal(project.id)" title="View team members">
              <i class="bi bi-people"></i> Collaborators
            </button>
            <button class="btn btn-outline-primary btn-sm btn-action" @click="viewDetails(project.id)" title="View project details">
              <i class="bi bi-eye"></i> Details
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
      @ownership-transferred="handleOwnershipTransferred"
    />

    <!-- Notification -->
    <div v-if="notification.show" :class="['notification', notification.type]">
      {{ notification.message }}
    </div>
  </div>
</template>

<script>
import CreateProjectModal from './project/createProjectModal.vue'
import CollaboratorListModal from './project/collaboratorListModal.vue'
import ExportProjectsOverview from './project/ExportProjectsOverview.vue'

export default {
  components: { 
    CreateProjectModal,
    CollaboratorListModal,
    ExportProjectsOverview
  },
  data() {
    return {
      modalOpen: false,
      collaboratorModalOpen: false,
      selectedProjectId: null,
      selectedProject: null,
      currentUser: null,
      userProfile: null, // Full user profile with role_id
      projects: [],
      searchQuery: '',
      sortBy: 'newest',
      notification: {
        show: false,
        message: '',
        type: 'success'
      }
    }
  },
  computed: {
    filteredProjects() {
      let filtered = [...this.projects];

      // Apply search filter
      if (this.searchQuery.trim()) {
        const query = this.searchQuery.toLowerCase();
        filtered = filtered.filter(project => 
          project.title?.toLowerCase().includes(query) ||
          project.description?.toLowerCase().includes(query)
        );
      }

      // Apply sorting
      switch(this.sortBy) {
        case 'newest':
          filtered.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
          break;
        case 'oldest':
          filtered.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
          break;
        case 'name-asc':
          filtered.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
          break;
        case 'name-desc':
          filtered.sort((a, b) => (b.title || '').localeCompare(a.title || ''));
          break;
      }

      return filtered;
    },
    isCurrentUserOwner() {
      if (!this.selectedProject || !this.currentUser) {
        return false;
      }
      return this.selectedProject.owner === this.currentUser.id;
    },
    // Check if current user is a Director (role_id = 1)
    isDirector() {
      if (!this.userProfile) return false;
      console.log('🔍 Checking director status:', {
        userProfile: this.userProfile,
        role_id: this.userProfile.role_id
      });
      return this.userProfile.role_id === 1;
    }
  },
  watch: {
    userProfile: {
      handler(newVal) {
        console.log('👀 userProfile changed:', newVal);
        if (newVal && newVal.role_id) {
          console.log('🎯 Role ID detected:', newVal.role_id);
          console.log('🎯 Is Director:', newVal.role_id === 1);
          // Force component update to ensure button shows
          this.$forceUpdate();
        }
      },
      deep: true,
      immediate: true
    }
  },
  mounted() {
    this.loadCurrentUser();
    this.fetchUserProfile(); // Fetch full profile with role_id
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

    async fetchUserProfile() {
      try {
        // Get user ID from sessionStorage
        const userStr = sessionStorage.getItem('profile');
        if (!userStr) {
          console.warn('⚠️ No user profile in sessionStorage');
          return;
        }

        const user = JSON.parse(userStr);
        const userId = user.id;

        if (!userId) {
          console.warn('⚠️ No user ID found in sessionStorage');
          return;
        }

        console.log('🔍 Fetching full profile for user ID:', userId);

        // Fetch full profile from backend API (using localhost:5000)
        const response = await fetch(`http://localhost:5000/api/profiles/${userId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch user profile');
        }

        const data = await response.json();
        console.log('📦 Full API response:', data);

        if (data.profile) {
          // Use Vue.set to ensure reactivity (for Vue 2)
          // For Vue 3, direct assignment should work
          this.userProfile = { ...data.profile };
          
          console.log('✅ User profile loaded:', {
            id: this.userProfile.id,
            fullname: this.userProfile.fullname,
            role_id: this.userProfile.role_id,
            isDirector: this.userProfile.role_id === 1
          });
          
          // Force a re-render to ensure UI updates
          this.$nextTick(() => {
            console.log('🔄 Next tick - isDirector computed:', this.isDirector);
          });
        } else {
          console.warn('⚠️ Failed to load profile data - no profile in response:', data);
        }
      } catch (error) {
        console.error('❌ Error fetching user profile:', error);
      }
    },

    // Manual refresh for debugging
    async manualFetchProfile() {
      console.log('🔄 Manual profile refresh triggered');
      await this.fetchUserProfile();
    },

    async fetchProjects() {
      try {
        // Fetch only projects that the user owns or is a collaborator on
        const response = await fetch(`/api/projects/user/${this.currentUser.id}`);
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

    async handleOwnershipTransferred({ newOwnerId }) {
      try {
        // Refresh projects from server so owner field updates
        await this.fetchProjects();
        // Update selectedProject with refreshed data
        this.selectedProject = this.projects.find(p => p.id === this.selectedProjectId) || null;
        this.showNotification('Ownership transferred successfully.');
      } catch (e) {
        console.error('Error refreshing projects after ownership transfer:', e);
      } finally {
        this.collaboratorModalOpen = false;
      }
    },

    viewDetails(projectId) {
      this.$router.push(`/projects/${projectId}`);
    },

    // Show notification
    showNotification(message, type = 'success') {
      this.notification = {
        show: true,
        message,
        type
      };

      setTimeout(() => {
        this.notification.show = false;
      }, 5000);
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

.header-actions {
  display: flex;
  gap: 1rem;
  align-items: center;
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
  border-radius: 9999px;
  justify-content: center;
  width: auto;
  gap: 0.5em;
}

.plus-icon {
  font-size: 1.2em;
  margin-right: 0.5em;
}

/* Search and Filter Bar */
.search-filter-bar {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  align-items: center;
}

.search-box {
  position: relative;
  flex: 1;
  max-width: 600px;
}

.search-icon {
  position: absolute;
  left: 1rem;
  top: 50%;
  transform: translateY(-50%);
  color: #6b7280;
  pointer-events: none;
}

.search-input {
  width: 100%;
  padding: 0.75rem 1rem 0.75rem 3rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  transition: all 0.2s;
  background: white;
}

.search-input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.clear-search {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: #e5e7eb;
  border: none;
  border-radius: 50%;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 1.25rem;
  color: #6b7280;
  transition: all 0.2s;
}

.clear-search:hover {
  background: #d1d5db;
  color: #374151;
}

.sort-select {
  padding: 0.75rem 1rem;
  border: 2px solid #e5e7eb;
  border-radius: 12px;
  font-size: 0.95rem;
  background: white;
  cursor: pointer;
  transition: all 0.2s;
  min-width: 180px;
}

.sort-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

/* UPDATED: 3 columns per line */
.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 1.5rem;
  width: 100%;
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
  min-width: 0;
  overflow: hidden;
  word-wrap: break-word;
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
  word-wrap: break-word;
  overflow-wrap: break-word;
}

.badges {
  display: flex;
  gap: 0.5rem;
  flex-shrink: 0;
}

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: lowercase;
  white-space: nowrap;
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
  word-wrap: break-word;
  overflow-wrap: break-word;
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
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  white-space: nowrap;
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

/* Notification Styles */
.notification {
  position: fixed;
  top: 20px;
  right: 20px;
  padding: 16px 24px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 2000;
  font-size: 14px;
  font-weight: 500;
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    transform: translateX(400px);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

.notification.success {
  background: #27ae60;
  color: white;
}

.notification.error {
  background: #e74c3c;
  color: white;
}

/* Responsive Design */
@media (max-width: 1024px) {
  .projects-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .projects-container {
    padding: 1rem;
  }

  .header {
    flex-direction: column;
    gap: 1rem;
    align-items: stretch;
  }

  .header-actions {
    flex-direction: column;
    width: 100%;
  }

  .create-project-btn {
    width: 100%;
    justify-content: center;
  }

  .projects-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .card-footer {
    flex-direction: column;
    gap: 0.75rem;
    align-items: stretch;
  }

  .team-members {
    flex-wrap: wrap;
  }

  .actions {
    width: 100%;
    justify-content: space-between;
  }

  .notification {
    left: 20px;
    right: 20px;
    max-width: calc(100% - 40px);
  }
}

@media (max-width: 480px) {
  .projects-container {
    padding: 0.75rem;
  }

  .header h1 {
    font-size: 1.5rem;
  }

  .card-header h2 {
    font-size: 1.1rem;
  }

  .actions {
    flex-direction: column;
    gap: 0.5rem;
  }

  .btn-action,
  .status-select {
    width: 100%;
    justify-content: center;
  }
}
</style>
