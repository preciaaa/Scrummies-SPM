<template>
  <div class="project-details-container">
    <!-- Header with back button -->
    <div class="header">
      <button class="back-button" @click="goBack">
        <span class="back-arrow">←</span>
        <span>Back to Projects</span>
      </button>
      <div class="header-content">
        <h1 class="page-title">{{ project.title || 'Mobile App Development' }}</h1>
        <p class="page-subtitle">Project Details and Activity</p>
      </div>
    </div>

    <!-- Project Information Card -->
    <div class="info-card">
      <div class="card-header">
        <span class="icon-doc">📄</span>
        <h2 class="card-title">Project Information</h2>
      </div>

      <div class="card-content">
        <!-- Description Section -->
        <div class="section">
          <h3 class="section-title">Description</h3>
          <p class="description-text">
            {{ project.description || 'No description available' }}
          </p>
        </div>

        <!-- Two Column Grid for Owner/Department -->
        <div class="info-grid">
          <div class="info-item">
            <h4 class="info-label">Owner</h4>
            <p class="info-value">{{ ownerName || 'N/A' }}</p>
          </div>
          <div class="info-item">
            <h4 class="info-label">Department</h4>
            <p class="info-value">{{ project.department || 'IT' }}</p>
          </div>
        </div>

        <!-- Two Column Grid for Dates -->
        <div class="info-grid">
          <div class="info-item">
            <h4 class="info-label">Start Date</h4>
            <p class="info-value">{{ formatDate(project.start_date) }}</p>
          </div>
          <div class="info-item">
            <h4 class="info-label">End Date</h4>
            <p class="info-value">{{ formatDate(project.end_date) }}</p>
          </div>
        </div>

        <!-- Team Members Section -->
        <div class="section">
          <h3 class="section-title">Team Members</h3>
          <div class="team-members-list">
            <span 
              v-for="member in collaborators" 
              :key="member.id" 
              class="member-chip"
            >
              {{ member.fullname }}
            </span>
            <span v-if="!collaborators || collaborators.length === 0" class="no-members">
              No team members assigned
            </span>
          </div>
        </div>

        <!-- Footer with metadata -->
        <div class="card-footer">
          <span class="footer-text">Created: {{ formatDate(project.created_at) }}</span>
          <span class="footer-text">Last Updated: {{ formatDate(project.last_updated) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'ViewProjectDetails',
  data() {
    return {
      project: {},
      collaborators: [],
      ownerName: ''
    }
  },
  mounted() {
    this.loadProjectDetails();
    this.loadCollaborators();
  },
  methods: {
    async loadProjectDetails() {
      const projectId = this.$route.params.id;
      
      try {
        const response = await fetch(`/api/projects/${projectId}`);
        if (response.ok) {
          const data = await response.json();
          this.project = data.project;
          
          // Load owner name if owner ID exists
          if (this.project.owner) {
            await this.loadOwnerName(this.project.owner);
          }
          
          console.log('✅ Project details loaded:', this.project);
        } else {
          console.error('❌ Failed to load project details');
        }
      } catch (error) {
        console.error('❌ Error loading project details:', error);
      }
    },

    async loadOwnerName(ownerId) {
      try {
        const response = await fetch(`/api/profiles/${ownerId}`);
        if (response.ok) {
          const data = await response.json();
          this.ownerName = data.profile?.fullname || 'Unknown';
        }
      } catch (error) {
        console.error('❌ Error loading owner name:', error);
        this.ownerName = 'Unknown';
      }
    },

    async loadCollaborators() {
      const projectId = this.$route.params.id;
      
      try {
        const response = await fetch(`/api/projects/${projectId}/collaborators`);
        if (response.ok) {
          const data = await response.json();
          this.collaborators = data.collaborators || [];
          console.log('✅ Collaborators loaded:', this.collaborators);
        }
      } catch (error) {
        console.error('❌ Error loading collaborators:', error);
      }
    },

    formatDate(dateString) {
      if (!dateString) return 'N/A';
      
      const date = new Date(dateString);
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const year = date.getFullYear();
      
      return `${month}/${day}/${year}`;
    },

    goBack() {
      this.$router.push('/projects');
    }
  }
}
</script>

<style scoped>
.project-details-container {
  min-height: 100vh;
  background-color: #fafafa;
}

/* Header Styles */
.header {
  background-color: white;
  border-bottom: 1px solid #e4e4e7;
  padding: 1rem 2rem;
}

.back-button {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: none;
  font-size: 0.875rem;
  color: #18181b;
  cursor: pointer;
  padding: 0.5rem 0;
  margin-bottom: 1rem;
  transition: color 0.2s;
}

.back-button:hover {
  color: #52525b;
}

.back-arrow {
  font-size: 1.25rem;
}

.header-content {
  max-width: 1200px;
  margin: 0 auto;
}

.page-title {
  font-size: 1.875rem;
  font-weight: 700;
  color: #18181b;
  margin: 0 0 0.25rem 0;
}

.page-subtitle {
  font-size: 1rem;
  color: #71717a;
  margin: 0;
}

/* Card Styles */
.info-card {
  max-width: 1200px;
  margin: 2rem auto;
  background: white;
  border: 1px solid #e4e4e7;
  border-radius: 0.75rem;
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 1.5rem;
  border-bottom: 1px solid #e4e4e7;
}

.icon-doc {
  font-size: 1.5rem;
}

.card-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #18181b;
  margin: 0;
}

.card-content {
  padding: 1.5rem;
}

/* Section Styles */
.section {
  margin-bottom: 2rem;
}

.section:last-child {
  margin-bottom: 1rem;
}

.section-title {
  font-size: 1rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 0.75rem 0;
}

.description-text {
  font-size: 0.9375rem;
  color: #52525b;
  line-height: 1.6;
  margin: 0;
}

/* Info Grid Styles */
.info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2rem;
  margin-bottom: 2rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.info-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #18181b;
  margin: 0;
}

.info-value {
  font-size: 0.9375rem;
  color: #52525b;
  margin: 0;
}

/* Team Members Styles */
.team-members-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.member-chip {
  display: inline-block;
  padding: 0.375rem 0.875rem;
  background-color: #f4f4f5;
  border: 1px solid #e4e4e7;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  color: #18181b;
}

.no-members {
  font-size: 0.875rem;
  color: #a1a1aa;
  font-style: italic;
}

/* Card Footer Styles */
.card-footer {
  display: flex;
  justify-content: space-between;
  padding-top: 1.5rem;
  border-top: 1px solid #e4e4e7;
  margin-top: 2rem;
}

.footer-text {
  font-size: 0.875rem;
  color: #71717a;
}

/* Responsive Design */
@media (max-width: 768px) {
  .project-details-container {
    padding: 0;
  }

  .header {
    padding: 1rem;
  }

  .info-card {
    margin: 1rem;
    border-radius: 0.5rem;
  }

  .info-grid {
    grid-template-columns: 1fr;
    gap: 1.5rem;
  }

  .card-footer {
    flex-direction: column;
    gap: 0.5rem;
  }
}
</style>
