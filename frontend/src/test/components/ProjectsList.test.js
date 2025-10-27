import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import ProjectsList from '@/components/dashboard/ProjectsList.vue'

describe('ProjectsList.vue', () => {
  const mockProjects = [
    { id: 1, name: 'Project Alpha', owner: 101 },
    { id: 2, name: 'Project Beta', owner: 102 },
    { id: 3, name: 'Project Gamma', owner: 103 }
  ]

  const mockGetEmployeeName = (id) => {
    const employees = {
      101: 'Alice Smith',
      102: 'Bob Jones',
      103: 'Charlie Brown'
    }
    return employees[id] || 'Unknown'
  }

  const createWrapper = (props = {}) => {
    return mount(ProjectsList, {
      props: {
        projects: mockProjects,
        getEmployeeName: mockGetEmployeeName,
        ...props
      }
    })
  }

  describe('Rendering', () => {
    it('renders the component with header when projects exist', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('.card-header h6').text()).toBe('My Projects')
    })

    it('displays all projects in a grid', () => {
      const wrapper = createWrapper()
      const projectCards = wrapper.findAll('.col-md-4')
      expect(projectCards.length).toBe(3)
    })

    it('shows project name for each project', () => {
      const wrapper = createWrapper()
      const projectNames = wrapper.findAll('h6')
      expect(projectNames[1].text()).toBe('Project Alpha')
      expect(projectNames[2].text()).toBe('Project Beta')
      expect(projectNames[3].text()).toBe('Project Gamma')
    })

    it('shows owner name for each project', () => {
      const wrapper = createWrapper()
      const ownerText = wrapper.findAll('.text-muted')
      expect(ownerText[0].text()).toBe('Owner: Alice Smith')
      expect(ownerText[1].text()).toBe('Owner: Bob Jones')
      expect(ownerText[2].text()).toBe('Owner: Charlie Brown')
    })

    it('does not render when projects array is empty', () => {
      const wrapper = createWrapper({ projects: [] })
      expect(wrapper.find('.card').exists()).toBe(false)
    })
  })

  describe('Project Display', () => {
    it('applies correct CSS classes for layout', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('.card-body.row').exists()).toBe(true)
      expect(wrapper.findAll('.col-md-4.mb-3').length).toBe(3)
    })

    it('displays projects with border and padding', () => {
      const wrapper = createWrapper()
      const projectContainer = wrapper.find('.border.rounded.p-3')
      expect(projectContainer.exists()).toBe(true)
    })

    it('uses unique keys for v-for rendering', () => {
      const wrapper = createWrapper()
      const items = wrapper.findAll('[class*="col-md-4"]')
      expect(items.length).toBe(mockProjects.length)
    })
  })

  describe('Edge Cases', () => {
    it('handles single project correctly', () => {
      const wrapper = createWrapper({ projects: [{ id: 1, name: 'Solo Project', owner: 101 }] })
      expect(wrapper.findAll('.col-md-4').length).toBe(1)
      const projectTitles = wrapper.findAll('.col-md-4 h6')
      expect(projectTitles[0].text()).toBe('Solo Project')
    })

    it('handles unknown owner correctly', () => {
      const wrapper = createWrapper({ 
        projects: [{ id: 1, name: 'Test Project', owner: 999 }] 
      })
      expect(wrapper.find('.text-muted').text()).toBe('Owner: Unknown')
    })

    it('handles many projects', () => {
      const manyProjects = Array.from({ length: 12 }, (_, i) => ({
        id: i + 1,
        name: `Project ${i + 1}`,
        owner: 101
      }))
      const wrapper = createWrapper({ projects: manyProjects })
      expect(wrapper.findAll('.col-md-4').length).toBe(12)
    })
  })
})
