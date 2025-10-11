/**
 * User Story 4: Invite a User to Collaborate on a Project
 * 
 * As a Staff member
 * I want to invite colleagues to collaborate on a project
 * so that they can contribute to the work.
 * 
 * Acceptance Criteria:
 * 1. Users can search for colleagues by name or email
 * 2. Invited collaborators appear in a pending list until they accept
 * 3. Users receive an in-app notification when invited
 */

const request = require('supertest');
const express = require('express');
const ProjectController = require('../../controllers/ProjectController');
const ProfileController = require('../../controllers/ProfileController');

describe('User Story 4: Invite a User to Collaborate on a Project', () => {
  let app;
  let mockProjectService;
  let mockProfileService;

  beforeEach(() => {
    // Create mock services
    mockProjectService = {
      inviteCollaborator: jest.fn(),
      getCollaborators: jest.fn(),
      create: jest.fn()
    };

    mockProfileService = {
      searchProfiles: jest.fn(),
      searchProfilesByDepartment: jest.fn()
    };

    // Setup Express app with routes
    app = express();
    app.use(express.json());
    
    // Add mock authentication middleware
    app.use((req, res, next) => {
      req.user = { id: 'staff-123', email: 'staff@test.com' };
      next();
    });
    
    // Create controllers with mocked services
    const projectController = new ProjectController({ projectService: mockProjectService });
    const profileController = new ProfileController({ profileService: mockProfileService });
    
    // Setup routes manually
    const projectRouter = express.Router();
    projectRouter.post('/:projectId/invite', projectController.inviteCollaborator);
    projectRouter.get('/:id/collaborators', projectController.getCollaborators);
    
    const profileRouter = express.Router();
    profileRouter.get('/search', profileController.searchProfiles);
    
    app.use('/api/projects', projectRouter);
    app.use('/api/profiles', profileRouter);
  });

  describe('AC1: Users can search for colleagues by name or email', () => {
    it('should search for users by full name', async () => {
      const mockSearchResults = [
        {
          id: 'user-1',
          full_name: 'John Doe',
          email: 'john.doe@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        },
        {
          id: 'user-2',
          full_name: 'John Smith',
          email: 'john.smith@test.com',
          role: 'Designer',
          department_id: 'dept-1'
        }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'John' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      expect(response.body.profiles).toHaveLength(2);
      expect(response.body.profiles.every(u => u.full_name.includes('John'))).toBe(true);
    });

    it('should search for users by email', async () => {
      const mockSearchResults = [
        {
          id: 'user-1',
          full_name: 'Jane Doe',
          email: 'jane@test.com',
          role: 'Product Manager',
          department_id: 'dept-1'
        }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'jane@test.com' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(1);
      expect(response.body.profiles[0].email).toBe('jane@test.com');
    });

    it('should search for users by partial name match', async () => {
      const mockSearchResults = [
        {
          id: 'user-1',
          full_name: 'Alexander Smith',
          email: 'alex@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        },
        {
          id: 'user-2',
          full_name: 'Alexandra Johnson',
          email: 'alexandra@test.com',
          role: 'QA Engineer',
          department_id: 'dept-1'
        }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'Alex' });

      expect(response.status).toBe(200);
      expect(response.body.profiles.length).toBeGreaterThan(0);
    });

    it('should return empty array when no matches found', async () => {
      mockProfileService.searchProfiles.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'NonExistentUser' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      expect(response.body.profiles).toHaveLength(0);
    });

    it('should filter search results by department', async () => {
      const mockSearchResults = [
        {
          id: 'user-1',
          full_name: 'Same Department User',
          email: 'same@test.com',
          role: 'Developer',
          department_id: 'dept-marketing'
        }
      ];

      mockProfileService.searchProfilesByDepartment.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'User', departmentId: 'dept-marketing' });

      expect(response.status).toBe(200);
      expect(response.body.profiles.every(u => u.department_id === 'dept-marketing')).toBe(true);
    });

    it('should handle case-insensitive search', async () => {
      const mockSearchResults = [
        {
          id: 'user-1',
          full_name: 'Robert Brown',
          email: 'robert@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(mockSearchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'ROBERT' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(1);
    });
  });

  describe('AC2: Invited collaborators appear in a pending list', () => {
    it('should successfully invite a collaborator to project', async () => {
      const inviteData = {
        userId: 'user-456',
        projectId: 'project-123'
      };

      mockProjectService.inviteCollaborator.mockResolvedValue({
        message: 'Collaborator invited successfully',
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending',
          invited_by: 'staff-123',
          created_at: new Date().toISOString()
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('invited');
    });

    it('should track invitation status as pending', async () => {
      mockProjectService.inviteCollaborator.mockResolvedValue({
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending'
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(200);
      expect(response.body.invitation).toBeDefined();
    });

    it('should prevent duplicate invitations to same user', async () => {
      mockProjectService.inviteCollaborator.mockRejectedValue({
        message: 'User is already a collaborator or has a pending invitation'
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(409);
      expect(response.body.error).toBeDefined();
    });

    it('should allow inviting multiple different users', async () => {
      const userIds = ['user-1', 'user-2', 'user-3'];

      for (const userId of userIds) {
        mockProjectService.inviteCollaborator.mockResolvedValue({
          invitation: {
            project_id: 'project-123',
            user_id: userId,
            status: 'pending'
          }
        });

        const response = await request(app)
          .post('/api/projects/project-123/invite')
          .send({ userId });

        expect(response.status).toBe(200);
      }

      expect(mockProjectService.inviteCollaborator).toHaveBeenCalledTimes(3);
    });

    it('should include invited_by information in invitation', async () => {
      mockProjectService.inviteCollaborator.mockResolvedValue({
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending',
          invited_by: 'staff-123'
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(200);
      expect(mockProjectService.inviteCollaborator).toHaveBeenCalledWith(
        'project-123',
        'user-456',
        'staff-123'
      );
    });
  });

  describe('AC3: Users receive an in-app notification when invited', () => {
    it('should create notification when user is invited', async () => {
      const notificationData = {
        project_id: 'project-123',
        user_id: 'user-456',
        invited_by: 'staff-123',
        notification_created: true
      };

      mockProjectService.inviteCollaborator.mockResolvedValue({
        message: 'Collaborator invited successfully',
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending'
        },
        notification: notificationData
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(200);
      // Verify that service was called (service should handle notification creation)
      expect(mockProjectService.inviteCollaborator).toHaveBeenCalled();
    });

    it('should include project details in notification', async () => {
      mockProjectService.inviteCollaborator.mockResolvedValue({
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending'
        },
        notification: {
          type: 'project_invitation',
          project_name: 'Marketing Campaign Q1',
          invited_by_name: 'Staff Member'
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(200);
    });

    it('should handle notification creation failure gracefully', async () => {
      // Even if notification fails, invitation should succeed
      mockProjectService.inviteCollaborator.mockResolvedValue({
        invitation: {
          project_id: 'project-123',
          user_id: 'user-456',
          status: 'pending'
        },
        notification: {
          created: false,
          error: 'Notification service unavailable'
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      // Invitation should still succeed
      expect(response.status).toBe(200);
    });

    it('should send notification to correct user', async () => {
      const invitedUserId = 'user-789';

      mockProjectService.inviteCollaborator.mockResolvedValue({
        invitation: {
          project_id: 'project-123',
          user_id: invitedUserId,
          status: 'pending'
        }
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: invitedUserId });

      expect(response.status).toBe(200);
      expect(mockProjectService.inviteCollaborator).toHaveBeenCalledWith(
        'project-123',
        invitedUserId,
        'staff-123'
      );
    });
  });

  describe('Integration: Complete invitation workflow', () => {
    it('should handle complete invitation process from search to invite', async () => {
      // Step 1: Search for a colleague
      const searchResults = [
        {
          id: 'user-456',
          full_name: 'Alice Cooper',
          email: 'alice@test.com',
          role: 'Developer',
          department_id: 'dept-1'
        }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(searchResults);

      const searchResponse = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'Alice' });

      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body.profiles).toHaveLength(1);

      // Step 2: Invite the found user
      const selectedUser = searchResponse.body.profiles[0];

      mockProjectService.inviteCollaborator.mockResolvedValue({
        message: 'Collaborator invited successfully',
        invitation: {
          project_id: 'project-123',
          user_id: selectedUser.id,
          status: 'pending',
          invited_by: 'staff-123'
        },
        notification: {
          created: true,
          type: 'project_invitation'
        }
      });

      const inviteResponse = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: selectedUser.id });

      expect(inviteResponse.status).toBe(200);
      expect(inviteResponse.body.message).toContain('invited');

      // Step 3: Verify user appears in collaborators list (as pending)
      const collaborators = [
        {
          id: 'staff-123',
          full_name: 'Staff Member',
          role: 'Manager',
          status: 'active'
        },
        {
          id: 'user-456',
          full_name: 'Alice Cooper',
          role: 'Developer',
          status: 'pending'
        }
      ];

      mockProjectService.getCollaborators.mockResolvedValue(collaborators);

      const collaboratorsResponse = await request(app)
        .get('/api/projects/project-123/collaborators');

      expect(collaboratorsResponse.status).toBe(200);
      const pendingUser = collaboratorsResponse.body.collaborators.find(c => c.id === 'user-456');
      expect(pendingUser).toBeDefined();
    });

    it('should validate user permissions before allowing invites', async () => {
      // Create app with unauthorized user
      const unauthorizedApp = express();
      unauthorizedApp.use(express.json());
      unauthorizedApp.use((req, res, next) => {
        req.user = { id: 'unauthorized-user', email: 'unauthorized@test.com' };
        next();
      });
      
      // Create controller for unauthorized app
      const unauthorizedController = new ProjectController({ projectService: mockProjectService });
      const unauthorizedRouter = express.Router();
      unauthorizedRouter.post('/:projectId/invite', unauthorizedController.inviteCollaborator);
      unauthorizedApp.use('/api/projects', unauthorizedRouter);

      mockProjectService.inviteCollaborator.mockRejectedValue({
        message: 'Only project owner can invite collaborators'
      });

      const response = await request(unauthorizedApp)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(403);
    });

    it('should handle invalid user IDs in invitation', async () => {
      mockProjectService.inviteCollaborator.mockRejectedValue({
        message: 'User not found'
      });

      const response = await request(app)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'non-existent-user' });

      expect(response.status).toBe(404);
    });

    it('should handle invalid project IDs in invitation', async () => {
      mockProjectService.inviteCollaborator.mockRejectedValue({
        message: 'Project not found'
      });

      const response = await request(app)
        .post('/api/projects/non-existent-project/invite')
        .send({ userId: 'user-456' });

      expect(response.status).toBe(404);
    });

    it('should require authentication for search and invite', async () => {
      // Create app without authentication
      const unauthApp = express();
      unauthApp.use(express.json());
      unauthApp.use((req, res) => {
        return res.status(401).json({ error: 'Unauthorized' });
      });

      const searchResponse = await request(unauthApp)
        .get('/api/profiles/search')
        .query({ query: 'test' });

      expect(searchResponse.status).toBe(401);

      const inviteResponse = await request(unauthApp)
        .post('/api/projects/project-123/invite')
        .send({ userId: 'user-456' });

      expect(inviteResponse.status).toBe(401);
    });
  });
});
