<template>
  <div v-if="visible" class="modal-overlay">
    <div class="modal-container">
      <div class="modal-scroll">
        <button @click="close" aria-label="Close" class="modal-close">×</button>
        <h2 class="modal-title">Create New Project</h2>
        <p class="modal-subtitle">Create a new project for your IT department.</p>
        
        <!-- Success/Error Alert -->
        <div v-if="alertMessage" :class="['alert', alertType]">
          {{ alertMessage }}
        </div>

        <form @submit.prevent="submit" class="modal-form">
          <div class="form-group">
            <label for="projectName" class="form-label">Project Name *</label>
            <input
              id="projectName"
              v-model="form.name"
              type="text"
              placeholder="Enter project name"
              required
              class="form-input"
              :disabled="isSubmitting"
            />
          </div>
          <div class="form-group">
            <label for="description" class="form-label">Description</label>
            <textarea
              id="description"
              v-model="form.description"
              placeholder="Describe the project"
              class="form-textarea"
              :disabled="isSubmitting"
            ></textarea>
          </div>
          <div class="form-group">
            <label for="teamMembers" class="form-label">Team Members</label>
            <select
              id="teamMembers"
              v-model="form.teamMembers"
              multiple
              class="form-select form-select-multiple"
              :disabled="isSubmitting"
            >
              <option v-for="member in departmentMembers" :key="member.id" :value="member.id">
                {{ member.fullname }}
              </option>
            </select>
            <small class="form-hint">Hold Ctrl/Cmd to select multiple members</small>
          </div>
          <button 
            type="submit" 
            class="btn btn-primary"
            :disabled="isSubmitting"
          >
            {{ isSubmitting ? 'Creating...' : 'Create Project' }}
          </button>
          <button 
            type="button" 
            class="btn btn-secondary" 
            @click="close"
            :disabled="isSubmitting"
          >
            Cancel
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'CreateProjectModal',
  props: {
    visible: {
      type: Boolean,
      default: false,
    },
    currentUser: {
      type: Object,
      default: null
    }
  },
  data() {
    return {
      form: {
        name: '',
        description: '',
        teamMembers: [],
      },
      departmentMembers: [],
      isSubmitting: false,
      alertMessage: '',
      alertType: '',
    };
  },
  watch: {
    visible(newVal) {
      if (newVal) {
        this.loadDepartmentMembers();
        this.alertMessage = '';
        this.alertType = '';
      }
    },
  },
  methods: {
    async loadDepartmentMembers() {
      const userId = this.currentUser ? this.currentUser.id : null;
      if (!userId) {
        console.warn('⚠️ No user ID found. Cannot load department members.');
        return;
      }

      try {
        const profileResponse = await fetch(`/api/profiles/${userId}`, {
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (profileResponse.ok) {
          const profileData = await profileResponse.json();
          const departmentId = profileData.profile.department_id;
          
          const getProfilesByDept = await fetch(`/api/profiles/department/${departmentId}`, {
            headers: {
              'Content-Type': 'application/json'
            }
          });
          
          const deptData = await getProfilesByDept.json();
          this.departmentMembers = deptData.profiles || [];
          console.log('✅ Department members loaded:', deptData.profiles);
        } else {
          console.warn('⚠️ Failed to load user profile');
        }
      } catch (error) {
        console.error('❌ Error loading user profile:', error);
      }
    },

    showAlert(message, type) {
      this.alertMessage = message;
      this.alertType = type;
      
      if (type === 'success') {
        setTimeout(() => {
          this.alertMessage = '';
          this.alertType = '';
        }, 3000);
      }
    },

    async submit() {
      // Prevent double submission
      if (this.isSubmitting) {
        return;
      }

      try {
        this.isSubmitting = true;
        this.alertMessage = '';

        // Validate project name
        if (!this.form.name || !this.form.name.trim()) {
          this.showAlert('Project name is required', 'error');
          return;
        }

        // Validate description
        if (!this.form.description || !this.form.description.trim()) {
          this.showAlert('Project description is required', 'error');
          return;
        }

        // Check if project name already exists
        const checkResponse = await fetch(`/api/projects/check-name?title=${encodeURIComponent(this.form.name.trim())}`, {
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (!checkResponse.ok) {
          throw new Error('Failed to check project name availability');
        }

        const checkData = await checkResponse.json();

        if (checkData.exists) {
          this.showAlert('A project with this name already exists. Please choose a different name.', 'error');
          return;
        }

        // Create the project
        const response = await fetch('/api/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            title: this.form.name.trim(),
            description: this.form.description.trim()
          })
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to create project');
        }

        const result = await response.json();
        const projectId = result.project.id;

        // Add collaborators if any (FIXED ENDPOINT)
        if (this.form.teamMembers && this.form.teamMembers.length > 0) {
          for (const memberId of this.form.teamMembers) {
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
                console.log(`✅ Successfully added collaborator ID: ${memberId}`);
              } else {
                console.warn(`⚠️ Failed to add collaborator ID: ${memberId}`);
              }
            } catch (error) {
              console.error(`❌ Error adding collaborator ${memberId}:`, error);
            }
          }
        }

        // Show success message
        this.showAlert('Project created successfully!', 'success');
        
        // Emit the created project data to parent
        this.$emit('create', result.project);

        // Wait to show success message, then close
        setTimeout(() => {
          this.resetForm();
          this.close();
        }, 1500);

      } catch (error) {
        console.error('❌ Error creating project:', error);
        this.showAlert(error.message || 'Failed to create project. Please try again.', 'error');
      } finally {
        this.isSubmitting = false;
      }
    },

    resetForm() {
      this.form = {
        name: '',
        description: '',
        teamMembers: [],
      };
      this.alertMessage = '';
      this.alertType = '';
    },

    close() {
      if (!this.isSubmitting) {
        this.resetForm();
        this.$emit('close');
      }
    },
  },
};
</script>

