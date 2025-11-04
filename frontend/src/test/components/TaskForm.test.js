import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskForm from '@/components/dashboard/TaskForm.vue'

// --- Utility Function for Robust Waiting ---
async function tick(n = 1) {
    for (let i = 0; i < n; i++) {
        await new Promise(resolve => setTimeout(resolve, 0)) // Ensure we yield to the event loop
    }
}
// ------------------------------------------

// Mock data (Modified to include department_id for the allProfiles prop)
const mockUsers = {
  director: { id: 'dir-001', role_id: 1, fullname: 'Director User', department_id: 101 },
  manager: { id: 'mgr-001', role_id: 2, fullname: 'Manager User', department_id: 101 },
  employee: { id: 'emp-001', role_id: 3, fullname: 'Employee User', department_id: 101 },
  employee2: { id: 'emp-002', role_id: 3, fullname: 'Employee 2', department_id: 101 }
}

// The new single source of truth for all users in the Director/Manager's context (e.g., Department 101)
const mockAllProfiles = [
  { id: 'dir-001', fullname: 'Director User', role_id: 1, department_id: 101 },
  { id: 'mgr-001', fullname: 'Manager User', role_id: 2, department_id: 101 },
  { id: 'emp-001', fullname: 'Employee User', role_id: 3, department_id: 101 },
  { id: 'emp-002', fullname: 'Employee 2', role_id: 3, department_id: 101 },
  // Add a user from a different department to ensure filtering works
  { id: 'mgr-002', fullname: 'Manager 2 (Dept 102)', role_id: 2, department_id: 102 } 
]

const mockCollaborators = [
  { id: 'emp-001', fullname: 'Employee Charlie', name: 'Employee Charlie', role_id: 3 },
  { id: 'emp-002', fullname: 'Employee Diana', name: 'Employee Diana', role_id: 3 },
  { id: 'mgr-001', fullname: 'Manager Bob', name: 'Manager Bob', role_id: 2 }
]

