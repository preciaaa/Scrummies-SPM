<template>
  <div class="mini-calendar-container" @click="openCalendarModal">
    <div class="mini-calendar-widget" :class="{ jiggle: shouldAnimate }">
      <!-- Calendar Icon -->
      <div class="calendar-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="4" width="18" height="15" rx="2" stroke="#4285f4" stroke-width="2" fill="white"/>
          <rect x="3" y="4" width="18" height="4" rx="2" fill="#4285f4"/>
          <path d="M8 2v4M16 2v4" stroke="#4285f4" stroke-width="2" stroke-linecap="round"/>
          <line x1="3" y1="10" x2="21" y2="10" stroke="#e8eaed" stroke-width="1"/>
          <!-- Current date dot -->
          <circle cx="12" cy="15" r="1.5" fill="#ea4335"/>
        </svg>
      </div>
      
      <!-- Mini Calendar Grid -->
      <div class="mini-calendar-grid">
        <div class="mini-calendar-header">
          <span class="month-name">{{ currentMonth }}</span>
          <span class="year">{{ currentYear }}</span>
        </div>
        
        <div class="mini-days-grid">
          <!-- Day labels -->
          <div class="day-label" v-for="day in dayLabels" :key="day">{{ day }}</div>
          
          <!-- Calendar dates -->
          <div 
            v-for="date in calendarDates" 
            :key="date.key"
            class="mini-date"
            :class="{
              'other-month': !date.isCurrentMonth,
              'today': date.isToday,
              'has-task': date.hasTasks
            }"
          >
            {{ date.day }}
          </div>
        </div>
      </div>

      <!-- Task indicator -->
      <div v-if="upcomingTasksCount > 0" class="task-indicator">
        {{ upcomingTasksCount }}
      </div>
    </div>
    
    <!-- Tooltip -->
    <div class="tooltip">
      <span>Project Calendar</span>
      <div class="tooltip-subtitle" v-if="upcomingTasksCount > 0">
        {{ upcomingTasksCount }} upcoming task{{ upcomingTasksCount !== 1 ? 's' : '' }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, defineEmits } from 'vue'

const props = defineProps({
  projectId: {
    type: [String, Number],
    required: true
  },
  upcomingTasks: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['openCalendar'])

// Reactive data
const shouldAnimate = ref(false)
const currentDate = ref(new Date())

// Animation logic
let animationInterval = null

onMounted(() => {
  // Start periodic jiggle animation
  animationInterval = setInterval(() => {
    shouldAnimate.value = true
    setTimeout(() => {
      shouldAnimate.value = false
    }, 1000) // Animation duration
  }, 4000) // Animate every 4 seconds
})

onUnmounted(() => {
  if (animationInterval) {
    clearInterval(animationInterval)
  }
})

// Computed properties
const currentMonth = computed(() => {
  return currentDate.value.toLocaleDateString('en-US', { month: 'short' })
})

const currentYear = computed(() => {
  return currentDate.value.getFullYear()
})

const dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

const upcomingTasksCount = computed(() => {
  return props.upcomingTasks.length
})

// Generate calendar dates for mini view
const calendarDates = computed(() => {
  const year = currentDate.value.getFullYear()
  const month = currentDate.value.getMonth()
  const today = new Date()
  
  // Get first day of the month and last day
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  
  // Get the starting day of the week for the first day
  const startDayOfWeek = firstDay.getDay()
  
  const dates = []
  
  // Add previous month's trailing days
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const prevDate = new Date(year, month, -i)
    dates.push({
      day: prevDate.getDate(),
      isCurrentMonth: false,
      isToday: false,
      hasTasks: false,
      key: `prev-${prevDate.getDate()}`
    })
  }
  
  // Add current month's days
  for (let day = 1; day <= lastDay.getDate(); day++) {
    const date = new Date(year, month, day)
    const isToday = date.toDateString() === today.toDateString()
    const hasTasks = hasTasksOnDate(date)
    
    dates.push({
      day,
      isCurrentMonth: true,
      isToday,
      hasTasks,
      key: `current-${day}`
    })
  }
  
  // Add next month's leading days to fill the grid (6 weeks max, 42 cells)
  const remainingCells = 42 - dates.length
  for (let day = 1; day <= remainingCells && day <= 14; day++) {
    const nextDate = new Date(year, month + 1, day)
    dates.push({
      day,
      isCurrentMonth: false,
      isToday: false,
      hasTasks: false,
      key: `next-${day}`
    })
  }
  
  // Return only first 35 cells (5 weeks) for compact view
  return dates.slice(0, 35)
})

