<template>
  <div>
    <h6 class="comments-header">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      Comments
      <span class="comment-count">{{ comments.length }}</span>
    </h6>
    <div v-if="comments.length > 0" class="comments-container mb-3">
      <div class="comments-list">
        <div v-for="comment in comments" :key="comment.id" class="comment-item">
          <div class="comment-avatar">
            {{ getInitials(comment.author?.fullname || 'Unknown') }}
          </div>
          <div class="comment-content">
            <div class="comment-header">
              <strong class="comment-author">{{ comment.author?.fullname || 'Unknown' }}</strong>
              <small class="comment-time">{{ formatDate(comment.created_at) }}</small>
              <div v-if="comment.author?.id === currentUser.id" class="ms-auto d-flex gap-2">
                <button 
                  class="btn btn-sm btn-outline-primary"
                  @click="startEdit(comment)"
                  title="Edit comment"
                >
                  <i class="bi bi-pencil"></i>
                </button>
                <button 
                  class="btn btn-sm btn-outline-danger"
                  @click="confirmDelete(comment.id)"
                  title="Delete comment"
                >
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
            
            <!-- Edit mode -->
            <div v-if="editingCommentId === comment.id" class="mt-2">
              <div class="position-relative">
                <textarea 
                  class="form-control" 
                  v-model="editContent"
                  :id="`edit-textarea-${comment.id}`"
                  rows="3"
                  @input="handleEditInput"
                  @keydown="handleKeydown"
                ></textarea>

                <!-- Mention Suggestions for Edit -->
                <div v-if="showMentionSuggestions && mentionSuggestions.length > 0" 
                     class="mention-suggestions">
                  <div v-for="(suggestion, index) in mentionSuggestions" 
                       :key="suggestion.id"
                       @click="selectMention(suggestion)"
                       class="mention-suggestion"
                       :class="{ 'active': index === highlightedSuggestion }">
                    {{ suggestion.fullname }}
                    <small class="text-muted" v-if="suggestion.email">{{ suggestion.email }}</small>
                  </div>
                </div>
              </div>
              <div v-if="editError" class="text-danger small mt-1">{{ editError }}</div>
              <div class="mt-2 d-flex gap-2">
                <button
                  class="btn btn-sm btn-success"
                  :disabled="!editContent.trim() || isUpdatingComment"
                  @click="saveEdit(comment.id)"
                  title="Save changes"
                >
                  <i class="bi bi-check-lg"></i> {{ isUpdatingComment ? 'Saving...' : 'Save' }}
                </button>
                <button
                  class="btn btn-sm btn-secondary"
                  @click="cancelEdit"
                  :disabled="isUpdatingComment"
                  title="Cancel editing"
                >
                  <i class="bi bi-x-lg"></i> Cancel
                </button>
              </div>
            </div>
            
            <!-- Display mode -->
            <p v-else class="comment-text" v-html="highlightMentions(comment.content)"></p>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="empty-comments">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
      </svg>
      <p>No comments yet. Be the first to comment!</p>
    </div>

    <!-- Add Comment Form -->
    <div class="mb-3">
      <label class="form-label small">Add a Comment</label>
      <div class="position-relative">
        <textarea 
          class="form-control" 
          v-model="newComment"
          placeholder="Write a comment... Use @ to mention team members"
          rows="3"
          ref="commentTextarea"
          @input="handleCommentInput"
          @keydown="handleKeydown"
        ></textarea>

        <!-- Mention Suggestions -->
        <div v-if="showMentionSuggestions && mentionSuggestions.length > 0" 
             class="mention-suggestions">
          <div v-for="(suggestion, index) in mentionSuggestions" 
               :key="suggestion.id"
               @click="selectMention(suggestion)"
               class="mention-suggestion"
               :class="{ 'active': index === highlightedSuggestion }">
            {{ suggestion.fullname }}
            <small class="text-muted" v-if="suggestion.email">{{ suggestion.email }}</small>
          </div>
        </div>
      </div>
      <div v-if="commentError" class="text-danger small mt-1">{{ commentError }}</div>
      <button
        class="btn btn-primary mt-2"
        :disabled="!newComment.trim() || isSubmittingComment"
        @click="addComment"
        title="Post comment"
      >
        <i class="bi bi-send"></i> {{ isSubmittingComment ? 'Adding...' : 'Add Comment' }}
      </button>
    </div>

    <!-- Warning Modal -->
    <Teleport to="body">
      <div v-if="showWarningModal" class="modal d-block" style="background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Invalid Mention</h5>
              <button type="button" class="btn-close" @click="closeWarningModal"></button>
            </div>
            <div class="modal-body">
              <p>{{ warningMessage }}</p>
            </div>
            <div class="modal-footer">
              <button class="btn btn-primary" @click="closeWarningModal">OK</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete Confirmation Modal -->
    <div v-if="showDeleteConfirm" class="modal d-block" style="background: rgba(0,0,0,0.5);">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Delete Comment</h5>
            <button type="button" class="btn-close" @click="showDeleteConfirm = false"></button>
          </div>
          <div class="modal-body">
            <p>Are you sure you want to delete this comment? This action cannot be undone.</p>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" @click="showDeleteConfirm = false">Cancel</button>
            <button class="btn btn-danger" @click="deleteComment">Delete</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import axios from 'axios'

