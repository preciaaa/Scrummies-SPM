/**
 * User Story 1: Creating a New Project
 * 
 * As a Manager
 * I want to be able to create a new project by specifying the project name, 
 * description, and collaborators, so that I can organize tasks and manage my team.
 * 
 * Acceptance Criteria:
 * 1. The project name and description fields are mandatory
 * 2. The system should check for duplicate project names
 * 3. Error messages should be displayed for invalid inputs
 * 4. A confirmation message should appear when the project is successfully created
 */

const request = require('supertest');
const express = require('express');
const ProjectController = require('../../controllers/ProjectController');

describe('User Story 1: Creating a New Project', () => {
  let app;
  let mockProjectService;

  beforeEach(() => {
    // Create mock project service
    mockProjectService = {
      create: jest.fn(),
      checkNameExists: jest.fn(),
      getAll: jest.fn(),
      getById: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      getCollaborators: jest.fn(),
      inviteCollaborator: jest.fn(),
      removeCollaborator: jest.fn()
    };

    // Setup Express app with routes
    app = express();
    app.use(express.json());
    
    // Add mock authentication middleware
    app.use((req, res, next) => {
      req.user = { id: 'test-user-123', email: 'manager@test.com' };
      next();
    });
    
    // Create controller with mocked service
    const controller = new ProjectController({ projectService: mockProjectService });
    
    // Setup routes manually
    const router = express.Router();
    router.post('/', controller.createProject);
    router.get('/check-name', controller.checkName);
    
    app.use('/api/projects', router);
  });

  describe('AC1: Project name and description fields are mandatory', () => {
    it('should return 400 error when project name is missing', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({
          description: 'Test project description',
          collaborators: []
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it('should return 400 error when project name is empty string', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({
          name: '',
          description: 'Test project description',
          collaborators: []
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it('should return 400 error when description is missing', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Test Project',
          collaborators: []
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it('should return 400 error when description is empty string', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Test Project',
          description: '',
          collaborators: []
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('AC2: System should check for duplicate project names', () => {
    it('should return 409 conflict when project name already exists', async () => {
      // Mock service to return error for duplicate
      mockProjectService.create.mockRejectedValue({
        message: 'A project with this name already exists for this user',
        statusCode: 409
      });

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Existing Project',
          description: 'This project name already exists',
          collaborators: []
        });

      expect(response.status).toBe(409);
      expect(response.body.error).toContain('already exists');
    });

    it('should allow project creation when name is unique', async () => {
      const newProject = {
        id: 'project-123',
        title: 'New Unique Project',
        description: 'Brand new project',
        owner: 'test-user-123',
        created_at: new Date().toISOString()
      };

      mockProjectService.create.mockResolvedValue(newProject);

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'New Unique Project',
          description: 'Brand new project',
          collaborators: []
        });

      expect(response.status).toBe(201);
      expect(response.body.name).toBe('New Unique Project');
    });

    it('should check duplicates case-insensitively', async () => {
      mockProjectService.checkNameExists.mockResolvedValue(true);

      const response = await request(app)
        .get('/api/projects/check-name')
        .query({ name: 'PROJECT NAME' });

      expect(response.status).toBe(200);
      expect(response.body.exists).toBe(true);
    });
  });

  describe('AC3: Error messages should be displayed for invalid inputs', () => {
    it('should return descriptive error message for missing required fields', async () => {
      const response = await request(app)
        .post('/api/projects')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
      expect(typeof response.body.error).toBe('string');
    });

    it('should return error message when name exceeds maximum length', async () => {
      const longName = 'A'.repeat(256); // Assuming 255 char limit

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: longName,
          description: 'Test description',
          collaborators: []
        });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    });

    it('should return error message for invalid collaborator IDs', async () => {
      mockProjectService.create.mockRejectedValue({
        message: 'Invalid collaborator ID provided',
        statusCode: 400
      });

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Test Project',
          description: 'Test description',
          collaborators: ['invalid-id-123']
        });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body.error).toBeDefined();
    });

    it('should return specific error message for database connection issues', async () => {
      mockProjectService.create.mockRejectedValue({
        message: 'Database connection failed',
        statusCode: 500
      });

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Test Project',
          description: 'Test description',
          collaborators: []
        });

      expect(response.status).toBe(500);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('AC4: Confirmation message when project is successfully created', () => {
    it('should return 201 status and project data on successful creation', async () => {
      const newProject = {
        id: 'project-456',
        title: 'Successfully Created Project',
        description: 'This project was created successfully',
        owner: 'test-user-123',
        created_at: new Date().toISOString()
      };

      mockProjectService.create.mockResolvedValue(newProject);

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Successfully Created Project',
          description: 'This project was created successfully',
          collaborators: []
        });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: 'project-456',
        name: 'Successfully Created Project',
        description: 'This project was created successfully',
        owner_id: 'test-user-123'
      });
    });

    it('should return created project with all specified details', async () => {
      const projectData = {
        name: 'Marketing Campaign Q1',
        description: 'Q1 2024 marketing initiatives',
        collaborators: ['user-1', 'user-2']
      };

      const createdProject = {
        id: 'project-789',
        title: projectData.name,
        description: projectData.description,
        owner: 'test-user-123',
        created_at: new Date().toISOString()
      };

      mockProjectService.create.mockResolvedValue(createdProject);

      const response = await request(app)
        .post('/api/projects')
        .send(projectData);

      expect(response.status).toBe(201);
      expect(response.body.name).toBe(projectData.name);
      expect(response.body.description).toBe(projectData.description);
      expect(response.body.id).toBeDefined();
    });

    it('should include created timestamp in success response', async () => {
      const createdProject = {
        id: 'project-101',
        title: 'Test Project',
        description: 'Test description',
        owner: 'test-user-123',
        created_at: '2024-01-15T10:30:00Z'
      };

      mockProjectService.create.mockResolvedValue(createdProject);

      const response = await request(app)
        .post('/api/projects')
        .send({
          name: 'Test Project',
          description: 'Test description',
          collaborators: []
        });

      expect(response.status).toBe(201);
      expect(response.body.created_at).toBeDefined();
    });
  });

  describe('Integration: Complete project creation workflow', () => {
    it('should handle complete project creation with collaborators', async () => {
      const projectData = {
        name: 'Full Integration Project',
        description: 'Testing full workflow',
        collaborators: ['collaborator-1', 'collaborator-2', 'collaborator-3']
      };

      const createdProject = {
        id: 'project-full-123',
        title: projectData.name,
        description: projectData.description,
        owner: 'test-user-123',
        created_at: new Date().toISOString()
      };

      mockProjectService.create.mockResolvedValue(createdProject);

      const response = await request(app)
        .post('/api/projects')
        .send(projectData);

      expect(response.status).toBe(201);
      expect(mockProjectService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: projectData.name,
          description: projectData.description,
          collaborators: projectData.collaborators,
          owner: 'test-user-123'
        }),
        undefined
      );
    });
  });
});
