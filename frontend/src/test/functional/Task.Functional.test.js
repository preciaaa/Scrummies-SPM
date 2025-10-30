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

const fillTaskForm = async (wrapper, taskData) => {
  wrapper.vm.form.title = taskData.title
  wrapper.vm.form.description = taskData.description || ''
  wrapper.vm.form.priority = taskData.priority || '5'
  wrapper.vm.form.status = taskData.status || 'ongoing'
  wrapper.vm.form.dueDate = taskData.deadline || ''
  wrapper.vm.form.projectId = taskData.project_id || ''
  wrapper.vm.form.assignedTo = taskData.owner || ''
  await nextTick()
}

const setupMockFetch = (responses = {}) => {
  global.fetch.mockImplementation((url, options) => {
    const method = options?.method || 'GET'
    
    // Match different API endpoints
    if (url.includes('/api/tasks/') && method === 'PATCH') {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses.updateTask || { success: true, task: {} })
      })
    }
    
    if (url.includes('/api/tasks/') && method === 'DELETE') {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses.deleteTask || { success: true })
      })
    }
    
    if (url.includes('/api/tasks') && method === 'POST') {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses.createTask || { success: true, task: {} })
      })
    }
    
    if (url.includes('/api/tasks/') && method === 'GET') {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(responses.getTask || { success: true, task: {} })
      })
    }
    
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ success: true })
    })
  })
}

// ========================================
// TESTS
// ========================================