const props = defineProps<{
  taskId: number | null,
  currentUser: { id: string, fullname: string },
  taskMembers: Array<{ id: string, fullname: string, email?: string }>
}>()

const emit = defineEmits(['showToast'])

const comments = ref<any[]>([])
const newComment = ref('')
const commentError = ref('')
const isSubmittingComment = ref(false)
const commentTextarea = ref<HTMLTextAreaElement | null>(null)
const showMentionSuggestions = ref(false)
const mentionSuggestions = ref([])
const mentionQuery = ref('')
const mentionStartIndex = ref(-1)
const highlightedSuggestion = ref(0)
const showWarningModal = ref(false)
const warningMessage = ref('')
const commentToDelete = ref<number | null>(null)
const showDeleteConfirm = ref(false)

// Edit-related state
const editingCommentId = ref<number | null>(null)
const editContent = ref('')
const editError = ref('')
const isUpdatingComment = ref(false)
const isEditMode = ref(false)

onMounted(async () => {
  if (props.taskId) {
    await loadComments()
  }
})

// Watch for taskId changes to reload comments
watch(() => props.taskId, async (newTaskId) => {
  if (newTaskId) {
    comments.value = [] // Clear existing comments
    await loadComments()
  } else {
    comments.value = []
  }
})

async function loadComments() {
  try {
    const res = await axios.get(`http://localhost:5000/api/comments/${props.taskId}`)
    comments.value = res.data.comments || []
    console.log('Loaded comments:', comments.value)
  } catch (err) {
    console.error('Error loading comments:', err)
  }
}

function startEdit(comment: any) {
  editingCommentId.value = comment.id
  editContent.value = comment.content
  editError.value = ''
  isEditMode.value = true
  
  // Focus the textarea after it's rendered
  setTimeout(() => {
    const textarea = document.getElementById(`edit-textarea-${comment.id}`) as HTMLTextAreaElement
    if (textarea) {
      textarea.focus()
    }
  }, 0)
}

function cancelEdit() {
  editingCommentId.value = null
  editContent.value = ''
  editError.value = ''
  isEditMode.value = false
  showMentionSuggestions.value = false
  mentionSuggestions.value = []
}

async function saveEdit(commentId: number) {
  if (!editContent.value.trim()) {
    editError.value = 'Comment cannot be blank.'
    return
  }

  // Validate mentions
  const invalidMentions = validateMentions(editContent.value.trim())
  if (invalidMentions.length > 0) {
    warningMessage.value = `The following users are not collaborators or assignee of this task: ${invalidMentions.join(', ')}. Please remove them or add them as collaborators first.`
    showWarningModal.value = true
    return
  }

  isUpdatingComment.value = true
  editError.value = ''

  try {
    const res = await axios.put(`http://localhost:5000/api/comments/${commentId}`, {
      content: editContent.value.trim(),
      userId: props.currentUser.id
    })

    // Update the comment in the list
    const index = comments.value.findIndex(c => c.id === commentId)
    if (index !== -1) {
      comments.value[index] = res.data.comment
    }

    cancelEdit()
    emit('showToast', '✏️ Comment updated successfully!')
  } catch (err) {
    console.error('Error updating comment:', err)
    editError.value = err.response?.data?.error || 'Failed to update comment.'
  } finally {
    isUpdatingComment.value = false
  }
}

function confirmDelete(commentId: number) {
  commentToDelete.value = commentId
  showDeleteConfirm.value = true
}

