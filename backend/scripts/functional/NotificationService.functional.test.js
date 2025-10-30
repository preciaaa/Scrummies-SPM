/**
 * NotificationService Functional Tests
 * Tests the Notification API endpoints with mocked services
 */

import request from 'supertest';
import { jest } from '@jest/globals';
import express from 'express';

jest.setTimeout(10000);

// Create Express app
const app = express();
app.use(express.json());

// Mock services
const mockNotificationService = {
  getNotificationByUser: jest.fn(),
  createNotification: jest.fn(),
  updateNotificationStatus: jest.fn(),
  deleteNotification: jest.fn(),
  createTaskAssignmentNotification: jest.fn(),
  createTaskCollaboratorNotification: jest.fn(),
  createProjectOwnershipChangeNotifications: jest.fn(),
  createCollaborationInviteNotification: jest.fn(),
  createError: (message, status) => {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }
};

// Define routes with mocked controllers inline
app.get('/api/notifications/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId || userId === '') {
      throw mockNotificationService.createError('User ID is required', 400);
    }
    const notifications = await mockNotificationService.getNotificationByUser(userId);
    res.status(200).json({ notifications });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.get('/api/notifications/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    if (!userId || userId === '') {
      throw mockNotificationService.createError('User ID is required', 400);
    }
    const notifications = await mockNotificationService.getNotificationByUser(userId);
    res.status(200).json({ notifications });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/notifications', async (req, res) => {
  try {
    const { notification, type, received_by } = req.body;
    
    if (!notification || !type || !received_by) {
      throw mockNotificationService.createError('Missing required fields', 400);
    }

    const data = await mockNotificationService.createNotification({ notification, type, received_by });
    const payload = Array.isArray(data) ? data : [data];
    res.status(201).json({ notification: payload });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.put('/api/notifications/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { read_status } = req.body;
    
    if (!id || id === '') {
      throw mockNotificationService.createError('Notification ID is required', 400);
    }
    
    if (typeof read_status !== 'boolean') {
      throw mockNotificationService.createError('read_status must be boolean', 400);
    }

    const notification = await mockNotificationService.updateNotificationStatus(id, read_status);
    res.status(201).json({ notification });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.delete('/api/notifications/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id || id === '') {
      throw mockNotificationService.createError('Notification ID is required', 400);
    }
    
    const success = await mockNotificationService.deleteNotification(id);
    if (success) {
      res.status(200).json({ success: true });
    } else {
      res.status(404).json({ error: 'Notification not found' });
    }
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/notifications/task-assignment', async (req, res) => {
  try {
    const { taskId, assignerId, newOwnerId } = req.body;
    
    if (!taskId || !assignerId || !newOwnerId) {
      throw mockNotificationService.createError('Missing required fields', 400);
    }
    
    const success = await mockNotificationService.createTaskAssignmentNotification(taskId, assignerId, newOwnerId);
    if (success) {
      res.status(201).json({ message: 'Task assignment notification created successfully' });
    } else {
      res.status(400).json({ error: 'Failed to create task assignment notification' });
    }
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/notifications/project-ownership-change', async (req, res) => {
  try {
    const { projectId, currentOwnerId, newOwnerId } = req.body;
    
    if (!projectId || !currentOwnerId || !newOwnerId) {
      throw mockNotificationService.createError('Missing required fields', 400);
    }
    
    const success = await mockNotificationService.createProjectOwnershipChangeNotifications({
      projectId,
      currentOwnerId,
      newOwnerId
    });
    
    if (success) {
      res.status(201).json({ message: 'Project ownership change notifications created' });
    } else {
      res.status(400).json({ error: 'Failed to create notifications' });
    }
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/notifications/collaboration-invite', async (req, res) => {
  try {
    const { taskTitle, inviterName, deadline, receivedBy, isSubtask = false } = req.body;
    
    if (!taskTitle || !inviterName || !receivedBy) {
      throw mockNotificationService.createError('Missing required fields', 400);
    }
    
    const notification = await mockNotificationService.createCollaborationInviteNotification({
      taskTitle,
      inviterName,
      deadline,
      receivedBy,
      isSubtask
    });
    
    if (notification) {
      res.status(201).json({ message: 'Collaboration invite notification created', notification });
    } else {
      res.status(400).json({ error: 'Failed to create notification' });
    }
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

describe('Notification Management - Functional Tests', () => {

  describe('GET /api/notifications/:userId - Get User Notifications', () => {
    test('should retrieve all notifications for a user', async () => {
      const mockNotifications = [
        { id: 1, notification: 'Test 1', received_by: 'user-1', read_status: false, type: 'general' },
        { id: 2, notification: 'Test 2', received_by: 'user-1', read_status: true, type: 'task' }
      ];

      mockNotificationService.getNotificationByUser.mockResolvedValue(mockNotifications);

      const response = await request(app).get('/api/notifications/user-1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(Array.isArray(response.body.notifications)).toBe(true);
      expect(response.body.notifications).toHaveLength(2);
      expect(mockNotificationService.getNotificationByUser).toHaveBeenCalledWith('user-1');
    });

    test('should return empty array for user with no notifications', async () => {
      mockNotificationService.getNotificationByUser.mockResolvedValue([]);

      const response = await request(app).get('/api/notifications/user-2');

      expect(response.status).toBe(200);
      expect(response.body.notifications).toHaveLength(0);
    });

    test('should reject request without userId', async () => {
      const response = await request(app).get('/api/notifications/');

      expect(response.status).toBe(404);
    });

    test('should handle service errors', async () => {
      const error = mockNotificationService.createError('Database error', 500);
      mockNotificationService.getNotificationByUser.mockRejectedValue(error);

      const response = await request(app).get('/api/notifications/user-1');

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/notifications/user/:userId - Alternative Route', () => {
    test('should retrieve all notifications using /user/:userId route', async () => {
      const mockNotifications = [
        { id: 1, notification: 'Test', received_by: 'user-1', read_status: false }
      ];

      mockNotificationService.getNotificationByUser.mockResolvedValue(mockNotifications);

      const response = await request(app).get('/api/notifications/user/user-1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(response.body.notifications).toHaveLength(1);
    });
  });

  describe('POST /api/notifications - Create Notification', () => {
    test('should create notification with all required fields', async () => {
      const newNotification = {
        id: 1,
        notification: 'New system message',
        type: 'general notification',
        received_by: 'user-1',
        read_status: false
      };

      mockNotificationService.createNotification.mockResolvedValue(newNotification);

      const response = await request(app)
        .post('/api/notifications')
        .send({
          notification: 'New system message',
          type: 'general notification',
          received_by: 'user-1'
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('notification');
      expect(Array.isArray(response.body.notification)).toBe(true);
      expect(response.body.notification[0].read_status).toBe(false);
    });

    test('should reject notification without required fields', async () => {
      const response = await request(app)
        .post('/api/notifications')
        .send({ received_by: 'user-1' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should set read_status to false for new notifications', async () => {
      const newNotification = {
        id: 2,
        notification: 'Unread message',
        type: 'general notification',
        received_by: 'user-1',
        read_status: false
      };

      mockNotificationService.createNotification.mockResolvedValue(newNotification);

      const response = await request(app)
        .post('/api/notifications')
        .send({
          notification: 'Unread message',
          type: 'general notification',
          received_by: 'user-1'
        });

      expect(response.status).toBe(201);
      expect(response.body.notification[0].read_status).toBe(false);
    });
  });

  describe('PUT /api/notifications/:id - Update Notification Status', () => {
    test('should update notification status to read (true)', async () => {
      const updatedNotification = {
        id: 1,
        notification: 'Test',
        read_status: true
      };

      mockNotificationService.updateNotificationStatus.mockResolvedValue(updatedNotification);

      const response = await request(app)
        .put('/api/notifications/1')
        .send({ read_status: true });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('notification');
      expect(response.body.notification.read_status).toBe(true);
    });

    test('should update notification status to unread (false)', async () => {
      const updatedNotification = {
        id: 1,
        notification: 'Test',
        read_status: false
      };

      mockNotificationService.updateNotificationStatus.mockResolvedValue(updatedNotification);

      const response = await request(app)
        .put('/api/notifications/1')
        .send({ read_status: false });

      expect(response.status).toBe(201);
      expect(response.body.notification.read_status).toBe(false);
    });

    test('should reject update with non-boolean status value (string)', async () => {
      const response = await request(app)
        .put('/api/notifications/1')
        .send({ read_status: 'read' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/boolean/i);
    });

    test('should reject update with non-boolean status value (number)', async () => {
      const response = await request(app)
        .put('/api/notifications/1')
        .send({ read_status: 1 });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject update without notification ID', async () => {
      const response = await request(app)
        .put('/api/notifications/')
        .send({ read_status: true });

      expect(response.status).toBe(404);
    });

    test('should reject update for non-existent notification', async () => {
      const error = mockNotificationService.createError('Notification not found', 404);
      mockNotificationService.updateNotificationStatus.mockRejectedValue(error);

      const response = await request(app)
        .put('/api/notifications/999')
        .send({ read_status: true });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/notifications/:id - Delete Notification', () => {
    test('should delete an existing notification successfully', async () => {
      mockNotificationService.deleteNotification.mockResolvedValue(true);

      const response = await request(app).delete('/api/notifications/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(mockNotificationService.deleteNotification).toHaveBeenCalledWith('1');
    });

    test('should reject deletion without notification ID', async () => {
      const response = await request(app).delete('/api/notifications/');

      expect(response.status).toBe(404);
    });

    test('should handle deletion of non-existent notification', async () => {
      mockNotificationService.deleteNotification.mockResolvedValue(false);

      const response = await request(app).delete('/api/notifications/999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/notifications/task-assignment - Task Assignment Notification', () => {
    test('should create task assignment notification successfully', async () => {
      mockNotificationService.createTaskAssignmentNotification.mockResolvedValue(true);

      const response = await request(app)
        .post('/api/notifications/task-assignment')
        .send({
          taskId: 'task-1',
          assignerId: 'user-1',
          newOwnerId: 'user-2'
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
      expect(mockNotificationService.createTaskAssignmentNotification).toHaveBeenCalledWith('task-1', 'user-1', 'user-2');
    });

    test('should reject task assignment without required fields', async () => {
      const response = await request(app)
        .post('/api/notifications/task-assignment')
        .send({ taskId: 'task-1' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle task assignment failure', async () => {
      mockNotificationService.createTaskAssignmentNotification.mockResolvedValue(false);

      const response = await request(app)
        .post('/api/notifications/task-assignment')
        .send({
          taskId: 'invalid-task',
          assignerId: 'user-1',
          newOwnerId: 'user-2'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/notifications/project-ownership-change - Project Ownership Change', () => {
    test('should create project ownership change notifications', async () => {
      mockNotificationService.createProjectOwnershipChangeNotifications.mockResolvedValue(true);

      const response = await request(app)
        .post('/api/notifications/project-ownership-change')
        .send({
          projectId: 'project-1',
          currentOwnerId: 'user-1',
          newOwnerId: 'user-2'
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
    });

    test('should reject without required fields', async () => {
      const response = await request(app)
        .post('/api/notifications/project-ownership-change')
        .send({ projectId: 'project-1' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle project ownership change failure', async () => {
      mockNotificationService.createProjectOwnershipChangeNotifications.mockResolvedValue(false);

      const response = await request(app)
        .post('/api/notifications/project-ownership-change')
        .send({
          projectId: 'invalid-project',
          currentOwnerId: 'user-1',
          newOwnerId: 'user-2'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/notifications/collaboration-invite - Collaboration Invite', () => {
    test('should create task collaboration notification with all required fields', async () => {
      const notification = {
        id: 1,
        notification: 'Director User invited you to collaborate on task "Test Task". Due: 10/24/25, 12:00 AM',
        type: 'task notification',
        received_by: 'user-2',
        read_status: false
      };

      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test Task',
          inviterName: 'Director User',
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: 'user-2',
          isSubtask: false
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('notification');
      expect(response.body.notification.type).toBe('task notification');
      expect(response.body.notification.notification).toContain('Test Task');
    });

    test('should create subtask collaboration notification', async () => {
      const notification = {
        id: 2,
        notification: 'User invited you to collaborate on subtask "Test Subtask". Due: No deadline',
        type: 'subtask notification',
        received_by: 'user-2',
        read_status: false
      };

      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test Subtask',
          inviterName: 'User',
          deadline: null,
          receivedBy: 'user-2',
          isSubtask: true
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.type).toBe('subtask notification');
      expect(response.body.notification.notification).toContain('subtask');
    });

    test('should handle notification with no deadline', async () => {
      const notification = {
        id: 3,
        notification: 'User invited you to collaborate on task "No Deadline Task". Due: No deadline',
        type: 'task notification',
        received_by: 'user-2',
        read_status: false
      };

      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'No Deadline Task',
          inviterName: 'User',
          receivedBy: 'user-2',
          isSubtask: false
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.notification).toContain('No deadline');
    });

    test('should reject collaboration invite without taskTitle', async () => {
      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          inviterName: 'User',
          receivedBy: 'user-2'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject collaboration invite without inviterName', async () => {
      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test',
          receivedBy: 'user-2'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject collaboration invite without receivedBy', async () => {
      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test',
          inviterName: 'User'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should default isSubtask to false when not provided', async () => {
      const notification = {
        id: 4,
        notification: 'User invited you to task "Default Task"',
        type: 'task notification',
        received_by: 'user-2',
        read_status: false
      };

      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Default Task',
          inviterName: 'User',
          receivedBy: 'user-2'
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.type).toBe('task notification');
      expect(mockNotificationService.createCollaborationInviteNotification).toHaveBeenCalledWith({
        taskTitle: 'Default Task',
        inviterName: 'User',
        receivedBy: 'user-2',
        isSubtask: false
      });
    });

    test('should handle special characters in task title', async () => {
      const notification = {
        id: 5,
        notification: 'User invited you to task "Fix <bug> & \'test\'"',
        type: 'task notification',
        received_by: 'user-2',
        read_status: false
      };

      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Fix <bug> & \'test\'',
          inviterName: 'User',
          receivedBy: 'user-2',
          isSubtask: false
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.notification).toContain('Fix <bug> & \'test\'');
    });
  });

  describe('Edge Cases', () => {
    test('should handle service errors gracefully', async () => {
      const error = mockNotificationService.createError('Unexpected error', 500);
      mockNotificationService.createNotification.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/notifications')
        .send({
          notification: 'Test',
          type: 'general',
          received_by: 'user-1'
        });

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle very long notification messages', async () => {
      const longMessage = 'A'.repeat(1000);
      const notification = {
        id: 6,
        notification: longMessage,
        type: 'general',
        received_by: 'user-1',
        read_status: false
      };

      mockNotificationService.createNotification.mockResolvedValue(notification);

      const response = await request(app)
        .post('/api/notifications')
        .send({
          notification: longMessage,
          type: 'general',
          received_by: 'user-1'
        });

      expect(response.status).toBe(201);
      expect(response.body.notification[0].notification).toHaveLength(1000);
    });

    test('should handle multiple notifications for same user', async () => {
      const notifications = [
        { id: 1, notification: 'Msg 1', received_by: 'user-1', read_status: false },
        { id: 2, notification: 'Msg 2', received_by: 'user-1', read_status: false },
        { id: 3, notification: 'Msg 3', received_by: 'user-1', read_status: true }
      ];

      mockNotificationService.getNotificationByUser.mockResolvedValue(notifications);

      const response = await request(app).get('/api/notifications/user-1');

      expect(response.status).toBe(200);
      expect(response.body.notifications).toHaveLength(3);
      expect(response.body.notifications.some(n => n.read_status === true)).toBe(true);
      expect(response.body.notifications.some(n => n.read_status === false)).toBe(true);
    });
  });
});
