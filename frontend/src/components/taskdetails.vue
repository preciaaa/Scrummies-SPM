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
            <strong>Warning:</strong> This action cannot be undone. All comments associated with this task will also be permanently deleted.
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
        .from('project') // <-- TABLE NAME FIXED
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
        .from('profiles') // <-- TABLE NAME FIXED
        .select('id, name, email')

      if (error) {
        console.error('Error fetching employees:', error)
      } else {
        this.employees = data || []
      }
    },

    async fetchComments() {
      const { data, error } = await supabase
        .from('comment') // <-- TABLE NAME FIXED
        .select('*')
        .eq('project_id', this.taskId) // <-- ADJUST COLUMN NAME IF NEEDED
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error fetching comments:', error)
      } else {
        this.comments = data || []
      }
    },

    async fetchStatusHistory() {
      // If you have a status/history table, use its actual name here.
      // For now, assuming "project_status_history" does NOT exist.
      this.statusHistory = [] // Or fetch from another table if needed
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
        project_id: this.taskId, // <-- ADJUST COLUMN NAME IF NEEDED
        author_id: this.currentUserId,
        text: this.newComment.trim(),
        created_at: new Date().toISOString()
      }

      const { data, error } = await supabase
        .from('comment') // <-- TABLE NAME FIXED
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
        // Delete comments
        await supabase
          .from('comment') // <-- TABLE NAME FIXED
          .delete()
          .eq('project_id', this.taskId) // <-- ADJUST COLUMN NAME IF NEEDED

        // Delete the main task/project
        const { error } = await supabase
          .from('project') // <-- TABLE NAME FIXED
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
    }
  }
}
</script>