async function deleteComment() {
  if (!commentToDelete.value) return

  try {
    await axios.delete(`http://localhost:5000/api/comments/${commentToDelete.value}`, {
      data: { userId: props.currentUser.id }
    })

    comments.value = comments.value.filter(c => c.id !== commentToDelete.value)
    emit('showToast', '🗑️ Comment deleted successfully')
  } catch (err) {
    console.error('Error deleting comment:', err)
    emit('showToast', '❌ Failed to delete comment')
  } finally {
    showDeleteConfirm.value = false
    commentToDelete.value = null
  }
}

async function addComment() {
  if (!newComment.value.trim()) {
    commentError.value = 'Comment cannot be blank.'
    return
  }

  // Validate mentions
  const invalidMentions = validateMentions(newComment.value.trim())
  if (invalidMentions.length > 0) {
    warningMessage.value = `The following users are not collaborators or assignee of this task: ${invalidMentions.join(', ')}. Please remove them or add them as collaborators first.`
    showWarningModal.value = true
    return
  }

  isSubmittingComment.value = true
  commentError.value = ''

  try {
    const res = await axios.post(`http://localhost:5000/api/comments/${props.taskId}`, {
      content: newComment.value.trim(),
      author_id: props.currentUser.id
    })
    comments.value.push(res.data.comment)
    newComment.value = ''
    emit('showToast', '✅ Comment added successfully!')
  } catch (err) {
    console.error('Error adding comment:', err)
    commentError.value = err.response?.data?.error || 'Failed to add comment.'
  } finally {
    isSubmittingComment.value = false
  }
}

function validateMentions(content: string): string[] {
  const mentionRegex = /@([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|@[a-zA-Z0-9._-\s]+)/g
  const mentions = []
  let match
  while ((match = mentionRegex.exec(content)) !== null) {
    mentions.push(match[1].trim())
  }

  const invalidMentions = []
  for (const mention of mentions) {
    const isValid = props.taskMembers.some(member =>
      member.fullname === mention ||
      member.email === mention ||
      (mention.startsWith('@') && member.fullname === mention.substring(1))
    )
    if (!isValid) {
      invalidMentions.push(mention.startsWith('@') ? mention : `@${mention}`)
    }
  }

  return invalidMentions
}

function closeWarningModal() {
  showWarningModal.value = false
  warningMessage.value = ''
  if (isEditMode.value) {
    editContent.value = ''
    cancelEdit()
  } else {
    newComment.value = ''
  }
}

function highlightMentions(content: string): string {
  // Match mentions: @ followed by either:
  // 1. An email address (name@domain.com)
  // 2. A name (can contain letters, single spaces, dots, hyphens but stops at double spaces or special chars)
  
  // First, protect actual email mentions
  const emailRegex = /@([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  
  // For name mentions: @ followed by letters/spaces but stop at:
  // - Double spaces
  // - Non-name characters (except single space, dot, hyphen)
  // - Start of new sentence indicators (. followed by space, ? !, etc.)
  const nameRegex = /@([A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)*)/g;
  
  // Replace emails first
  let result = content.replace(emailRegex, '<span class="text-primary fw-bold">@$1</span>');
  
  // Then replace name mentions
  result = result.replace(nameRegex, '<span class="text-primary fw-bold">$&</span>');
  
  return result;
}

function getInitials(name: string): string {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }
  return name.substring(0, 2).toUpperCase()
}

async function handleCommentInput(event: Event) {
  await handleMentionInput(event, false)
}

async function handleEditInput(event: Event) {
  await handleMentionInput(event, true)
}

async function handleMentionInput(event: Event, isEdit: boolean) {
  const textarea = event.target as HTMLTextAreaElement
  const cursorPos = textarea.selectionStart
  const text = textarea.value

  const beforeCursor = text.substring(0, cursorPos)
  const atIndex = beforeCursor.lastIndexOf('@')

  if (atIndex !== -1) {
    const afterAt = beforeCursor.substring(atIndex + 1)
    const charBeforeAt = atIndex > 0 ? beforeCursor[atIndex - 1] : ' '
    const isValidMentionStart = /\s/.test(charBeforeAt) || atIndex === 0

    if (isValidMentionStart && !afterAt.includes(' ') && !afterAt.includes('\n')) {
      mentionQuery.value = afterAt
      mentionStartIndex.value = atIndex
      await loadMentionSuggestions()
      showMentionSuggestions.value = true
      return
    }
  }

  showMentionSuggestions.value = false
  mentionSuggestions.value = []
  mentionQuery.value = ''
  mentionStartIndex.value = -1
  highlightedSuggestion.value = 0
}

async function loadMentionSuggestions() {
  if (mentionQuery.value.length < 2) {
    mentionSuggestions.value = []
    return
  }

  const searchTerm = mentionQuery.value.toLowerCase()
  const filteredMembers = props.taskMembers.filter(member =>
    member.fullname.toLowerCase().includes(searchTerm) ||
    (member.email && member.email.toLowerCase().includes(searchTerm))
  )

  mentionSuggestions.value = filteredMembers.slice(0, 5)
}

function selectMention(suggestion: any) {
  let textarea: HTMLTextAreaElement | null = null
  
  if (isEditMode.value && editingCommentId.value) {
    textarea = document.getElementById(`edit-textarea-${editingCommentId.value}`) as HTMLTextAreaElement
  } else {
    textarea = commentTextarea.value
  }
  
  if (!textarea) return

  const text = isEditMode.value ? editContent.value : newComment.value
  const beforeMention = text.substring(0, mentionStartIndex.value)
  const afterMention = text.substring(textarea.selectionStart)

  const newText = beforeMention + '@' + suggestion.fullname + ' ' + afterMention
  
  if (isEditMode.value) {
    editContent.value = newText
  } else {
    newComment.value = newText
  }

  showMentionSuggestions.value = false
  mentionSuggestions.value = []
  mentionQuery.value = ''
  mentionStartIndex.value = -1
  highlightedSuggestion.value = 0

  textarea.focus()
  const newCursorPos = beforeMention.length + suggestion.fullname.length + 2
  textarea.setSelectionRange(newCursorPos, newCursorPos)
}

function handleKeydown(event: KeyboardEvent) {
  if (!showMentionSuggestions.value || mentionSuggestions.value.length === 0) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    highlightedSuggestion.value = (highlightedSuggestion.value + 1) % mentionSuggestions.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    highlightedSuggestion.value = highlightedSuggestion.value <= 0 ? mentionSuggestions.value.length - 1 : highlightedSuggestion.value - 1
  } else if (event.key === 'Enter') {
    event.preventDefault()
    if (highlightedSuggestion.value >= 0 && highlightedSuggestion.value < mentionSuggestions.value.length) {
      selectMention(mentionSuggestions.value[highlightedSuggestion.value])
    }
  } else if (event.key === 'Escape') {
    event.preventDefault()
    showMentionSuggestions.value = false
    mentionSuggestions.value = []
    mentionQuery.value = ''
    mentionStartIndex.value = -1
  }
}

function formatDate(date: string | Date): string {
  if (!date) return '—'
  const d = new Date(date)
  return isNaN(d.getTime()) ? '—' : d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })
}
</script>
<style scoped>
.comments-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
  font-size: 1.1rem;
  color: #1a2340;
}

