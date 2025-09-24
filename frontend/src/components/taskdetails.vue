<template>
  <div class="project-detail">
    <!-- Header with back button and delete button -->
    <div class="detail-header">
      <div class="header-left">
        <button @click="onBack" class="back-button">← Back to Projects</button>
      </div>
      <h1>Task Details</h1>
      <div class="header-right">
        <button @click="confirmDelete" class="delete-button" v-if="canDeleteTask">
           Delete Task
        </button>
      </div>
    </div>

    <!-- Task Details Card -->
    <div class="task-card">
      <div class="task-header">
        <h2>{{ project.title }}</h2>
        <span :class="['status-badge', project.status]">{{ project.status }}</span>
      </div>

      <div class="task-details">
        <div class="detail-row">
          <label>Description:</label>
          <p>{{ project.description }}</p>
        </div>

        <div class="detail-row">
          <label>Due Date:</label>
          <p>{{ formatDate(project.dueDate) }}</p>
        </div>

        <div class="detail-row">
          <label>Assigned To:</label>
          <p>{{ getAssignedEmployee(project.assignedTo) }}</p>
        </div>

        <div class="detail-row">
          <label>Priority:</label>
          <p>{{ project.priority }}</p>
        </div>

        <div class="detail-row">
          <label>Created:</label>
          <p>{{ formatDate(project.createdAt) }}</p>
        </div>
      </div>
    </div>

    <!-- Status History Section -->
    <div class="history-section">
      <h3>Status History</h3>
      <div v-if="statusHistory.length > 0" class="history-list">
        <div v-for="history in statusHistory" :key="history.id" class="history-item">
          <div class="history-content">
            <span class="history-status">{{ history.status }}</span>
            <span class="history-date">{{ formatDate(history.changedAt) }}</span>
          </div>
          <p class="history-note" v-if="history.note">{{ history.note }}</p>
        </div>
      </div>
      <p v-else class="no-history">No status history available</p>
    </div>

    <!-- Comments Section -->
    <div class="comments-section">
      <h3>Comments</h3>
      <div v-if="project.comments && project.comments.length > 0" class="comments-list">
        <div v-for="comment in project.comments" :key="comment.id" class="comment-item">
          <div class="comment-header">
            <span class="comment-author">{{ getEmployeeName(comment.authorId) }}</span>
            <span class="comment-date">{{ formatDate(comment.createdAt) }}</span>
          </div>
          <p class="comment-text">{{ comment.text }}</p>
        </div>
      </div>
      <p v-else class="no-comments">No comments yet</p>

      <!-- Add Comment Form -->
      <div class="add-comment">
        <h4>Add Comment</h4>
        <textarea v-model="newComment" placeholder="Add your comment..." rows="3"></textarea>
        <button @click="addComment" :disabled="!newComment.trim()" class="add-comment-btn">
          Add Comment
        </button>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div v-if="showDeleteConfirm" class="confirm-modal">
      <div class="modal-content">
        <h3>Delete Task</h3>
        <p>Are you sure you want to delete the task <strong>"{{ project.title }}"</strong>?</p>
        
        <div class="warning-text">
          <strong>Warning:</strong> This action cannot be undone. All subtasks and comments associated with this task will also be permanently deleted.
        </div>

        <div v-if="deleteError" class="error-message">
          {{ deleteError }}
        </div>

        <div class="modal-actions">
          <button @click="cancelDelete" class="cancel-btn" :disabled="isDeleting">
            Cancel
          </button>
          <button @click="deleteTask" class="confirm-delete-btn" :disabled="isDeleting">
            {{ isDeleting ? 'Deleting...' : 'Yes, Delete Task' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { supabase } from '../supabase'

export default {
  name: 'ProjectDetail',
  props: {
    project: {
      type: Object,
      required: true
    },
    employees: {
      type: Array,
      default: () => []
    },
    currentUserId: {
      type: String,
      required: true
    },
    onBack: {
      type: Function,
      required: true
    },
    onUpdate: {
      type: Function,
      required: true
    },
    onAddComment: {
      type: Function,
      required: true
    },
    onDelete: {
      type: Function,
      required: true
    }
  },
  data() {
    return {
      newComment: '',
      statusHistory: [],
      showDeleteConfirm: false,
      isDeleting: false,
      deleteError: null
    }
  },
  computed: {
    canDeleteTask() {
      return this.currentUserId === this.project.createdBy || 
             this.currentUserId === this.project.assignedTo
    }
  },
  async mounted() {
    await this.fetchStatusHistory()
  },
  methods: {
    formatDate(dateString) {
      if (!dateString) return 'Not set'
      return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    },

    getAssignedEmployee(employeeId) {
      const employee = this.employees.find(emp => emp.id === employeeId)
      return employee ? employee.name : 'Unassigned'
    },

    getEmployeeName(employeeId) {
      const employee = this.employees.find(emp => emp.id === employeeId)
      return employee ? employee.name : 'Unknown'
    },

    async fetchStatusHistory() {
      const { data, error } = await supabase
        .from('project_status_history')
        .select('*')
        .eq('project_id', this.project.id)
        .order('changed_at', { ascending: false })

      if (error) {
        console.error('Error fetching status history:', error)
      } else {
        this.statusHistory = data || []
      }
    },

    async addComment() {
      if (!this.newComment.trim()) return

      const comment = {
        projectId: this.project.id,
        authorId: this.currentUserId,
        text: this.newComment.trim(),
        createdAt: new Date().toISOString()
      }

      this.onAddComment(this.project.id, comment)
      this.newComment = ''
    },

    // DELETE TASK METHODS
    confirmDelete() {
      this.deleteError = null
      this.showDeleteConfirm = true
    },

    cancelDelete() {
      this.showDeleteConfirm = false
      this.deleteError = null
    },

    async deleteTask() {
      this.isDeleting = true
      this.deleteError = null

      try {
        await this.deleteSubtasks(this.project.id)
        const success = await this.onDelete(this.project.id)
        
        if (success) {
          this.showDeleteConfirm = false
          this.onBack()
        } else {
          this.deleteError = 'Failed to delete task. Please try again.'
        }
      } catch (error) {
        console.error('Delete error:', error)
        this.deleteError = 'An error occurred while deleting the task.'
      } finally {
        this.isDeleting = false
      }
    },

    async deleteSubtasks(taskId) {
      try {
        const { error } = await supabase
          .from('subtasks')
          .delete()
          .eq('task_id', taskId)

        if (error) {
          console.error('Error deleting subtasks:', error)
        }
      } catch (error) {
        console.error('Exception deleting subtasks:', error)
      }
    }
  }
}
</script>

<style scoped>
.project-detail {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.header-left, .header-right {
  flex: 1;
}

.header-right {
  text-align: right;
}

.back-button {
  background: #007bff;
  color: white;
  border: none;
  padding: 10px 15px;
  border-radius: 5px;
  cursor: pointer;
}

.back-button:hover {
  background: #0056b3;
}

.delete-button {
  background: #dc3545;
  color: white;
  border: none;
  padding: 10px 15px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 14px;
}

.delete-button:hover {
  background: #c82333;
}

.delete-button:disabled {
  background: #6c757d;
  cursor: not-allowed;
}

.task-card {
  background: white;
  border-radius: 10px;
  padding: 25px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  margin-bottom: 30px;
}

.task-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.task-header h2 {
  margin: 0;
  color: #333;
}

.status-badge {
  padding: 5px 15px;
  border-radius: 20px;
  font-weight: bold;
  text-transform: uppercase;
  font-size: 12px;
}

.status-badge.todo { background: #ffebee; color: #c62828; }
.status-badge.in-progress { background: #fff3e0; color: #ef6c00; }
.status-badge.completed { background: #e8f5e8; color: #2e7d32; }
.status-badge.review { background: #e3f2fd; color: #1565c0; }

.detail-row {
  margin-bottom: 15px;
}

.detail-row label {
  font-weight: bold;
  color: #666;
  display: block;
  margin-bottom: 5px;
}

.detail-row p {
  margin: 0;
  color: #333;
}

.history-section, .comments-section {
  background: white;
  border-radius: 10px;
  padding: 25px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
  margin-bottom: 30px;
}

.history-item, .comment-item {
  border-left: 3px solid #007bff;
  padding: 15px;
  margin-bottom: 15px;
  background: #f8f9fa;
}

.history-content, .comment-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
}

.history-status {
  font-weight: bold;
  color: #007bff;
}

.history-date, .comment-date {
  color: #666;
  font-size: 12px;
}

.comment-text {
  margin: 0;
  color: #333;
}

.add-comment {
  margin-top: 20px;
}

.add-comment textarea {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 5px;
  margin-bottom: 10px;
  resize: vertical;
}

.add-comment-btn {
  background: #28a745;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 5px;
  cursor: pointer;
}

.add-comment-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.add-comment-btn:hover:not(:disabled) {
  background: #218838;
}

.no-history, .no-comments {
  color: #666;
  font-style: italic;
  text-align: center;
  padding: 20px;
}

/* DELETE MODAL STYLES */
.confirm-modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: white;
  padding: 30px;
  border-radius: 10px;
  max-width: 500px;
  width: 90%;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.modal-content h3 {
  margin-bottom: 15px;
  color: #dc3545;
}

.modal-content p {
  margin-bottom: 20px;
  color: #666;
  line-height: 1.5;
}

.warning-text {
  background: #fff3cd;
  border: 1px solid #ffeaa7;
  padding: 10px;
  border-radius: 5px;
  margin: 15px 0;
  color: #856404;
}

.modal-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.cancel-btn {
  background: #6c757d;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 5px;
  cursor: pointer;
}

.cancel-btn:hover {
  background: #545b62;
}

.confirm-delete-btn {
  background: #dc3545;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 5px;
  cursor: pointer;
}

.confirm-delete-btn:hover {
  background: #c82333;
}

.confirm-delete-btn:disabled {
  background: #e0a0a7;
  cursor: not-allowed;
}

.error-message {
  background: #f8d7da;
  color: #721c24;
  padding: 10px;
  border-radius: 5px;
  margin: 10px 0;
  border: 1px solid #f5c6cb;
}
</style>
