import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import TaskForm from '@/components/dashboard/TaskForm.vue'
import TaskEditModal from '@/components/dashboard/TaskEditModal.vue'
import TaskList from '@/components/dashboard/TaskList.vue'
import TaskDetailsModal from '@/components/dashboard/TaskDetailsModal.vue'

// Mock fetch globally
global.fetch = vi.fn()

// Mock sessionStorage
const sessionStorageMock = (() => {
  let store = {}
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => { store[key] = value.toString() }),
    clear: vi.fn(() => { store = {} })
  }
})()
global.sessionStorage = sessionStorageMock

// ========================================
// FACTORY FUNCTIONS
// ========================================

const createUser = (id, name, roleId, roleName) => ({
  id,
  fullname: name,
  role_id: roleId,
  role: { name: roleName },
  department_id: 10,
  email: `${id}@company.com`
})

const createProject = (id, title, ownerId) => ({
  id,
  title,
  name: title,
  owner: ownerId,
  description: `Description for ${title}`
})

const createTask = (id, title, ownerId, options = {}) => ({
  id,
  title,
  description: options.description || 'Task description',
  priority: options.priority || '5',
  status: options.status || 'ongoing',
  deadline: options.deadline || '2025-11-15',
  owner: ownerId,
  created_at: options.created_at || '2025-10-20T10:00:00Z',
  project_id: options.project_id || null,
  project: options.project || null,
  collaborators: options.collaborators || [],
  assignTo: options.assignTo || null,
  parent_task_id: options.parent_task_id || null,
  auditLog: options.auditLog || []
})

const createCollaborator = (id, name, roleId) => ({
  id,
  fullname: name,
  name,
  role_id: roleId
})

// ========================================
// MOCK DATA
// ========================================

const mockUsers = {
  director: createUser('dir-001', 'Director Alice', 1, 'Director'),
  manager: createUser('mgr-001', 'Manager Bob', 2, 'Manager'),
  employee: createUser('emp-001', 'Employee Charlie', 3, 'Employee')
}

const mockProjects = [
  createProject('proj-001', 'Project Alpha', 'mgr-001'),
  createProject('proj-002', 'Project Beta', 'emp-001')
]

const mockCollaborators = [
  createCollaborator('emp-001', 'Employee Charlie', 3),
  createCollaborator('emp-002', 'Employee Diana', 3),
  createCollaborator('mgr-001', 'Manager Bob', 2)
]

// ========================================
// HELPER FUNCTIONS
// ========================================

const setupTaskForm = (user, projects = [], collaborators = [], projectId = null) => {
  return mount(TaskForm, {
    props: {
      user,
      projects,
      collaborators,
      projectId
    }
  })
}

const setupTaskEditModal = (task, currentUser, isOwner = true) => {
  return mount(TaskEditModal, {
    props: {
      task,
      currentUser: currentUser.id,
      currentUserId: currentUser.id,
      isOwner,
      projectCollaborators: mockCollaborators
    }
  })
}

const setupTaskList = (tasks, roleId, userId) => {
  // Filter tasks by status
  const unassignedTasks = tasks.filter(t => t.status === 'unassigned')
  const ongoingTasks = tasks.filter(t => t.status === 'ongoing')
  const underReviewTasks = tasks.filter(t => t.status === 'under review')
  const completedTasks = tasks.filter(t => t.status === 'completed')

  return mount(TaskList, {
    props: {
      unassignedTasks,
      ongoingTasks,
      underReviewTasks,
      completedTasks,
      roleId,
      userId
    }
  })
}

const setupTaskDetailsModal = (task, currentUser) => {
  sessionStorageMock.setItem('userId', currentUser.id)
  
  return mount(TaskDetailsModal, {
    props: {
      taskId: task.id,
      currentUser: currentUser.id,
      show: true
    },
    global: {
      stubs: {
        SubtaskList: true,
        TaskComments: true
      }
    }
  })
}