.comments-header svg {
  color: #6b7280;
}

.comment-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #e5e7eb;
  color: #374151;
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.125rem 0.5rem;
  border-radius: 12px;
  min-width: 24px;
  height: 20px;
}

.comments-container {
  max-height: 400px;
  overflow-y: auto;
  margin-bottom: 1.5rem;
}

.comments-container::-webkit-scrollbar {
  width: 6px;
}

.comments-container::-webkit-scrollbar-thumb {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
}

.comments-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.comment-item {
  display: flex;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #f9fafb;
  border-radius: 12px;
  transition: all 0.2s;
}

.comment-item:hover {
  background: #f3f4f6;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.comment-avatar {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 0.875rem;
  box-shadow: 0 2px 4px rgba(102, 126, 234, 0.3);
}

.comment-content {
  flex: 1;
  min-width: 0;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.comment-author {
  color: #1f2937;
  font-size: 0.9rem;
}

.comment-time {
  color: #9ca3af;
  font-size: 0.8rem;
}

.comment-text {
  margin: 0;
  color: #4b5563;
  font-size: 0.9rem;
  line-height: 1.5;
  word-wrap: break-word;
}

.empty-comments {
  text-align: center;
  padding: 2rem 1rem;
  color: #9ca3af;
}

.empty-comments svg {
  margin: 0 auto 1rem;
  opacity: 0.5;
}

.empty-comments p {
  margin: 0;
  font-size: 0.95rem;
}

.mention-suggestions {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: white;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  max-height: 200px;
  overflow-y: auto;
  z-index: 1000;
}

.mention-suggestion {
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.mention-suggestion:hover,
.mention-suggestion.active {
  background-color: #f8f9fa;
}

.mention-suggestion small {
  display: block;
  font-size: 0.85em;
}
</style>