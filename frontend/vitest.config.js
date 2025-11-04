import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    include: ['src/test/functional/**/*.test.{js,ts,vue}'],
    // Ensure tests exit after completion
    watch: false,
    // Test configuration
    testTimeout: 30000,
    hookTimeout: 30000,
    teardownTimeout: 10000,
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'json'],
      reportsDirectory: './coverage',
      include: [
        'src/components/Employees.vue',
        'src/components/Login.vue',
        'src/components/SignUp.vue',
        'src/components/Projects.vue',
        'src/components/Reports.vue',
        'src/components/dashboard/TaskComments.vue',
        'src/components/dashboard/TaskDetailsModal.vue',
        'src/components/dashboard/TaskEditModal.vue',
        'src/components/dashboard/TaskForm.vue',
        'src/components/dashboard/TaskList.vue',
        'src/components/dashboard/SubtaskList.vue',
        'src/components/project/createProjectModal.vue',
        'src/components/project/collaboratorListModal.vue',
        'src/components/project/inviteCollaboratorModal.vue',
        'src/components/project/ExportProjectsOverview.vue',
        'src/components/notification/Notification.vue'
      ],
      exclude: [
        'src/**/*.test.{js,vue}',
        'src/test/**',
        'node_modules/**'
      ],
      all: false
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://mock-supabase-url.supabase.co'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('mock-supabase-anon-key')
  }
})