// Helper function to check if there are tasks on a specific date
function hasTasksOnDate(date) {
  return props.upcomingTasks.some(task => {
    if (!task.deadline) return false
    const taskDate = new Date(task.deadline)
    return taskDate.toDateString() === date.toDateString()
  })
}

// Event handlers
function openCalendarModal() {
  emit('openCalendar', props.projectId)
}
</script>

<style scoped>
.mini-calendar-container {
  position: relative;
  cursor: pointer;
}

.mini-calendar-widget {
  position: relative;
  width: 180px;
  background: white;
  border: 1px solid #e8eaed;
  border-radius: 12px;
  padding: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.mini-calendar-widget:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  border-color: #4285f4;
}

.mini-calendar-widget.jiggle {
  animation: jiggle 1s ease-in-out;
}

@keyframes jiggle {
  0%, 100% { transform: rotate(0deg); }
  10% { transform: rotate(-3deg); }
  20% { transform: rotate(3deg); }
  30% { transform: rotate(-3deg); }
  40% { transform: rotate(3deg); }
  50% { transform: rotate(-2deg); }
  60% { transform: rotate(2deg); }
  70% { transform: rotate(-1deg); }
  80% { transform: rotate(1deg); }
  90% { transform: rotate(0deg); }
}

.calendar-icon {
  display: flex;
  justify-content: center;
}

.mini-calendar-grid {
  font-size: 11px;
}

.mini-calendar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  padding: 0 2px;
}

.month-name {
  font-weight: 600;
  color: #4285f4;
  font-size: 12px;
}

.year {
  font-weight: 500;
  color: #5f6368;
  font-size: 10px;
}

.mini-days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 1px;
}

.day-label {
  text-align: center;
  font-weight: 500;
  color: #5f6368;
  font-size: 9px;
  padding: 2px 0;
  text-transform: uppercase;
}

.mini-date {
  text-align: center;
  padding: 2px;
  font-size: 9px;
  color: #3c4043;
  border-radius: 2px;
  position: relative;
}

.mini-date.other-month {
  color: #dadce0;
}

.mini-date.today {
  background-color: #4285f4;
  color: white;
  font-weight: 600;
}

.mini-date.has-task::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 3px;
  height: 3px;
  background-color: #ea4335;
  border-radius: 50%;
}

.mini-date.today.has-task::after {
  background-color: #ffffff;
}

.task-indicator {
  position: absolute;
  top: -6px;
  right: -6px;
  background: #ea4335;
  color: white;
  border-radius: 50%;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 600;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.tooltip {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  background: #3c4043;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: all 0.2s ease;
  margin-bottom: 8px;
  z-index: 1000;
}

.tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 4px solid transparent;
  border-top-color: #3c4043;
}

.mini-calendar-container:hover .tooltip {
  opacity: 1;
  visibility: visible;
}

.tooltip-subtitle {
  font-size: 10px;
  color: #dadce0;
  margin-top: 2px;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .mini-calendar-widget {
    width: 160px;
    padding: 10px;
  }
  
  .tooltip {
    position: fixed;
    bottom: auto;
    top: 10px;
    left: 10px;
    transform: none;
  }
}
</style>
