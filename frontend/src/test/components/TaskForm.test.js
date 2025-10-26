import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskForm from '@/components/dashboard/TaskForm.vue'

const mockCollaborators = [
  { id: '1', fullname: 'Alice', role_id: 3 },   // Employee
  { id: '2', fullname: 'Bob', role_id: 3 },     // Employee
  { id: '3', fullname: 'Charlie', role_id: 2 }, // Manager
  { id: '4', fullname: 'Dana', role_id: 1 },    // Director
]

describe('TaskForm.vue', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(TaskForm, {
      props: {
        collaborators: mockCollaborators,
        user: { id: '99', role_id: 2 }, // Manager by default
        projects: [],
        projectId: null
      }
    })
  })

  it('disables assignment for employees', async () => {
    // Mount fresh wrapper for Employee
    wrapper = mount(TaskForm, {
      props: {
        collaborators: mockCollaborators,
        user: { id: '99', role_id: 3 }, // Employee
        projects: [],
        projectId: null
      }
    })
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.isAssignmentDisabled).toBe(true)

    const dropdown = wrapper.find('[data-test="assign-dropdown"]')
    expect(dropdown.exists()).toBe(true)
    expect(dropdown.attributes('disabled')).toBeDefined()
  })

  it('shows only employees to managers', async () => {
    wrapper = mount(TaskForm, {
      props: {
        collaborators: mockCollaborators,
        user: { id: '99', role_id: 2 }, // Manager
        projects: [],
        projectId: null
      }
    })
    await wrapper.vm.$nextTick()

    const dropdown = wrapper.find('[data-test="assign-dropdown"]')
    const options = dropdown.findAll('option')
    const optionValues = options.map(o => o.element.value).filter(v => v !== '')

    // Managers see only employees (role_id 3)
    expect(optionValues).toContain('1')
    expect(optionValues).toContain('2')
    expect(optionValues).not.toContain('3') // Manager
    expect(optionValues).not.toContain('4') // Director
  })

  it('emits add-task with correct owner and collaborators', async () => {
    wrapper.vm.form.title = 'Test Task'
    wrapper.vm.form.description = 'Testing'
    wrapper.vm.form.priority = 'high'
    wrapper.vm.form.status = 'ongoing'
    wrapper.vm.form.assignedTo = '1'
    wrapper.vm.form.invitedCollaborators = ['2']

    // Call submit directly to avoid disabled button issues
    await wrapper.vm.submit()

    const emitted = wrapper.emitted('add-task')
    expect(emitted).toBeTruthy()
    expect(emitted).toHaveLength(1)

    const payload = emitted[0][0]
    expect(payload.title).toBe('Test Task')
    expect(payload.owner).toBe('1')
    expect(payload.collaborators).toEqual(['2'])
  })

  describe('Form Validation', () => {
    it('shows error when title is empty on submit', async () => {
      wrapper.vm.form.title = ''
      await wrapper.vm.submit()
      
      expect(wrapper.vm.errors.title).toBe('Task title is required.')
      expect(wrapper.emitted('add-task')).toBeFalsy()
    })

    it('clears error when title is filled', async () => {
      wrapper.vm.form.title = ''
      await wrapper.vm.submit()
      expect(wrapper.vm.errors.title).toBe('Task title is required.')
      
      wrapper.vm.form.title = 'Valid Title'
      await wrapper.vm.$nextTick()
      // Error is cleared when validate() is called, which happens on submit
      wrapper.vm.validate()
      expect(wrapper.vm.errors.title).toBeFalsy()
    })

    it('shows error when status is unassigned but task is assigned', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.assignedTo = '1'
      wrapper.vm.form.status = 'unassigned'
      
      await wrapper.vm.$nextTick()
      // The component shows this validation message
      const statusSelect = wrapper.findAll('.form-select')[2]
      const unassignedOption = statusSelect.find('option[value="unassigned"]')
      expect(unassignedOption.attributes('disabled')).toBeDefined()
    })
  })

  describe('Priority Selection', () => {
    it('renders priority options from 1 to 10', () => {
      const prioritySelect = wrapper.findAll('.form-select')[1] // Second select is priority
      const options = prioritySelect.findAll('option')
      expect(options.length).toBe(10)
    })

    it('updates priority when selected', async () => {
      wrapper.vm.form.priority = '7'
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.form.priority).toBe('7')
    })
  })

  describe('Status Selection', () => {
    it('disables unassigned status when task is assigned', async () => {
      wrapper.vm.form.assignedTo = '1'
      await wrapper.vm.$nextTick()
      
      const statusSelect = wrapper.findAll('.form-select')[2] // Third select is status
      const unassignedOption = statusSelect.find('option[value="unassigned"]')
      expect(unassignedOption.attributes('disabled')).toBeDefined()
    })

    it('allows unassigned status when no one is assigned', async () => {
      wrapper.vm.form.assignedTo = ''
      await wrapper.vm.$nextTick()
      
      const statusSelect = wrapper.findAll('.form-select')[2]
      const unassignedOption = statusSelect.find('option[value="unassigned"]')
      expect(unassignedOption.attributes('disabled')).toBeUndefined()
    })
  })

  describe('Project Selection', () => {
    it('shows projects in dropdown when provided', async () => {
      const mockProjects = [
        { id: '1', name: 'Project A', title: 'Project A' },
        { id: '2', name: 'Project B', title: 'Project B' }
      ]
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', fullname: 'Manager User', role_id: 2 },
          projects: mockProjects,
          projectId: null
        }
      })
      await wrapper.vm.$nextTick()
      
      // Check that projects are available in component
      expect(wrapper.vm.$props.projects.length).toBe(2)
      expect(wrapper.vm.$props.projects[0].title).toBe('Project A')
      expect(wrapper.vm.$props.projects[1].title).toBe('Project B')
    })

    it('sets projectId from props when provided', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [{ id: '5', name: 'Project X', title: 'Project X' }],
          projectId: 5
        }
      })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.projectId).toBe('5') // Form stores as string
    })
  })

  describe('Collaborator Invitations', () => {
    it('shows message when no project is selected', async () => {
      wrapper.vm.form.projectId = ''
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Select a project to invite collaborators')
    })

    it('shows collaborator checkboxes when project is selected', async () => {
      const mockProjects = [{ id: 1, title: 'Project A', collaborators: mockCollaborators }]
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', fullname: 'Manager User', role_id: 2 },
          projects: mockProjects,
          projectId: null
        }
      })
      
      wrapper.vm.form.projectId = 1
      await wrapper.vm.$nextTick()
      
      // Should show checkboxes for collaborators
      const checkboxes = wrapper.findAll('.form-check-input')
      expect(checkboxes.length).toBeGreaterThan(0)
    })
  })

  describe('Director Role Tests', () => {
    it('shows all roles to directors', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 1 }, // Director
          projects: [],
          projectId: null
        }
      })
      await wrapper.vm.$nextTick()
      
      const dropdown = wrapper.find('[data-test="assign-dropdown"]')
      const options = dropdown.findAll('option')
      const optionValues = options.map(o => o.element.value).filter(v => v !== '')
      
      // Directors can see everyone
      expect(optionValues).toContain('1') // Employee
      expect(optionValues).toContain('2') // Employee
      expect(optionValues).toContain('3') // Manager
      expect(optionValues).toContain('4') // Director
    })

    it('shows role names for directors', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 1 },
          projects: [],
          projectId: null
        }
      })
      await wrapper.vm.$nextTick()
      
      // Directors should see role names in the dropdown options
      expect(wrapper.vm.getRoleName(1)).toBe('Director')
      expect(wrapper.vm.getRoleName(2)).toBe('Manager')
      expect(wrapper.vm.getRoleName(3)).toBe('Employee')
    })
  })

  describe('Deadline and Recurring Fields', () => {
    it('allows setting a deadline', async () => {
      wrapper.vm.form.deadline = '2025-12-31'
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.form.deadline).toBe('2025-12-31')
    })

    it('has recurring task checkbox', async () => {
      wrapper.vm.form.isRecurring = true
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.form.isRecurring).toBe(true)
    })

    it('sets recurring pattern when recurring is enabled', async () => {
      wrapper.vm.form.isRecurring = true
      wrapper.vm.form.recurringPattern = 'weekly'
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.recurringPattern).toBe('weekly')
    })
  })

  describe('Form Reset', () => {
    it('clears form after successful submission', async () => {
      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.description = 'Description'
      wrapper.vm.form.assignedTo = '1'
      
      await wrapper.vm.submit()
      
      expect(wrapper.vm.form.title).toBe('')
      expect(wrapper.vm.form.description).toBe('')
      expect(wrapper.vm.form.assignedTo).toBe('')
    })
  })

  describe('User as Owner', () => {
    it('sets user as owner when employee creates task', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'emp1', fullname: 'Employee User', role_id: 3 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.form.title = 'Employee Task'
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      // For employees, assignedTo is disabled so owner is empty or the user themselves
      expect(emitted[0][0].owner).toBe('')
    })
  })

  describe('Auto-correction of status', () => {
    it('changes status from unassigned to ongoing when someone is assigned', async () => {
      wrapper.vm.form.status = 'unassigned'
      wrapper.vm.form.assignedTo = ''
      
      wrapper.vm.form.assignedTo = '1'
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.status).toBe('ongoing')
    })

    it('keeps status as is when assignedTo is unset', async () => {
      wrapper.vm.form.status = 'ongoing'
      wrapper.vm.form.assignedTo = '1'
      
      wrapper.vm.form.assignedTo = ''
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.status).toBe('ongoing')
    })
  })

  describe('Role change watchers', () => {
    it('clears assignedTo when user role changes to employee (3)', async () => {
      wrapper.vm.form.assignedTo = '1'
      
      // Simulate role change
      await wrapper.setProps({ user: { id: '99', role_id: 3 } })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.assignedTo).toBe('')
    })

    it('preserves assignedTo for non-employee roles', async () => {
      wrapper.vm.form.assignedTo = '1'
      
      // Change to director
      await wrapper.setProps({ user: { id: '99', role_id: 1 } })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.assignedTo).toBe('1')
    })
  })

  describe('Due date validation', () => {
    it('shows error for past due date', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.dueDate = '2020-01-01' // Past date
      
      wrapper.vm.validate()
      
      expect(wrapper.vm.errors.dueDate).toBe('Deadline must be a valid future date.')
    })

    it('shows error for invalid date', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.dueDate = 'invalid-date'
      
      wrapper.vm.validate()
      
      expect(wrapper.vm.errors.dueDate).toBe('Deadline must be a valid future date.')
    })

    it('clears error for valid future date', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.dueDate = '2099-12-31'
      
      wrapper.vm.validate()
      
      expect(wrapper.vm.errors.dueDate).toBe('')
    })

    it('allows empty due date', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.dueDate = ''
      
      wrapper.vm.validate()
      
      expect(wrapper.vm.errors.dueDate).toBe('')
    })
  })

  describe('Project collaborators loading', () => {
    it('loads collaborators when project is selected', async () => {
      const mockFetch = global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({
            collaborators: [
              { id: '10', fullname: 'Alice Project', role_id: 3 },
              { id: '11', fullname: 'Bob Project', role_id: 2 }
            ]
          })
        })
      )
      
      await wrapper.vm.loadProjectCollaborators('1')
      
      expect(mockFetch).toHaveBeenCalledWith('/api/projects/1/collaborators')
      expect(wrapper.vm.projectCollaborators.length).toBe(2)
      expect(wrapper.vm.projectCollaborators[0].fullname).toBe('Alice Project')
    })

    it('clears collaborators when no project selected', async () => {
      wrapper.vm.projectCollaborators = [{ id: '1', fullname: 'Test' }]
      wrapper.vm.form.invitedCollaborators = ['1']
      
      await wrapper.vm.loadProjectCollaborators('')
      
      expect(wrapper.vm.projectCollaborators).toEqual([])
      expect(wrapper.vm.form.invitedCollaborators).toEqual([])
    })

    it('handles API errors gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))
      
      await wrapper.vm.loadProjectCollaborators('1')
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load project collaborators:', expect.any(Error))
      consoleSpy.mockRestore()
    })

    it('uses fallback names for collaborators', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({
            collaborators: [
              { id: '1', email: 'test@example.com' },
              { id: '2', name: 'TestUser' }
            ]
          })
        })
      )
      
      await wrapper.vm.loadProjectCollaborators('1')
      
      expect(wrapper.vm.projectCollaborators[0].fullname).toBe('test@example.com')
      expect(wrapper.vm.projectCollaborators[1].fullname).toBe('TestUser')
    })
  })

  describe('Projects loading', () => {
    it('loads projects for user on mount', async () => {
      const mockFetch = global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({
            projects: [
              { id: '1', title: 'Loaded Project 1' },
              { id: '2', title: 'Loaded Project 2' }
            ]
          })
        })
      )
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(mockFetch).toHaveBeenCalledWith('/api/projects/collaborator/99')
    })

    it('handles project loading errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      global.fetch = vi.fn(() => Promise.reject(new Error('Failed to fetch')))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(consoleSpy).toHaveBeenCalledWith('Failed to load projects:', expect.any(Error))
      consoleSpy.mockRestore()
    })
  })

  describe('Role name helper', () => {
    it('returns correct role names', () => {
      expect(wrapper.vm.getRoleName(1)).toBe('Director')
      expect(wrapper.vm.getRoleName(2)).toBe('Manager')
      expect(wrapper.vm.getRoleName(3)).toBe('Employee')
      expect(wrapper.vm.getRoleName(4)).toBe('Intern')
    })

    it('returns Unknown for invalid role', () => {
      expect(wrapper.vm.getRoleName(99)).toBe('Unknown')
      expect(wrapper.vm.getRoleName(undefined)).toBe('Unknown')
    })
  })

  describe('mapRoleStringToId', () => {
    it('maps role strings to IDs', () => {
      expect(wrapper.vm.mapRoleStringToId('Director')).toBe(1)
      expect(wrapper.vm.mapRoleStringToId('MANAGER')).toBe(2)
      expect(wrapper.vm.mapRoleStringToId('employee')).toBe(3)
      expect(wrapper.vm.mapRoleStringToId('Intern')).toBe(4)
    })

    it('returns undefined for unknown roles', () => {
      expect(wrapper.vm.mapRoleStringToId('Unknown')).toBeUndefined()
      expect(wrapper.vm.mapRoleStringToId(undefined)).toBeUndefined()
    })
  })

  describe('Recurring task interval', () => {
    it('shows interval input when recurring is enabled', async () => {
      wrapper.vm.form.isRecurringTask = false
      await wrapper.vm.$nextTick()
      
      let intervalInput = wrapper.find('input[type="number"]')
      expect(intervalInput.exists()).toBe(false)
      
      wrapper.vm.form.isRecurringTask = true
      await wrapper.vm.$nextTick()
      
      intervalInput = wrapper.find('input[type="number"]')
      expect(intervalInput.exists()).toBe(true)
    })

    it('sets interval value correctly', async () => {
      wrapper.vm.form.isRecurringTask = true
      wrapper.vm.form.setInterval = 3.5
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.setInterval).toBe(3.5)
    })

    it('includes interval in submission when recurring', async () => {
      wrapper.vm.form.title = 'Recurring Task'
      wrapper.vm.form.isRecurringTask = true
      wrapper.vm.form.setInterval = 0.5
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].isRecurringTask).toBe(true)
      expect(emitted[0][0].setInterval).toBe(0.5)
    })

    it('sets interval to null when not recurring', async () => {
      wrapper.vm.form.title = 'Non-Recurring Task'
      wrapper.vm.form.isRecurringTask = false
      wrapper.vm.form.setInterval = 7
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].isRecurringTask).toBe(false)
      expect(emitted[0][0].setInterval).toBeNull()
    })
  })

  describe('allCollaboratorsWithUser computed', () => {
    it('includes user for directors', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'dir1', fullname: 'Director User', role_id: 1 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.projectCollaborators = [
        { id: '10', fullname: 'Alice', role_id: 3 }
      ]
      
      await wrapper.vm.$nextTick()
      
      const all = wrapper.vm.allCollaboratorsWithUser
      expect(all.some(c => c.id === 'dir1')).toBe(true)
      expect(all.some(c => c.id === '10')).toBe(true)
    })

    it('includes user for managers', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'mgr1', fullname: 'Manager User', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.projectCollaborators = [
        { id: '10', fullname: 'Alice', role_id: 3 }
      ]
      
      await wrapper.vm.$nextTick()
      
      const all = wrapper.vm.allCollaboratorsWithUser
      expect(all.some(c => c.id === 'mgr1')).toBe(true)
    })

    it('excludes user for employees', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'emp1', fullname: 'Employee User', role_id: 3 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.projectCollaborators = [
        { id: 'emp1', fullname: 'Employee User', role_id: 3 },
        { id: '10', fullname: 'Alice', role_id: 3 }
      ]
      
      await wrapper.vm.$nextTick()
      
      const all = wrapper.vm.allCollaboratorsWithUser
      expect(all.some(c => c.id === 'emp1')).toBe(false)
      expect(all.some(c => c.id === '10')).toBe(true)
    })

    it('excludes user for interns', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'int1', fullname: 'Intern User', role_id: 4 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.projectCollaborators = [
        { id: 'int1', fullname: 'Intern User', role_id: 4 },
        { id: '10', fullname: 'Alice', role_id: 3 }
      ]
      
      await wrapper.vm.$nextTick()
      
      const all = wrapper.vm.allCollaboratorsWithUser
      expect(all.some(c => c.id === 'int1')).toBe(false)
    })

    it('does not duplicate user if already in list', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'dir1', fullname: 'Director User', role_id: 1 },
          projects: [],
          projectId: null
        }
      })
      
      wrapper.vm.projectCollaborators = [
        { id: 'dir1', fullname: 'Director User', role_id: 1 },
        { id: '10', fullname: 'Alice', role_id: 3 }
      ]
      
      await wrapper.vm.$nextTick()
      
      const all = wrapper.vm.allCollaboratorsWithUser
      const directorCount = all.filter(c => c.id === 'dir1').length
      expect(directorCount).toBe(1)
    })
  })

  describe('Project change watcher', () => {
    it('loads collaborators when project ID changes', async () => {
      const mockFetch = global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({
            collaborators: [{ id: '1', fullname: 'Test', role_id: 3 }]
          })
        })
      )
      
      wrapper.vm.form.projectId = ''
      await wrapper.vm.$nextTick()
      
      wrapper.vm.form.projectId = '5'
      await wrapper.vm.$nextTick()
      await wrapper.vm.$nextTick()
      
      expect(mockFetch).toHaveBeenCalledWith('/api/projects/5/collaborators')
    })
  })

  describe('ProjectId prop watcher', () => {
    it('updates form.projectId when prop changes', async () => {
      wrapper.vm.form.projectId = ''
      
      await wrapper.setProps({ projectId: 10 })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.projectId).toBe('10')
    })

    it('does not update if projectId prop is null', async () => {
      wrapper.vm.form.projectId = '5'
      
      await wrapper.setProps({ projectId: null })
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.form.projectId).toBe('5')
    })
  })

  describe('Button disabled state', () => {
    it('disables button when title is empty', async () => {
      wrapper.vm.form.title = ''
      await wrapper.vm.$nextTick()
      
      const button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeDefined()
    })

    it('disables button when title is only whitespace', async () => {
      wrapper.vm.form.title = '   '
      await wrapper.vm.$nextTick()
      
      const button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeDefined()
    })

    it('enables button when title is valid', async () => {
      wrapper.vm.form.title = 'Valid Task'
      await wrapper.vm.$nextTick()
      
      const button = wrapper.find('button')
      expect(button.attributes('disabled')).toBeUndefined()
    })
  })

  describe('Form submission edge cases', () => {
    it('trims whitespace from title and description', async () => {
      wrapper.vm.form.title = '  Test Task  '
      wrapper.vm.form.description = '  Test Description  '
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].title).toBe('Test Task')
      expect(emitted[0][0].description).toBe('Test Description')
    })

    it('sets description to null when empty', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.description = ''
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].description).toBeNull()
    })

    it('sets deadline to null when not provided', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.dueDate = ''
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].deadline).toBeNull()
    })

    it('sets project_id to null when not selected', async () => {
      wrapper.vm.form.title = 'Test'
      wrapper.vm.form.projectId = ''
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].project_id).toBeNull()
    })

    it('includes createdBy and role_id from user', async () => {
      wrapper.vm.form.title = 'Test'
      
      await wrapper.vm.submit()
      
      const emitted = wrapper.emitted('add-task')
      expect(emitted[0][0].createdBy).toBe('99')
      expect(emitted[0][0].role_id).toBe(2)
    })
  })

  describe('Collaborator invitation edge cases', () => {
    it('shows proper message when project selected with collaborators', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: async () => ({ collaborators: [
            { id: '10', fullname: 'Alice', role_id: 3 }
          ] })
        })
      )
      
      wrapper.vm.form.projectId = '1'
      await wrapper.vm.loadProjectCollaborators('1')
      await wrapper.vm.$nextTick()
      
      // Should show collaborators, not the "no collaborators" message
      expect(wrapper.vm.projectCollaborators.length).toBe(1)
    })
  })

  describe('Assignment restrictions', () => {
    it('shows message for managers with no employees', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: [
            { id: '1', fullname: 'Manager Only', role_id: 2 }
          ],
          user: { id: '99', fullname: 'Manager', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('No employees available')
    })

    it('shows info message for employees about ownership', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'emp1', fullname: 'Employee', role_id: 3 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('You will be the owner of the task')
    })

    it('shows info about managers assigning to employees only', async () => {
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain('Managers can only assign tasks to employees')
    })
  })

  describe('Collaborator auto-inclusion', () => {
    it('shows alert for directors and managers about being auto-added', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', fullname: 'Manager', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).toContain("You'll automatically be added as a collaborator")
    })

    it('does not show auto-add alert for employees', async () => {
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: 'emp1', fullname: 'Employee', role_id: 3 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      expect(wrapper.text()).not.toContain("You'll automatically be added as a collaborator")
    })
  })

  describe('Error handling and edge cases', () => {
    it('handles loadProjects error gracefully', async () => {
      global.fetch = vi.fn(() => Promise.reject(new Error('Failed to fetch')))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: null
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // Should not crash, projects remain empty
      expect(wrapper.vm.projects).toEqual([])
    })

    it('handles loadCollaborators error gracefully', async () => {
      global.fetch = vi.fn(() => Promise.reject(new Error('Failed to fetch')))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: 1
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // Should use props collaborators as fallback
      expect(wrapper.vm.collaborators.length).toBeGreaterThan(0)
    })

    it('handles loadCollaborators with 404 response', async () => {
      global.fetch = vi.fn(() => Promise.resolve({
        ok: false,
        status: 404
      }))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: [],
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: 1
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // Should handle gracefully
      expect(wrapper.vm.collaborators).toBeDefined()
    })

    it('handles loadCollaborators with non-ok response', async () => {
      global.fetch = vi.fn(() => Promise.resolve({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error'
      }))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: 1
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // Should use fallback
      expect(wrapper.vm.collaborators).toBeDefined()
    })

    it('handles empty project collaborators response', async () => {
      global.fetch = vi.fn(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ collaborators: [] })
      }))
      
      wrapper = mount(TaskForm, {
        props: {
          collaborators: mockCollaborators,
          user: { id: '99', role_id: 2 },
          projects: [],
          projectId: 1
        }
      })
      
      await wrapper.vm.$nextTick()
      
      // Should handle empty collaborators
      expect(Array.isArray(wrapper.vm.collaborators)).toBe(true)
    })

    it('uses getRoleName for role display', () => {
      expect(wrapper.vm.getRoleName(1)).toBe('Director')
      expect(wrapper.vm.getRoleName(2)).toBe('Manager')
      expect(wrapper.vm.getRoleName(3)).toBe('Employee')
      expect(wrapper.vm.getRoleName(4)).toBe('Intern')
      expect(wrapper.vm.getRoleName(99)).toBe('Unknown')
      expect(wrapper.vm.getRoleName(undefined)).toBe('Unknown')
    })

    it('tests mapRoleStringToId function', () => {
      expect(wrapper.vm.mapRoleStringToId('Director')).toBe(1)
      expect(wrapper.vm.mapRoleStringToId('DIRECTOR')).toBe(1)
      expect(wrapper.vm.mapRoleStringToId('Manager')).toBe(2)
      expect(wrapper.vm.mapRoleStringToId('manager')).toBe(2)
      expect(wrapper.vm.mapRoleStringToId('Employee')).toBe(3)
      expect(wrapper.vm.mapRoleStringToId('employee')).toBe(3)
      expect(wrapper.vm.mapRoleStringToId('Intern')).toBe(4)
      expect(wrapper.vm.mapRoleStringToId('intern')).toBe(4)
      expect(wrapper.vm.mapRoleStringToId('Unknown Role')).toBe(undefined)
      expect(wrapper.vm.mapRoleStringToId(undefined)).toBe(undefined)
      expect(wrapper.vm.mapRoleStringToId('')).toBe(undefined)
    })

    it('tests updateTaskStatus function with successful update', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true, status: 'ongoing' })
        })
      )

      const result = await wrapper.vm.updateTaskStatus(1, 'ongoing')
      
      expect(global.fetch).toHaveBeenCalledWith('/api/tasks/1/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ongoing' })
      })
      expect(result).toEqual({ success: true, status: 'ongoing' })
    })

    it('tests updateTaskStatus function with error response', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: false,
          json: () => Promise.resolve({ message: 'Invalid status transition' })
        })
      )

      await expect(wrapper.vm.updateTaskStatus(1, 'invalid')).rejects.toThrow('Invalid status transition')
    })

    it('tests updateTaskStatus function with network error', async () => {
      global.fetch = vi.fn(() => Promise.reject(new Error('Network error')))

      await expect(wrapper.vm.updateTaskStatus(1, 'ongoing')).rejects.toThrow('Network error')
    })

    it('validates form with assigned user but unassigned status', async () => {
      wrapper.vm.form.title = 'Test Task'
      wrapper.vm.form.assignedTo = 'user-123'
      wrapper.vm.form.status = 'unassigned'

      const isValid = wrapper.vm.validate()

      expect(isValid).toBe(false)
      expect(wrapper.vm.errors.title).toContain("Cannot mark as 'Unassigned'")
    })

    it('clears collaborators when project is cleared', async () => {
      global.fetch = vi.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ 
            collaborators: [
              { id: 'c1', fullname: 'Collaborator 1', role_id: 3 }
            ]
          })
        })
      )

      // First set a project
      wrapper.vm.form.projectId = '1'
      await wrapper.vm.loadProjectCollaborators('1')
      await wrapper.vm.$nextTick()
      
      expect(wrapper.vm.projectCollaborators.length).toBeGreaterThan(0)

      // Then clear it
      await wrapper.vm.loadProjectCollaborators('')
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.projectCollaborators).toEqual([])
      expect(wrapper.vm.form.invitedCollaborators).toEqual([])
    })
  })
})
