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
    }
  },
  methods: {
    handleCreate(data) {
      // Handle form data
      this.modalOpen = false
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