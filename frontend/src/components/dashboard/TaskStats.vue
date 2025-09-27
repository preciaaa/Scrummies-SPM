<template>
  <div class="row mb-4">
    <div v-for="card in cards" :key="card.title" class="col-md-4 mb-3 d-flex">
      <div class="card text-center flex-fill h-100">
        <div class="card-body d-flex flex-column justify-content-center">
          <h6>{{ card.title }}</h6>
          <h3>{{ card.count }}</h3>
          <small v-if="card.subtitle" class="text-muted">{{ card.subtitle }}</small>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{ cards: {title: string, count: number, subtitle?: string}[] }>()
</script>
