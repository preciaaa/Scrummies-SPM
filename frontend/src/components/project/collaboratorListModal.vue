<template>
  <div v-if="visible" class="modal-overlay" @click.self="closeModal">
    <div class="modal-container">
      <div class="modal-header">
        <h2 class="modal-title">Project Collaborators</h2>
        <button class="close-btn" @click="closeModal">×</button>
      </div>

      <div class="modal-body">
        <div v-if="loading" class="loading-state">
          <p>Loading collaborators...</p>
        </div>

        <div v-else-if="error" class="error-state">
          <p>❌ {{ error }}</p>
        </div>

        <div v-else-if="collaborators.length === 0" class="empty-state">
          <p>No collaborators assigned to this project yet.</p>
        </div>

        <div v-else class="collaborators-list">
          <div 
            v-for="collaborator in collaborators" 
            :key="collaborator.id" 
            class="collaborator-item"
          >
            <div class="collaborator-avatar">
              {{ getInitials(collaborator.fullname) }}
            </div>
            <div class="collaborator-info">
              <h3 class="collaborator-name">{{ collaborator.fullname }}</h3>
              <p class="collaborator-email">{{ collaborator.email }}</p>
              <span class="collaborator-role">{{ collaborator.role || 'Team Member' }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="closeModal">Close</button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'CollaboratorListModal',
  props: {
    visible: {
      type: Boolean,
      required: true
    },
    projectId: {
      type: [String, Number],
      default: null
    }
  },
  data() {
    return {
      collaborators: [],
      loading: false,
      error: null
    }
  },
  watch: {
    visible(isVisible) {
      if (isVisible && this.projectId) {
        console.log('🔍 Modal opened for project:', this.projectId);
        this.fetchCollaborators();
      } else if (!isVisible) {
        // Reset state when modal closes
        this.error = null;
      }
    },
    projectId(newId) {
      if (newId && this.visible) {
        console.log('🔍 Project ID changed:', newId);
        this.fetchCollaborators();
      }
    }
  },
  methods: {
    async fetchCollaborators() {
      if (!this.projectId) {
        console.warn('⚠️ No project ID provided');
        return;
      }

      this.loading = true;
      this.error = null;
      
      try {
        console.log('📡 Fetching collaborators for project:', this.projectId);
        
        const response = await fetch(`/api/projects/${this.projectId}/collaborators`);
        
        console.log('📬 Response status:', response.status);
        
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to fetch collaborators');
        }
        
        const data = await response.json();
        console.log('📦 Received data:', data);
        
        this.collaborators = data.collaborators || [];
        console.log('✅ Collaborators loaded:', this.collaborators);
        
        if (this.collaborators.length === 0) {
          console.log('ℹ️ No collaborators found for this project');
        }
        
      } catch (error) {
        console.error('❌ Error fetching collaborators:', error);
        this.error = error.message || 'Failed to load collaborators';
        this.collaborators = [];
      } finally {
        this.loading = false;
      }
    },

    getInitials(name) {
      if (!name || name === 'Unknown User') return '?';
      return name
        .split(' ')
        .map(word => word[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    },

    closeModal() {
      this.$emit('close');
    }
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-container {
  background: white;
  border-radius: 0.75rem;
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.5rem;
  border-bottom: 1px solid #e4e4e7;
}

.modal-title {
  font-size: 1.5rem;
  font-weight: 600;
  color: #18181b;
  margin: 0;
}

.close-btn {
  background: none;
  border: none;
  font-size: 2rem;
  color: #71717a;
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.375rem;
  transition: background-color 0.2s;
}

.close-btn:hover {
  background-color: #f4f4f5;
}

.modal-body {
  padding: 1.5rem;
  overflow-y: auto;
  flex: 1;
}

.loading-state,
.empty-state,
.error-state {
  text-align: center;
  padding: 2rem;
  color: #71717a;
}

.error-state {
  color: #dc2626;
}

.collaborators-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.collaborator-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid #e4e4e7;
  border-radius: 0.5rem;
  transition: background-color 0.2s;
}

.collaborator-item:hover {
  background-color: #fafafa;
}

.collaborator-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: 600;
  font-size: 1rem;
  flex-shrink: 0;
}

.collaborator-info {
  flex: 1;
}

.collaborator-name {
  font-size: 1rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 0.25rem 0;
}

.collaborator-email {
  font-size: 0.875rem;
  color: #71717a;
  margin: 0 0 0.5rem 0;
}

.collaborator-role {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background-color: #f4f4f5;
  border-radius: 9999px;
  font-size: 0.75rem;
  color: #52525b;
  font-weight: 500;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid #e4e4e7;
  display: flex;
  justify-content: flex-end;
}

.btn-secondary {
  padding: 0.625rem 1.25rem;
  background-color: #f4f4f5;
  color: #18181b;
  border: none;
  border-radius: 0.5rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn-secondary:hover {
  background-color: #e4e4e7;
}
</style>
