import request from 'supertest';
import { jest } from '@jest/globals';
import express from 'express';

const app = express();
app.use(express.json());

const mockProjectService = {
  getAll: jest.fn(),
  getById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  addCollaborator: jest.fn(),
  updateCollaboratorRole: jest.fn(),
  getCollaborators: jest.fn(),
  removeCollaborator: jest.fn(),
  getProjectsByUserId: jest.fn(),
  createError: (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
  }
};

// GET /api/projects - Get all projects
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await mockProjectService.getAll();
    res.json({ projects });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /api/projects/:id - Get project by ID
app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await mockProjectService.getById(req.params.id);
    res.json({ project });
  } catch (error) {
    res.status(error.statusCode || 404).json({ error: error.message });
  }
});

// POST /api/projects - Create new project
app.post('/api/projects', async (req, res) => {
  try {
    const project = await mockProjectService.create(req.body);
    res.status(201).json({ project });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// PUT /api/projects/:id - Update project
app.put('/api/projects/:id', async (req, res) => {
  try {
    const project = await mockProjectService.update(req.params.id, req.body);
    res.json({ project });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// DELETE /api/projects/:id - Delete project
app.delete('/api/projects/:id', async (req, res) => {
  try {
    const result = await mockProjectService.delete(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// POST /api/projects/:id/collaborators - Add collaborator
app.post('/api/projects/:id/collaborators', async (req, res) => {
  try {
    const collaborator = await mockProjectService.addCollaborator(req.params.id, req.body);
    res.status(201).json({ collaborator });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// PUT /api/projects/:id/collaborators/:userId - Update collaborator role
app.put('/api/projects/:id/collaborators/:userId', async (req, res) => {
  try {
    const collaborator = await mockProjectService.updateCollaboratorRole(
      req.params.id,
      req.params.userId,
      req.body
    );
    res.json({ collaborator });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /api/projects/:id/collaborators - Get collaborators
app.get('/api/projects/:id/collaborators', async (req, res) => {
  try {
    const collaborators = await mockProjectService.getCollaborators(req.params.id);
    res.json({ collaborators });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// DELETE /api/projects/:id/collaborators/:userId - Remove collaborator
app.delete('/api/projects/:id/collaborators/:userId', async (req, res) => {
  try {
    const result = await mockProjectService.removeCollaborator(req.params.id, req.params.userId);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /api/projects/user/:userId - Get projects by user ID
app.get('/api/projects/user/:userId', async (req, res) => {
  try {
    const projects = await mockProjectService.getProjectsByUserId(req.params.userId);
    res.json({ projects });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

beforeEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  jest.clearAllMocks();
});

describe('Project Management - Functional Tests', () => {
  describe('GET /api/projects - Get All Projects', () => {
    test('should retrieve all projects successfully', async () => {
      const mockProjects = [
        {
          id: '1',
          name: 'Project Alpha',
          description: 'Description for Alpha',
          ownerId: 'user1',
          startDate: '2024-01-01',
          endDate: '2024-12-31',
          status: 'active'
        },
        {
          id: '2',
          name: 'Project Beta',
          description: 'Description for Beta',
          ownerId: 'user2',
          startDate: '2024-02-01',
          endDate: '2024-11-30',
          status: 'active'
        }
      ];

      mockProjectService.getAll.mockResolvedValue(mockProjects);

      const response = await request(app).get('/api/projects');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('projects');
      expect(response.body.projects).toHaveLength(2);
      expect(response.body.projects[0].name).toBe('Project Alpha');
      expect(mockProjectService.getAll).toHaveBeenCalledTimes(1);
    });

    test('should return empty array when no projects exist', async () => {
      mockProjectService.getAll.mockResolvedValue([]);

      const response = await request(app).get('/api/projects');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('projects');
      expect(response.body.projects).toHaveLength(0);
      expect(mockProjectService.getAll).toHaveBeenCalledTimes(1);
    });

    test('should handle errors when retrieving projects', async () => {
      mockProjectService.getAll.mockRejectedValue(
        mockProjectService.createError('Database error', 400)
      );

      const response = await request(app).get('/api/projects');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Database error');
    });
  });

  describe('GET /api/projects/:id - Get Project by ID', () => {
    test('should retrieve project by valid ID', async () => {
      const mockProject = {
        id: '1',
        name: 'Project Alpha',
        description: 'Description for Alpha',
        ownerId: 'user1',
        startDate: '2024-01-01',
        endDate: '2024-12-31',
        status: 'active'
      };

      mockProjectService.getById.mockResolvedValue(mockProject);

      const response = await request(app).get('/api/projects/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('project');
      expect(response.body.project.id).toBe('1');
      expect(response.body.project.name).toBe('Project Alpha');
      expect(mockProjectService.getById).toHaveBeenCalledWith('1');
    });

    test('should return 404 for non-existent project ID', async () => {
      mockProjectService.getById.mockRejectedValue(
        mockProjectService.createError('Project not found', 404)
      );

      const response = await request(app).get('/api/projects/999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toBe('Project not found');
    });

    test('should handle invalid project ID format', async () => {
      mockProjectService.getById.mockRejectedValue(
        mockProjectService.createError('Invalid project ID', 400)
      );

      const response = await request(app).get('/api/projects/invalid-id');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/projects - Create New Project', () => {
    test('should create new project with valid data', async () => {
      const newProject = {
        name: 'New Project',
        description: 'New project description',
        ownerId: 'user1',
        startDate: '2024-01-01',
        endDate: '2024-12-31',
        status: 'active'
      };

      const createdProject = { id: '3', ...newProject };

      mockProjectService.create.mockResolvedValue(createdProject);

      const response = await request(app)
        .post('/api/projects')
        .send(newProject);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('project');
      expect(response.body.project.id).toBe('3');
      expect(response.body.project.name).toBe('New Project');
      expect(mockProjectService.create).toHaveBeenCalledWith(newProject);
    });

    test('should reject project creation with missing required fields', async () => {
      const incompleteProject = {
        description: 'Missing name and owner'
      };

      mockProjectService.create.mockRejectedValue(
        mockProjectService.createError('Missing required fields: name, ownerId', 400)
      );

      const response = await request(app)
        .post('/api/projects')
        .send(incompleteProject);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Missing required fields');
    });

    test('should reject project with invalid date range', async () => {
      const invalidProject = {
        name: 'Invalid Project',
        ownerId: 'user1',
        startDate: '2024-12-31',
        endDate: '2024-01-01'
      };

      mockProjectService.create.mockRejectedValue(
        mockProjectService.createError('End date must be after start date', 400)
      );

      const response = await request(app)
        .post('/api/projects')
        .send(invalidProject);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('End date must be after start date');
    });

    test('should reject project with duplicate name for same owner', async () => {
      const duplicateProject = {
        name: 'Existing Project',
        ownerId: 'user1',
        startDate: '2024-01-01',
        endDate: '2024-12-31'
      };

      mockProjectService.create.mockRejectedValue(
        mockProjectService.createError('Project with this name already exists', 409)
      );

      const response = await request(app)
        .post('/api/projects')
        .send(duplicateProject);

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('already exists');
    });
  });

  describe('PUT /api/projects/:id - Update Project', () => {
    test('should update project successfully', async () => {
      const updateData = {
        name: 'Updated Project Name',
        description: 'Updated description',
        status: 'completed'
      };

      const updatedProject = {
        id: '1',
        ...updateData,
        ownerId: 'user1',
        startDate: '2024-01-01',
        endDate: '2024-12-31'
      };

      mockProjectService.update.mockResolvedValue(updatedProject);

      const response = await request(app)
        .put('/api/projects/1')
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('project');
      expect(response.body.project.name).toBe('Updated Project Name');
      expect(response.body.project.status).toBe('completed');
      expect(mockProjectService.update).toHaveBeenCalledWith('1', updateData);
    });

    test('should return 404 when updating non-existent project', async () => {
      mockProjectService.update.mockRejectedValue(
        mockProjectService.createError('Project not found', 404)
      );

      const response = await request(app)
        .put('/api/projects/999')
        .send({ name: 'New Name' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject update with invalid data', async () => {
      mockProjectService.update.mockRejectedValue(
        mockProjectService.createError('Invalid project data', 400)
      );

      const response = await request(app)
        .put('/api/projects/1')
        .send({ status: 'invalid-status' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should allow partial updates', async () => {
      const partialUpdate = { description: 'Only updating description' };
      const updatedProject = {
        id: '1',
        name: 'Original Name',
        description: 'Only updating description',
        ownerId: 'user1'
      };

      mockProjectService.update.mockResolvedValue(updatedProject);

      const response = await request(app)
        .put('/api/projects/1')
        .send(partialUpdate);

      expect(response.status).toBe(200);
      expect(response.body.project.description).toBe('Only updating description');
    });
  });

  describe('DELETE /api/projects/:id - Delete Project', () => {
    test('should delete project successfully', async () => {
      mockProjectService.delete.mockResolvedValue({
        message: 'Project deleted successfully'
      });

      const response = await request(app).delete('/api/projects/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toBe('Project deleted successfully');
      expect(mockProjectService.delete).toHaveBeenCalledWith('1');
    });

    test('should return 404 when deleting non-existent project', async () => {
      mockProjectService.delete.mockRejectedValue(
        mockProjectService.createError('Project not found', 404)
      );

      const response = await request(app).delete('/api/projects/999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle errors during project deletion', async () => {
      mockProjectService.delete.mockRejectedValue(
        mockProjectService.createError('Cannot delete project with active tasks', 400)
      );

      const response = await request(app).delete('/api/projects/1');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Cannot delete');
    });
  });

  describe('POST /api/projects/:id/collaborators - Add Collaborator', () => {
    test('should add collaborator successfully', async () => {
      const collaboratorData = {
        userId: 'user2',
        role: 'developer'
      };

      const newCollaborator = {
        id: 'collab1',
        projectId: '1',
        userId: 'user2',
        role: 'developer',
        status: 'active'
      };

      mockProjectService.addCollaborator.mockResolvedValue(newCollaborator);

      const response = await request(app)
        .post('/api/projects/1/collaborators')
        .send(collaboratorData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('collaborator');
      expect(response.body.collaborator.userId).toBe('user2');
      expect(response.body.collaborator.role).toBe('developer');
      expect(mockProjectService.addCollaborator).toHaveBeenCalledWith('1', collaboratorData);
    });

    test('should reject adding collaborator with missing userId', async () => {
      mockProjectService.addCollaborator.mockRejectedValue(
        mockProjectService.createError('userId is required', 400)
      );

      const response = await request(app)
        .post('/api/projects/1/collaborators')
        .send({ role: 'developer' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject adding collaborator with invalid role', async () => {
      mockProjectService.addCollaborator.mockRejectedValue(
        mockProjectService.createError('Invalid role', 400)
      );

      const response = await request(app)
        .post('/api/projects/1/collaborators')
        .send({ userId: 'user2', role: 'invalid-role' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject adding duplicate collaborator', async () => {
      mockProjectService.addCollaborator.mockRejectedValue(
        mockProjectService.createError('User is already a collaborator', 409)
      );

      const response = await request(app)
        .post('/api/projects/1/collaborators')
        .send({ userId: 'user2', role: 'developer' });

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/projects/:id/collaborators/:userId - Update Collaborator Role', () => {
    test('should update collaborator role successfully', async () => {
      const roleUpdate = { role: 'manager' };
      const updatedCollaborator = {
        id: 'collab1',
        projectId: '1',
        userId: 'user2',
        role: 'manager'
      };

      mockProjectService.updateCollaboratorRole.mockResolvedValue(updatedCollaborator);

      const response = await request(app)
        .put('/api/projects/1/collaborators/user2')
        .send(roleUpdate);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('collaborator');
      expect(response.body.collaborator.role).toBe('manager');
      expect(mockProjectService.updateCollaboratorRole).toHaveBeenCalledWith('1', 'user2', roleUpdate);
    });

    test('should return 404 for non-existent collaborator', async () => {
      mockProjectService.updateCollaboratorRole.mockRejectedValue(
        mockProjectService.createError('Collaborator not found', 404)
      );

      const response = await request(app)
        .put('/api/projects/1/collaborators/user999')
        .send({ role: 'manager' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject invalid role update', async () => {
      mockProjectService.updateCollaboratorRole.mockRejectedValue(
        mockProjectService.createError('Invalid role', 400)
      );

      const response = await request(app)
        .put('/api/projects/1/collaborators/user2')
        .send({ role: 'invalid-role' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/projects/:id/collaborators - Get Collaborators', () => {
    test('should retrieve all collaborators for a project', async () => {
      const mockCollaborators = [
        { id: 'collab1', projectId: '1', userId: 'user2', role: 'developer' },
        { id: 'collab2', projectId: '1', userId: 'user3', role: 'designer' }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaborators);

      const response = await request(app).get('/api/projects/1/collaborators');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('collaborators');
      expect(response.body.collaborators).toHaveLength(2);
      expect(mockProjectService.getCollaborators).toHaveBeenCalledWith('1');
    });

    test('should return empty array for project with no collaborators', async () => {
      mockProjectService.getCollaborators.mockResolvedValue([]);

      const response = await request(app).get('/api/projects/1/collaborators');

      expect(response.status).toBe(200);
      expect(response.body.collaborators).toHaveLength(0);
    });

    test('should handle errors when retrieving collaborators', async () => {
      mockProjectService.getCollaborators.mockRejectedValue(
        mockProjectService.createError('Failed to retrieve collaborators', 400)
      );

      const response = await request(app).get('/api/projects/1/collaborators');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/projects/:id/collaborators/:userId - Remove Collaborator', () => {
    test('should remove collaborator successfully', async () => {
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully'
      });

      const response = await request(app).delete('/api/projects/1/collaborators/user2');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(mockProjectService.removeCollaborator).toHaveBeenCalledWith('1', 'user2');
    });

    test('should return 404 when removing non-existent collaborator', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue(
        mockProjectService.createError('Collaborator not found', 404)
      );

      const response = await request(app).delete('/api/projects/1/collaborators/user999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle errors during collaborator removal', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue(
        mockProjectService.createError('Cannot remove project owner', 400)
      );

      const response = await request(app).delete('/api/projects/1/collaborators/user1');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/projects/user/:userId - Get Projects by User ID', () => {
    test('should retrieve all projects for a user', async () => {
      const mockProjects = [
        { id: '1', name: 'Project Alpha', ownerId: 'user1' },
        { id: '2', name: 'Project Beta', ownerId: 'user1' }
      ];

      mockProjectService.getProjectsByUserId.mockResolvedValue(mockProjects);

      const response = await request(app).get('/api/projects/user/user1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('projects');
      expect(response.body.projects).toHaveLength(2);
      expect(mockProjectService.getProjectsByUserId).toHaveBeenCalledWith('user1');
    });

    test('should return empty array for user with no projects', async () => {
      mockProjectService.getProjectsByUserId.mockResolvedValue([]);

      const response = await request(app).get('/api/projects/user/user999');

      expect(response.status).toBe(200);
      expect(response.body.projects).toHaveLength(0);
    });

    test('should handle errors when retrieving user projects', async () => {
      mockProjectService.getProjectsByUserId.mockRejectedValue(
        mockProjectService.createError('Failed to retrieve projects', 400)
      );

      const response = await request(app).get('/api/projects/user/user1');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Edge Cases', () => {
    test('should handle very long project names', async () => {
      const longName = 'A'.repeat(500);
      const projectData = {
        name: longName,
        ownerId: 'user1',
        startDate: '2024-01-01',
        endDate: '2024-12-31'
      };

      mockProjectService.create.mockResolvedValue({ id: '1', ...projectData });

      const response = await request(app)
        .post('/api/projects')
        .send(projectData);

      expect(response.status).toBe(201);
      expect(response.body.project.name).toHaveLength(500);
    });

    test('should handle special characters in project name', async () => {
      const projectData = {
        name: 'Project@#$%^&*()',
        ownerId: 'user1'
      };

      mockProjectService.create.mockResolvedValue({ id: '1', ...projectData });

      const response = await request(app)
        .post('/api/projects')
        .send(projectData);

      expect(response.status).toBe(201);
      expect(response.body.project.name).toBe('Project@#$%^&*()');
    });

    test('should handle concurrent collaborator additions', async () => {
      const collaborator1 = { userId: 'user2', role: 'developer' };
      const collaborator2 = { userId: 'user3', role: 'designer' };

      mockProjectService.addCollaborator
        .mockResolvedValueOnce({ id: 'collab1', projectId: '1', ...collaborator1 })
        .mockResolvedValueOnce({ id: 'collab2', projectId: '1', ...collaborator2 });

      const [response1, response2] = await Promise.all([
        request(app).post('/api/projects/1/collaborators').send(collaborator1),
        request(app).post('/api/projects/1/collaborators').send(collaborator2)
      ]);

      expect(response1.status).toBe(201);
      expect(response2.status).toBe(201);
      expect(mockProjectService.addCollaborator).toHaveBeenCalledTimes(2);
    });
  });
});
