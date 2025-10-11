import { describe, it, expect, beforeEach } from 'vitest'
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
})
