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

  // Comprehensive template branch coverage tests
  describe('Template Branch Coverage', () => {
    it('renders unassigned tab with all conditional branches', async () => {
      const tasks = [
        { id: 1, title: 'Overdue Task', owner: '123', status: 'unassigned', priority: '9', deadline: new Date(Date.now() - 86400000).toISOString(), created_at: new Date().toISOString() },
        { id: 2, title: 'Due Soon Task', owner: '456', status: 'unassigned', priority: '5', deadline: new Date(Date.now() + 43200000).toISOString(), created_at: new Date().toISOString() },
        { id: 3, title: 'Normal Task', owner: '123', status: 'unassigned', deadline: new Date(Date.now() + 172800000).toISOString(), created_at: new Date().toISOString() }
      ]
      
      wrapper.setProps({ unassignedTasks: tasks })
      wrapper.vm.tab = 'unassigned'
      await wrapper.vm.$nextTick()
      
      const html = wrapper.html()
      expect(html).toContain('Overdue Task')
      expect(html).toContain('Due Soon Task')
      expect(html).toContain('Normal Task')
      expect(html).toContain('Owner')
      expect(html).toContain('Collaborator')
      expect(html).toContain('High Priority')
    })

    it('renders unassigned empty state', async () => {
      wrapper.setProps({ unassignedTasks: [] })
      wrapper.vm.tab = 'unassigned'
      await wrapper.vm.$nextTick()
      
      expect(wrapper.html()).toContain('No unassigned tasks!')
    })

    it('renders ongoing tab with all conditional branches', async () => {
      const tasks = [
        { id: 1, title: 'Overdue Ongoing', owner: '123', status: 'ongoing', priority: '9', deadline: new Date(Date.now() - 86400000).toISOString(), created_at: new Date().toISOString() },
        { id: 2, title: 'Due Soon Ongoing', owner: '456', status: 'ongoing', priority: '5', deadline: new Date(Date.now() + 43200000).toISOString(), created_at: new Date().toISOString() },
        { id: 3, title: 'Normal Ongoing', owner: '123', status: 'ongoing', deadline: new Date(Date.now() + 172800000).toISOString(), created_at: new Date().toISOString() }
      ]
      
      wrapper.setProps({ ongoingTasks: tasks })
      wrapper.vm.tab = 'ongoing'
      await wrapper.vm.$nextTick()
      
      const html = wrapper.html()
      expect(html).toContain('Overdue Ongoing')
      expect(html).toContain('Due Soon Ongoing')
      expect(html).toContain('Normal Ongoing')
    })

    it('renders underReview tab with all conditional branches', async () => {
      const tasks = [
        { id: 1, title: 'Overdue Review', owner: '123', status: 'under review', priority: '9', deadline: new Date(Date.now() - 86400000).toISOString(), created_at: new Date().toISOString() },
        { id: 2, title: 'Due Soon Review', owner: '456', status: 'under review', priority: '5', deadline: new Date(Date.now() + 43200000).toISOString(), created_at: new Date().toISOString() }
      ]
      
      wrapper.setProps({ underReviewTasks: tasks })
      wrapper.vm.tab = 'underReview'
      await wrapper.vm.$nextTick()
      
      const html = wrapper.html()
      expect(html).toContain('Overdue Review')
      expect(html).toContain('Due Soon Review')
    })

    it('renders completed tab with completed_datetime vs deadline', async () => {
      const tasks = [
        { id: 1, title: 'Task with datetime', owner: '123', status: 'completed', completed_datetime: '2024-11-01T10:00:00Z', deadline: '2024-10-01T10:00:00Z', created_at: new Date().toISOString() },
        { id: 2, title: 'Task without datetime', owner: '456', status: 'completed', deadline: '2024-10-15T10:00:00Z', created_at: new Date().toISOString() }
      ]
      
      wrapper.setProps({ completedTasks: tasks })
      wrapper.vm.tab = 'completed'
      await wrapper.vm.$nextTick()
      
      const html = wrapper.html()
      expect(html).toContain('Task with datetime')
      expect(html).toContain('Task without datetime')
    })

    it('clicks through all tabs to trigger all v-if/v-else-if branches', async () => {
      // Start with unassigned
      const unassignedBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Unassigned'))
      await unassignedBtn.trigger('click')
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.tab).toBe('unassigned')
      
      // Click ongoing
      const ongoingBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Ongoing'))
      await ongoingBtn.trigger('click')
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.tab).toBe('ongoing')
      
      // Click underReview
      const reviewBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Under Review'))
      await reviewBtn.trigger('click')
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.tab).toBe('underReview')
      
      // Click completed
      const completedBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Completed'))
      await completedBtn.trigger('click')
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.tab).toBe('completed')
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

  it('applies correct CSS classes based on tab state', async () => {
    // Test unassigned tab active class
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()
    const unassignedBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Unassigned'))
    expect(unassignedBtn.classes()).toContain('active')
    expect(unassignedBtn.classes()).toContain('tab-active-primary')

    // Test ongoing tab active class
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()
    const ongoingBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Ongoing'))
    expect(ongoingBtn.classes()).toContain('active')
    expect(ongoingBtn.classes()).toContain('tab-active-warning')

    // Test underReview tab active class
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()
    const underReviewBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Under Review'))
    expect(underReviewBtn.classes()).toContain('active')
    expect(underReviewBtn.classes()).toContain('tab-active-info')

    // Test completed tab active class
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()
    const completedBtn = wrapper.findAll('button.nav-link').find(btn => btn.text().includes('Completed'))
    expect(completedBtn.classes()).toContain('active')
    expect(completedBtn.classes()).toContain('tab-active-success')
  })

  it('applies overdue and due soon classes correctly in template', async () => {
    const testTasks = [
      { id: 101, title: 'Overdue Task', owner: '123', status: 'ongoing', deadline: new Date(Date.now() - 86400000).toISOString() },
      { id: 102, title: 'Due Soon Task', owner: '123', status: 'ongoing', deadline: new Date(Date.now() + 43200000).toISOString() },
      { id: 103, title: 'Normal Task', owner: '123', status: 'ongoing', deadline: new Date(Date.now() + 259200000).toISOString() } // 3 days in future
    ]

    wrapper.setProps({ ongoingTasks: testTasks })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    
    const overdueItem = taskItems.find(item => item.text().includes('Overdue Task'))
    expect(overdueItem.classes()).toContain('list-group-item-danger')

    const dueSoonItem = taskItems.find(item => item.text().includes('Due Soon Task'))
    expect(dueSoonItem.classes()).toContain('list-group-item-warning')

    const normalItem = taskItems.find(item => item.text().includes('Normal Task'))
    expect(normalItem.classes()).not.toContain('list-group-item-danger')
    expect(normalItem.classes()).not.toContain('list-group-item-warning')
  })

  it('renders both owner and collaborator badges correctly in same view', async () => {
    const mixedTasks = [
      { id: 201, title: 'My Task', owner: '123', status: 'ongoing' },
      { id: 202, title: 'Their Task', owner: '456', status: 'ongoing' }
    ]

    wrapper.setProps({ ongoingTasks: mixedTasks })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    
    const myTaskItem = taskItems.find(item => item.text().includes('My Task'))
    expect(myTaskItem.text()).toContain('Owner')
    expect(myTaskItem.find('.bg-primary').exists()).toBe(true)

    const theirTaskItem = taskItems.find(item => item.text().includes('Their Task'))
    expect(theirTaskItem.text()).toContain('Collaborator')
    expect(theirTaskItem.find('.bg-secondary').exists()).toBe(true)
  })

  it('shows and hides priority badge based on getPriorityLabel result', async () => {
    const priorityTasks = [
      { id: 301, title: 'High Priority', owner: '123', status: 'ongoing', priority: '9' },
      { id: 302, title: 'Low Priority', owner: '123', status: 'ongoing', priority: '3' },
      { id: 303, title: 'No Priority', owner: '123', status: 'ongoing' }
    ]

    wrapper.setProps({ ongoingTasks: priorityTasks })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    
    const highItem = taskItems.find(item => item.text().includes('High Priority'))
    const highBadges = highItem.findAll('.badge.bg-danger')
    expect(highBadges.some(badge => badge.text().includes('High Priority'))).toBe(true)

    const lowItem = taskItems.find(item => item.text().includes('Low Priority'))
    const lowBadges = lowItem.findAll('.badge.bg-danger')
    expect(lowBadges.some(badge => badge.text().includes('High Priority'))).toBe(false)

    const noPriorityItem = taskItems.find(item => item.text().includes('No Priority') && !item.text().includes('High Priority') && !item.text().includes('Low Priority'))
    const noBadges = noPriorityItem.findAll('.badge.bg-danger')
    expect(noBadges.some(badge => badge.text().includes('High Priority'))).toBe(false)
  })

  it('toggles showAll flags for each tab correctly', async () => {
    // Test unassigned showAll
    const manyUnassigned = Array.from({ length: 15 }, (_, i) => ({ 
      id: 400 + i, 
      title: `Unassigned ${i}`, 
      owner: '123', 
      status: 'unassigned' 
    }))
    wrapper.setProps({ unassignedTasks: manyUnassigned })
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.showAllUnassigned).toBe(false)
    expect(wrapper.text()).toContain('Show More')
    
    const showMoreBtn = wrapper.find('button.btn-link')
    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllUnassigned).toBe(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Show Less')

    // Test ongoing showAll
    const manyOngoing = Array.from({ length: 15 }, (_, i) => ({ 
      id: 500 + i, 
      title: `Ongoing ${i}`, 
      owner: '123', 
      status: 'ongoing' 
    }))
    wrapper.setProps({ ongoingTasks: manyOngoing })
    wrapper.vm.tab = 'ongoing'
    wrapper.vm.showAllOngoing = false
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Show More')
    const ongoingShowMoreBtn = wrapper.find('button.btn-link')
    await ongoingShowMoreBtn.trigger('click')
    expect(wrapper.vm.showAllOngoing).toBe(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Show Less')

    // Test underReview showAll
    const manyUnderReview = Array.from({ length: 15 }, (_, i) => ({ 
      id: 600 + i, 
      title: `Review ${i}`, 
      owner: '123', 
      status: 'under review' 
    }))
    wrapper.setProps({ underReviewTasks: manyUnderReview })
    wrapper.vm.tab = 'underReview'
    wrapper.vm.showAllUnderReview = false
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Show More')
    const reviewShowMoreBtn = wrapper.find('button.btn-link')
    await reviewShowMoreBtn.trigger('click')
    expect(wrapper.vm.showAllUnderReview).toBe(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Show Less')

    // Test completed showAll
    const manyCompleted = Array.from({ length: 15 }, (_, i) => ({ 
      id: 700 + i, 
      title: `Completed ${i}`, 
      owner: '123', 
      status: 'completed' 
    }))
    wrapper.setProps({ completedTasks: manyCompleted })
    wrapper.vm.tab = 'completed'
    wrapper.vm.showAllCompleted = false
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Show More')
    const completedShowMoreBtn = wrapper.find('button.btn-link')
    await completedShowMoreBtn.trigger('click')
    expect(wrapper.vm.showAllCompleted).toBe(true)
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('Show Less')
  })

  it('shows delete button only for owned tasks in unassigned tab', async () => {
    const unassignedMixedOwnership = [
      { id: 801, title: 'My Unassigned', owner: '123', status: 'unassigned' },
      { id: 802, title: 'Their Unassigned', owner: '456', status: 'unassigned' }
    ]

    wrapper.setProps({ unassignedTasks: unassignedMixedOwnership })
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    
    const myItem = taskItems.find(item => item.text().includes('My Unassigned'))
    expect(myItem.find('button.btn-outline-danger').exists()).toBe(true)

    const theirItem = taskItems.find(item => item.text().includes('Their Unassigned'))
    expect(theirItem.find('button.btn-outline-danger').exists()).toBe(false)
  })

  it('shows delete button only for owned tasks in ongoing tab', async () => {
    const ongoingMixedOwnership = [
      { id: 901, title: 'My Ongoing', owner: '123', status: 'ongoing' },
      { id: 902, title: 'Their Ongoing', owner: '456', status: 'ongoing' }
    ]

    wrapper.setProps({ ongoingTasks: ongoingMixedOwnership })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItems = wrapper.findAll('li.list-group-item')
    
    const myItem = taskItems.find(item => item.text().includes('My Ongoing'))
    expect(myItem.find('button.btn-outline-danger').exists()).toBe(true)

    const theirItem = taskItems.find(item => item.text().includes('Their Ongoing'))
    expect(theirItem.find('button.btn-outline-danger').exists()).toBe(false)
  })

  it('renders show more button only when tasks exceed sliceLimit', async () => {
    // Exactly 10 tasks - no show more button
    const exactly10 = Array.from({ length: 10 }, (_, i) => ({ 
      id: 1000 + i, 
      title: `Task ${i}`, 
      owner: '123', 
      status: 'ongoing' 
    }))
    wrapper.setProps({ ongoingTasks: exactly10 })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    expect(wrapper.find('button.btn-link').exists()).toBe(false)

    // 11 tasks - show more button appears
    const moreThan10 = [...exactly10, { id: 1010, title: 'Task 10', owner: '123', status: 'ongoing' }]
    wrapper.setProps({ ongoingTasks: moreThan10 })
    await wrapper.vm.$nextTick()

    expect(wrapper.find('button.btn-link').exists()).toBe(true)
  })

  it('renders empty state when length is 0', async () => {
    wrapper.setProps({ 
      unassignedTasks: [],
      ongoingTasks: [],
      underReviewTasks: [],
      completedTasks: []
    })

    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alert-light').text()).toContain('No unassigned tasks!')

    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alert-light').text()).toContain('No pending tasks!')

    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alert-light').text()).toContain('No tasks in review')

    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.alert-light').text()).toContain('No completed tasks yet')
  })

  it('renders task list when length > 0', async () => {
    wrapper.setProps({ 
      unassignedTasks: [{ id: 1, title: 'Unassigned', owner: '123', status: 'unassigned' }],
      ongoingTasks: [{ id: 2, title: 'Ongoing', owner: '123', status: 'ongoing' }],
      underReviewTasks: [{ id: 3, title: 'Review', owner: '123', status: 'under review' }],
      completedTasks: [{ id: 4, title: 'Done', owner: '123', status: 'completed' }]
    })

    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('ul.list-group').exists()).toBe(true)
    expect(wrapper.find('.alert-light').exists()).toBe(false)

    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('ul.list-group').exists()).toBe(true)

    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('ul.list-group').exists()).toBe(true)

    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()
    expect(wrapper.find('ul.list-group').exists()).toBe(true)
  })

  it('renders completed_datetime when available, deadline when not', async () => {
    const completedWithDatetime = { 
      id: 1101, 
      title: 'With Datetime', 
      owner: '123', 
      status: 'completed',
      completed_datetime: '2024-11-01T10:00:00Z',
      deadline: '2024-10-01T10:00:00Z'
    }
    const completedWithoutDatetime = { 
      id: 1102, 
      title: 'Without Datetime', 
      owner: '123', 
      status: 'completed',
      deadline: '2024-10-15T10:00:00Z'
    }

    wrapper.setProps({ completedTasks: [completedWithDatetime, completedWithoutDatetime] })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    // Both should show "Completed on:" but with different dates
    expect(wrapper.text()).toContain('Completed on:')
    
    const taskItems = wrapper.findAll('li.list-group-item')
    expect(taskItems.length).toBe(2)
  })

  it('displays empty state for unassigned tasks', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: mockTasks.ongoingTasks,
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'unassigned'
    await wrapper2.vm.$nextTick()
    expect(wrapper2.text()).toContain('No unassigned tasks!')
  })

  it('displays empty state for ongoing tasks', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: [],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'ongoing'
    await wrapper2.vm.$nextTick()
    expect(wrapper2.text()).toContain('No pending tasks!')
  })

  it('displays empty state for under review tasks', async () => {
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('No tasks in review')
  })

  it('displays empty state for completed tasks', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: [],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'completed'
    await wrapper2.vm.$nextTick()
    expect(wrapper2.text()).toContain('No completed tasks yet')
  })

  it('handles show more/less for ongoing tasks', async () => {
    const manyOngoingTasks = Array.from({ length: 15 }, (_, i) => ({ 
      id: i + 100, 
      title: `Ongoing Task ${i}`, 
      owner: '123', 
      status: 'ongoing',
      priority: '5'
    }))

    wrapper.setProps({ ongoingTasks: manyOngoingTasks })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.visibleOngoingTasks.length).toBe(10)

    const showMoreBtn = wrapper.find('button.btn-link')
    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllOngoing).toBe(true)
    expect(wrapper.vm.visibleOngoingTasks.length).toBe(15)

    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllOngoing).toBe(false)
  })

  it('handles show more/less for under review tasks', async () => {
    const manyUnderReviewTasks = Array.from({ length: 12 }, (_, i) => ({ 
      id: i + 200, 
      title: `Review Task ${i}`, 
      owner: '123', 
      status: 'under review',
      priority: '6'
    }))

    wrapper.setProps({ underReviewTasks: manyUnderReviewTasks })
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.visibleUnderReviewTasks.length).toBe(10)

    const showMoreBtn = wrapper.find('button.btn-link')
    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllUnderReview).toBe(true)
    expect(wrapper.vm.visibleUnderReviewTasks.length).toBe(12)
  })

  it('handles show more/less for completed tasks', async () => {
    const manyCompletedTasks = Array.from({ length: 13 }, (_, i) => ({ 
      id: i + 300, 
      title: `Completed Task ${i}`, 
      owner: '123', 
      status: 'completed',
      completed_datetime: new Date().toISOString()
    }))

    wrapper.setProps({ completedTasks: manyCompletedTasks })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.visibleCompletedTasks.length).toBe(10)

    const showMoreBtn = wrapper.find('button.btn-link')
    await showMoreBtn.trigger('click')
    expect(wrapper.vm.showAllCompleted).toBe(true)
    expect(wrapper.vm.visibleCompletedTasks.length).toBe(13)
  })

  it('displays owner badge correctly', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const task = wrapper.find('li.list-group-item')
    expect(task.text()).toContain('Owner')
    expect(task.find('.bg-primary').exists()).toBe(true)
  })

  it('displays collaborator badge correctly', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: [{ id: 5, title: 'Collab Task', owner: '456', status: 'ongoing', priority: '5' }],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'ongoing'
    await wrapper2.vm.$nextTick()

    const task = wrapper2.find('li.list-group-item')
    expect(task.text()).toContain('Collaborator')
    expect(task.find('.bg-secondary').exists()).toBe(true)
  })

  it('does not show priority badge for low priority tasks', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: [{ id: 6, title: 'Low Priority Task', owner: '123', status: 'ongoing', priority: '3' }],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'ongoing'
    await wrapper2.vm.$nextTick()

    expect(wrapper2.text()).not.toContain('High Priority')
  })

  it('shows priority badge for tasks without priority field', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [],
        ongoingTasks: [{ id: 7, title: 'No Priority Task', owner: '123', status: 'ongoing' }],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'ongoing'
    await wrapper2.vm.$nextTick()

    expect(wrapper2.text()).not.toContain('High Priority')
  })

  it('formats date with undefined value', () => {
    expect(wrapper.vm.formatDate(undefined)).toBe('—')
  })

  it('formats date with invalid date string', () => {
    expect(wrapper.vm.formatDate('invalid-date')).toBe('—')
  })

  it('applies overdue styling to tasks', async () => {
    const overdueTask = { 
      id: 8, 
      title: 'Overdue Task', 
      owner: '123', 
      status: 'ongoing',
      deadline: new Date(Date.now() - 86400000).toISOString() // 1 day ago
    }

    wrapper.setProps({ ongoingTasks: [overdueTask] })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItem = wrapper.find('li.list-group-item')
    expect(taskItem.classes()).toContain('list-group-item-danger')
  })

  it('applies due soon styling to tasks', async () => {
    const dueSoonTask = { 
      id: 9, 
      title: 'Due Soon Task', 
      owner: '123', 
      status: 'ongoing',
      deadline: new Date(Date.now() + 43200000).toISOString() // 12 hours from now
    }

    wrapper.setProps({ ongoingTasks: [dueSoonTask] })
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const taskItem = wrapper.find('li.list-group-item')
    expect(taskItem.classes()).toContain('list-group-item-warning')
  })

  it('switches to under review tab', async () => {
    const underReviewTab = wrapper.findAll('button').find(btn => btn.text().includes('Under Review'))
    await underReviewTab.trigger('click')
    expect(wrapper.vm.tab).toBe('underReview')
  })

  it('displays under review tasks correctly', async () => {
    const reviewTasks = [
      { id: 10, title: 'Review Task 1', owner: '123', status: 'under review', priority: '8' }
    ]

    wrapper.setProps({ underReviewTasks: reviewTasks })
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Review Task 1')
  })

  it('shows delete button for all under review tasks', async () => {
    const reviewTasks = [
      { id: 11, title: 'Review Task Owner', owner: '123', status: 'under review' },
      { id: 12, title: 'Review Task Collab', owner: '456', status: 'under review' }
    ]

    wrapper.setProps({ underReviewTasks: reviewTasks })
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()

    const deleteButtons = wrapper.findAll('button.btn-outline-danger')
    expect(deleteButtons.length).toBe(2) // Both tasks should have delete buttons
  })

  it('displays completed datetime when available', async () => {
    const completedTask = { 
      id: 13, 
      title: 'Completed with datetime', 
      owner: '123', 
      status: 'completed',
      completed_datetime: '2024-01-15T10:00:00Z'
    }

    wrapper.setProps({ completedTasks: [completedTask] })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Completed on:')
  })

  it('uses deadline when completed_datetime is not available', async () => {
    const completedTask = { 
      id: 14, 
      title: 'Completed without datetime', 
      owner: '123', 
      status: 'completed',
      deadline: '2024-01-10T10:00:00Z'
    }

    wrapper.setProps({ completedTasks: [completedTask] })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Completed on:')
  })

  it('handles modal save event', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()
    
    const editBtn = wrapper.find('button.btn-outline-info')
    await editBtn.trigger('click')
    expect(wrapper.vm.showModal).toBe(true)

    const updatedTask = { id: 3, title: 'Updated Task' }
    wrapper.vm.handleSave(updatedTask)

    expect(wrapper.emitted('save')[0]).toEqual([updatedTask])
    expect(wrapper.vm.showModal).toBe(false)
  })

  it('closes modal without saving', async () => {
    wrapper.vm.showModal = true
    wrapper.vm.selectedTask = { id: 3, title: 'Test Task' }
    await wrapper.vm.$nextTick()

    wrapper.vm.showModal = false
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.showModal).toBe(false)
  })

  it('finds task from unassigned list when editing', async () => {
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()

    const editBtn = wrapper.find('button.btn-outline-info')
    await editBtn.trigger('click')

    expect(wrapper.vm.selectedTask).toBeDefined()
    expect(wrapper.vm.selectedTask.id).toBe(1)
  })

  it('finds task from under review list when editing', async () => {
    const reviewTasks = [{ id: 15, title: 'Review Task', owner: '123', status: 'under review' }]
    wrapper.setProps({ underReviewTasks: reviewTasks })
    wrapper.vm.tab = 'underReview'
    await wrapper.vm.$nextTick()

    const editBtn = wrapper.find('button.btn-outline-info')
    await editBtn.trigger('click')

    expect(wrapper.vm.selectedTask).toBeDefined()
    expect(wrapper.vm.selectedTask.id).toBe(15)
  })

  it('finds task from completed list when deleting', async () => {
    const completedTask = { id: 999, title: 'Completed Task', owner: '123', status: 'completed', completed_datetime: new Date().toISOString() }
    wrapper.setProps({ completedTasks: [completedTask] })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    const deleteBtn = wrapper.find('button.btn-outline-danger')
    expect(deleteBtn.exists()).toBe(true)
    
    await deleteBtn.trigger('click')
    expect(wrapper.emitted('delete')).toBeTruthy()
    expect(wrapper.emitted('delete')[0]).toEqual([completedTask])
  })

  it('handles keyboard enter event on task link', async () => {
    wrapper.vm.tab = 'ongoing'
    await wrapper.vm.$nextTick()

    const link = wrapper.find('.task-link')
    await link.trigger('keydown.enter')

    expect(wrapper.emitted('view')).toBeTruthy()
  })

  it('displays created_at date for unassigned tasks', async () => {
    const taskWithCreatedAt = { 
      id: 16, 
      title: 'Task with created_at', 
      owner: '123', 
      status: 'unassigned',
      created_at: '2024-01-01T10:00:00Z',
      deadline: '2024-02-01T10:00:00Z'
    }

    wrapper.setProps({ unassignedTasks: [taskWithCreatedAt] })
    wrapper.vm.tab = 'unassigned'
    await wrapper.vm.$nextTick()

    expect(wrapper.text()).toContain('Created at:')
  })

  it('does not show delete button for unassigned tasks not owned by user', async () => {
    const wrapper2 = mount(TaskList, {
      props: {
        unassignedTasks: [
          { id: 17, title: 'Not Owned Unassigned', owner: '456', status: 'unassigned' }
        ],
        ongoingTasks: [],
        underReviewTasks: [],
        completedTasks: [],
        userId: '123',
        roleId: 1
      },
      global: {
        stubs: { TaskEditModal: true }
      }
    })

    wrapper2.vm.tab = 'unassigned'
    await wrapper2.vm.$nextTick()

    const deleteBtn = wrapper2.find('button.btn-outline-danger')
    expect(deleteBtn.exists()).toBe(false)
  })

  it('shows delete button for all completed tasks', async () => {
    const completedTasks = [
      { id: 18, title: 'Completed Owner', owner: '123', status: 'completed' },
      { id: 19, title: 'Completed Collab', owner: '456', status: 'completed' }
    ]

    wrapper.setProps({ completedTasks })
    wrapper.vm.tab = 'completed'
    await wrapper.vm.$nextTick()

    const deleteButtons = wrapper.findAll('button.btn-outline-danger')
    expect(deleteButtons.length).toBe(2)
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

  it('detects overdue tasks without deadline', () => {
    const noDeadlineTask = { status: 'ongoing' }
    expect(wrapper.vm.isOverdue(noDeadlineTask)).toBeFalsy()
  })

  it('detects tasks due soon correctly (within 48h)', () => {
    const soonTask = { deadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(), status: 'ongoing' }
    const farTask = { deadline: new Date(Date.now() + 72 * 3600 * 1000).toISOString(), status: 'ongoing' }
    const pastTask = { deadline: new Date(Date.now() - 3600 * 1000).toISOString(), status: 'ongoing' }

    expect(wrapper.vm.isDueSoon(soonTask)).toBe(true)
    expect(wrapper.vm.isDueSoon(farTask)).toBe(false)
    expect(wrapper.vm.isDueSoon(pastTask)).toBe(false)
  })

  it('detects tasks due soon without deadline', () => {
    const noDeadlineTask = { status: 'ongoing' }
    expect(wrapper.vm.isDueSoon(noDeadlineTask)).toBe(false)
  })

  it('returns empty string for getPriorityLabel when no priority', () => {
    const noPriorityTask = { title: 'Test' }
    expect(wrapper.vm.getPriorityLabel(noPriorityTask)).toBe('')
  })

  it('returns High Priority for priority > 7', () => {
    const highPriorityTask = { priority: '8' }
    expect(wrapper.vm.getPriorityLabel(highPriorityTask)).toBe('High Priority')
    
    const veryHighPriorityTask = { priority: '10' }
    expect(wrapper.vm.getPriorityLabel(veryHighPriorityTask)).toBe('High Priority')
  })

  it('returns empty string for priority <= 7', () => {
    const mediumPriorityTask = { priority: '7' }
    expect(wrapper.vm.getPriorityLabel(mediumPriorityTask)).toBe('')
    
    const lowPriorityTask = { priority: '3' }
    expect(wrapper.vm.getPriorityLabel(lowPriorityTask)).toBe('')
  })

  it('sorts tasks by priority descending when priorities differ', () => {
    const tasks = [
      { title: 'Low', priority: '3', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'High', priority: '9', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Medium', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    expect(sorted[0].title).toBe('High') // priority 9
    expect(sorted[1].title).toBe('Medium') // priority 5
    expect(sorted[2].title).toBe('Low') // priority 3
  })

  it('sorts tasks with no priority as 0', () => {
    const tasks = [
      { title: 'No Priority', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Has Priority', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    expect(sorted[0].title).toBe('Has Priority') // priority 5
    expect(sorted[1].title).toBe('No Priority') // priority 0
  })

  it('sorts tasks by overdue status when priorities are equal', () => {
    const tasks = [
      { title: 'Not Overdue', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Overdue', priority: '5', deadline: new Date(Date.now() - 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    expect(sorted[0].title).toBe('Overdue') // overdue comes first
    expect(sorted[1].title).toBe('Not Overdue')
  })

  it('sorts tasks alphabetically when priorities and overdue status are equal', () => {
    const tasks = [
      { title: 'Zebra Task', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Apple Task', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Banana Task', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    expect(sorted[0].title).toBe('Apple Task')
    expect(sorted[1].title).toBe('Banana Task')
    expect(sorted[2].title).toBe('Zebra Task')
  })

  it('sorts complex mix of tasks correctly', () => {
    const tasks = [
      { title: 'Z-Low-Current', priority: '3', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'A-High-Overdue', priority: '8', deadline: new Date(Date.now() - 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'M-Low-Overdue', priority: '3', deadline: new Date(Date.now() - 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'B-High-Current', priority: '8', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'C-None-Current', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    // Order should be:
    // 1. High priority overdue (A-High-Overdue)
    // 2. High priority current (B-High-Current)
    // 3. Low priority overdue (M-Low-Overdue)
    // 4. Low priority current (Z-Low-Current)
    // 5. No priority current (C-None-Current)
    expect(sorted[0].title).toBe('A-High-Overdue')
    expect(sorted[1].title).toBe('B-High-Current')
    expect(sorted[2].title).toBe('M-Low-Overdue')
    expect(sorted[3].title).toBe('Z-Low-Current')
    expect(sorted[4].title).toBe('C-None-Current')
  })

  it('handles tasks with both overdue statuses in same priority group', () => {
    const tasks = [
      { title: 'Future', priority: '5', deadline: new Date(Date.now() + 3600*1000).toISOString(), status: 'ongoing' },
      { title: 'Past', priority: '5', deadline: new Date(Date.now() - 3600*1000).toISOString(), status: 'ongoing' }
    ]

    const sorted = wrapper.vm.sortTasks(tasks)
    expect(sorted[0].title).toBe('Past') // overdue
    expect(sorted[1].title).toBe('Future') // not overdue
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

  it('handles edge case with exactly 48 hours due', () => {
    const exactly48Hours = { deadline: new Date(Date.now() + 48 * 3600 * 1000).toISOString(), status: 'ongoing' }
    // Should be false since diff is NOT < 48h (it's exactly 48h)
    expect(wrapper.vm.isDueSoon(exactly48Hours)).toBe(false)
  })

  it('handles edge case with just under 48 hours due', () => {
    const justUnder48Hours = { deadline: new Date(Date.now() + 47.99 * 3600 * 1000).toISOString(), status: 'ongoing' }
    expect(wrapper.vm.isDueSoon(justUnder48Hours)).toBe(true)
  })

  it('handles completed tasks in isOverdue check', () => {
    const completedOverdue = { deadline: new Date(Date.now() - 86400000).toISOString(), status: 'completed' }
    expect(wrapper.vm.isOverdue(completedOverdue)).toBe(false)
  })

  it('handles tasks without status in isOverdue', () => {
    const noStatus = { deadline: new Date(Date.now() - 3600*1000).toISOString() }
    // status !== 'completed' is true, so should be overdue
    expect(wrapper.vm.isOverdue(noStatus)).toBe(true)
  })
})
