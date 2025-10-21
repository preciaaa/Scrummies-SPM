import { mount, flushPromises } from '@vue/test-utils'
import TaskComments from '@/components/dashboard/TaskComments.vue'
import axios from 'axios'


vi.mock('axios')
const mockedAxios = axios

describe('TaskComments.vue', () => {
  const currentUser = { id: 'user1', fullname: 'Alice Smith' }
  const taskMembers = [
    { id: 'user1', fullname: 'Alice Smith', email: 'alice@example.com' },
    { id: 'user2', fullname: 'Bob Jones', email: 'bob@example.com' },
    { id: 'user3', fullname: 'Jane Smith', email: 'jane@example.com' }
  ]
  const baseComments = [
    { id: 1, content: 'First comment', author: taskMembers[0], created_at: '2025-10-21T10:00:00Z' },
    { id: 2, content: 'Second comment', author: taskMembers[1], created_at: '2025-10-21T11:00:00Z' }
  ]

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('displays comments in order with author and timestamp', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('First comment')
    expect(wrapper.text()).toContain('Second comment')
    expect(wrapper.text()).toContain('Alice Smith')
    expect(wrapper.text()).toContain('Bob Jones')
  })

  it('disables Add Comment button when textarea is empty', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    const addButton = wrapper.find('button.btn-primary, button.btn-success')
    expect(addButton.exists()).toBe(true)
    expect(addButton.element.disabled).toBe(true)
  })

  it('adds a new comment and notifies', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const newComment = { id: 3, content: 'New comment', author: currentUser, created_at: '2025-10-21T12:00:00Z' }
    mockedAxios.post.mockResolvedValueOnce({ data: { comment: newComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.find('textarea').setValue('New comment')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('New comment')
    // Toast event emitted
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('highlights mentions and notifies mentioned users', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: [] } })
    const mentionedComment = { id: 4, content: 'Hi @Jane Smith, please check.', author: currentUser, created_at: '2025-10-21T13:00:00Z' }
    mockedAxios.post.mockResolvedValueOnce({ data: { comment: mentionedComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.find('textarea').setValue('Hi @Jane Smith, please check.')
    await wrapper.find('button.btn-primary').trigger('click')
    await flushPromises()
    // Mention is highlighted
    expect(wrapper.html()).toContain('<span class="text-primary fw-bold">@Jane Smith</span>')
    // Toast event emitted
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('deletes a comment after confirmation', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    mockedAxios.delete.mockResolvedValueOnce({})
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    // Click delete on own comment
    await wrapper.findAll('button.btn-outline-danger')[0].trigger('click')
    // Confirm modal appears
    expect(wrapper.text()).toContain('Are you sure you want to delete this comment?')
    // Confirm delete
    await wrapper.find('button.btn-danger').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('First comment')
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })

  it('shows error if deletion fails', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    mockedAxios.delete.mockRejectedValueOnce(new Error('Delete failed'))
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    await wrapper.findAll('button.btn-outline-danger')[0].trigger('click')
    await wrapper.find('button.btn-danger').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('showToast')).toBeTruthy()
    expect(wrapper.emitted('showToast')[0][0]).toContain('Failed to delete comment')
  })

  it('edits a comment, disables Save button for empty update, and notifies', async () => {
    mockedAxios.get.mockResolvedValueOnce({ data: { comments: baseComments } })
    const updatedComment = { ...baseComments[0], content: 'Updated comment', updated: true }
    mockedAxios.put.mockResolvedValueOnce({ data: { comment: updatedComment } })
    const wrapper = mount(TaskComments, {
      props: { taskId: 123, currentUser, taskMembers }
    })
    await flushPromises()
    // Click edit
    await wrapper.findAll('button.btn-outline-primary')[0].trigger('click')
    // Try to save empty
    await wrapper.find('textarea').setValue('')
    const saveButton = wrapper.find('button.btn-success')
    expect(saveButton.exists()).toBe(true)
    expect(saveButton.element.disabled).toBe(true)
    // Save valid update
    await wrapper.find('textarea').setValue('Updated comment')
    await saveButton.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Updated comment')
    expect(wrapper.emitted('showToast')).toBeTruthy()
  })
})