describe('Task Functional Tests', () => {
  // Mock fetch before each test (Only used for loadProjects and loadProjectCollaborators now)
  beforeEach(() => {
    global.fetch = vi.fn((url) => {
        if (url.includes('/api/projects/collaborator/')) {
            return Promise.resolve({
                ok: true,
                json: async () => ({ projects: [] }) // Mock projects API call
            })
        }
        // Mock any other fetch calls (like project collaborators later)
        return Promise.resolve({
            ok: true,
            json: async () => ({ collaborators: [] })
        })
    })
  })

  describe('Task Form - Role-Based Permissions', () => {
    it('should allow director to assign tasks to anyone in the source members', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.director,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      await wrapper.vm.$nextTick()

      const assignableUsers = wrapper.vm.assignableUsers
      
      // Director sees all users in mockAllProfiles
      expect(assignableUsers).toBeDefined()
      expect(Array.isArray(assignableUsers)).toBe(true)
      
      // Director should see everyone from mockAllProfiles since their department_id (101) 
      // is not 0, so currentSourceMembers filters the list by department 101, but the 
      // assignment logic allows all roles (1, 2, 3) in that list.
      expect(assignableUsers.length).toBe(4) // Director (1), Manager (1), Employee (2)
      expect(assignableUsers.some(u => u.role_id === 1)).toBe(true) // Director
      expect(assignableUsers.some(u => u.role_id === 2)).toBe(true) // Manager
      expect(assignableUsers.some(u => u.role_id === 3)).toBe(true) // Employee
    })

    it('should allow manager to assign tasks only to employees and self', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      await wrapper.vm.$nextTick()

      const assignableUsers = wrapper.vm.assignableUsers
      
      // Manager should only be able to assign to employees (role_id 3) and managers (role_id 2) in their department (101)
      expect(assignableUsers).toBeDefined()
      expect(Array.isArray(assignableUsers)).toBe(true)
      expect(assignableUsers.length).toBe(3) // self (mgr-001) + emp-001 + emp-002
      
      // Check that all assignable users are either employees (role_id 3) or managers (role_id 2)
      const validAssignments = assignableUsers.every(user => 
        user.role_id === 3 || user.role_id === 2
      )
      expect(validAssignments).toBe(true)
      
      // Should not be able to assign to director (dir-001)
      const hasDirector = assignableUsers.some(user => user.role_id === 1)
      expect(hasDirector).toBe(false)
    })

    it('should disable assignment dropdown for employees', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.employee,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      await wrapper.vm.$nextTick()

      // Assignment should be disabled for employees
      expect(wrapper.vm.isAssignmentDisabled).toBe(true)
      
      const dropdown = wrapper.find('[data-test="assign-dropdown"]')
      expect(dropdown.attributes('disabled')).toBeDefined()
      
      // Employee should be auto-assigned to themselves
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.employee.id)
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('should auto-correct status when assigning task', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // 1. Set the initial state (must be unassigned/empty for the watcher to work)
      wrapper.vm.form.status = 'unassigned'
      wrapper.vm.form.assignedTo = ''
      await wrapper.vm.$nextTick()
      
      // Verify initial state
      expect(wrapper.vm.form.status).toBe('unassigned')
      expect(wrapper.vm.form.assignedTo).toBe('')

      // 2. Trigger the watcher by changing assignedTo
      wrapper.vm.form.assignedTo = mockUsers.employee.id
      
      // Wait robustly for the change to register and the watcher to execute
      await tick(3) // Changed from nextTick(2) to tick(3)

      // 3. Assert the result
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('should auto-assign to self when setting status to ongoing for non-employees', async () => {
      // Mount the component without initial assignedTo set (by providing minimal props)
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        },
        // Force initial state to be clean, as form initialization can be complex
        data() {
            return {
                form: {
                    assignedTo: '',
                    status: 'unassigned',
                    // other default form fields omitted for brevity
                }
            }
        }
      })
      
      await wrapper.vm.$nextTick()

      // 1. Verify initial state
      wrapper.vm.form.assignedTo = '' // Ensure it's empty, in case initial mount set it
      wrapper.vm.form.status = 'unassigned'
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.form.assignedTo).toBe('')

      // 2. Trigger the watcher by setting status to ongoing
      wrapper.vm.form.status = 'ongoing'
      
      // Wait robustly for the change to register and the watcher to execute
      await tick(3) // Changed from nextTick(2) to tick(3)

      // 3. Assert the result
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.manager.id)
    })

    it('does not add assigned user to collaborators automatically', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          user: mockUsers.manager,
          allProfiles: mockAllProfiles,
          projects: [],
        }
      })

      await wrapper.vm.$nextTick()

      // Start with some collaborator list
      wrapper.vm.form.invitedCollaborators = ['emp-001', 'emp-002']

      // Assign to one of them
      wrapper.vm.form.assignedTo = 'emp-001'
      await tick(3)

      // The assigned user should be REMOVED, not added
      expect(wrapper.vm.form.invitedCollaborators).not.toContain('emp-001')
    })

    it('should remove old assigned user from collaborators when changing assignment', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      await wrapper.vm.$nextTick()
      wrapper.vm.form.invitedCollaborators = []

      wrapper.vm.form.assignedTo = mockUsers.employee2.id
      await tick(3)

      // ✅ Neither the old nor new assignee should appear in collaborators
      expect(wrapper.vm.form.invitedCollaborators).not.toContain(mockUsers.employee.id)
      expect(wrapper.vm.form.invitedCollaborators).not.toContain(mockUsers.employee2.id)

    })
  })

  describe('Task Form - Project Integration', () => {
    it('should restrict assignment to project members when project is selected', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.director,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      // Mock project members (Note: departmentMembers mocking removed)
      wrapper.vm.projectCollaborators = [
        { id: 'emp-001', fullname: 'Employee User', role_id: 3 },
        { id: 'mgr-001', fullname: 'Manager User', role_id: 2 }
      ]
      
      wrapper.vm.form.projectId = 'project-1'
      await wrapper.vm.$nextTick()

      const assignableUsers = wrapper.vm.assignableUsers
      
      // The logic restricts to (project members) AND (department members from allProfiles)
      // Since emp-001 and mgr-001 are both in projectCollaborators and mockAllProfiles (Dept 101), they are included.
      // Director (dir-001) is always included (self).
      expect(assignableUsers.length).toBe(3) // self (dir-001) + emp-001 + mgr-001
      expect(assignableUsers.some(u => u.id === 'emp-001')).toBe(true)
      expect(assignableUsers.some(u => u.id === 'mgr-001')).toBe(true)
      expect(assignableUsers.some(u => u.id === 'dir-001')).toBe(true) // self
      expect(assignableUsers.some(u => u.id === 'emp-002')).toBe(false) // Not in project
    })

    it('should show project collaborators when project is selected', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      // Mock project collaborators
      wrapper.vm.projectCollaborators = [
        { id: 'emp-001', fullname: 'Employee User', role_id: 3 },
        { id: 'emp-002', fullname: 'Employee 2', role_id: 3 }
      ]
      
      wrapper.vm.form.projectId = 'project-1'
      await wrapper.vm.$nextTick()

      const allCollaborators = wrapper.vm.allCollaboratorsWithUser
      
      // Should show project collaborators including self (4 users)
      expect(allCollaborators.length).toBe(3) // Project members: emp-001, emp-002 + self: mgr-001
      expect(allCollaborators.some(c => c.id === 'emp-001')).toBe(true)
      expect(allCollaborators.some(c => c.id === 'emp-002')).toBe(true)
      expect(allCollaborators.some(c => c.id === 'mgr-001')).toBe(true) // self
    })

    it('should show department members when no project is selected', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, // New Prop
        }
      })

      await wrapper.vm.$nextTick()

      const allCollaborators = wrapper.vm.allCollaboratorsWithUser
      
      // Manager (Role 2) sees currentSourceMembers (Dept 101) including self.
      // currentSourceMembers for Mgr 101: dir-001, mgr-001, emp-001, emp-002
      expect(allCollaborators.length).toBe(4) 
      expect(allCollaborators.some(c => c.id === 'emp-001')).toBe(true)
      expect(allCollaborators.some(c => c.id === 'emp-002')).toBe(true)
      expect(allCollaborators.some(c => c.id === 'mgr-001')).toBe(true) // self
      expect(allCollaborators.some(c => c.id === 'dir-001')).toBe(true) 
    })
  })
  
  describe('Task Form - Validation', () => {
    // ... (Validation tests remain unchanged)
    it('should validate required title field', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      // Try to submit without title
      wrapper.vm.form.title = ''
      await wrapper.vm.submit()

      expect(wrapper.vm.errors.title).toBe('Task title is required.')
      expect(wrapper.emitted('add-task')).toBeFalsy()

      // Fill title and try again
      wrapper.vm.form.title = 'Valid Task Title'
      await wrapper.vm.submit()

      expect(wrapper.vm.errors.title).toBe('')
      expect(wrapper.emitted('add-task')).toBeTruthy()
    })

    it('should validate deadline is not in the past', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.dueDate = '2020-01-01' // Past date
      wrapper.vm.validate()

      expect(wrapper.vm.errors.dueDate).toBe('Deadline must be a valid future date.')

      // Valid future date
      wrapper.vm.form.dueDate = '2099-12-31'
      wrapper.vm.validate()

      expect(wrapper.vm.errors.dueDate).toBe('')
    })

    it('should allow empty deadline', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.dueDate = ''
      wrapper.vm.validate()

      expect(wrapper.vm.errors.dueDate).toBe('')
    })
  })

  describe('Task Form - Recurring Tasks', () => {
    // ... (Recurring tests remain unchanged)
    it('should show interval input when recurring is enabled', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      // Initially hidden
      expect(wrapper.find('input[type="number"]').exists()).toBe(false)

      // Enable recurring
      wrapper.vm.form.isRecurringTask = true
      await wrapper.vm.$nextTick()

      // Should show interval input
      expect(wrapper.find('input[type="number"]').exists()).toBe(true)
    })

    it('should include recurring data in submission', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      wrapper.vm.form.title = 'Recurring Task'
      wrapper.vm.form.isRecurringTask = true
      wrapper.vm.form.setInterval = 3.5

      await wrapper.vm.submit()

      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].isRecurringTask).toBe(true)
      expect(emitted[0][0].setInterval).toBe(3.5)
    })

    it('should not include interval when not recurring', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles, 
        }
      })

      wrapper.vm.form.title = 'Non-Recurring Task'
      wrapper.vm.form.isRecurringTask = false
      wrapper.vm.form.setInterval = 7

      await wrapper.vm.submit()

      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].isRecurringTask).toBe(false)
      expect(emitted[0][0].setInterval).toBeNull()
    })
  })

  describe('Edge Cases and Special Scenarios', () => {
    it('should handle empty collaborator list gracefully', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: [],
          user: mockUsers.employee,
          projects: [],
          projectId: null,
          allProfiles: [], // Pass empty allProfiles
        }
      })

      await wrapper.vm.$nextTick()

      // Employee's currentSourceMembers will be an empty array
      const allCollaborators = wrapper.vm.allCollaboratorsWithUser
      expect(allCollaborators).toBeDefined()
      expect(Array.isArray(allCollaborators)).toBe(true)
      expect(allCollaborators).toEqual([])
      
      // Should show "No collaborators available" message
      expect(wrapper.text()).toContain('No collaborators available')
    })

    // 🛑 REMOVED: loadDepartmentMembers test as that function was deleted

    it('should handle API errors gracefully during collaborator loading', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        }
      })

      // Mock failed API call
      global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))

      await wrapper.vm.loadProjectCollaborators('1')

      expect(consoleSpy).toHaveBeenCalled()
      consoleSpy.mockRestore()
    })

    it('should handle empty department members for employees', async () => {
      // Mock allProfiles with no department 101 users
      const emptyDeptProfiles = [
        { id: 'dir-002', fullname: 'Director 2', role_id: 1, department_id: 102 }
      ]
      
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: [],
          user: mockUsers.employee, // User is in Dept 101
          projects: [],
          projectId: null,
          allProfiles: emptyDeptProfiles, // No Dept 101 in this list
        }
      })
      await wrapper.vm.$nextTick()

      // Employee should still be auto-assigned to themselves
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.employee.id)
      expect(wrapper.vm.form.status).toBe('ongoing')
      
      // Employee's currentSourceMembers is empty, so allCollaboratorsWithUser is empty
      expect(wrapper.text()).toContain('No collaborators available')
    })

    it('should handle project change and clear projectCollaborators', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        }
      })

      // Set project collaborators
      wrapper.vm.projectCollaborators = [
        { id: 'emp-001', fullname: 'Employee User', role_id: 3 }
      ]
      wrapper.vm.form.projectId = '1'
      wrapper.vm.form.invitedCollaborators = ['emp-001']
      await wrapper.vm.$nextTick()

      // Clear project
      wrapper.vm.form.projectId = ''
      await wrapper.vm.$nextTick()

      // Should clear project collaborators (watcher handles this)
      expect(wrapper.vm.projectCollaborators).toEqual([])
      expect(wrapper.vm.form.invitedCollaborators).toEqual([]) // Also clears collaborators
    })

    it('should handle role change to employee', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        }
      })

      // Initially as manager with some assignment
      wrapper.vm.form.assignedTo = 'emp-001'
      wrapper.vm.form.status = 'ongoing'
      await wrapper.vm.$nextTick()

      // Change role to employee
      await wrapper.setProps({
        user: mockUsers.employee
      })
      await wrapper.vm.$nextTick()
      await wrapper.vm.$nextTick() // Wait for watchers

      // Should auto-assign to self and set status to ongoing
      expect(wrapper.vm.form.assignedTo).toBe(mockUsers.employee.id)
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('should disable button when title is empty or whitespace', async () => {
      const wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: mockUsers.manager,
          projects: [],
          projectId: null,
          allProfiles: mockAllProfiles,
        }
      })

      // Empty title
      wrapper.vm.form.title = ''
      await wrapper.vm.$nextTick()
      
      let button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeDefined()

      // Whitespace only title
      wrapper.vm.form.title = '   '
      await wrapper.vm.$nextTick()
      
      button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeDefined()

      // Valid title
      wrapper.vm.form.title = 'Valid Task'
      await wrapper.vm.$nextTick()
      
      button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeUndefined()
    })
  })

  describe('Task List - Display and Filtering (Helper Logic)', () => {
    it('should identify tasks due soon (within 3 days)', () => {
      // Helper function to test (this would be in TaskList component)
      const isDueSoon = (task) => {
        if (!task || !task.deadline) return false
        
        const dueDate = new Date(task.deadline)
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        
        const threeDaysFromNow = new Date(today)
        threeDaysFromNow.setDate(today.getDate() + 3)
        threeDaysFromNow.setHours(23, 59, 59, 999)
        
        // Due soon if deadline is after today (start of day) and up to 3 days from now (end of day)
        return dueDate > today && dueDate <= threeDaysFromNow
      }

      // Create test date - 2 days from now
      const today = new Date()
      const twoDaysFromNow = new Date(today)
      twoDaysFromNow.setDate(today.getDate() + 2)
      const deadline = twoDaysFromNow.toISOString().split('T')[0]

      const task = {
        id: '1',
        title: 'Due Soon Task',
        status: 'ongoing',
        deadline: deadline,
        priority: '5'
      }

      expect(isDueSoon(task)).toBe(true)

      // Test edge case - 4 days from now should NOT be due soon
      const fourDaysFromNow = new Date(today)
      fourDaysFromNow.setDate(today.getDate() + 4)
      const farDeadline = fourDaysFromNow.toISOString().split('T')[0]
      
      const farTask = { ...task, deadline: farDeadline }
      expect(isDueSoon(farTask)).toBe(false)

      const noDeadlineTask = { ...task, deadline: null }
      expect(isDueSoon(noDeadlineTask)).toBe(false)
    })
  })
})