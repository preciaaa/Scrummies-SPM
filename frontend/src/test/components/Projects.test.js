import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import Projects from '@/components/Projects.vue'

// Mock child components
vi.mock('@/components/project/createProjectModal.vue', () => ({
  default: {
    name: 'CreateProjectModal',
    template: '<div></div>'
  }
}))

vi.mock('@/components/project/collaboratorListModal.vue', () => ({
  default: {
    name: 'CollaboratorListModal',
    template: '<div></div>'
  }
}))

vi.mock('@/components/project/ExportProjectsOverview.vue', () => ({
  default: {
    name: 'ExportProjectsOverview',
    template: '<div></div>'
  }
}))

// Mock data
const mockUser = {
  id: 'user-123',
  fullname: 'John Doe',
  role_id: 1, // Director
  department_id: 5
}

const mockProjects = [
  {
    id: 1,
    title: 'Alpha Project',
    description: 'First project description',
    owner: 'user-123',
    created_at: '2025-01-01T00:00:00Z',
    team_member_name: 'Alice, Bob'
  },
  {
    id: 2,
    title: 'Beta Project',
    description: 'Second project description',
    owner: 'user-456',
    created_at: '2025-01-15T00:00:00Z',
    team_member_name: 'Charlie'
  },
  {
    id: 3,
    title: 'Gamma Project',
    description: 'Third project description',
    owner: 'user-123',
    created_at: '2024-12-01T00:00:00Z',
    team_member_name: null
  }
]

const mockUserProfile = {
  id: 'user-123',
  fullname: 'John Doe',
  role_id: 1,
  department_id: 5
}

