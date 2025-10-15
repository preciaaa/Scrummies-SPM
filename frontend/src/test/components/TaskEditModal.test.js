import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskEditModal from '@/components/dashboard/TaskEditModal.vue'

const mockTask = {
  id: 123,
  title: 'Test Task',
  description: 'A task for testing',
  priority: '5',
  deadline: '2025-10-20',
  status: 'ongoing',
  owner: 'user-1',
  project_id: 1,
}

const mockCollaborators = [
  { id: 'user-1', fullname: 'Alice', role_id: 2 },
  { id: 'user-2', fullname: 'Bob', role_id: 3 },
]

describe('TaskEditModal.vue', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(TaskEditModal, {
      props: {
        task: mockTask,
        currentUserId: 'user-1',
        type: 'task',
        parentTaskId: 0,
      },
    })
  })

  it('renders correctly with existing task', () => {
        expect(wrapper.text()).toContain('Edit Task')
        expect(wrapper.find('input[type="text"]').element.value).toBe('Test Task')
        expect(wrapper.find('textarea').element.value).toBe('A task for testing')
        expect(wrapper.find('select').element.value).toBe('5')
    })

    it('disables deadline and collaborators for non-owner', async () => {
    await wrapper.setProps({ currentUserId: 'user-2' }) // non-owner

    // mock project collaborators
    wrapper.vm.projectCollaborators = mockCollaborators
    await wrapper.vm.$nextTick()

    const deadlineInput = wrapper.find('[data-test="deadline-input"]')
    expect(deadlineInput.attributes('disabled')).toBeDefined()

    const checkboxes = wrapper.findAll('[data-test="checkbox"]')
    expect(checkboxes.length).toBe(mockCollaborators.length)
    checkboxes.forEach(cb => {
        expect(cb.attributes('disabled')).toBeDefined()
    })
    })

  it('shows warning when status is changed to completed and subtasks exist', async () => {
    wrapper.vm.subtaskCount = 2
    wrapper.vm.form.status = 'completed'
    wrapper.vm.originalStatus = 'ongoing'
    wrapper.vm.onStatusChange()
    expect(wrapper.vm.showSubtaskWarning).toBe(true)
  })

  it('updates selectedCollaboratorIds correctly', async () => {
    wrapper.vm.selectedCollaboratorIds = new Set(['user-1'])
    wrapper.vm.toggleCollaborator('user-2')
    expect(wrapper.vm.selectedCollaboratorIds.has('user-2')).toBe(true)
    wrapper.vm.toggleCollaborator('user-1')
    expect(wrapper.vm.selectedCollaboratorIds.has('user-1')).toBe(true) // owner cannot remove self
  })

  it('emits save and statusChanged events correctly', async () => {
    wrapper.vm.subtaskCount = 0
    wrapper.vm.form.title = 'Updated Task'
    wrapper.vm.form.status = 'completed'
    wrapper.vm.originalStatus = 'ongoing'

    // mock window.alert to suppress alerts
    vi.stubGlobal('alert', vi.fn())

    global.fetch = vi.fn(() =>
        Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ task: { id: '123', title: 'Test Task' } }),
        })
    )
    await wrapper.vm.save()
    expect(wrapper.emitted().save).toBeTruthy()
    expect(wrapper.emitted().statusChanged).toBeTruthy()
    vi.restoreAllMocks()
  })

  it('emits close when clicking cancel button', async () => {
    const cancelButton = wrapper.find('button.btn-secondary')
    await cancelButton.trigger('click')
    expect(wrapper.emitted().close).toBeTruthy()
  })
})
