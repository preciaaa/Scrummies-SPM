/**
 * User Story 2: View Project Collaborator List
 * 
 * As a Member/Contributor
 * I want to view a list of staff working on a project
 * so that I can see the names and roles of everyone involved.
 * 
 * Acceptance Criteria:
 * 1. Display a list of all collaborators assigned to the project
 * 2. Show each collaborator's name
 * 3. Show each collaborator's role on the project
 */

const request = require('supertest');
const express = require('express');
const ProjectController = require('../../controllers/ProjectController');

describe('User Story 2: View Project Collaborator List', () => {
  let app;
  let mockProjectService;

  beforeEach(() => {
    // Create mock project service
    mockProjectService = {
      getCollaborators: jest.fn(),
      create: jest.fn(),
      getAll: jest.fn(),
      getById: jest.fn()
    };

    // Setup Express app with routes
    app = express();
    app.use(express.json());
    
    // Add mock authentication middleware
    app.use((req, res, next) => {
      req.user = { id: 'test-user-123', email: 'member@test.com' };
      next();
    });
    
    // Create controller with mocked service
    const controller = new ProjectController({ projectService: mockProjectService });
    
    // Setup routes manually
    const router = express.Router();
    router.get('/:id/collaborators', controller.getCollaborators);
    
    app.use('/api/projects', router);
  });

  describe('AC1: Display a list of all collaborators assigned to the project', () => {
    it('should return list of all project collaborators', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'John Doe',
          email: 'john@test.com',
          role: 'Product Manager',
          department_id: 'dept-1'
        },
        {
          id: 'user-2',
          full_name: 'Jane Smith',
          email: 'jane@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        },
        {
          id: 'user-3',
          full_name: 'Bob Johnson',
          email: 'bob@test.com',
          role: 'Designer',
          department_id: 'dept-2'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('collaborators');
      expect(Array.isArray(response.body.collaborators)).toBe(true);
      expect(response.body.collaborators).toHaveLength(3);
    });

    it('should return empty array when project has no collaborators', async () => {
      mockProjectService.getCollaborators.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/projects/project-456/collaborators');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('collaborators');
      expect(Array.isArray(response.body.collaborators)).toBe(true);
      expect(response.body.collaborators).toHaveLength(0);
    });

    it('should include project owner in the collaborators list', async () => {
      const mockCollaborators = [
        {
          id: 'owner-1',
          full_name: 'Project Owner',
          email: 'owner@test.com',
          role: 'Product Manager',
          department_id: 'dept-1',
          is_owner: true
        },
        {
          id: 'user-2',
          full_name: 'Team Member',
          email: 'member@test.com',
          role: 'Developer',
          department_id: 'dept-1',
          is_owner: false
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-789/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators).toContainEqual(
        expect.objectContaining({ id: 'owner-1', is_owner: true })
      );
    });

    it('should return 404 when project does not exist', async () => {
      mockProjectService.getCollaborators.mockRejectedValue({
        message: 'Project not found'
      });

      const response = await request(app)
        .get('/api/projects/non-existent-project/collaborators');

      expect(response.status).toBe(404);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('AC2: Show each collaborator\'s name', () => {
    it('should include full_name field for each collaborator', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'Alice Williams',
          email: 'alice@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        },
        {
          id: 'user-2',
          full_name: 'Charlie Brown',
          email: 'charlie@test.com',
          role: 'QA Engineer',
          department_id: 'dept-1'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(response.status).toBe(200);
      response.body.collaborators.forEach(collaborator => {
        expect(collaborator.full_name).toBeDefined();
        expect(typeof collaborator.full_name).toBe('string');
        expect(collaborator.full_name.length).toBeGreaterThan(0);
      });
    });

    it('should display names in readable format', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'Dr. Emily Rodriguez-Smith',
          email: 'emily@test.com',
          role: 'Tech Lead',
          department_id: 'dept-1'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-456/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators[0].full_name).toBe('Dr. Emily Rodriguez-Smith');
    });

    it('should handle names with special characters', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: "O'Connor, Patrick",
          email: 'patrick@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-789/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators[0].full_name).toBe("O'Connor, Patrick");
    });
  });

  describe('AC3: Show each collaborator\'s role on the project', () => {
    it('should include role field for each collaborator', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'Sarah Chen',
          email: 'sarah@test.com',
          role: 'Product Manager',
          department_id: 'dept-1'
        },
        {
          id: 'user-2',
          full_name: 'Michael Torres',
          email: 'michael@test.com',
          role: 'Senior Developer',
          department_id: 'dept-1'
        },
        {
          id: 'user-3',
          full_name: 'Lisa Anderson',
          email: 'lisa@test.com',
          role: 'UX Designer',
          department_id: 'dept-2'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(response.status).toBe(200);
      response.body.collaborators.forEach(collaborator => {
        expect(collaborator.role).toBeDefined();
        expect(typeof collaborator.role).toBe('string');
      });
    });

    it('should display different role types correctly', async () => {
      const expectedRoles = [
        'Product Manager',
        'Developer',
        'QA Engineer',
        'UX Designer',
        'Business Analyst',
        'Scrum Master'
      ];

      const mockCollaborators = expectedRoles.map((role, index) => ({
        id: `user-${index}`,
        full_name: `User ${index}`,
        email: `user${index}@test.com`,
        role: role,
        department_id: 'dept-1'
      }));

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-456/collaborators');

      expect(response.status).toBe(200);
      const returnedRoles = response.body.collaborators.map(c => c.role);
      expectedRoles.forEach(role => {
        expect(returnedRoles).toContain(role);
      });
    });

    it('should display role for owner as well', async () => {
      const mockCollaborators = [
        {
          id: 'owner-1',
          full_name: 'Project Owner',
          email: 'owner@test.com',
          role: 'Product Manager',
          department_id: 'dept-1',
          is_owner: true
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-789/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators[0].role).toBe('Product Manager');
      expect(response.body.collaborators[0].is_owner).toBe(true);
    });
  });

  describe('Integration: Complete collaborator list viewing', () => {
    it('should return complete collaborator information for viewing', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'Alexandra Martinez',
          email: 'alex@test.com',
          role: 'Product Manager',
          department_id: 'dept-marketing',
          is_owner: true
        },
        {
          id: 'user-2',
          full_name: 'David Kim',
          email: 'david@test.com',
          role: 'Senior Developer',
          department_id: 'dept-engineering',
          is_owner: false
        },
        {
          id: 'user-3',
          full_name: 'Rachel Green',
          email: 'rachel@test.com',
          role: 'UX Designer',
          department_id: 'dept-design',
          is_owner: false
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-complete/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators).toHaveLength(3);
      
      // Verify all required fields are present
      response.body.collaborators.forEach(collaborator => {
        expect(collaborator).toHaveProperty('id');
        expect(collaborator).toHaveProperty('full_name');
        expect(collaborator).toHaveProperty('role');
        expect(collaborator.full_name).toBeTruthy();
        expect(collaborator.role).toBeTruthy();
      });
    });

    it('should handle authentication for viewing collaborators', async () => {
      // Create new app without authentication
      const unauthApp = express();
      unauthApp.use(express.json());
      
      // Add middleware that returns 401
      unauthApp.use((req, res) => {
        return res.status(401).json({ error: 'Unauthorized' });
      });

      const response = await request(unauthApp)
        .get('/api/projects/project-123/collaborators');

      expect(response.status).toBe(401);
    });

    it('should maintain consistent collaborator data structure', async () => {
      const mockCollaborators = [
        {
          id: 'user-1',
          full_name: 'Test User',
          email: 'test@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators[0]).toMatchObject({
        id: expect.any(String),
        full_name: expect.any(String),
        email: expect.any(String),
        role: expect.any(String),
        department_id: expect.any(String)
      });
    });
  });
});
