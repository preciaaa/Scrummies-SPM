<template>
  <div class="modal d-block" style="background: rgba(0,0,0,0.5);">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title text-danger">Delete Task</h5>
          <button type="button" class="btn-close" @click="$emit('cancel')"></button>
        </div>
        <div class="modal-body">
          <p>Are you sure you want to delete the task <strong>"{{ task?.title }}"</strong>?</p>
          <div class="alert alert-warning">
            <strong>Warning:</strong> This action cannot be undone.
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" @click="$emit('cancel')">Cancel</button>
          <button class="btn btn-danger" @click="$emit('confirm')" :disabled="loading">
            {{ loading ? "Deleting..." : "Delete Task" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ task: any | null, loading: boolean }>()
defineEmits(["cancel", "confirm"])
</script>
