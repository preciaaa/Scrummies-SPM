<template>
  <div class="project-detail">
    <!-- Loading state -->
    <div v-if="loading" class="loading-container">
      <p>Loading task details...</p>
    </div>

    <!-- Error state -->
    <div v-else-if="error" class="error-container">
      <p>{{ error }}</p>
      <button @click="$router.go(-1)" class="back-button">← Go Back</button>
    </div>

    <!-- Main content -->
    <div v-else-if="project">
      <!-- Header with back button and delete button -->
      <div class="detail-header">
        <div class="header-left">
          <button @click="goBack" class="back-button">← Back to Projects</button>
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
            <p>{{ project.description || 'No description provided' }}</p>
          </div>

          <div class="detail-row">
            <label>Due Date:</label>
            <p>{{ formatDate(project.due_date) }}</p>
          </div>

          <div class="detail-row">
            <label>Assigned To:</label>
            <p>{{ getAssignedEmployee(project.assigned_to) }}</p>
          </div>

          <div class="detail-row">
            <label>Priority:</label>
            <p>{{ project.priority || 'Not set' }}</p>
          </div>

          <div class="detail-row">
            <label>Created:</label>
            <p>{{ formatDate(project.created_at) }}</p>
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
              <span class="history-date">{{ formatDate(history.changed_at) }}</span>
            </div>
            <p class="history-note" v-if="history.note">{{ history.note }}</p>
          </div>
        </div>
        <p v-else class="no-history">No status history available</p>
      </div>

      <!-- Comments Section -->
      <div class="comments-section">
        <h3>Comments</h3>
        <div v-if="comments.length > 0" class="comments-list">
          <div v-for="comment in comments" :key="comment.id" class="comment-item">
            <div class="comment-header">
              <span class="comment-author">{{ getEmployeeName(comment.author_id) }}</span>
              <span class="comment-date">{{ formatDate(comment.created_at) }}</span>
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
  </div>
</template>

<script>
import { supabase } from '../supabase'

export default {
  name: 'TaskDetails',
  data() {
    return {
      project: null,
      employees: [],
      comments: [],
      statusHistory: [],
      newComment: '',
      showDeleteConfirm: false,
      isDeleting: false,
      deleteError: null,
      loading: true,
      error: null,
      currentUserId: null
    }
  },
  computed: {
    taskId() {
      return this.$route.params.id
    },
    canDeleteTask() {
      return this.currentUserId === this.project?.created_by || 
             this.currentUserId === this.project?.assigned_to
    }
  },
  async mounted() {
    // Get current user ID from session storage or your auth system
    this.currentUserId = sessionStorage.getItem('userId') || sessionStorage.getItem('currentUserId')
    
    await this.fetchAllData()
  },
  methods: {
    async fetchAllData() {
      this.loading = true
      this.error = null
      
      try {
        await Promise.all([
          this.fetchProject(),
          this.fetchEmployees(),
          this.fetchComments(),
          this.fetchStatusHistory()
        ])
      } catch (error) {
        console.error('Error fetching data:', error)
        this.error = 'Failed to load task details'
      } finally {
        this.loading = false
      }
    },

    async fetchProject() {
      const { data, error } = await supabase
        .from('projects') // or 'tasks' depending on your table name
        .select('*')
        .eq('id', this.taskId)
        .single()

      if (error) {
        throw new Error('Task not found')
      }
      
      this.project = data
    },

    async fetchEmployees() {
      const { data, error } = await supabase
        .from('profiles') // or 'employees' depending on your table name
        .select('id, name, email')

      if (error) {
        console.error('Error fetching employees:', error)
      } else {
        this.employees = data || []
      }
    },

    async fetchComments() {
      const { data, error } = await supabase
        .from('comments') // adjust table name as needed
        .select('*')
        .eq('project_id', this.taskId) // or 'task_id' depending on your schema
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching comments:', error)
      } else {
        this.comments = data || []
      }
    },

    async fetchStatusHistory() {
      const { data, error } = await supabase
        .from('project_status_history')
        .select('*')
        .eq('project_id', this.taskId)
        .order('changed_at', { ascending: false })

      if (error) {
        console.error('Error fetching status history:', error)
      } else {
        this.statusHistory = data || []
      }
    },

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
      if (!employeeId) return 'Unassigned'
      const employee = this.employees.find(emp => emp.id === employeeId)
      return employee ? employee.name : 'Unknown Employee'
    },

    getEmployeeName(employeeId) {
      if (!employeeId) return 'Unknown'
      const employee = this.employees.find(emp => emp.id === employeeId)
      return employee ? employee.name : 'Unknown'
    },

    goBack() {
      this.$router.push('/projects')
    },

    async addComment() {
      if (!this.newComment.trim() || !this.currentUserId) return

      const commentData = {
        project_id: this.taskId, // adjust column name as needed
        author_id: this.currentUserId,
        text: this.newComment.trim(),
        created_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('comments')
        .insert(commentData)
        .select()
        .single()

      if (error) {
        console.error('Error adding comment:', error)
        alert('Failed to add comment')
      } else {
        this.comments.unshift(data)
        this.newComment = ''
      }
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
        // Delete subtasks first
        await this.deleteSubtasks(this.taskId)
        
        // Delete comments
        await supabase
          .from('comments')
          .delete()
          .eq('project_id', this.taskId)

        // Delete status history
        await supabase
          .from('project_status_history')
          .delete()
          .eq('project_id', this.taskId)
        
        // Delete the main task/project
        const { error } = await supabase
          .from('projects') // or 'tasks'
          .delete()
          .eq('id', this.taskId)

        if (error) {
          throw error
        }

        // Success - go back to projects
        this.$router.push('/projects')
        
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

.loading-container, .error-container {
  text-align: center;
  padding: 50px 20px;
}

.loading-container p {
  font-size: 18px;
  color: #666;
}

.error-container p {
  font-size: 18px;
  color: #dc3545;
  margin-bottom: 20px;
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
