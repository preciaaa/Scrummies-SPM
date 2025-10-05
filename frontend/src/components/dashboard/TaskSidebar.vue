<template>
  <transition name="slide-fade">
    <div class="sidebar-overlay" @click.self="close">
      <aside class="sidebar">
        <header class="sidebar-header">
          <h5>Task Details</h5>
          <button class="btn-close" @click="close"></button>
        </header>

        <section class="sidebar-content">
          <h6 class="mb-2">{{ task.title }}</h6>
          <p><strong>Description:</strong> {{ task.description || "No description provided." }}</p>
          <p><strong>Due Date:</strong> {{ formatDate(task.deadline) }}</p>

          <p>
            <strong>Priority:</strong>
            <span class="badge bg-warning text-dark">{{ task.priority }}</span>
          </p>
          <p>
            <strong>Status:</strong>
            <span class="badge bg-info text-dark">{{ task.status }}</span>
          </p>

          <hr />
          <h6>Activity History</h6>
          <p class="text-muted small">No activity history available.</p>
        </section>

        <footer class="sidebar-footer">
          <button class="btn btn-secondary w-100" @click="close">Close</button>
        </footer>
      </aside>
    </div>
  </transition>
</template>

<script setup>
const props = defineProps({
  task: Object
});

const emit = defineEmits(["close"]);

const close = () => {
  emit("close");
};

const formatDate = (d) => {
  if (!d) return "No due date";
  return new Date(d).toLocaleDateString();
};
</script>

<style scoped>
/* Overlay background */
.sidebar-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0,0,0,0.35);
  display: flex;
  justify-content: flex-end;
  z-index: 2000;
}

/* Sidebar panel */
.sidebar {
  width: 380px;
  max-width: 90vw;
  background: #fff;
  height: 100vh;
  display: flex;
  flex-direction: column;
  box-shadow: -2px 0 8px rgba(0,0,0,0.2);
  animation: slideIn 0.3s ease;
}

/* Header */
.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem;
  border-bottom: 1px solid #ddd;
}

/* Scrollable content */
.sidebar-content {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

/* Footer */
.sidebar-footer {
  padding: 1rem;
  border-top: 1px solid #ddd;
  background-color: #f8f9fa;
}

/* Slide animation */
@keyframes slideIn {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

/* Transition for smooth closing */
.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.3s ease;
}
.slide-fade-enter-from,
.slide-fade-leave-to {
  opacity: 0;
  transform: translateX(100%);
}
</style>