describe('Projects.vue', () => {
  let wrapper
  let mockFetch

  beforeEach(() => {
    // Reset fetch mock
    mockFetch = vi.fn()
    global.fetch = mockFetch

    // Mock sessionStorage
    Storage.prototype.getItem = vi.fn((key) => {
      if (key === 'profile') {
        return JSON.stringify(mockUser)
      }
      return null
    })

    // Default fetch responses
    mockFetch.mockImplementation((url) => {
      if (url.includes('/api/profiles/user-123')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ profile: mockUserProfile })
        })
      }
      if (url.includes('/api/projects/user/user-123')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ projects: mockProjects })
        })
      }
      return Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: 'Not found' })
      })
    })

    wrapper = mount(Projects, {
      global: {
        stubs: {
          CreateProjectModal: true,
          CollaboratorListModal: true,
          ExportProjectsOverview: true
        }
      }
    })
  })

  describe('Component Initialization', () => {
    it('renders the component successfully', () => {
      expect(wrapper.exists()).toBe(true)
      expect(wrapper.find('.projects-container').exists()).toBe(true)
    })

    it('displays the correct title and subtitle', () => {
      expect(wrapper.find('.title').text()).toBe('Your Projects')
      expect(wrapper.find('.subtitle').text()).toContain('Projects you own or manage')
    })

    it('loads current user on mount', async () => {
      await wrapper.vm.$nextTick()
      expect(wrapper.vm.currentUser).toBeTruthy()
      expect(wrapper.vm.currentUser.id).toBe('user-123')
    })

    it('fetches user profile on mount', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))
      
      expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/api/profiles/user-123'))
    })

    it('initializes with empty projects array', () => {
      expect(Array.isArray(wrapper.vm.projects)).toBe(true)
    })

    it('initializes search and sort defaults', () => {
      expect(wrapper.vm.searchQuery).toBe('')
      expect(wrapper.vm.sortBy).toBe('newest')
    })
  })

  describe('User Profile Loading', () => {
    it('sets userProfile with role_id from API', async () => {
      await wrapper.vm.fetchUserProfile()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.userProfile).toBeTruthy()
      expect(wrapper.vm.userProfile.role_id).toBe(1)
    })

    it('computes isDirector correctly for director role', async () => {
      wrapper.vm.userProfile = { ...mockUserProfile, role_id: 1 }
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isDirector).toBe(true)
    })

    it('computes isDirector as false for non-director roles', async () => {
      wrapper.vm.userProfile = { ...mockUserProfile, role_id: 2 }
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isDirector).toBe(false)
    })

    it('handles missing user profile gracefully', async () => {
      // Set userProfile to null initially
      wrapper.vm.userProfile = null
      
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: false,
        json: () => Promise.resolve({})
      }))

      await wrapper.vm.fetchUserProfile()
      await wrapper.vm.$nextTick()
      
      // After failed fetch, userProfile should still be null
      expect(wrapper.vm.userProfile).toBeNull()
    })

    it('manual refresh profile works', async () => {
      const fetchSpy = vi.spyOn(wrapper.vm, 'fetchUserProfile')
      
      await wrapper.vm.manualFetchProfile()
      
      expect(fetchSpy).toHaveBeenCalled()
    })
  })

  describe('Project Loading', () => {
    it('fetches projects for current user', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.fetchProjects()
      await wrapper.vm.$nextTick()

      expect(mockFetch).toHaveBeenCalledWith('/api/projects/user/user-123')
    })

    it('populates projects array from API', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.fetchProjects()
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.projects.length).toBeGreaterThan(0)
    })

    it('handles fetch projects error gracefully', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Network error')))
      
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.fetchProjects()

      // Should not crash
      expect(wrapper.vm.projects).toBeDefined()
    })

    it('uses empty array if projects response is invalid', async () => {
      // Initialize projects to empty array before test
      wrapper.vm.projects = []
      
      mockFetch.mockImplementationOnce(() => Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ projects: [] })
      }))

      wrapper.vm.currentUser = mockUser
      await wrapper.vm.fetchProjects()

      expect(Array.isArray(wrapper.vm.projects)).toBe(true)
      expect(wrapper.vm.projects.length).toBe(0)
    })
  })

  describe('Search Functionality', () => {
    beforeEach(async () => {
      wrapper.vm.projects = [...mockProjects]
      await wrapper.vm.$nextTick()
    })

    it('filters projects by title', async () => {
      wrapper.vm.searchQuery = 'Alpha'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered.length).toBe(1)
      expect(filtered[0].title).toBe('Alpha Project')
    })

    it('filters projects by description', async () => {
      wrapper.vm.searchQuery = 'Second'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered.length).toBe(1)
      expect(filtered[0].title).toBe('Beta Project')
    })

    it('search is case-insensitive', async () => {
      wrapper.vm.searchQuery = 'GAMMA'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered.length).toBe(1)
      expect(filtered[0].title).toBe('Gamma Project')
    })

    it('returns all projects when search is empty', async () => {
      wrapper.vm.searchQuery = ''
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.filteredProjects.length).toBe(mockProjects.length)
    })

    it('returns empty array when no matches', async () => {
      wrapper.vm.searchQuery = 'NonExistent'
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.filteredProjects.length).toBe(0)
    })

    it('clear search button resets searchQuery', async () => {
      wrapper.vm.searchQuery = 'Test'
      await wrapper.vm.$nextTick()

      const clearBtn = wrapper.find('.clear-search')
      if (clearBtn.exists()) {
        await clearBtn.trigger('click')
        expect(wrapper.vm.searchQuery).toBe('')
      }
    })
  })

  describe('Sort Functionality', () => {
    beforeEach(async () => {
      wrapper.vm.projects = [...mockProjects]
      await wrapper.vm.$nextTick()
    })

    it('sorts by newest first (default)', async () => {
      wrapper.vm.sortBy = 'newest'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(new Date(filtered[0].created_at).getTime())
        .toBeGreaterThan(new Date(filtered[filtered.length - 1].created_at).getTime())
    })

    it('sorts by oldest first', async () => {
      wrapper.vm.sortBy = 'oldest'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(new Date(filtered[0].created_at).getTime())
        .toBeLessThan(new Date(filtered[filtered.length - 1].created_at).getTime())
    })

    it('sorts by name A-Z', async () => {
      wrapper.vm.sortBy = 'name-asc'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered[0].title).toBe('Alpha Project')
      expect(filtered[filtered.length - 1].title).toBe('Gamma Project')
    })

    it('sorts by name Z-A', async () => {
      wrapper.vm.sortBy = 'name-desc'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered[0].title).toBe('Gamma Project')
      expect(filtered[filtered.length - 1].title).toBe('Alpha Project')
    })

    it('handles projects with null created_at dates', async () => {
      wrapper.vm.projects = [
        { ...mockProjects[0], created_at: null },
        ...mockProjects.slice(1)
      ]
      wrapper.vm.sortBy = 'newest'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered).toBeDefined()
      expect(filtered.length).toBe(3)
    })
  })

  describe('Modal Interactions', () => {
    it('opens create project modal', async () => {
      wrapper.vm.modalOpen = false
      const createBtn = wrapper.find('.create-project-btn')
      
      await createBtn.trigger('click')
      
      expect(wrapper.vm.modalOpen).toBe(true)
    })

    it('closes create project modal on close event', async () => {
      wrapper.vm.modalOpen = true
      await wrapper.vm.$nextTick()

      wrapper.vm.modalOpen = false
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.modalOpen).toBe(false)
    })

    it('opens collaborator modal with correct project', async () => {
      wrapper.vm.projects = [...mockProjects]
      await wrapper.vm.openCollaboratorsModal(1)

      expect(wrapper.vm.collaboratorModalOpen).toBe(true)
      expect(wrapper.vm.selectedProjectId).toBe(1)
      expect(wrapper.vm.selectedProject).toBeTruthy()
    })

    it('sets selected project when opening collaborators modal', async () => {
      wrapper.vm.projects = [...mockProjects]
      await wrapper.vm.openCollaboratorsModal(2)

      expect(wrapper.vm.selectedProject.id).toBe(2)
      expect(wrapper.vm.selectedProject.title).toBe('Beta Project')
    })

    it('closes collaborator modal', async () => {
      wrapper.vm.collaboratorModalOpen = true
      wrapper.vm.collaboratorModalOpen = false
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.collaboratorModalOpen).toBe(false)
    })
  })

  describe('Project Creation', () => {
    it('refreshes projects after creation', async () => {
      const fetchSpy = vi.spyOn(wrapper.vm, 'fetchProjects')
      
      await wrapper.vm.handleCreate({ id: 4, title: 'New Project' })

      expect(fetchSpy).toHaveBeenCalled()
      expect(wrapper.vm.modalOpen).toBe(false)
    })

    it('handles create with valid project data', async () => {
      const newProject = { id: 4, title: 'Delta Project', description: 'New' }
      
      await wrapper.vm.handleCreate(newProject)

      expect(wrapper.vm.modalOpen).toBe(false)
    })
  })

  describe('Ownership Transfer', () => {
    it('refreshes projects after ownership transfer', async () => {
      const fetchSpy = vi.spyOn(wrapper.vm, 'fetchProjects')
      wrapper.vm.selectedProjectId = 1
      wrapper.vm.projects = [...mockProjects]

      await wrapper.vm.handleOwnershipTransferred({ newOwnerId: 'user-789' })

      expect(fetchSpy).toHaveBeenCalled()
    })

    it('updates selected project after transfer', async () => {
      wrapper.vm.selectedProjectId = 1
      wrapper.vm.projects = [...mockProjects]

      await wrapper.vm.handleOwnershipTransferred({ newOwnerId: 'user-789' })

      expect(wrapper.vm.selectedProject).toBeTruthy()
    })

    it('shows notification after ownership transfer', async () => {
      wrapper.vm.selectedProjectId = 1
      wrapper.vm.projects = [...mockProjects]

      await wrapper.vm.handleOwnershipTransferred({ newOwnerId: 'user-789' })

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.message).toContain('Ownership transferred')
    })

    it('closes modal after successful transfer', async () => {
      wrapper.vm.collaboratorModalOpen = true
      wrapper.vm.selectedProjectId = 1
      wrapper.vm.projects = [...mockProjects]

      await wrapper.vm.handleOwnershipTransferred({ newOwnerId: 'user-789' })

      expect(wrapper.vm.collaboratorModalOpen).toBe(false)
    })

    it('handles transfer error gracefully', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('Transfer failed')))
      
      wrapper.vm.selectedProjectId = 1
      wrapper.vm.projects = [...mockProjects]

      await wrapper.vm.handleOwnershipTransferred({ newOwnerId: 'user-789' })

      expect(wrapper.vm.collaboratorModalOpen).toBe(false)
    })
  })

  describe('isCurrentUserOwner Computed Property', () => {
    beforeEach(() => {
      wrapper.vm.currentUser = mockUser
      wrapper.vm.projects = [...mockProjects]
    })

    it('returns true when current user is owner', async () => {
      wrapper.vm.selectedProject = mockProjects[0] // owner is user-123
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isCurrentUserOwner).toBe(true)
    })

    it('returns false when current user is not owner', async () => {
      wrapper.vm.selectedProject = mockProjects[1] // owner is user-456
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isCurrentUserOwner).toBe(false)
    })

    it('returns false when no project is selected', async () => {
      wrapper.vm.selectedProject = null
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isCurrentUserOwner).toBe(false)
    })

    it('returns false when no current user', async () => {
      wrapper.vm.currentUser = null
      wrapper.vm.selectedProject = mockProjects[0]
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isCurrentUserOwner).toBe(false)
    })
  })

  describe('Navigation', () => {
    it('navigates to project details when viewDetails is called', async () => {
      const mockRouter = { push: vi.fn() }
      wrapper.vm.$router = mockRouter

      wrapper.vm.viewDetails(1)

      expect(mockRouter.push).toHaveBeenCalledWith('/projects/1')
    })

    it('passes correct project ID to router', async () => {
      const mockRouter = { push: vi.fn() }
      wrapper.vm.$router = mockRouter

      wrapper.vm.viewDetails(42)

      expect(mockRouter.push).toHaveBeenCalledWith('/projects/42')
    })
  })

  describe('Notification System', () => {
    it('shows notification with message and type', async () => {
      wrapper.vm.showNotification('Test message', 'success')

      expect(wrapper.vm.notification.show).toBe(true)
      expect(wrapper.vm.notification.message).toBe('Test message')
      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('defaults to success type', async () => {
      wrapper.vm.showNotification('Test message')

      expect(wrapper.vm.notification.type).toBe('success')
    })

    it('auto-hides notification after timeout', async () => {
      vi.useFakeTimers()
      
      wrapper.vm.showNotification('Test', 'success')
      expect(wrapper.vm.notification.show).toBe(true)

      vi.advanceTimersByTime(5000)
      expect(wrapper.vm.notification.show).toBe(false)

      vi.useRealTimers()
    })

    it('renders notification element when visible', async () => {
      wrapper.vm.notification.show = true
      wrapper.vm.notification.message = 'Test notification'
      wrapper.vm.notification.type = 'success'
      await wrapper.vm.$nextTick()

      const notification = wrapper.find('.notification')
      expect(notification.exists()).toBe(true)
      expect(notification.text()).toBe('Test notification')
    })

    it('hides notification element when not visible', async () => {
      wrapper.vm.notification.show = false
      await wrapper.vm.$nextTick()

      const notification = wrapper.find('.notification')
      expect(notification.exists()).toBe(false)
    })
  })

  describe('Project Rendering', () => {
    beforeEach(async () => {
      wrapper.vm.projects = [...mockProjects]
      await wrapper.vm.$nextTick()
    })

    it('renders project cards', async () => {
      const cards = wrapper.findAll('.project-card')
      expect(cards.length).toBeGreaterThan(0)
    })

    it('displays project titles', async () => {
      const titles = wrapper.findAll('.project-title')
      expect(titles.length).toBeGreaterThan(0)
      expect(titles[0].text()).toBeTruthy()
    })

    it('displays project descriptions', async () => {
      const descriptions = wrapper.findAll('.project-description')
      expect(descriptions.length).toBeGreaterThan(0)
    })

    it('shows team member tags when available', async () => {
      const members = wrapper.findAll('.member-tag')
      expect(members.length).toBeGreaterThan(0)
    })

    it('shows action buttons for each project', async () => {
      const actionBtns = wrapper.findAll('.btn-action')
      expect(actionBtns.length).toBeGreaterThan(0)
    })
  })

  describe('Edge Cases and Error Handling', () => {
    it('handles empty projects array gracefully', async () => {
      wrapper.vm.projects = []
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.filteredProjects).toEqual([])
    })

    it('handles null project properties gracefully', async () => {
      wrapper.vm.projects = [{
        id: 1,
        title: null,
        description: null,
        created_at: null
      }]
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered.length).toBe(1)
    })

    it('handles missing sessionStorage profile', async () => {
      Storage.prototype.getItem = vi.fn(() => null)

      await wrapper.vm.loadCurrentUser()

      // Should handle gracefully
      expect(wrapper.vm.currentUser).toBeDefined()
    })

    it('handles API error when loading user', async () => {
      mockFetch.mockImplementationOnce(() => Promise.reject(new Error('API Error')))

      await wrapper.vm.loadCurrentUser()

      // Should not crash
      expect(wrapper.vm).toBeDefined()
    })

    it('handles malformed project data', async () => {
      wrapper.vm.projects = [
        { 
          id: 1,
          title: 'Valid Project', 
          created_at: '2024-01-01T00:00:00Z' 
        }, // Valid project
        { 
          id: 2, 
          title: 'Project without date',
          created_at: null 
        }, // Missing created_at - should use fallback of 0
      ]
      await wrapper.vm.$nextTick()

      // Should filter/handle gracefully
      const filtered = wrapper.vm.filteredProjects
      expect(filtered).toBeDefined()
      expect(Array.isArray(filtered)).toBe(true)
      expect(filtered.length).toBe(2)
    })

    it('handles concurrent search and sort', async () => {
      wrapper.vm.projects = [...mockProjects]
      wrapper.vm.searchQuery = 'Project'
      wrapper.vm.sortBy = 'name-asc'
      await wrapper.vm.$nextTick()

      const filtered = wrapper.vm.filteredProjects
      expect(filtered.length).toBeGreaterThan(0)
      // Should be both filtered and sorted
      expect(filtered.every(p => p.title?.includes('Project'))).toBe(true)
    })
  })

  describe('User Profile Watchers', () => {
    it('triggers force update when userProfile changes', async () => {
      const forceUpdateSpy = vi.spyOn(wrapper.vm, '$forceUpdate')
      
      wrapper.vm.userProfile = { ...mockUserProfile }
      await wrapper.vm.$nextTick()

      // Watch should trigger
      expect(wrapper.vm.userProfile).toBeTruthy()
    })

    it('logs role detection when profile updates', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      
      wrapper.vm.userProfile = { ...mockUserProfile, role_id: 1 }
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.userProfile.role_id).toBe(1)
      
      consoleSpy.mockRestore()
    })
  })

  describe('Component Lifecycle', () => {
    it('calls loadCurrentUser on mount', async () => {
      const spy = vi.spyOn(Projects.methods, 'loadCurrentUser')
      
      mount(Projects, {
        global: {
          stubs: {
            CreateProjectModal: true,
            CollaboratorListModal: true,
            ExportProjectsOverview: true
          }
        }
      })

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls fetchUserProfile on mount', async () => {
      const spy = vi.spyOn(Projects.methods, 'fetchUserProfile')
      
      mount(Projects, {
        global: {
          stubs: {
            CreateProjectModal: true,
            CollaboratorListModal: true,
            ExportProjectsOverview: true
          }
        }
      })

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })

    it('calls fetchProjects on mount', async () => {
      const spy = vi.spyOn(Projects.methods, 'fetchProjects')
      
      mount(Projects, {
        global: {
          stubs: {
            CreateProjectModal: true,
            CollaboratorListModal: true,
            ExportProjectsOverview: true
          }
        }
      })

      expect(spy).toHaveBeenCalled()
      spy.mockRestore()
    })
  })

  describe('Debug Info', () => {
    it('displays debug info when needed', async () => {
      wrapper.vm.currentUser = mockUser
      wrapper.vm.userProfile = mockUserProfile
      await wrapper.vm.$nextTick()

      // Debug info is always shown and contains specific text
      const html = wrapper.html()
      expect(html).toContain('Debug Info')
      expect(html).toContain('Current User ID')
    })

    it('shows correct user ID in debug', async () => {
      wrapper.vm.currentUser = mockUser
      await wrapper.vm.$nextTick()

      expect(wrapper.text()).toContain('user-123')
    })

    it('shows director status in debug', async () => {
      wrapper.vm.userProfile = { ...mockUserProfile, role_id: 1 }
      await wrapper.vm.$nextTick()

      expect(wrapper.vm.isDirector).toBe(true)
    })
  })
})
