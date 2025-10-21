<template>
  <div class="notification-dropdown" ref="dropdown">
    <!-- Bell icon -->
    <button class="btn position-relative" @click.stop="toggleDropdown" ref="bellIcon">
  <i class="bi bi-bell fs-4 text-white"></i>
      <span
        v-if="unreadCount > 0"
        class="badge bg-danger position-absolute top-0 start-100 translate-middle rounded-pill"
      >
        {{ unreadCount }}
      </span>
    </button>

    <!-- Dropdown menu -->
    <div
      v-if="isOpen"
      class="dropdown-menu show notification-panel p-0 shadow-lg"
    >
      <div class="notification-header d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
        <strong>Notifications</strong>
        <div class="d-flex gap-2 align-items-center">
          <button class="btn btn-icon" @click="markAllRead" title="Mark all as read">
            <i class="bi bi-check2-all"></i>
          </button>
          <button class="btn btn-icon" @click="clearAll" title="Clear all notifications">
            <i class="bi bi-trash"></i>
          </button>
        </div>
      </div>

      <div class="notification-list">
        <div
          v-for="(notification, index) in notifications"
          :key="index"
          :class="['notification-item d-flex justify-content-between align-items-start py-2 px-3', { 'bg-light': !notification.read_status }]"
        >
          <div class="d-flex align-items-start gap-2 flex-grow-1">
            <!-- Mark as read/unread circle -->
            <div
              class="read-indicator"
              :class="{ unread: !notification.read_status }"
              @click="toggleRead(notification)"
              :title="notification.read_status ? 'Mark unread' : 'Mark read'"
            ></div>
            <div class="flex-grow-1">
              <p class="mb-1 notification-text">{{ notification.notification }}</p>
              <div class="d-flex gap-2 align-items-center">
                <small class="text-muted">{{ formatDate(notification.date) }}</small>
                <small v-if="notification.type" class="badge" :class="getTypeBadgeClass(notification.type)">
                  {{ formatType(notification.type) }}
                </small>
                <button 
                  class="btn btn-sm btn-outline-danger p-0 ms-2"
                  style="width: 20px; height: 20px; font-size: 0.8rem; line-height: 1;"
                  @click="deleteNotification(notification.id)"
                  title="Delete notification"
                >
                  &times;
                </button>
              </div>
            </div>
          </div>
        </div>
        <p v-if="notifications.length === 0" class="text-center text-muted my-3">No notifications</p>
      </div>

      <div class="notification-footer text-center py-2 border-top">
        <button class="btn btn-icon" title="View all notifications">
          <i class="bi bi-list-ul"></i>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

const dropdown = ref(null)
const bellIcon = ref(null)
const isOpen = ref(false)
const notifications = ref([])
const unreadCount = computed(() => notifications.value.filter(n => !n.read_status).length)

const props = defineProps({
  userId: { type: String, required: true }
})

// Handle click outside
function handleClickOutside(event) {
  if (isOpen.value && 
      dropdown.value && 
      !dropdown.value.contains(event.target)) {
    isOpen.value = false
  }
}

// Add and remove click outside listener
onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})

function toggleDropdown() {
  isOpen.value = !isOpen.value
  if (isOpen.value && notifications.value.length === 0) {
    fetchNotifications()
  }
}

// Fetch notifications from API
async function fetchNotifications() {
  try {
    const res = await fetch(`http://localhost:5000/api/notifications/${props.userId}`)
    if (!res.ok) throw new Error('Failed to fetch notifications')
    const data = await res.json()
    // Map API data to component format
    notifications.value = data.notifications.map(n => ({
      id: n.id,
      notification: n.notification || 'No title',
      read_status: !!n.read_status,
      type: n.type,
      date: new Date(n.created_at || n.date)
    }))
    .sort((a, b) => b.date - a.date)
  } catch (err) {
    console.error(err)
  }
}

