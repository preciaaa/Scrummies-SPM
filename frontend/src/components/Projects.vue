<template>
  <div>
    <div class="button-container">
      <button class="create-project-btn" @click="modalOpen = true">
        <span class="plus-icon">+</span>
        Create Project
      </button>
    </div>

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
      currentUser: null, // Store the logged-in user here
    }
  },
  mounted() {
    // Load current user when component mounts
    this.loadCurrentUser();
    this.handleCreate();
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

        // Option 2: Fetch from API (if not in sessionStorage)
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
    async handleCreate(data) {
      console.log('Creating project with data:', data);
      // Handle form data - send to backend, update UI, etc.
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
        }
      );

      const result = await response.json();
      console.log('Project creation response:', result);
      const projectId = result.project.id;

      if(data.teamMembers && data.teamMembers.length > 0) {
        console.log('Inviting team members:', data.teamMembers);
        // Handle inviting team members logic here
        for (const memberId of data.teamMembers) {
          console.log(`Inviting member ID: ${memberId}`);
          // Example: await inviteMemberToProject(result.projectId, memberId);
          try{
            const collabResponse = await fetch('/api/projects/project_collaborators',{
              method:'POST',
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
            } else {
              console.warn(`⚠️ Failed to invite member ID: ${memberId}`);
            }
          } catch (error) {
            console.error('❌ Error inviting collaborator:', error);
          }
        }
      }

      this.modalOpen = false;
    }
  }
}
</script>

<style>
.button-container {
  display: flex;
  justify-content: flex-end;
}
.create-project-btn {
  display: flex;
  align-items: center;
  background-color: #18181b;
  color: #fff;
  font-weight: 600;
  padding: 0.5rem 1rem;
  border-radius: 9999px;
  border: none;
  cursor: pointer;
}
.create-project-btn:hover {
  background-color: #27272a;
}
.plus-icon {
  font-size: 1.2em;
  margin-right: 0.5em;
}
</style>
