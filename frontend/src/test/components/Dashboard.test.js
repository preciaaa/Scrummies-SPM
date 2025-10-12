import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import Dashboard from '@/components/Dashboard.vue'
import axios from 'axios'

vi.mock('axios')

// Mock data
const mockUser = {
  id: '123',            // string
  role_id: 1,
  department_id: 5,     // number (Dashboard.vue expects number)
  fullname: 'John Doe'
}

const mockTasks = [
  { id: 1, title: 'Task 1', status: 'unassigned', priority: 8, auditLog: [] },
  { id: 2, title: 'Task 2', status: 'ongoing', priority: 5, auditLog: [] },
  { id: 3, title: 'Task 3', status: 'completed', priority: 10, auditLog: [] }
]

// Axios mock implementation
axios.get.mockImplementation((url) => {
  if (url.includes('userTasksIncludingCollaborator')) {
    return Promise.resolve({ data: { task: mockTasks } })
  }
  if (url.includes('projects/user')) {
    return Promise.resolve({ data: { projects: [{ id: 1, owner: '123' }] } })
  }
  if (url.includes('projects/') && url.includes('collaborators')) {
    return Promise.resolve({ data: { collaborators: [{ id: '456', fullname: 'Alice' }] } })
  }
  if (url.includes('profiles/123')) {
    return Promise.resolve({ data: { profile: { id: '123', role_id: 1, department_id: 5, fullname: 'John Doe' } } })
  }
  if (url.includes('/profiles')) {
    return Promise.resolve({ data: { profiles: [] } })
  }
  return Promise.resolve({ data: {} })
})

describe('Dashboard.vue', () => {
  let wrapper

  beforeEach(async () => {
    wrapper = mount(Dashboard, {
      props: { user: { ...mockUser } },
      global: {
        stubs: {
          HeaderBar: true,
          ActivityLog: true,
          TeamTasks: true,
          TaskStats: true,
          TaskForm: true,
          TaskList: true,
          ProjectsList: true,
          TaskDetailsModal: true,
          DeleteTaskModal: true
        }
      }
    })

    // Wait for Dashboard's onMounted hooks to finish
    await wrapper.vm.$nextTick()
    await new Promise((resolve) => setTimeout(resolve, 0)) // wait for all async fetches
  })

  it('renders Dashboard and sets activeTab default', () => {
    expect(wrapper.vm.activeTab).toBe('tasks')
  })

  it('computes filtered tasks correctly', () => {
    expect(wrapper.vm.unassignedTasks.length).toBe(1)
    expect(wrapper.vm.ongoingTasks.length).toBe(1)
    expect(wrapper.vm.completedTasks.length).toBe(1)
  })

  it('can open and close details modal', async () => {
    wrapper.vm.viewTaskDetails(2)
    expect(wrapper.vm.showDetailsModal).toBe(true)
    expect(wrapper.vm.selectedTaskId).toBe(2)

    wrapper.vm.closeDetails()
    expect(wrapper.vm.showDetailsModal).toBe(false)
    expect(wrapper.vm.selectedTaskId).toBe(null)
  })

  it('can open and cancel delete modal', () => {
    wrapper.vm.confirmDeleteTask(mockTasks[0])
    expect(wrapper.vm.showDeleteModal).toBe(true)
    expect(wrapper.vm.taskToDelete.id).toBe(1)

    wrapper.vm.cancelDelete()
    expect(wrapper.vm.showDeleteModal).toBe(false)
    expect(wrapper.vm.taskToDelete).toBe(null)
  })

  it('filters showTeamTasks correctly', () => {
    expect(wrapper.vm.showTeamTasks).toBe(true)
  })

  it('updates task on moveTask', () => {
    const task = { ...mockTasks[0] }
    wrapper.vm.tasks = [...mockTasks]
    wrapper.vm.moveTask({ ...task, status: 'completed' })
    expect(wrapper.vm.tasks.find(t => t.id === task.id).status).toBe('completed')
  })

  it('updates task on updateTask', () => {
    wrapper.vm.tasks = [...mockTasks]
    wrapper.vm.updateTask({ id: 1, title: 'Updated Task 1' })
    expect(wrapper.vm.tasks.find(t => t.id === 1).title).toBe('Updated Task 1')
  })
})