// Toggle read/unread status
async function toggleRead(notification) {
  const newStatus = !notification.read_status; // true/false
  try {
    const res = await fetch(`http://localhost:5000/api/notifications/updateStatus/${notification.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ read_status: newStatus }) // boolean
    });

    if (!res.ok) throw new Error(`Failed to update notification status: ${res.status}`);
    const updated = await res.json();
    notification.read_status = updated.notification.read_status ?? newStatus;
    console.log('Toggling notification', notification.id, 'to', newStatus);
  } catch (err) {
    console.error(err);
  }
}

// Mark all as read
async function markAllRead() {
  const unreadNotifications = notifications.value.filter(n => !n.read_status);
  try {
    await Promise.all(unreadNotifications.map(n => toggleRead(n)));
  } catch (err) {
    console.error('Failed to mark all notifications as read', err);
  }
}

async function clearAll() {
  if (!notifications.value.length) {
    alert("No notifications to clear.");
    return;
  }

  const confirmed = confirm("Are you sure you want to delete all notifications?");
  if (!confirmed) return;

  try {
    await Promise.all(
      notifications.value.map(n =>
        fetch(`http://localhost:5000/api/notifications/${n.id}`, { method: 'DELETE' })
      )
    );
    notifications.value = [];
    console.log("✅ All notifications cleared.");
  } catch (err) {
    console.error("❌ Failed to clear notifications:", err);
    alert("Failed to clear notifications. Please try again.");
  }
}


async function deleteNotification(id) {
  try {
    const res = await fetch(`http://localhost:5000/api/notifications/${id}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to delete notification');

    // Remove from local list
    notifications.value = notifications.value.filter(n => n.id !== id);
    console.log('Deleted notification', id);
  } catch (err) {
    console.error(err);
  }
}

// Format date for display
function formatDate(date) {
  const d = new Date(date)
  return d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
}

// Format notification type for display
function formatType(type) {
  const typeMap = {
    'comment': 'Comment',
    'Update': 'Update',
    'Deadline': 'Deadline',
    'task update': 'Update',
    'project_ownership_changed': 'project owner changed'
  }
  // Default: prettify unknown types by replacing underscores with spaces
  if (typeMap[type]) return typeMap[type]
  return typeof type === 'string' ? type.replaceAll('_', ' ') : type
}

// Get badge class based on notification type
function getTypeBadgeClass(type) {
  const classMap = {
    'comment': 'bg-info text-white',
    'Update': 'bg-primary text-white',
    'Deadline': 'bg-danger text-white',
    'task update': 'bg-success text-white',
    'project_ownership_changed': 'bg-warning text-dark'
  }
  return classMap[type] || 'bg-secondary text-white'
}

// Optional: fetch on mount
onMounted(fetchNotifications)
</script>

<style scoped>
/* Icon button for notification actions */
.btn-icon {
  background: none;
  border: none;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  color: #555;
  font-size: 1.1rem;
  display: flex;
  align-items: center;
  transition: background 0.15s, color 0.15s;
}
.btn-icon:hover, .btn-icon:focus {
  background: #f1f3f4;
  color: #18181b;
}
.notification-dropdown { position: relative; }
.notification-panel {
  width: 33vw;
  max-height: 400px;
  background-color: white;
  border-radius: 0.25rem;
  position: absolute;
  right: 0;
  top: 120%;
  z-index: 1050;
  overflow: auto;
}
.notification-list {
  max-height: 300px;
  overflow-y: auto;
}
.notification-panel::-webkit-scrollbar { width: 6px; }
.notification-panel::-webkit-scrollbar-thumb { background-color: rgba(0, 0, 0, 0.2); border-radius: 3px; }
.notification-item {
  border-bottom: 1px solid #e9ecef;
  transition: background-color 0.2s;
}
.notification-item:last-child {
  border-bottom: none;
}
.notification-item:hover {
  background-color: #f8f9fa !important;
}
.notification-text {
  font-size: 0.9rem;
  line-height: 1.4;
  word-wrap: break-word;
}
.read-indicator {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid #0d6efd;
  cursor: pointer;
  margin-top: 5px;
  flex-shrink: 0;
}
.read-indicator.unread { background-color: #0d6efd; }
.read-indicator:hover { opacity: 0.7; }
</style>
