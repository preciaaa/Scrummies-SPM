<template>
  <div v-if="isVisible" class="calendar-modal-overlay" @click="closeModal">
    <div class="calendar-modal" @click.stop>
      <!-- Enhanced Modal Header with Navigation -->
      <div class="modal-header">
        <div class="header-left">
          <div class="title-group">
            <h2 class="modal-title">{{ projectTitle }} - Calendar</h2>
            <p class="modal-subtitle">{{ currentDateTitle || 'Project schedule and tasks' }}</p>
          </div>
          <div class="modal-month-nav">
            <div class="nav-controls">
              <button class="nav-btn" @click="goToPrevious" title="Previous">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M15 18l-6-6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              <button class="nav-btn" @click="goToNext" title="Next">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M9 18l6-6-6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
            </div>
            <div class="month-display">{{ currentDateTitle }}</div>
          </div>
        </div>
        <div class="header-right">
          <button class="create-btn-modal" @click="handleCreateTask" title="Create Task">
            <svg class="create-icon" width="20" height="20" viewBox="0 0 24 24">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
            </svg>
            <span>Create</span>
          </button>
          <button class="action-btn close-btn" @click="closeModal" title="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </div>



      <!-- Calendar Content -->
      <div class="modal-content">
        <ProjectCalendar 
          v-if="projectId" 
          ref="calendarRef"
          :projectId="projectId"
          :isModal="true"
          @dateChanged="updateDateTitle"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import ProjectCalendar from './ProjectCalendar.vue'

const props = defineProps({
  isVisible: {
    type: Boolean,
    default: false
  },
  projectId: {
    type: [String, Number],
    required: true
  },
  projectTitle: {
    type: String,
    default: 'Project'
  }
})

const emit = defineEmits(['close'])
const router = useRouter()

// Calendar refs and state
const calendarRef = ref(null)
const currentDateTitle = ref('')

// Watch for visibility changes to manage body scroll
watch(() => props.isVisible, (newVal) => {
  if (newVal) {
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = ''
    document.documentElement.style.overflow = ''
  }
})

// Handle escape key
function handleEscapeKey(event) {
  if (event.key === 'Escape') {
    if (isFullscreen.value) {
      exitFullscreen()
    } else {
      closeModal()
    }
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleEscapeKey)
})

onUnmounted(() => {
  document.removeEventListener('keydown', handleEscapeKey)
  // Reset body scroll when component unmounts
  document.body.style.overflow = ''
  document.documentElement.style.overflow = ''
})

// Event handlers
function closeModal() {
  emit('close')
  document.body.style.overflow = ''
  document.documentElement.style.overflow = ''
}

// Calendar navigation methods
function goToPrevious() {
  if (calendarRef.value) {
    calendarRef.value.goToPrevious()
  }
}

function goToNext() {
  if (calendarRef.value) {
    calendarRef.value.goToNext()
  }
}

function updateDateTitle(newTitle) {
  currentDateTitle.value = newTitle
}

// Handle create task button
function handleCreateTask() {
  if (calendarRef.value && calendarRef.value.createNewTask) {
    calendarRef.value.createNewTask()
  }
}

// Optional: Navigate to dedicated route in fullscreen mode
function navigateToFullCalendar() {
  router.push(`/projects/${props.projectId}/calendar`)
  closeModal()
}
</script>

<style scoped>
.calendar-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 0.3s ease;
}

.calendar-modal {
  background: white;
  border-radius: 16px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  width: 95vw;
  max-width: 1400px;
  height: 90vh;
  max-height: 900px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: modalSlideUp 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
  transition: all 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes modalSlideUp {
  from {
    opacity: 0;
    transform: translateY(60px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* Modal Header */
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #e8eaed;
  background: #f8f9fa;
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 20px;
  flex: 1;
  min-width: 0;
}

.title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
  justify-content: center;
}

.modal-month-nav {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: nowrap;
  min-width: 0;
}

.month-display {
  font-size: 20px;
  font-weight: 600;
  color: #1f1f1f;
  white-space: nowrap;
}

.nav-controls {
  display: flex;
  gap: 4px;
  background: #ffffff;
  border: 1px solid #c4c7cc;
  border-radius: 9999px;
  padding: 4px;
  box-shadow: 0 2px 6px rgba(26, 115, 232, 0.08);
}

.nav-btn {
  background: none;
  border: 1px solid transparent;
  padding: 8px;
  border-radius: 9999px;
  color: #1a73e8;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
}

.nav-btn:hover {
  background-color: #e8f0fe;
  border-color: #1a73e8;
  color: #0b57d0;
  box-shadow: 0 2px 6px rgba(26, 115, 232, 0.2);
}

.nav-btn:focus-visible {
  outline: 2px solid rgba(26, 115, 232, 0.6);
  outline-offset: 2px;
}

.nav-btn:active {
  transform: translateY(1px) scale(0.97);
  box-shadow: 0 1px 3px rgba(26, 115, 232, 0.2);
}

.modal-title {
  font-size: 20px;
  font-weight: 600;
  color: #1a73e8;
  margin: 0 0 4px 0;
}

.modal-subtitle {
  font-size: 14px;
  color: #5f6368;
  margin: 0;
}

.header-right {
  display: flex;
  gap: 12px;
  align-items: center;
}

.create-btn-modal {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.25);
}

.create-btn-modal:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.create-btn-modal:active {
  transform: translateY(0);
}

.create-btn-modal .create-icon {
  flex-shrink: 0;
}

.action-btn {
  background: none;
  border: none;
  padding: 8px;
  border-radius: 50%;
  color: #5f6368;
  cursor: pointer;
  transition: all 0.2s ease;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.action-btn:hover {
  background-color: #f1f3f4;
  color: #1a73e8;
  transform: scale(1.05);
}

.fullscreen-btn:hover {
  color: #34a853;
}

.close-btn:hover {
  color: #ea4335;
}



/* Modal Content */
.modal-content {
  flex: 1;
  overflow: hidden;
  background: white;
  display: flex;
  flex-direction: column;
}

/* Calendar component integration */
:deep(.calendar-container) {
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:deep(.calendar-content) {
  flex: 1;
  overflow: hidden;
  display: flex;
  min-height: 0;
}

:deep(.calendar-sidebar) {
  height: 100%;
  overflow-y: auto;
  flex-shrink: 0;
}

:deep(.calendar-main) {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

/* Always hide calendar's own header since we use the modal header */
:deep(.calendar-header) {
  display: none !important;
}

/* Responsive design */
@media (max-width: 768px) {
  .calendar-modal {
    width: 100vw;
    height: 100vh;
    border-radius: 0;
    max-width: none;
    max-height: none;
  }
  
  .modal-header {
    padding: 16px;
  }
  
  .modal-title {
    font-size: 18px;
  }
  
  .modal-subtitle {
    font-size: 13px;
  }

  .header-left {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .modal-month-nav {
    flex-wrap: wrap;
    justify-content: flex-start;
  }
  
  .fullscreen-title h1 {
    font-size: 20px;
  }
  
  .fullscreen-title p {
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .modal-header {
    padding: 12px;
  }
  
  .fullscreen-header {
    padding: 12px;
  }
  
  .modal-title {
    font-size: 16px;
  }
  
  .back-btn {
    font-size: 13px;
  }
}
</style>
