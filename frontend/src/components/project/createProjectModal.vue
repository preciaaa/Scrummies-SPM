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
            <label for="priority" class="form-label">Priority</label>
            <select id="priority" v-model="form.priority" class="form-select">
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </div>
          <div class="form-group">
            <label for="startDate" class="form-label">Start Date</label>
            <input id="startDate" v-model="form.startDate" type="date" class="form-input" />
          </div>
          <div class="form-group">
            <label for="endDate" class="form-label">End Date (Optional)</label>
            <input id="endDate" v-model="form.endDate" type="date" class="form-input" />
          </div>
          <div class="form-group">
            <label for="teamMembers" class="form-label">Team Members</label>
            <input
              id="teamMembers"
              v-model="form.teamMembers"
              type="text"
              placeholder="Add team members"
              class="form-input"
            />
          </div>
          <button type="submit" class="btn btn-primary">Create Project</button>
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
  },
  data() {
    return {
      form: {
        name: '',
        description: '',
        priority: 'Medium',
        startDate: '',
        endDate: '',
        teamMembers: '',
      },
    };
  },
  methods: {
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
        teamMembers: '',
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
  align-items: flex-start; /* Align modal to top */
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
  overflow: hidden; /* Hide overflow to preserve rounded corners */
  max-height: calc(100vh - 4rem); /* Modal can't exceed viewport height */
  display: flex;
  flex-direction: column;
}

.modal-scroll {
  padding: 2rem 2.5rem;
  overflow-y: auto;
  max-height: calc(100vh - 4rem);
  box-sizing: border-box;
  /* Optional scrollbar styling for WebKit */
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
  margin-bottom: 1.25rem; /* 20px */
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
  border-radius: 0.5rem; /* 8px */
  box-sizing: border-box;
  background-color: #fafafa;
  transition: box-shadow 0.2s ease;
  color: #374151;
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
