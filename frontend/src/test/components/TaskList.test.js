import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import TaskList from '@/components/dashboard/TaskList.vue'

const mockTasks = {
  unassignedTasks: [
    { id: 1, title: 'Unassigned Task 1', owner: '123', status: 'unassigned', priority: '8', deadline: new Date(Date.now() + 3600*1000).toISOString() },
    { id: 2, title: 'Unassigned Task 2', owner: '456', status: 'unassigned', priority: '5' }
  ],
  ongoingTasks: [
    { id: 3, title: 'Ongoing Task 1', owner: '123', status: 'ongoing', priority: '8', deadline: new Date(Date.now() + 7200*1000).toISOString() }
  ],
  underReviewTasks: [],
  completedTasks: [
    { id: 4, title: 'Completed Task', owner: '123', status: 'completed', completed_datetime: new Date().toISOString() }
  ]
}

describe('TaskList.vue', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(TaskList, {
      props: {
        ...mockTasks,
        userId: '123',
        roleId: 1 // ensure Unassigned tab exists
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })
  })

  it('renders default tab as ongoing', () => {
    expect(wrapper.vm.tab).toBe('ongoing')
    expect(wrapper.find('div').text()).toContain('Ongoing')
  })

  it('switches tabs correctly', async () => {
    const unassignedTab = wrapper.findAll('button').find(btn => btn.text().includes('Unassigned'))
    await unassignedTab.trigger('click')
    expect(wrapper.vm.tab).toBe('unassigned')

    const completedTab = wrapper.findAll('button').find(btn => btn.text().includes('Completed'))
    await completedTab.trigger('click')
    expect(wrapper.vm.tab).toBe('completed')
  })

  it('renders tasks with correct badges and priority', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    expect(taskItems.length).toBe(wrapper.vm.visibleOngoingTasks.length) // filtered ongoing tasks

    const task = taskItems.find(item => item.text().includes('Ongoing Task 1'))
    expect(task).toBeTruthy()
    expect(task.text()).toContain('High Priority') // if priority logic applies
    expect(task.find('.bg-danger').exists()).toBe(true)
  })

  it('emits events on button clicks', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const firstTask = wrapper.find('li.list-group-item')

    // View event
    const link = firstTask.find('.task-link')
    await link.trigger('click')
    // ongoing task has id 3 in the mock
    expect(wrapper.emitted('view')[0]).toEqual([3])

    // Toggle event
    const toggleBtn = firstTask.find('button.btn-outline-success')
    await toggleBtn.trigger('click')
    expect(wrapper.emitted('toggle')[0]).toEqual([mockTasks.ongoingTasks[0]])

    // Delete event
    const deleteBtn = firstTask.find('button.btn-outline-danger')
    await deleteBtn.trigger('click')
    expect(wrapper.emitted('delete')[0]).toEqual([mockTasks.ongoingTasks[0]])
  })


  it('opens TaskEditModal on edit button click', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()
    const editBtn = wrapper.find('button.btn-outline-info')
    await editBtn.trigger('click')
    expect(wrapper.vm.selectedTask.id).toBe(3)
  })

  it('handles show more / show less toggle', async () => {
    wrapper.setProps({ unassignedTasks: Array.from({ length: 12 }, (_, i) => ({ id: i, title: `Task ${i}`, owner: '123', status: 'unassigned' })) })
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.visibleUnassignedTasks.length).toBe(10)

    const showMoreBtn = wrapper.find('button.btn-link')
    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllUnassigned).toBe(true)
    expect(wrapper.vm.visibleUnassignedTasks.length).toBe(12)

    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllUnassigned).toBe(false)
    expect(wrapper.vm.visibleUnassignedTasks.length).toBe(10)
  })

  it('formats dates correctly', () => {
    const dateStr = new Date().toISOString()
    expect(wrapper.vm.formatDate(dateStr)).not.toBe('—')
    expect(wrapper.vm.formatDate(null)).toBe('—')
  })
})

describe('Task helper functions', () => {
  let wrapper

  beforeEach(() => {
    wrapper = mount(TaskList, {
      props: {
        ...mockTasks,
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })
  })

  it('detects overdue tasks correctly', () => {
    const pastTask = { deadline: new Date(Date.now() - 3600 * 1000).toISOString(), status: 'ongoing' }
    const futureTask = { deadline: new Date(Date.now() + 3600 * 1000).toISOString(), status: 'ongoing' }
    const completedTask = { deadline: new Date(Date.now() - 3600 * 1000).toISOString(), status: 'completed' }

    expect(wrapper.vm.isOverdue(pastTask)).toBe(true)
    expect(wrapper.vm.isOverdue(futureTask)).toBe(false)
    expect(wrapper.vm.isOverdue(completedTask)).toBe(false)
  })

  it('detects tasks due soon correctly (within 48h)', () => {
    const soonTask = { deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(), status: 'ongoing' }
    const farTask = { deadline: new Date(Date.now() + 72 * 3600 * 1000).toISOString(), status: 'ongoing' }
    const pastTask = { deadline: new Date(Date.now() - 3600 * 1000).toISOString(), status: 'ongoing' }

    expect(wrapper.vm.isDueSoon(soonTask)).toBe(true)
    expect(wrapper.vm.isDueSoon(farTask)).toBe(false)
    expect(wrapper.vm.isDueSoon(pastTask)).toBe(false)
  })

  it('sorts tasks by priority, overdue, and title correctly', () => {
    const tasks = [
    { title: 'B Task', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
    { title: 'A Task', priority: '8', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
    { title: 'C Task', priority: '5', deadline: new Date(Date.now() - 3600*1000).toISOString(), status: 'ongoing' } // overdue
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    // Overdue first, then high priority, then alphabetical
    expect(sorted[0].title).toBe('A Task') // highest priority
    expect(sorted[1].title).toBe('C Task') // overdue among lower priority
    expect(sorted[2].title).toBe('B Task') // remaining
  })

  it('does not show delete button for collaborator tasks', async () => {
    const wrapper = mount(TaskList, {
      props: {
        ongoingTasks: [
          { id: 1, title: 'Owned Task', owner: '123', status: 'ongoing', priority: '8' },
          { id: 2, title: 'Collaborator Task', owner: '456', status: 'ongoing', priority: '5' }
        ],
        unassignedTasks: [],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }  
      }
    })

    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')

    const ownedTaskItem = taskItems.find(item => item.text().includes('Owned Task'))
    const ownedDeleteBtn = ownedTaskItem.find('button.btn-outline-danger')
    expect(ownedDeleteBtn.exists()).toBe(true)

    const collaboratorTaskItem = taskItems.find(item => item.text().includes('Collaborator Task'))
    const collaboratorDeleteBtn = collaboratorTaskItem.find('button.btn-outline-danger')
    expect(collaboratorDeleteBtn.exists()).toBe(false)
  })
})
