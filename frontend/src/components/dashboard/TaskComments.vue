<template>
  <div>
    <h6>Comments</h6>
    <div v-if="comments.length > 0" class="comments-container mb-3">
      <div class="comments-list">
        <div v-for="comment in comments" :key="comment.id" class="mb-3 p-2 border-bottom">
          <div class="d-flex justify-content-between align-items-start">
            <div>
              <strong>{{ comment.author?.fullname || 'Unknown' }}</strong>
              <small class="text-muted ms-2">{{ formatDate(comment.created_at) }}</small>
            </div>
          </div>
          <p class="mb-0 mt-1" v-html="highlightMentions(comment.content)"></p>
        </div>
      </div>
    </div>
    <div v-else class="text-muted small mb-3">No comments yet.</div>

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
      >
        {{ isSubmittingComment ? 'Adding...' : 'Add Comment' }}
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
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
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
const commentTextarea = ref(null)
const showMentionSuggestions = ref(false)
const mentionSuggestions = ref([])
const mentionQuery = ref('')
const mentionStartIndex = ref(-1)
const highlightedSuggestion = ref(0)
const showWarningModal = ref(false)
const warningMessage = ref('')

onMounted(async () => {
  if (props.taskId) {
    await loadComments()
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
  newComment.value = ''
}

function highlightMentions(content: string): string {
  const mentionRegex = /(@[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|@[a-zA-Z0-9._-\s]+)/g;
  return content.replace(mentionRegex, '<span class="text-primary fw-bold">$&</span>');
}

async function handleCommentInput(event: Event) {
  const textarea = event.target as HTMLTextAreaElement;
  const cursorPos = textarea.selectionStart;
  const text = textarea.value;

  const beforeCursor = text.substring(0, cursorPos);
  const atIndex = beforeCursor.lastIndexOf('@');

  if (atIndex !== -1) {
    const afterAt = beforeCursor.substring(atIndex + 1);
    const charBeforeAt = atIndex > 0 ? beforeCursor[atIndex - 1] : ' ';
    const isValidMentionStart = /\s/.test(charBeforeAt) || atIndex === 0;

    if (isValidMentionStart && !afterAt.includes(' ') && !afterAt.includes('\n')) {
      mentionQuery.value = afterAt;
      mentionStartIndex.value = atIndex;
      await loadMentionSuggestions();
      showMentionSuggestions.value = true;
      return;
    }
  }

  showMentionSuggestions.value = false;
  mentionSuggestions.value = [];
  mentionQuery.value = '';
  mentionStartIndex.value = -1;
  highlightedSuggestion.value = 0;
}

async function loadMentionSuggestions() {
  if (mentionQuery.value.length < 2) {
    mentionSuggestions.value = [];
    return;
  }

  const searchTerm = mentionQuery.value.toLowerCase();
  const filteredMembers = props.taskMembers.filter(member =>
    member.fullname.toLowerCase().includes(searchTerm) ||
    (member.email && member.email.toLowerCase().includes(searchTerm))
  );

  mentionSuggestions.value = filteredMembers.slice(0, 5);
}

function selectMention(suggestion: any) {
  const textarea = commentTextarea.value;
  if (!textarea) return;

  const text = newComment.value;
  const beforeMention = text.substring(0, mentionStartIndex.value);
  const afterMention = text.substring(textarea.selectionStart);

  newComment.value = beforeMention + '@' + suggestion.fullname + ' ' + afterMention;

  showMentionSuggestions.value = false;
  mentionSuggestions.value = [];
  mentionQuery.value = '';
  mentionStartIndex.value = -1;
  highlightedSuggestion.value = 0;

  textarea.focus();
  const newCursorPos = beforeMention.length + suggestion.fullname.length + 2;
  textarea.setSelectionRange(newCursorPos, newCursorPos);
}

function handleKeydown(event: KeyboardEvent) {
  if (!showMentionSuggestions.value || mentionSuggestions.value.length === 0) return;

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    highlightedSuggestion.value = (highlightedSuggestion.value + 1) % mentionSuggestions.value.length;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    highlightedSuggestion.value = highlightedSuggestion.value <= 0 ? mentionSuggestions.value.length - 1 : highlightedSuggestion.value - 1;
  } else if (event.key === 'Enter') {
    event.preventDefault();
    if (highlightedSuggestion.value >= 0 && highlightedSuggestion.value < mentionSuggestions.value.length) {
      selectMention(mentionSuggestions.value[highlightedSuggestion.value]);
    }
  } else if (event.key === 'Escape') {
    event.preventDefault();
    showMentionSuggestions.value = false;
    mentionSuggestions.value = [];
    mentionQuery.value = '';
    mentionStartIndex.value = -1;
  }
}

function formatDate(date: string | Date): string {
  if (!date) return '—';
  const d = new Date(date);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
}
</script>

<style scoped>
.comments-container {
  max-height: 400px;
  overflow-y: auto;
}

.comments-container::-webkit-scrollbar {
  width: 6px;
}

.comments-container::-webkit-scrollbar-thumb {
  background-color: rgba(0, 0, 0, 0.2);
  border-radius: 3px;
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