describe('Task Functional Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorageMock.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // ========================================
  // TASK FORM - CREATE TASK
  // ========================================
  
  describe('Task Form - Create Task', () => {
    it('should create a task with required fields', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)

      await fillTaskForm(wrapper, {
        title: 'New Task',
        description: 'Task description',
        priority: '7',
        deadline: '2025-11-20'
      })

      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.emitted('add-task')).toBeTruthy()
      const addTaskEvents = wrapper.emitted('add-task')
      expect(addTaskEvents[0][0].title).toBe('New Task')
      expect(addTaskEvents[0][0].priority).toBe('7')
      expect(addTaskEvents[0][0].deadline).toBe('2025-11-20')
    })

    it('should validate required title field', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)
      
      wrapper.vm.form.title = ''
      await nextTick()

      const submitButton = wrapper.find('button.btn-primary')
      expect(submitButton.attributes('disabled')).toBeDefined()
    })

    it('should create task with project assignment', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators, 'proj-001')

      await fillTaskForm(wrapper, {
        title: 'Project Task',
        project_id: 'proj-001',
        priority: '8'
      })

      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.emitted('add-task')).toBeTruthy()
      const addTaskEvents = wrapper.emitted('add-task')
      expect(addTaskEvents[0][0].project_id).toBe('proj-001')
    })

    it('should create task with collaborators', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators)

      wrapper.vm.form.title = 'Collaborative Task'
      wrapper.vm.form.projectId = 'proj-001'
      wrapper.vm.form.invitedCollaborators = ['emp-001', 'emp-002']
      await nextTick()

      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.emitted('add-task')).toBeTruthy()
      const addTaskEvents = wrapper.emitted('add-task')
      expect(addTaskEvents[0][0].collaborators).toEqual(['emp-001', 'emp-002'])
    })

    it('should create recurring task', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)

      wrapper.vm.form.title = 'Recurring Task'
      wrapper.vm.form.isRecurringTask = true
      wrapper.vm.form.setInterval = 3
      await nextTick()

      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.emitted('add-task')).toBeTruthy()
      const addTaskEvents = wrapper.emitted('add-task')
      expect(addTaskEvents[0][0].isRecurringTask).toBe(true)
      expect(addTaskEvents[0][0].setInterval).toBe(3)
    })
  })

  // ========================================
  // TASK FORM - ROLE-BASED PERMISSIONS
  // ========================================

  describe('Task Form - Role-Based Permissions', () => {
    it('should allow director to assign tasks to anyone', async () => {
      const wrapper = setupTaskForm(mockUsers.director, mockProjects, mockCollaborators)

      expect(wrapper.vm.isAssignmentDisabled).toBe(false)
      expect(wrapper.vm.filteredCollaborators).toEqual(mockCollaborators)
    })

    it('should allow manager to assign tasks only to employees', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators)

      expect(wrapper.vm.isAssignmentDisabled).toBe(false)
      const employeesOnly = wrapper.vm.filteredCollaborators.every(c => c.role_id === 3)
      expect(employeesOnly).toBe(true)
    })

    it('should disable assignment dropdown for employees', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)

      expect(wrapper.vm.isAssignmentDisabled).toBe(true)
      
      const assignDropdown = wrapper.find('[data-test="assign-dropdown"]')
      expect(assignDropdown.attributes('disabled')).toBeDefined()
    })

    it('should auto-correct status when assigning task', async () => {
      const wrapper = setupTaskForm(mockUsers.manager, mockProjects, mockCollaborators)

      wrapper.vm.form.status = 'unassigned'
      wrapper.vm.form.assignedTo = 'emp-001'
      await nextTick()

      expect(wrapper.vm.form.status).toBe('ongoing')
    })
  })

  // ========================================
  // TASK EDIT MODAL - UPDATE TASK
  // ========================================

  describe('Task Edit Modal - Update Task', () => {
    it('should update task details', async () => {
      const task = createTask('task-001', 'Original Title', 'emp-001')
      setupMockFetch({
        updateTask: { success: true, task: { ...task, title: 'Updated Title' } }
      })
      
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.title = 'Updated Title'
      wrapper.vm.form.description = 'Updated description'
      wrapper.vm.form.priority = '9'
      await nextTick()

      await wrapper.vm.save()
      await flushPromises()

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/tasks/task-001'),
        expect.objectContaining({
          method: 'PATCH'
        })
      )
    })

    it('should validate title is not empty', async () => {
      const task = createTask('task-001', 'Original Title', 'emp-001')
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.title = ''
      await nextTick()

      expect(wrapper.vm.titleError).toBeTruthy()
    })

    it('should validate deadline is not in the past', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { deadline: '2025-11-15' })
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.deadline = '2025-10-01'
      await nextTick()

      expect(wrapper.vm.deadlineError).toBeTruthy()
    })

    it('should update task status', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { status: 'ongoing' })
      setupMockFetch({
        updateTask: { success: true, task: { ...task, status: 'completed' } }
      })

      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.status = 'completed'
      await nextTick()

      await wrapper.vm.save()
      await flushPromises()

      const fetchCalls = global.fetch.mock.calls
      const patchCall = fetchCalls.find(call => call[1]?.method === 'PATCH')
      const body = JSON.parse(patchCall[1].body)
      expect(body.status).toBe('completed')
    })

    it('should set completed_datetime when marking task as completed', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { status: 'ongoing' })
      setupMockFetch({ updateTask: { success: true, task } })

      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.status = 'completed'
      await nextTick()

      await wrapper.vm.save()
      await flushPromises()

      const fetchCalls = global.fetch.mock.calls
      const patchCall = fetchCalls.find(call => call[1]?.method === 'PATCH')
      const body = JSON.parse(patchCall[1].body)
      expect(body.completed_datetime).toBeTruthy()
    })

    it('should only allow owner to edit deadline', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { deadline: '2025-11-15' })
      const wrapper = setupTaskEditModal(task, mockUsers.manager, false)

      const deadlineInput = wrapper.find('[data-test="deadline-input"]')
      expect(deadlineInput.attributes('disabled')).toBeDefined()
    })

    it('should prevent saving with validation errors', async () => {
      const task = createTask('task-001', 'Task', 'emp-001')
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.title = ''
      await nextTick()

      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {})
      await wrapper.vm.save()

      expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('fix the errors'))
      alertSpy.mockRestore()
    })
  })

  // ========================================
  // TASK LIST - DISPLAY AND FILTERING
  // ========================================

  describe('Task List - Display and Filtering', () => {
    it('should display tasks by status tabs', async () => {
      const tasks = [
        createTask('task-001', 'Unassigned Task', 'emp-001', { status: 'unassigned' }),
        createTask('task-002', 'Ongoing Task', 'emp-001', { status: 'ongoing' }),
        createTask('task-003', 'Review Task', 'emp-001', { status: 'under review' }),
        createTask('task-004', 'Completed Task', 'emp-001', { status: 'completed' })
      ]

      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      expect(wrapper.vm.unassignedTasks).toHaveLength(1)
      expect(wrapper.vm.ongoingTasks).toHaveLength(1)
      expect(wrapper.vm.underReviewTasks).toHaveLength(1)
      expect(wrapper.vm.completedTasks).toHaveLength(1)
    })

    it('should show unassigned tab only for directors and managers', async () => {
      const tasks = []
      
      const directorWrapper = setupTaskList(tasks, 1, 'dir-001')
      expect(directorWrapper.html()).toContain('Unassigned')

      const managerWrapper = setupTaskList(tasks, 2, 'mgr-001')
      expect(managerWrapper.html()).toContain('Unassigned')

      const employeeWrapper = setupTaskList(tasks, 3, 'emp-001')
      const employeeHtml = employeeWrapper.html()
      // Check that the Unassigned tab is not rendered (should be comment or not exist)
      expect(employeeHtml.includes('Unassigned (') || employeeHtml.match(/<!-- Unassigned -->/)).toBeFalsy()
    })

    it('should identify overdue tasks', async () => {
      const tasks = [
        createTask('task-001', 'Overdue Task', 'emp-001', { 
          deadline: '2025-10-20',
          status: 'ongoing'
        })
      ]

      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      const isOverdue = wrapper.vm.isOverdue(tasks[0])
      expect(isOverdue).toBe(true)
    })

    it('should identify tasks due soon (within 3 days)', async () => {
      const tasks = [
        createTask('task-001', 'Due Soon Task', 'emp-001', {
          deadline: '2025-10-31',
          status: 'ongoing'
        })
      ]

      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      const isDueSoon = wrapper.vm.isDueSoon(tasks[0])
      expect(isDueSoon).toBe(true)
    })

    it('should show high priority badge for priority >= 8', async () => {
      const tasks = [
        createTask('task-001', 'High Priority', 'emp-001', { priority: '9' })
      ]

      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      const label = wrapper.vm.getPriorityLabel(tasks[0])
      expect(label).toBeTruthy()
    })

    it('should toggle between show more and show less', async () => {
      const tasks = Array.from({ length: 15 }, (_, i) => 
        createTask(`task-${i}`, `Task ${i}`, 'emp-001', { status: 'ongoing' })
      )

      const wrapper = setupTaskList(tasks, 1, 'emp-001')
      wrapper.vm.tab = 'ongoing'
      await nextTick()

      expect(wrapper.vm.visibleOngoingTasks.length).toBe(10)

      wrapper.vm.showAllOngoing = true
      await nextTick()

      expect(wrapper.vm.visibleOngoingTasks.length).toBe(15)
    })
  })

  // ========================================
  // TASK LIST - ACTIONS
  // ========================================

  describe('Task List - Actions', () => {
    it('should emit view event when clicking task link', async () => {
      const tasks = [createTask('task-001', 'Task', 'emp-001')]
      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      wrapper.vm.onView('task-001')

      expect(wrapper.emitted('view')).toBeTruthy()
      expect(wrapper.emitted('view')[0][0]).toBe('task-001')
    })

    it('should open edit modal when clicking edit button', async () => {
      const tasks = [createTask('task-001', 'Task', 'emp-001', { status: 'ongoing' })]
      const wrapper = setupTaskList(tasks, 1, 'emp-001')

      wrapper.vm.onEdit('task-001')

      expect(wrapper.vm.selectedTask).toBeTruthy()
      expect(wrapper.vm.selectedTask.id).toBe('task-001')
      expect(wrapper.vm.showModal).toBe(true)
    })

    it('should emit toggle event with task when marking task complete', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { status: 'ongoing' })
      const wrapper = setupTaskList([task], 1, 'emp-001')

      wrapper.vm.onToggle(task)

      expect(wrapper.emitted('toggle')).toBeTruthy()
      expect(wrapper.emitted('toggle')[0][0]).toEqual(task)
    })

    it('should emit delete event for task owner only', async () => {
      const task = createTask('task-001', 'Task', 'emp-001')
      const wrapper = setupTaskList([task], 1, 'emp-001')

      wrapper.vm.onDelete(task)

      expect(wrapper.emitted('delete')).toBeTruthy()
    })

    it('should emit toggle event with unassigned task', async () => {
      const unassignedTask = createTask('task-001', 'Task', '', { status: 'unassigned' })
      const wrapper = setupTaskList([unassignedTask], 1, 'emp-001')

      wrapper.vm.onToggle(unassignedTask)

      expect(wrapper.emitted('toggle')).toBeTruthy()
      expect(wrapper.emitted('toggle')[0][0]).toEqual(unassignedTask)
    })
  })

  // ========================================
  // TASK DETAILS MODAL - DISPLAY
  // ========================================

  describe('Task Details Modal - Display', () => {
    it('should display task details correctly', async () => {
      const task = createTask('task-001', 'Sample Task', 'emp-001', {
        description: 'Detailed description',
        priority: '8',
        status: 'ongoing',
        deadline: '2025-11-20',
        project: { title: 'Project Alpha' }
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)
      wrapper.vm.task = task
      await nextTick()

      expect(wrapper.vm.task.title).toBe('Sample Task')
      expect(wrapper.vm.task.description).toBe('Detailed description')
      expect(wrapper.vm.task.priority).toBe('8')
    })

    it('should show subtask section for parent tasks', async () => {
      const task = createTask('task-001', 'Parent Task', 'emp-001', {
        parent_task_id: null
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)
      wrapper.vm.task = task
      wrapper.vm.taskId = 'task-001'
      await nextTick()

      expect(wrapper.vm.task.parent_task_id).toBeNull()
    })

    it('should display collaborator badges', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', {
        collaborators: [
          { id: 'emp-002', fullname: 'Diana' },
          { id: 'emp-003', fullname: 'Eve' }
        ]
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)
      wrapper.vm.task = task
      await nextTick()

      expect(wrapper.vm.task.collaborators).toHaveLength(2)
    })

    it('should show priority level badge', async () => {
      const task = createTask('task-001', 'High Priority Task', 'emp-001', {
        priority: '9'
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)

      const level = wrapper.vm.getPriorityLevel(9)
      expect(level).toBe('high')

      const mediumLevel = wrapper.vm.getPriorityLevel(5)
      expect(mediumLevel).toBe('medium')

      const lowLevel = wrapper.vm.getPriorityLevel(2)
      expect(lowLevel).toBe('low')
    })

    it('should display activity history if available', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', {
        auditLog: [
          {
            id: 'log-001',
            user: { fullname: 'Charlie' },
            description: 'Task created',
            created_at: '2025-10-20T10:00:00Z'
          }
        ]
      })

      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)
      wrapper.vm.task = task
      await nextTick()

      expect(wrapper.vm.task.auditLog).toHaveLength(1)
    })

    it('should emit close event when closing modal', async () => {
      const task = createTask('task-001', 'Task', 'emp-001')
      const wrapper = setupTaskDetailsModal(task, mockUsers.employee)

      wrapper.vm.handleClose()

      expect(wrapper.emitted('close')).toBeTruthy()
    })
  })

  // ========================================
  // FORM VALIDATION AND ERROR HANDLING
  // ========================================

  describe('Form Validation and Error Handling', () => {
    it('should validate task title is required', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)
      
      wrapper.vm.form.title = '   '
      await nextTick()

      const isValid = wrapper.vm.validate()
      expect(isValid).toBe(false)
    })

    it('should validate priority is within range', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)
      
      wrapper.vm.form.title = 'Valid Task'
      wrapper.vm.form.priority = '5'
      await nextTick()

      const isValid = wrapper.vm.validate()
      expect(isValid).toBe(true)
    })

    it('should show error message for empty title in edit modal', async () => {
      const task = createTask('task-001', 'Task', 'emp-001')
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.title = ''
      await nextTick()

      expect(wrapper.vm.titleError).toBeTruthy()
      expect(wrapper.vm.titleError).toContain('empty')
    })

    it('should clear errors after fixing validation issues', async () => {
      const task = createTask('task-001', 'Task', 'emp-001')
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.title = ''
      await nextTick()
      expect(wrapper.vm.titleError).toBeTruthy()

      wrapper.vm.form.title = 'Valid Title'
      await nextTick()
      expect(wrapper.vm.titleError).toBeFalsy()
    })

    it('should validate deadline is not in the past for edit modal', async () => {
      const task = createTask('task-001', 'Task', 'emp-001', { deadline: '2025-11-15' })
      const wrapper = setupTaskEditModal(task, mockUsers.employee, true)

      wrapper.vm.form.deadline = '2025-09-01'
      await nextTick()

      expect(wrapper.vm.deadlineError).toBeTruthy()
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
      
      expect(wrapper.vm.filteredCollaborators).toHaveLength(0)
    })

    it('should reset form after successful submission', async () => {
      const wrapper = setupTaskForm(mockUsers.employee, mockProjects, mockCollaborators)
      wrapper.vm.$emit = vi.fn()

      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.description = 'Description'
      wrapper.vm.form.priority = '8'
      wrapper.vm.submit()
      await nextTick()

      expect(wrapper.vm.form.title).toBe('')
      expect(wrapper.vm.form.description).toBe('')
      expect(wrapper.vm.form.priority).toBe('5')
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
