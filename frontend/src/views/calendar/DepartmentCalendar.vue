<template>
  <section class="calendar-page">
    <ProjectTeamCalendar 
      calendarTitle="Department Schedule" 
      calendar-context="department"
    />
  </section>
</template>

<script setup>
import ProjectTeamCalendar from '../../components/ProjectTeamCalendar.vue'
</script>

<style scoped>
.calendar-page {
  display: flex;
  flex: 1;
  min-height: 100vh;
}
</style>
