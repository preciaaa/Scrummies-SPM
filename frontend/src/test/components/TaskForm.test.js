import { describe, it, expect, vi, beforeEach } from 'vitest'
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
    await wrapper.setProps({ user: { id: '99', role_id: 3 } })
    expect(wrapper.vm.isAssignmentDisabled).toBe(true)

    const dropdown = wrapper.find('[data-test="assign-dropdown"]')
    expect(dropdown.exists()).toBe(true)
    expect(dropdown.element.disabled).toBe(true) // ✅ check actual DOM property
    })


  it('shows only employees to managers', () => {
    wrapper.setProps({ user: { id: '99', role_id: 2 } })
    const options = wrapper.findAll('select option')
    // Only Employee role_ids (3) should be shown
    const optionValues = options.map(o => o.element.value)
    expect(optionValues).toContain('1')
    expect(optionValues).toContain('2')
    expect(optionValues).not.toContain('3')
  })

  it('emits add-task with correct owner and collaborators', async () => {
    wrapper.vm.form.title = 'Test Task'
    wrapper.vm.form.description = 'Testing'
    wrapper.vm.form.priority = 'high'
    wrapper.vm.form.status = 'ongoing'
    wrapper.vm.form.assignedTo = '1'
    wrapper.vm.form.invitedCollaborators = ['2']

    await wrapper.vm.$nextTick() // wait for DOM update

    const button = wrapper.find('button.btn-primary')
    await button.trigger('click')

    const emitted = wrapper.emitted('add-task')
    expect(emitted).toHaveLength(1)
    const payload = emitted[0][0]

    expect(payload.title).toBe('Test Task')
    expect(payload.owner).toBe('1')
    expect(payload.collaborators).toEqual(['2'])
    })

})
