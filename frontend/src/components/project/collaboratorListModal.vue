<template>
  <div v-if="visible" class="modal-overlay" @click.self="closeModal">
    <div class="modal-container">
      <div class="modal-header">
        <h2 class="modal-title">Project Collaborators</h2>
        <button class="close-btn" @click="closeModal">×</button>
      </div>

      <div class="modal-body">
        <!-- Owner Actions -->
        <div v-if="isOwner" class="invite-section" style="display:flex; gap: 8px;">
          <button class="btn-invite" @click="openInviteModal">
            <span class="icon">➕</span> Invite Collaborators
          </button>
          <button class="btn-invite" style="background:#334155" @click="openTransferModal">
            <span class="icon">🔁</span> Transfer Ownership
          </button>
        </div>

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
              <span v-if="collaborator.status === 'pending'" class="status-badge pending">Pending</span>
              <span v-else class="status-badge active">Active</span>
            </div>
            <button 
              v-if="isOwner"
              class="btn-remove"
              @click="confirmRemoveCollaborator(collaborator)"
              :disabled="removing === collaborator.id"
            >
              {{ removing === collaborator.id ? 'Removing...' : 'Remove' }}
            </button>
          </div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="closeModal">Close</button>
      </div>
    </div>

    <!-- Invite Collaborator Modal -->
    <InviteCollaboratorModal
      :visible="inviteModalOpen"
      :projectId="projectId"
      :currentUserId="currentUserId"
      :currentUserDepartment="currentUserDepartment"
      @close="inviteModalOpen = false"
      @invitations-sent="handleInvitationsSent"
    />

    <!-- Transfer Ownership Modal -->
    <div v-if="transferModalOpen" class="modal-overlay" @click.self="closeTransferModal">
      <div class="confirm-dialog">
        <div class="confirm-header">
          <h3>Transfer Project Ownership</h3>
        </div>
        <div class="confirm-body">
          <p>
            Select a collaborator to become the new owner. You will become a regular collaborator.
          </p>
          <p class="warning-text">
            ⚠️ Warning: Ownership transfer changes permissions. Only proceed if you trust the new owner.
          </p>
          <div class="field">
            <label for="newOwner">New Owner</label>
            <select id="newOwner" v-model="selectedNewOwner" class="select select-lg">
              <option disabled value="">-- Select collaborator --</option>
              <option v-for="c in collaborators" :key="c.id" :value="c.id">{{ c.fullname || c.id }}</option>
            </select>
          </div>
        </div>
        <div class="confirm-footer">
          <button class="btn-cancel" @click="closeTransferModal">Cancel</button>
          <button class="btn-confirm" :disabled="!selectedNewOwner || transferring" @click="confirmTransfer">
            {{ transferring ? 'Transferring...' : 'Confirm Transfer' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Confirmation Dialog -->
    <div v-if="showConfirmDialog" class="modal-overlay" @click.self="cancelRemove">
      <div class="confirm-dialog">
        <div class="confirm-header">
          <h3>Confirm Removal</h3>
        </div>
        <div class="confirm-body">
          <p>
            Are you sure you want to remove <strong>{{ userToRemove?.fullname }}</strong> from this project?
          </p>
          <p class="warning-text">
            ⚠️ This user will immediately lose access to the project and all its tasks.
          </p>
        </div>
        <div class="confirm-footer">
          <button class="btn-cancel" @click="cancelRemove">Cancel</button>
          <button class="btn-confirm" @click="removeCollaborator">Confirm</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import InviteCollaboratorModal from './inviteCollaboratorModal.vue'

export default {
  name: 'CollaboratorListModal',
  components: {
    InviteCollaboratorModal
  },
  props: {
    visible: {
      type: Boolean,
      required: true
    },
    projectId: {
      type: [String, Number],
      default: null
    },
    currentUserId: {
      type: [String, Number],
      required: true
    },
    currentUserDepartment: {
      type: [String, Number],
      default: null
    },
    isOwner: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      collaborators: [],
      loading: false,
      error: null,
      showConfirmDialog: false,
      userToRemove: null,
      removing: null,
      inviteModalOpen: false,
      transferModalOpen: false,
      selectedNewOwner: '',
      transferring: false
    }
  },
  watch: {
    visible(isVisible) {
      if (isVisible && this.projectId) {
        console.log('🔍 Modal opened for project:', this.projectId);
        this.fetchCollaborators();
      } else if (!isVisible) {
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

    confirmRemoveCollaborator(collaborator) {
      this.userToRemove = collaborator;
      this.showConfirmDialog = true;
    },

    async removeCollaborator() {
      if (!this.userToRemove) return;

      this.removing = this.userToRemove.id;
      this.showConfirmDialog = false;

      try {
        console.log('🗑️ Removing collaborator:', this.userToRemove.id);

        const response = await fetch(
          `/api/projects/${this.projectId}/collaborators/${this.userToRemove.id}`,
          {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json'
            }
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to remove collaborator');
        }

        console.log('✅ Collaborator removed successfully');

        // Remove from local list
        this.collaborators = this.collaborators.filter(
          c => c.id !== this.userToRemove.id
        );

        // Emit event to parent component
        this.$emit('collaborator-removed', this.userToRemove.id);

      } catch (error) {
        console.error('❌ Error removing collaborator:', error);
        this.error = error.message || 'Failed to remove collaborator';
      } finally {
        this.removing = null;
        this.userToRemove = null;
      }
    },

    cancelRemove() {
      this.showConfirmDialog = false;
      this.userToRemove = null;
    },

    openInviteModal() {
      this.inviteModalOpen = true;
    },

    openTransferModal() {
      const confirmed = window.confirm(
        'Transferring ownership will make the selected member the new owner. Your access will change to a regular collaborator and you may lose certain permissions. Do you want to continue?'
      );
      if (!confirmed) return;
      this.transferModalOpen = true;
    },

    closeTransferModal() {
      this.transferModalOpen = false;
      this.selectedNewOwner = '';
    },

    async confirmTransfer() {
      if (!this.selectedNewOwner) return;
      this.transferring = true;
      try {
        const currentUser = JSON.parse(sessionStorage.getItem('profile') || '{}');
        const body = {
          currentOwnerId: currentUser?.id,
          newOwnerId: this.selectedNewOwner
        };
        const res = await fetch(`/api/projects/${this.projectId}/transfer-owner`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Failed to transfer ownership');
        }
        // Refresh collaborators to reflect changes
        await this.fetchCollaborators();
        this.closeTransferModal();
        this.$emit('ownership-transferred', { newOwnerId: this.selectedNewOwner });
      } catch (e) {
        console.error('❌ Ownership transfer failed:', e);
        this.error = e.message;
      } finally {
        this.transferring = false;
      }
    },

    handleInvitationsSent(count) {
      console.log(`✅ ${count} invitation(s) sent`);
      this.inviteModalOpen = false;
      // Refresh collaborators list to show pending invitations
      this.fetchCollaborators();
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

.invite-section {
  margin-bottom: 1.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #e4e4e7;
}

.btn-invite {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  background-color: #18181b;
  color: white;
  border: none;
  border-radius: 0.5rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
  font-size: 0.875rem;
}

.btn-invite:hover {
  background-color: #27272a;
}

.btn-invite .icon {
  font-size: 1rem;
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
  margin-right: 0.5rem;
}

.status-badge {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
}

.status-badge.pending {
  background-color: #fef3c7;
  color: #92400e;
}

.status-badge.active {
  background-color: #dcfce7;
  color: #166534;
}

.btn-remove {
  padding: 0.5rem 1rem;
  background-color: #fee;
  color: #dc2626;
  border: 1px solid #fecaca;
  border-radius: 0.375rem;
  font-weight: 500;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.btn-remove:hover:not(:disabled) {
  background-color: #dc2626;
  color: white;
  border-color: #dc2626;
}

.btn-remove:disabled {
  opacity: 0.6;
  cursor: not-allowed;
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

/* Confirmation Dialog Styles */
.confirm-dialog {
  background: white;
  border-radius: 0.75rem;
  width: 90%;
  max-width: 450px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
  z-index: 1001;
}

.confirm-header {
  padding: 1.5rem;
  border-bottom: 1px solid #e4e4e7;
}

.confirm-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #18181b;
}

.confirm-body {
  padding: 1.5rem;
}

.confirm-body p {
  margin: 0 0 1rem 0;
  color: #3f3f46;
  line-height: 1.5;
}

.confirm-body p:last-child {
  margin-bottom: 0;
}

.warning-text {
  color: #ea580c;
  font-weight: 500;
  font-size: 0.875rem;
}

.confirm-footer {
  padding: 1.5rem;
  border-top: 1px solid #e4e4e7;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-cancel {
  padding: 0.625rem 1.25rem;
  background-color: #f4f4f5;
  color: #18181b;
  border: none;
  border-radius: 0.5rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn-cancel:hover {
  background-color: #e4e4e7;
}

.btn-confirm {
  padding: 0.625rem 1.25rem;
  background-color: #dc2626;
  color: white;
  border: none;
  border-radius: 0.5rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn-confirm:hover {
  background-color: #b91c1c;
}

/* Transfer ownership modal select styling */
.field {
  margin-top: 0.75rem;
}

.select {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid #e4e4e7;
  border-radius: 0.375rem;
}

.select.select-lg {
  font-size: 1.125rem; /* larger font for better readability */
  line-height: 1.6;
  padding: 0.75rem 1rem; /* increase padding for touch targets */
}

/* Ensure dropdown items also scale */
.select.select-lg option {
  font-size: inherit;
}

/* Improve field label readability */
.field label {
  display: block;
  margin-bottom: 0.25rem;
  font-size: 0.95rem;
  font-weight: 600;
  color: #18181b;
}
</style>
