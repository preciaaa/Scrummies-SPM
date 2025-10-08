<template>
  <div v-if="visible" class="modal-overlay" @click.self="closeModal">
    <div class="modal-container">
      <div class="modal-header">
        <h2 class="modal-title">Invite Collaborators</h2>
        <button class="close-btn" @click="closeModal">×</button>
      </div>

      <div class="modal-body">
        <!-- Search Section -->
        <div class="search-section">
          <label class="search-label">
            Search for colleagues
            <span v-if="currentUserDepartment" class="department-note">(in your department)</span>
          </label>
          <div class="search-input-wrapper">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Search by name or email..."
              class="search-input"
              @input="handleSearch"
            />
            <span class="search-icon">🔍</span>
          </div>
          <p class="search-hint">Enter at least 2 characters to search</p>
        </div>

        <!-- Search Results -->
        <div v-if="searching" class="loading-state">
          <p>Searching...</p>
        </div>

        <div v-else-if="searchError" class="error-state">
          <p>❌ {{ searchError }}</p>
        </div>

        <div v-else-if="searchResults.length > 0" class="results-section">
          <h3 class="results-title">Search Results</h3>
          <div class="user-list">
            <div
              v-for="user in searchResults"
              :key="user.id"
              class="user-item"
              :class="{ selected: isSelected(user.id) }"
              @click="toggleUser(user)"
            >
              <div class="user-avatar">
                {{ getInitials(user.fullname) }}
              </div>
              <div class="user-info">
                <h4 class="user-name">{{ user.fullname }}</h4>
                <p class="user-email">{{ user.email || 'No email' }}</p>
                <div class="user-badges">
                  <span class="user-role">{{ getRoleName(user.role_id) }}</span>
                  <span v-if="user.department_id" class="user-department">
                    {{ getDepartmentName(user.department_id) }}
                  </span>
                </div>
              </div>
              <div class="user-checkbox">
                <input
                  type="checkbox"
                  :checked="isSelected(user.id)"
                  @click.stop="toggleUser(user)"
                />
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="searchQuery.length >= 2" class="empty-state">
          <p>No users found matching your search.</p>
        </div>

        <!-- Selected Users -->
        <div v-if="selectedUsers.length > 0" class="selected-section">
          <h3 class="selected-title">
            Selected Users ({{ selectedUsers.length }})
          </h3>
          <div class="selected-users-list">
            <div
              v-for="user in selectedUsers"
              :key="user.id"
              class="selected-user-chip"
            >
              <span>{{ user.fullname }}</span>
              <button @click="removeUser(user.id)" class="remove-chip-btn">×</button>
            </div>
          </div>
        </div>

        <!-- Error or Success Message -->
        <div v-if="inviteError" class="error-message">
          ❌ {{ inviteError }}
        </div>
        <div v-if="inviteSuccess" class="success-message">
          ✅ {{ inviteSuccess }}
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-secondary" @click="closeModal">Cancel</button>
        <button
          class="btn-primary"
          @click="sendInvitations"
          :disabled="selectedUsers.length === 0 || inviting"
        >
          {{ inviting ? 'Sending...' : `Invite ${selectedUsers.length || ''} User${selectedUsers.length !== 1 ? 's' : ''}` }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'InviteCollaboratorModal',
  props: {
    visible: {
      type: Boolean,
      required: true
    },
    projectId: {
      type: [String, Number],
      required: true
    },
    currentUserId: {
      type: [String, Number],
      required: true
    },
    currentUserDepartment: {
      type: [String, Number],
      default: null
    }
  },
  data() {
    return {
      searchQuery: '',
      searchResults: [],
      selectedUsers: [],
      searching: false,
      searchError: null,
      inviting: false,
      inviteError: null,
      inviteSuccess: null,
      searchTimeout: null
    }
  },
  watch: {
    visible(isVisible) {
      if (!isVisible) {
        this.resetModal();
      } else {
        console.log('🔍 Invite modal opened');
        console.log('👤 Current user ID:', this.currentUserId);
        console.log('🏢 Current user department:', this.currentUserDepartment);
        console.log('📁 Project ID:', this.projectId);
      }
    }
  },
  methods: {
    handleSearch() {
      // Clear previous timeout
      if (this.searchTimeout) {
        clearTimeout(this.searchTimeout);
      }

      // Reset results if query is too short
      if (this.searchQuery.length < 2) {
        this.searchResults = [];
        this.searchError = null;
        return;
      }

      // Debounce search
      this.searchTimeout = setTimeout(() => {
        this.performSearch();
      }, 300);
    },

    async performSearch() {
      this.searching = true;
      this.searchError = null;

      try {
        // Build the search URL with department filter
        let url = `/api/profiles/search?query=${encodeURIComponent(this.searchQuery)}&projectId=${this.projectId}`;
        
        // Add department filter if available
        if (this.currentUserDepartment) {
          url += `&departmentId=${this.currentUserDepartment}`;
        }
        
        console.log('🔍 Searching with URL:', url);
        
        const response = await fetch(url);

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to search users');
        }

        const data = await response.json();
        this.searchResults = data.profiles || [];

        console.log('✅ Search results:', this.searchResults);
      } catch (error) {
        console.error('❌ Search error:', error);
        this.searchError = error.message;
        this.searchResults = [];
      } finally {
        this.searching = false;
      }
    },

    toggleUser(user) {
      const index = this.selectedUsers.findIndex(u => u.id === user.id);
      if (index > -1) {
        this.selectedUsers.splice(index, 1);
      } else {
        this.selectedUsers.push(user);
      }
    },

    removeUser(userId) {
      this.selectedUsers = this.selectedUsers.filter(u => u.id !== userId);
    },

    isSelected(userId) {
      return this.selectedUsers.some(u => u.id === userId);
    },

    async sendInvitations() {
      if (this.selectedUsers.length === 0) return;

      this.inviting = true;
      this.inviteError = null;
      this.inviteSuccess = null;

      const successfulInvites = [];
      const failedInvites = [];

      for (const user of this.selectedUsers) {
        try {
          const response = await fetch(`/api/projects/${this.projectId}/invite`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              project_id: this.projectId,
              collaborator_id: user.id,
              invited_by: this.currentUserId
            })
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to invite user');
          }

          successfulInvites.push(user.fullname);
          console.log('✅ Invited:', user.fullname);
        } catch (error) {
          console.error('❌ Failed to invite:', user.fullname, error);
          failedInvites.push({ name: user.fullname, error: error.message });
        }
      }

      this.inviting = false;

      if (successfulInvites.length > 0) {
        this.inviteSuccess = `Successfully invited ${successfulInvites.length} user(s): ${successfulInvites.join(', ')}`;
        
        // Emit event to refresh collaborators list
        this.$emit('invitations-sent', successfulInvites.length);

        // Close modal after short delay
        setTimeout(() => {
          this.closeModal();
        }, 2000);
      }

      if (failedInvites.length > 0) {
        this.inviteError = `Failed to invite ${failedInvites.length} user(s)`;
      }
    },

    getInitials(name) {
      if (!name) return '?';
      return name
        .split(' ')
        .map(word => word[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    },

    getRoleName(roleId) {
      const roles = {
        1: 'Director',
        2: 'Manager',
        3: 'Employee',
        4: 'Intern'
      };
      return roles[roleId] || 'Unknown';
    },

    getDepartmentName(deptId) {
      const departments = {
        1: 'Sales',
        2: 'Consultancy',
        3: 'HR and Admin',
        4: 'Finance',
        5: 'IT',
        6: 'Engineering Operation',
        7: 'System Solutioning'
      };
      return departments[deptId] || 'Unknown';
    },

    resetModal() {
      this.searchQuery = '';
      this.searchResults = [];
      this.selectedUsers = [];
      this.searchError = null;
      this.inviteError = null;
      this.inviteSuccess = null;
      this.searching = false;
      this.inviting = false;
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
  max-width: 700px;
  max-height: 85vh;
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

.search-section {
  margin-bottom: 1.5rem;
}

.search-label {
  display: block;
  font-weight: 600;
  color: #18181b;
  margin-bottom: 0.5rem;
}

.department-note {
  font-weight: 400;
  color: #71717a;
  font-size: 0.875rem;
  font-style: italic;
}

.search-input-wrapper {
  position: relative;
}

.search-input {
  width: 100%;
  padding: 0.75rem 2.5rem 0.75rem 1rem;
  border: 2px solid #e4e4e7;
  border-radius: 0.5rem;
  font-size: 1rem;
  transition: border-color 0.2s;
}

.search-input:focus {
  outline: none;
  border-color: #18181b;
}

.search-icon {
  position: absolute;
  right: 1rem;
  top: 50%;
  transform: translateY(-50%);
  font-size: 1.25rem;
}

.search-hint {
  font-size: 0.875rem;
  color: #71717a;
  margin: 0.5rem 0 0 0;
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

.results-section {
  margin-bottom: 1.5rem;
}

.results-title {
  font-size: 1rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 1rem 0;
}

.user-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 300px;
  overflow-y: auto;
}

.user-item {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border: 2px solid #e4e4e7;
  border-radius: 0.5rem;
  cursor: pointer;
  transition: all 0.2s;
}

.user-item:hover {
  background-color: #fafafa;
  border-color: #d4d4d8;
}

.user-item.selected {
  background-color: #f0f9ff;
  border-color: #18181b;
}

.user-avatar {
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

.user-info {
  flex: 1;
}

.user-name {
  font-size: 1rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 0.25rem 0;
}

.user-email {
  font-size: 0.875rem;
  color: #71717a;
  margin: 0 0 0.5rem 0;
}

.user-badges {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.user-role {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background-color: #f4f4f5;
  border-radius: 9999px;
  font-size: 0.75rem;
  color: #52525b;
  font-weight: 500;
}

.user-department {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  background-color: #dbeafe;
  border-radius: 9999px;
  font-size: 0.75rem;
  color: #1e40af;
  font-weight: 500;
}

.user-checkbox input[type="checkbox"] {
  width: 20px;
  height: 20px;
  cursor: pointer;
}

.selected-section {
  margin-top: 1.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid #e4e4e7;
}

.selected-title {
  font-size: 1rem;
  font-weight: 600;
  color: #18181b;
  margin: 0 0 1rem 0;
}

.selected-users-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.selected-user-chip {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background-color: #18181b;
  color: white;
  border-radius: 9999px;
  font-size: 0.875rem;
  font-weight: 500;
}

.remove-chip-btn {
  background: none;
  border: none;
  color: white;
  font-size: 1.5rem;
  cursor: pointer;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: background-color 0.2s;
}

.remove-chip-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.error-message {
  margin-top: 1rem;
  padding: 1rem;
  background-color: #fee2e2;
  color: #dc2626;
  border-radius: 0.5rem;
  font-weight: 500;
}

.success-message {
  margin-top: 1rem;
  padding: 1rem;
  background-color: #dcfce7;
  color: #16a34a;
  border-radius: 0.5rem;
  font-weight: 500;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid #e4e4e7;
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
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

.btn-primary {
  padding: 0.625rem 1.25rem;
  background-color: #18181b;
  color: white;
  border: none;
  border-radius: 0.5rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s;
}

.btn-primary:hover:not(:disabled) {
  background-color: #27272a;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