// ========================================
// TESTS
// ========================================

describe('Task Functional Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorageMock.clear()
    // Setup default mock fetch
    global.fetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: async () => ({ users: [], projects: [] })
      })
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // ========================================
  // TASK FORM - ROLE-BASED PERMISSIONS
  // ========================================

  describe('Task Form - Role-Based Permissions', () => {
    it('should allow director to assign tasks to anyone', async () => {
      const wrapper = setupTaskForm(mockUsers.director, mockProjects, mockCollaborators)

      // Set department members to populate assignableUsers
      wrapper.vm.departmentMembers = [
        { id: 'emp-001', fullname: 'Employee Charlie', role_id: 3 },
        { id: 'emp-002', fullname: 'Employee Diana', role_id: 3 },
        { id: 'mgr-001', fullname: 'Manager Bob', role_id: 2 },
        { id: 'dir-001', fullname: 'Director Alice', role_id: 1 }
      ]
      await nextTick()

      expect(wrapper.vm.isAssignmentDisabled).toBe(false)
      
      const assignableUsers = wrapper.vm.assignableUsers
      expect(assignableUsers).toBeDefined()
      expect(Array.isArray(assignableUsers)).toBe(true)
      expect(assignableUsers.length).toBeGreaterThan(0)
      
      // Director should be able to assign to all roles
      expect(assignableUsers.some(u => u.role_id === 1)).toBe(true) // Director
      expect(assignableUsers.some(u => u.role_id === 2)).toBe(true) // Manager
      expect(assignableUsers.some(u => u.role_id === 3)).toBe(true) // Employee
    })

    it('should allow manager to assign tasks only to employees', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators)

      // Set department members to populate assignableUsers
      wrapper.vm.departmentMembers = [
        { id: 'emp-001', fullname: 'Employee Charlie', role_id: 3 },
        { id: 'emp-002', fullname: 'Employee Diana', role_id: 3 },
        { id: 'mgr-001', fullname: 'Manager Bob', role_id: 2 },
        { id: 'dir-001', fullname: 'Director Alice', role_id: 1 }
      ]
      await nextTick()

      expect(wrapper.vm.isAssignmentDisabled).toBe(false)
      
      const assignableUsers = wrapper.vm.assignableUsers
      expect(assignableUsers).toBeDefined()
      expect(Array.isArray(assignableUsers)).toBe(true)
      
      // Manager should only be able to assign to employees and themselves (role_id 2 or 3)
      const validAssignments = assignableUsers.every(u => u.role_id === 2 || u.role_id === 3)
      expect(validAssignments).toBe(true)
      
      // Should not include directors
      const hasDirector = assignableUsers.some(u => u.role_id === 1)
      expect(hasDirector).toBe(false)
    })

    it('should disable assignment dropdown for employees', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)

      expect(wrapper.vm.isAssignmentDisabled).toBe(true)
      
      const assignDropdown = wrapper.find('[data-test="assign-dropdown"]')
      expect(assignDropdown.attributes('disabled')).toBeDefined()
      
      // Employee should be auto-assigned to themselves
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.employee.id)
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('should auto-correct status when assigning task', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators)

      // Set department members
      wrapper.vm.departmentMembers = [
        { id: 'emp-001', fullname: 'Employee Charlie', role_id: 3 },
        { id: 'mgr-001', fullname: 'Manager Bob', role_id: 2 }
      ]

      // Start with unassigned status
      wrapper.vm.form.status = 'unassigned'
      wrapper.vm.form.assignedTo = ''
      await nextTick()
      
      // Verify initial state
      expect(wrapper.vm.form.status).toBe('unassigned')

      // Assign a task - the watcher should auto-correct status to ongoing
      wrapper.vm.form.assignedTo = 'emp-001'
      await nextTick()
      await nextTick() // Double nextTick for watcher execution

      expect(wrapper.vm.form.status).toBe('ongoing')
    })
  })

  // ========================================
  // TASK LIST - DISPLAY AND FILTERING
  // ========================================

  describe('Task List - Display and Filtering', () => {
    it('should identify tasks due soon (within 3 days)', async () => {
      // Create a date that is 2 days from now
      const today = new Date()
      const twoDaysFromNow = new Date(today)
      twoDaysFromNow.setDate(today.getDate() + 2)
      const deadline = twoDaysFromNow.toISOString().split('T')[0]

      const tasks = [
        createTask('task-001', 'Due Soon Task', 'emp-001', {
          deadline: deadline,
          status: 'ongoing'
        })
      ]

      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      // The isDueSoon method should identify this task as due soon
      const isDueSoon = wrapper.vm.isDueSoon(tasks[0])
      expect(isDueSoon).toBe(true)
      
      // Test edge case - 4 days from now should NOT be due soon
      const fourDaysFromNow = new Date(today)
      fourDaysFromNow.setDate(today.getDate() + 4)
      const farDeadline = fourDaysFromNow.toISOString().split('T')[0]
      
      const farTask = createTask('task-002', 'Far Task', 'emp-001', {
        deadline: farDeadline,
        status: 'ongoing'
      })
      
      const isDueSoonFar = wrapper.vm.isDueSoon(farTask)
      expect(isDueSoonFar).toBe(false)
    })
  })

  // ========================================
  // EDGE CASES AND SPECIAL SCENARIOS
  // ========================================

  describe('Edge Cases and Special Scenarios', () => {
    it('should handle task with no deadline', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { deadline: null })
      const wrapper = setupTaskList([task], 1, 'emp-001')

      const isOverdue = wrapper.vm.isOverdue(task)
      expect(isOverdue).toBe(false)
    })

    it('should handle empty collaborator list', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, [])
      
      // Set empty department members
      wrapper.vm.departmentMembers = []
      await nextTick()
      
      // For employees, allCollaboratorsWithUser will be empty
      const allCollaborators = wrapper.vm.allCollaboratorsWithUser
      expect(allCollaborators).toBeDefined()
      expect(Array.isArray(allCollaborators)).toBe(true)
      expect(allCollaborators).toHaveLength(0)
      
      // Should show "No collaborators available" message
      expect(wrapper.text()).toContain('No collaborators available')
    })

    it('should reset form after successful submission', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)

      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.description = 'Description'
      wrapper.vm.form.priority = '8'
      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.vm.form.title).toBe('')
      expect(wrapper.vm.form.description).toBe('')
      expect(wrapper.vm.form.priority).toBe('5')
      
      // Employee should still be auto-assigned to themselves after reset
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.employee.id)
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('should handle task without project', async () => {
      const task = createTask('task-001', 'Independent Task', 'emp-001', {
        project_id: null,
        project: null
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)
      wrapper.vm.task = task
      await nextTick()

      expect(wrapper.vm.task.project).toBeNull()
    })

    it('should handle unassigned task (no owner)', async () => {
      const task = createTask('task-001', 'Unassigned Task', null, {
        status: 'unassigned',
        assignTo: null
      })

      const wrapper = setupTaskList([task], 1, 'emp-001')

      expect(wrapper.vm.unassignedTasks).toHaveLength(1)
    })

    it('should format dates correctly', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', {
        deadline: '2025-11-15T10:30:00Z'
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)

      const formatted = wrapper.vm.formatDate('2025-11-15T10:30:00Z')
      expect(formatted).toBeTruthy()
    })

    it('should handle recurring task with zero interval', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)
      
      wrapper.vm.form.title = 'Recurring Task'
      wrapper.vm.form.isRecurringTask = true
      wrapper.vm.form.setInterval = 0
      await nextTick()

      // Should still allow submission (backend will validate)
      const isValid = wrapper.vm.validate()
      expect(isValid).toBe(true)
    })
  })
})