<style scoped>
/* Alert styles */
.alert {
  padding: 0.75rem 1rem;
  border-radius: 0.5rem;
  margin-bottom: 1.25rem;
  font-size: 0.875rem;
  font-weight: 500;
  animation: slideDown 0.3s ease-out;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.alert.success {
  background-color: #d1fae5;
  color: #065f46;
  border: 1px solid #6ee7b7;
}

.alert.error {
  background-color: #fee2e2;
  color: #991b1b;
  border: 1px solid #fca5a5;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 2rem;
  padding-bottom: 2rem;
  overflow-y: auto;
}

.modal-container {
  background: white;
  border-radius: 1rem;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  max-width: 480px;
  width: 100%;
  position: relative;
  box-sizing: border-box;
  overflow: hidden;
  max-height: calc(100vh - 4rem);
  display: flex;
  flex-direction: column;
}

.modal-scroll {
  padding: 2rem 2.5rem;
  overflow-y: auto;
  max-height: calc(100vh - 4rem);
  box-sizing: border-box;
  scrollbar-width: thin;
  scrollbar-color: #bdbdbd #f1f1f1;
}

.modal-scroll::-webkit-scrollbar {
  width: 8px;
}

.modal-scroll::-webkit-scrollbar-thumb {
  background: #bdbdbd;
  border-radius: 6px;
}

.modal-scroll::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 6px;
}

.modal-close {
  position: absolute;
  top: 20px;
  right: 20px;
  font-size: 1.75rem;
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  transition: color 0.2s ease;
}

.modal-close:hover {
  color: #000;
}

.modal-title {
  font-weight: 700;
  font-size: 1.5rem;
  text-align: center;
  margin-bottom: 0.25rem;
}

.modal-subtitle {
  font-size: 0.875rem;
  color: #6b7280;
  text-align: center;
  margin-bottom: 1.5rem;
}

.modal-form {
  display: flex;
  flex-direction: column;
}

.form-group {
  margin-bottom: 1.25rem;
}

.form-label {
  font-weight: 700;
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
  display: block;
  color: #111827;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  font-size: 1rem;
  padding: 0.75rem 1.25rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  box-sizing: border-box;
  background-color: #fafafa;
  transition: box-shadow 0.2s ease;
  color: #374151;
}

.form-input:disabled,
.form-select:disabled,
.form-textarea:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  background-color: #e5e7eb;
}

.form-select-multiple {
  height: 150px;
  padding: 0.5rem;
}

.form-select-multiple option {
  padding: 0.5rem;
  margin-bottom: 0.25rem;
  border-radius: 0.25rem;
}

.form-select-multiple option:hover {
  background-color: #e5e7eb;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  box-shadow: 0 0 0 2px #9ca3af;
  background-color: #fff;
}

.form-textarea {
  resize: none;
  height: 5rem;
}

.form-hint {
  display: block;
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: #6b7280;
  font-style: italic;
}

.btn {
  width: 100%;
  padding: 0.75rem;
  font-weight: 600;
  font-size: 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  border: none;
  box-sizing: border-box;
  transition: all 0.2s ease;
}

.btn-primary {
  background-color: #6b7280;
  color: white;
  margin-bottom: 0.75rem;
}

.btn-primary:hover:not(:disabled) {
  background-color: #4b5563;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background-color: white;
  color: #111827;
  border: 1px solid #d1d5db;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #f9fafb;
}

.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
