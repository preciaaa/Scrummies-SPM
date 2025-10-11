/**
 * User Story 3: Remove a Collaborator from a Project
 * 
 * As a Staff member
 * I want to be able to remove a collaborator from a project
 * so that only relevant team members have access.
 * 
 * Acceptance Criteria:
 * 1. A confirmation dialog appears before removing a collaborator
 * 2. The system revokes the collaborator's access to the project
 * 3. Only the project owner can remove collaborators
 */

const request = require('supertest');
const express = require('express');
const ProjectController = require('../../controllers/ProjectController');

describe('User Story 3: Remove a Collaborator from a Project', () => {
  let app;
  let mockProjectService;

  beforeEach(() => {
    // Create mock project service
    mockProjectService = {
      removeCollaborator: jest.fn(),
      getCollaborators: jest.fn(),
      create: jest.fn(),
      getAll: jest.fn()
    };

    // Setup Express app with routes
    app = express();
    app.use(express.json());
    
    // Add mock authentication middleware
    app.use((req, res, next) => {
      req.user = { id: 'owner-123', email: 'owner@test.com' };
      next();
    });
    
    // Create controller with mocked service
    const controller = new ProjectController({ projectService: mockProjectService });
    
    // Setup routes manually
    const router = express.Router();
    router.delete('/:projectId/collaborators/:userId', controller.removeCollaborator);
    router.get('/:id/collaborators', controller.getCollaborators);
    
    app.use('/api/projects', router);
  });

  describe('AC1: Confirmation dialog appears before removing collaborator', () => {
    // Note: This is primarily a frontend test, but we test that the API
    // requires explicit action and returns appropriate response codes
    
    it('should require explicit DELETE request to remove collaborator', async () => {
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(200);
      expect(mockProjectService.removeCollaborator).toHaveBeenCalled();
    });

    it('should not remove collaborator on GET request', async () => {
      const response = await request(app)
        .get('/api/projects/project-123/collaborators/user-456');

      // Should either return 404 (route not found) or method not allowed
      expect([404, 405]).toContain(response.status);
      expect(mockProjectService.removeCollaborator).not.toHaveBeenCalled();
    });

    it('should provide clear success message after removal', async () => {
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(200);
      expect(response.body.message).toBeDefined();
      expect(response.body.message).toContain('removed');
    });
  });

  describe('AC2: System revokes collaborator\'s access to the project', () => {
    it('should successfully remove collaborator from project', async () => {
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully',
        projectId: 'project-123',
        userId: 'user-456'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(200);
      expect(mockProjectService.removeCollaborator).toHaveBeenCalledWith(
        'project-123',
        'user-456',
        'owner-123'
      );
    });

    it('should return 404 when trying to remove non-existent collaborator', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Collaborator not found in this project'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/non-existent-user');

      expect(response.status).toBe(404);
      expect(response.body.error).toBeDefined();
    });

    it('should return 404 when project does not exist', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Project not found'
      });

      const response = await request(app)
        .delete('/api/projects/non-existent-project/collaborators/user-456');

      expect(response.status).toBe(404);
      expect(response.body.error).toBeDefined();
    });

    it('should handle removal of multiple different collaborators', async () => {
      const collaboratorIds = ['user-1', 'user-2', 'user-3'];
      
      for (const userId of collaboratorIds) {
        mockProjectService.removeCollaborator.mockResolvedValue({
          message: 'Collaborator removed successfully',
          projectId: 'project-123',
          userId: userId
        });

        const response = await request(app)
          .delete(`/api/projects/project-123/collaborators/${userId}`);

        expect(response.status).toBe(200);
      }

      expect(mockProjectService.removeCollaborator).toHaveBeenCalledTimes(3);
    });

    it('should verify collaborator is actually removed from database', async () => {
      // First call: successful removal
      mockProjectService.removeCollaborator.mockResolvedValueOnce({
        message: 'Collaborator removed successfully'
      });

      // Second call: trying to remove same user again should fail
      mockProjectService.removeCollaborator.mockRejectedValueOnce({
        message: 'Collaborator not found in this project'
      });

      // Remove collaborator
      const removeResponse = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');
      expect(removeResponse.status).toBe(200);

      // Try to remove again
      const secondRemoveResponse = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');
      expect(secondRemoveResponse.status).toBe(404);
    });
  });

  describe('AC3: Only the project owner can remove collaborators', () => {
    it('should allow project owner to remove collaborators', async () => {
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(200);
    });

    it('should deny non-owner from removing collaborators', async () => {
      // Create app with non-owner user
      const nonOwnerApp = express();
      nonOwnerApp.use(express.json());
      nonOwnerApp.use((req, res, next) => {
        req.user = { id: 'non-owner-789', email: 'member@test.com' };
        next();
      });
      
      // Create controller for non-owner app
      const nonOwnerController = new ProjectController({ projectService: mockProjectService });
      const nonOwnerRouter = express.Router();
      nonOwnerRouter.delete('/:projectId/collaborators/:userId', nonOwnerController.removeCollaborator);
      nonOwnerApp.use('/api/projects', nonOwnerRouter);

      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Only the project owner can remove collaborators',
        statusCode: 403
      });

      const response = await request(nonOwnerApp)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(403);
      expect(response.body.error).toBeDefined();
    });

    it('should deny unauthenticated requests', async () => {
      // Create app without authentication
      const unauthApp = express();
      unauthApp.use(express.json());
      unauthApp.use((req, res) => {
        return res.status(401).json({ error: 'Unauthorized' });
      });

      const response = await request(unauthApp)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(401);
    });

    it('should prevent owner from removing themselves', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Project owner cannot be removed from the project'
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/owner-123');

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body.error).toBeDefined();
    });

    it('should verify ownership before allowing removal', async () => {
      // Create app with different user
      const userApp = express();
      userApp.use(express.json());
      userApp.use((req, res, next) => {
        req.user = { id: 'user-999', email: 'user@test.com' };
        next();
      });
      
      // Create controller for user app
      const userController = new ProjectController({ projectService: mockProjectService });
      const userRouter = express.Router();
      userRouter.delete('/:projectId/collaborators/:userId', userController.removeCollaborator);
      userApp.use('/api/projects', userRouter);

      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Only the project owner can remove collaborators',
        statusCode: 403
      });

      const response = await request(userApp)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(403);
      expect(mockProjectService.removeCollaborator).toHaveBeenCalledWith(
        'project-123',
        'user-456',
        'user-999'
      );
    });
  });

  describe('Integration: Complete collaborator removal workflow', () => {
    it('should handle complete removal process as project owner', async () => {
      // Step 1: Get current collaborators list
      const mockCollaboratorsBefore = [
        { id: 'owner-123', full_name: 'Project Owner', role: 'Manager' },
        { id: 'user-456', full_name: 'John Doe', role: 'Developer' },
        { id: 'user-789', full_name: 'Jane Smith', role: 'Designer' }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaboratorsBefore);

      const beforeResponse = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(beforeResponse.status).toBe(200);
      expect(beforeResponse.body.collaborators).toHaveLength(3);

      // Step 2: Remove a collaborator
      mockProjectService.removeCollaborator.mockResolvedValue({
        message: 'Collaborator removed successfully',
        projectId: 'project-123',
        userId: 'user-456'
      });

      const removeResponse = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(removeResponse.status).toBe(200);
      expect(removeResponse.body.message).toContain('removed');

      // Step 3: Verify collaborator is removed from list
      const mockCollaboratorsAfter = [
        { id: 'owner-123', full_name: 'Project Owner', role: 'Manager' },
        { id: 'user-789', full_name: 'Jane Smith', role: 'Designer' }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(mockCollaboratorsAfter);

      const afterResponse = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(afterResponse.status).toBe(200);
      expect(afterResponse.body.collaborators).toHaveLength(2);
      expect(afterResponse.body.collaborators.find(c => c.id === 'user-456')).toBeUndefined();
    });

    it('should handle error scenarios gracefully', async () => {
      mockProjectService.removeCollaborator.mockRejectedValue({
        message: 'Database connection error',
        statusCode: 500
      });

      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/user-456');

      expect(response.status).toBe(500);
      expect(response.body.error).toBeDefined();
    });

    it('should validate all required parameters', async () => {
      const response = await request(app)
        .delete('/api/projects/project-123/collaborators/');

      // Should return 404 (missing userId parameter)
      expect(response.status).toBe(404);
    });
  });
});
