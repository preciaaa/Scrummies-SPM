<template>
  <div v-if="visible" class="modal-overlay">
    <div class="modal-container">
      <div class="modal-scroll">
        <button @click="close" aria-label="Close" class="modal-close">×</button>
        <h2 class="modal-title">Create New Project</h2>
        <p class="modal-subtitle">Create a new project for your IT department.</p>
        <form @submit.prevent="submit" class="modal-form">
          <div class="form-group">
            <label for="projectName" class="form-label">Project Name</label>
            <input
              id="projectName"
              v-model="form.name"
              type="text"
              placeholder="Enter project name"
              required
              class="form-input"
            />
          </div>
          <div class="form-group">
            <label for="description" class="form-label">Description</label>
            <textarea
              id="description"
              v-model="form.description"
              placeholder="Describe the project"
              class="form-textarea"
            ></textarea>
          </div>
          <div class="form-group">
            <label for="teamMembers" class="form-label">Team Members</label>
            <select
              id="teamMembers"
              v-model="form.teamMembers"
              multiple
              class="form-select form-select-multiple"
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
          <button type="button" class="btn btn-secondary" @click="close">Cancel</button>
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
    // NEW: Receive currentUser from parent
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
    };
  },
  watch: {
    visible(newVal) {
      if (newVal) {
        this.fetchDepartmentMembers();
        this.loadDepartmentMembers();
      }
    },
  },
  methods: {
    async loadDepartmentMembers() {
      // Get user ID from sessionStorage
      const userId = this.currentUser ? this.currentUser.id : null;
      if (!userId) {
        console.warn('⚠️ No user ID found. Cannot load department members.');
        return;
      }

      // Fetch user profile to get department_id
      try {
        const profileResponse = await fetch(`/api/profiles/${userId}`, {
          headers: {
            'Content-Type': 'application/json'
          }
        });

        console.log('📥 Profile response status:', profileResponse);

        if (profileResponse.ok) {
          const profileData = await profileResponse.json();
          this.currentUser.department_id = profileData.profile.department_id;
          // console.log('✅ User profile loaded:', profileData);
          console.log('🔍 Department ID:', profileData.profile.department_id);
          const getProfilesByDept = await fetch(`/api/profiles/department/${this.currentUser.department_id}`, {
            headers: {
              'Content-Type': 'application/json'
            }
          });
          const deptData = await getProfilesByDept.json();
          this.departmentMembers = deptData.profiles || [];
          console.log(this.departmentMembers)
          console.log('✅ Department members loaded:', deptData.profiles);
          // console.log('📥 Department members response status:', getProfilesByDept);
        } else {
          console.warn('⚠️ Failed to load user profile');
        }
      } catch (error) {
        console.log('❌ Error loading user profile:', error);
      }
    },

    async fetchDepartmentMembers() {
      try {
        console.log('🔍 Current user:', this.currentUser);
        
        // Validate currentUser exists
        if (!this.currentUser) {
          throw new Error('No current user provided. Please ensure you are logged in.');
        }
        console.log(this.currentUser.id)
        if (!this.currentUser.department_id) {
          throw new Error('Current user has no department assigned.');
        }

        console.log('🔍 Fetching members for department ID:', this.currentUser.department_id);
        
        const deptResponse = await fetch(
          `/api/profiles/department/${this.currentUser.department_id}`,
          {
            headers: {
              'Content-Type': 'application/json'
            }
          }
        );
        
        console.log('📥 Department response status:', deptResponse.status);
        
        if (!deptResponse.ok) {
          const errorText = await deptResponse.text();
          console.error('❌ Department fetch failed:', errorText);
          throw new Error(`Failed to fetch department members: ${deptResponse.status}`);
        }
        
        const deptContentType = deptResponse.headers.get('content-type');
        if (!deptContentType || !deptContentType.includes('application/json')) {
          throw new Error('Invalid response from server');
        }
        
        const deptData = await deptResponse.json();
        this.departmentMembers = deptData.profiles || [];
        
        console.log('✅ Department members loaded:', this.departmentMembers.length, 'members');
        console.log('Members:', this.departmentMembers);
        
      } catch (error) {
        console.error('❌ Error fetching department members:', error);
        // alert(`Failed to load team members:\n${error.message}`);
      }
    },

    async submit(){
      try{
        this.isSubmitting = true;

        if(!this.form.name){
          alert('Project name is required');
          this.isSubmitting = false;
          return;
        }

        const response = await fetch('/api/projects', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            title: this.form.name,
            description: this.form.description,
            teamMembers: this.form.teamMembers
          })
        });

      } catch (error) {
        console.error('❌ Error creating project:', error);
        alert(`Failed to create project:\n${error.message}`);
      } finally {
        this.isSubmitting = false;
        this.close();
      }
    },

    close() {
      this.$emit('close');
    },
    submit() {
      this.$emit('create', { ...this.form });
      this.form = {
        name: '',
        description: '',
        priority: 'Medium',
        startDate: '',
        endDate: '',
        teamMembers: [],
      };
    },
  },
};
</script>

<style scoped>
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
}

.btn-primary {
  background-color: #6b7280;
  color: white;
  margin-bottom: 0.75rem;
  transition: background-color 0.2s ease;
}

.btn-primary:hover {
  background-color: #4b5563;
}

.btn-secondary {
  background-color: white;
  color: #111827;
  border: 1px solid #d1d5db;
  transition: background-color 0.2s ease;
}

.btn-secondary:hover {
  background-color: #f9fafb;
}
</style>
