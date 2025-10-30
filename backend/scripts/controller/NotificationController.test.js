/**
 * @file NotificationController.test.js
 * Unit tests for NotificationController methods aligned with current implementation
 */

import { jest } from '@jest/globals';
import NotificationController from '../../controllers/NotificationController.js';
import NotificationService from '../../services/NotificationService.js';

// Mock the NotificationService
jest.mock('../../services/NotificationService.js');

describe('NotificationController', () => {
  let mockReq;
  let mockRes;
  let controller;

  beforeEach(() => {
    jest.clearAllMocks();

    controller = new NotificationController();

    mockReq = {
      params: {},
      body: {},
      user: { id: 'user-123' }
    };

    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis()
    };
  });

  describe('getNotificationByUser', () => {
    it('returns notifications for a user', async () => {
      const notifications = [
        { id: 1, received_by: 'user-123', notification: 'Task assigned' }
      ];
      NotificationService.prototype.getNotificationByUser = jest.fn().mockResolvedValue(notifications);

      mockReq.params.userId = 'user-123';
      await controller.getNotificationByUser(mockReq, mockRes);

      expect(NotificationService.prototype.getNotificationByUser).toHaveBeenCalledWith('user-123');
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ notifications });
    });

    it('handles service errors with 400 status', async () => {
      const err = new Error('Database error');
      NotificationService.prototype.getNotificationByUser = jest.fn().mockRejectedValue(err);

      mockReq.params.userId = 'user-123';
      await controller.getNotificationByUser(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Database error' });
    });
  });

  describe('createNotification', () => {
    it('creates a notification and returns 201', async () => {
      const created = { id: 'n1', notification: 'Hi', type: 'task', received_by: 'u1', task_id: null, project_id: null };

      // Mock the service
      NotificationService.prototype.createNotification = jest.fn().mockResolvedValue(created);

      // Mock request & response
      mockReq.body = { notification: 'Hi', type: 'task', received_by: 'u1' };

      await controller.createNotification(mockReq, mockRes);

      // Ensure service called with all fields
      expect(NotificationService.prototype.createNotification).toHaveBeenCalledWith({
        notification: 'Hi',
        type: 'task',
        received_by: 'u1',
        task_id: null,
        project_id: null
      });

      // Check controller response
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ notification: [created] });
    });

    it('handles errors via handleError (500 default)', async () => {
      const err = new Error('Insert failed');
      NotificationService.prototype.createNotification = jest.fn().mockRejectedValue(err);

      mockReq.body = { notification: 'Hi', type: 'task', received_by: 'u1' };
      await controller.createNotification(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Insert failed' });
    });
  });


  describe('updateNotificationStatus', () => {
    it('updates read_status and returns 200', async () => {
      const updated = { id: 'n1', read_status: true };
      NotificationService.prototype.updateNotificationStatus = jest.fn().mockResolvedValue(updated);

      mockReq.params.id = 'n1';
      mockReq.body.read_status = true;
      await controller.updateNotificationStatus(mockReq, mockRes);

      expect(NotificationService.prototype.updateNotificationStatus).toHaveBeenCalledWith('n1', true);
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ notification: updated });
    });

    it('returns 400 when read_status is invalid', async () => {
      mockReq.params.id = 'n1';
      mockReq.body.read_status = 'yes';
      await controller.updateNotificationStatus(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'read_status must be boolean' });
    });
  });

  describe('deleteNotification', () => {
    it('returns 200 when deletion succeeds', async () => {
      NotificationService.prototype.deleteNotification = jest.fn().mockResolvedValue(true);
      mockReq.params.id = 'n1';

      await controller.deleteNotification(mockReq, mockRes);
      expect(NotificationService.prototype.deleteNotification).toHaveBeenCalledWith('n1');
      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ success: true });
    });

    it('returns 404 when notification not found', async () => {
      NotificationService.prototype.deleteNotification = jest.fn().mockResolvedValue(false);
      mockReq.params.id = 'n1';

      await controller.deleteNotification(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Notification not found' });
    });

    it('propagates service error with provided status', async () => {
      const err = new Error('Boom');
      err.statusCode = 500;
      NotificationService.prototype.deleteNotification = jest.fn().mockRejectedValue(err);
      mockReq.params.id = 'n1';

      await controller.deleteNotification(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Boom' });
    });
  });

  describe('createTaskAssignmentNotification', () => {
    it('returns 201 when service succeeds', async () => {
      NotificationService.prototype.createTaskAssignmentNotification = jest.fn().mockResolvedValue(true);
      mockReq.body = { taskId: 't1', assignerId: 'u1', newOwnerId: 'u2' };

      await controller.createTaskAssignmentNotification(mockReq, mockRes);
      expect(NotificationService.prototype.createTaskAssignmentNotification).toHaveBeenCalledWith('t1', 'u1', 'u2');
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Task assignment notification created successfully' });
    });

    it('returns 400 when service fails', async () => {
      NotificationService.prototype.createTaskAssignmentNotification = jest.fn().mockResolvedValue(false);
      mockReq.body = { taskId: 't1', assignerId: 'u1', newOwnerId: 'u2' };

      await controller.createTaskAssignmentNotification(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Failed to create task assignment notification' });
    });
  });

  describe('createTaskCollaboratorNotification', () => {
    it('returns 201 when service succeeds', async () => {
      NotificationService.prototype.createTaskCollaboratorNotification = jest.fn().mockResolvedValue(true);
      mockReq.body = { taskId: 't1', collaboratorId: 'u3', action: 'add', actionBy: 'u1' };

      await controller.createTaskCollaboratorNotification(mockReq, mockRes);
      expect(NotificationService.prototype.createTaskCollaboratorNotification).toHaveBeenCalledWith('t1', 'u3', 'add', 'u1');
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Task collaborator notification created successfully' });
    });

    it('returns 400 when service fails', async () => {
      NotificationService.prototype.createTaskCollaboratorNotification = jest.fn().mockResolvedValue(false);
      mockReq.body = { taskId: 't1', collaboratorId: 'u3', action: 'add', actionBy: 'u1' };

      await controller.createTaskCollaboratorNotification(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Failed to create task collaborator notification' });
    });
  });

  describe('createProjectOwnershipChangeNotifications', () => {
    it('passes object to service and returns 201 on success', async () => {
      NotificationService.prototype.createProjectOwnershipChangeNotifications = jest.fn().mockResolvedValue(true);
      mockReq.body = { projectId: 'p1', currentOwnerId: 'u1', newOwnerId: 'u2' };

      await controller.createProjectOwnershipChangeNotifications(mockReq, mockRes);
      expect(NotificationService.prototype.createProjectOwnershipChangeNotifications).toHaveBeenCalledWith({ projectId: 'p1', currentOwnerId: 'u1', newOwnerId: 'u2' });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Project ownership change notifications created' });
    });

    it('returns 400 when service indicates failure', async () => {
      NotificationService.prototype.createProjectOwnershipChangeNotifications = jest.fn().mockResolvedValue(false);
      mockReq.body = { projectId: 'p1', currentOwnerId: 'u1', newOwnerId: 'u2' };

      await controller.createProjectOwnershipChangeNotifications(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Failed to create notifications' });
    });
  });

  describe('createCollaborationInviteNotification', () => {
    it('returns 201 with created notification', async () => {
      const created = { id: 'n2', notification: 'Invite' };
      NotificationService.prototype.createCollaborationInviteNotification = jest.fn().mockResolvedValue(created);
      mockReq.body = { taskTitle: 'Task', inviterName: 'Alice', deadline: '2025-12-01', receivedBy: 'u3', isSubtask: false };

      await controller.createCollaborationInviteNotification(mockReq, mockRes);
      expect(NotificationService.prototype.createCollaborationInviteNotification).toHaveBeenCalledWith({ taskTitle: 'Task', inviterName: 'Alice', deadline: '2025-12-01', receivedBy: 'u3', isSubtask: false });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({ message: 'Collaboration invite notification created', notification: created });
    });

    it('handles service error with 500', async () => {
      const err = new Error('Create failed');
      NotificationService.prototype.createCollaborationInviteNotification = jest.fn().mockRejectedValue(err);
      mockReq.body = { taskTitle: 'Task', inviterName: 'Alice', deadline: '2025-12-01', receivedBy: 'u3' };

      await controller.createCollaborationInviteNotification(mockReq, mockRes);
      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Create failed' });
    });
  });
});
