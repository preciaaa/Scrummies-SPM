/**
 * @file NotificationService.functional.test.js
 * Functional tests for Notification features using Jest and Supertest
 * 
 * These tests verify end-to-end user stories for notification management via API:
 * - Create notifications
 * - Retrieve user notifications
 * - Update notification read status
 * - Delete notifications
 * - Task assignment notifications
 * - Task collaborator notifications
 * - Project ownership change notifications
 * - Collaboration invite notifications
 * - Overdue task notifications
 * 
 * Prerequisites:
 * - Backend server running on http://localhost:5001
 * - Test user accounts available in the database
 * - Test tasks and projects available for notification scenarios
 * 
 * Installation:
 * npm install --save-dev jest supertest
 * 
 * Run tests:
 * npm test -- NotificationService.functional.test.js
 */

import request from 'supertest';
import { jest } from '@jest/globals';

// Configuration
const API_URL = process.env.BACKEND_URL || 'http://localhost:5001';

// Set timeout for all tests
jest.setTimeout(30000);

// Test user IDs - Update these with actual user IDs from your database
const TEST_USERS = {
  user1: '6b5cbaf2-c341-4705-ba5a-7348cc18cbf2', // Sarah Williams
  user2: '9cd91dfa-cd92-41a4-bfcd-0b4924201645', // Jane Smith
  user3: '5211675c-069a-4a7f-9d81-b992e2c3f232'  // Mike Chen
};

// Track created resources for cleanup
let createdNotificationIds = [];
let createdTaskIds = [];
let createdProjectIds = [];

// Check if backend is running before tests
beforeAll(async () => {
  try {
    const response = await request(API_URL).get('/api/notifications/' + TEST_USERS.user1);
    if (response.status !== 200) {
      throw new Error(`Backend returned status ${response.status}`);
    }
  } catch (error) {
    console.error('❌ Backend server is not accessible at', API_URL);
    console.error('Error:', error.message);
    throw new Error('Backend server must be running to execute tests. Please start the backend server.');
  }
});

// Helper function to create a notification
async function createNotification(notificationData) {
  const response = await request(API_URL)
    .post('/api/notifications')
    .send(notificationData);
  
  if (response.status === 201 && response.body.notification) {
    const notifications = Array.isArray(response.body.notification) 
      ? response.body.notification 
      : [response.body.notification];
    notifications.forEach(n => {
      if (n?.id) createdNotificationIds.push(n.id);
    });
  }
  
  return response;
}

// Helper to create a test task
async function createTestTask(ownerId, title = null) {
  const taskData = {
    title: title || `Test Task ${Date.now()}`,
    description: 'Task for notification testing',
    status: 'ongoing',
    owner: ownerId,
    createdBy: ownerId,
    deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  };

  const res = await request(API_URL)
    .post('/api/tasks')
    .send(taskData);

  if (res.status === 200 || res.status === 201) {
    const taskId = res.body.task?.id;
    if (taskId) createdTaskIds.push(taskId);
    return taskId;
  }

  throw new Error(`Failed to create task: ${res.status}`);
}

// Helper to create a test project
async function createTestProject(ownerId) {
  const res = await request(API_URL)
    .post('/api/projects')
    .send({
      title: `Test Project ${Date.now()}`,
      description: 'Project for notification testing',
      owner: ownerId
    });

  if (res.status === 201) {
    const projectId = res.body.project?.id;
    if (projectId) createdProjectIds.push(projectId);
    return projectId;
  }

  throw new Error(`Failed to create project: ${res.status}`);
}

describe('Notification Management - Functional Tests', () => {

  describe('User Story: Create General Notification', () => {
    /**
     * User Story: As a system, I want to create notifications for users
     * so that they can be informed of important events.
     * 
     * Acceptance Criteria:
     * - System can create notification with message, type, and recipient
     * - Notification is stored with unread status by default
     * - Created notification includes all required fields
     */

    test('should create notification with all required fields', async () => {
      const notificationData = {
        notification: 'Test notification message',
        type: 'general notification',
        received_by: TEST_USERS.user1
      };

      const response = await createNotification(notificationData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('notification');
      
      const notifications = Array.isArray(response.body.notification) 
        ? response.body.notification 
        : [response.body.notification];
      
      expect(notifications[0]).toHaveProperty('id');
      expect(notifications[0].notification).toBe(notificationData.notification);
      expect(notifications[0].type).toBe(notificationData.type);
      expect(notifications[0].received_by).toBe(notificationData.received_by);
      expect(notifications[0].read_status).toBe(false);
    });

    test('should reject notification without required notification field', async () => {
      const response = await request(API_URL)
        .post('/api/notifications')
        .send({
          type: 'general notification',
          received_by: TEST_USERS.user1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/notification.*required/i);
    });

    test('should reject notification without type', async () => {
      const response = await request(API_URL)
        .post('/api/notifications')
        .send({
          notification: 'Test message',
          received_by: TEST_USERS.user1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/type.*required/i);
    });

    test('should reject notification without received_by', async () => {
      const response = await request(API_URL)
        .post('/api/notifications')
        .send({
          notification: 'Test message',
          type: 'general notification'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/received_by.*required/i);
    });

    test('should create notification with optional task_id', async () => {
      const taskId = await createTestTask(TEST_USERS.user1);

      const response = await createNotification({
        notification: 'Task notification',
        type: 'task notification',
        received_by: TEST_USERS.user1,
        task_id: taskId
      });

      expect(response.status).toBe(201);
      const notifications = Array.isArray(response.body.notification) 
        ? response.body.notification 
        : [response.body.notification];
      expect(notifications[0].task_id).toBe(taskId);
    });

    test('should create notification with optional project_id', async () => {
      const projectId = await createTestProject(TEST_USERS.user1);

      const response = await createNotification({
        notification: 'Project notification',
        type: 'project notification',
        received_by: TEST_USERS.user1,
        project_id: projectId
      });

      expect(response.status).toBe(201);
      const notifications = Array.isArray(response.body.notification) 
        ? response.body.notification 
        : [response.body.notification];
      expect(notifications[0].project_id).toBe(projectId);
    });
  });

  describe('User Story: Retrieve User Notifications', () => {
    /**
     * User Story: As a user, I want to view all my notifications
     * so that I can stay informed about important updates.
     * 
     * Acceptance Criteria:
     * - User can retrieve all notifications sent to them
     * - Notifications are returned in chronological order
     * - Both read and unread notifications are included
     */

    test('should retrieve all notifications for a user', async () => {
      // Create multiple notifications for user
      await createNotification({
        notification: 'First notification',
        type: 'general notification',
        received_by: TEST_USERS.user2
      });

      await createNotification({
        notification: 'Second notification',
        type: 'task notification',
        received_by: TEST_USERS.user2
      });

      const response = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user2}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(Array.isArray(response.body.notifications)).toBe(true);
      
      const userNotifications = response.body.notifications.filter(
        n => n.received_by === TEST_USERS.user2
      );
      expect(userNotifications.length).toBeGreaterThanOrEqual(2);
    });

    test('should retrieve notifications using alternative route', async () => {
      const response = await request(API_URL)
        .get(`/api/notifications/user/${TEST_USERS.user1}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(Array.isArray(response.body.notifications)).toBe(true);
    });

    test('should return empty array for user with no notifications', async () => {
      // Use a user ID that likely has no notifications
      const unusedUserId = '00000000-0000-0000-0000-000000000999';
      
      const response = await request(API_URL)
        .get(`/api/notifications/${unusedUserId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('notifications');
      expect(Array.isArray(response.body.notifications)).toBe(true);
      expect(response.body.notifications.length).toBe(0);
    });

    test('should reject request without userId', async () => {
      const response = await request(API_URL)
        .get('/api/notifications/');

      expect(response.status).toBe(404);
    });
  });

  describe('User Story: Update Notification Read Status', () => {
    /**
     * User Story: As a user, I want to mark notifications as read or unread
     * so that I can track which notifications I have seen.
     * 
     * Acceptance Criteria:
     * - User can mark notification as read (true)
     * - User can mark notification as unread (false)
     * - Status change is persisted in the database
     */

    test('should mark notification as read', async () => {
      // Create unread notification
      const createResponse = await createNotification({
        notification: 'Notification to be marked as read',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      // Mark as read
      const updateResponse = await request(API_URL)
        .put(`/api/notifications/${notificationId}`)
        .send({ read_status: true });

      expect(updateResponse.status).toBe(201);
      expect(updateResponse.body).toHaveProperty('notification');
      expect(updateResponse.body.notification.read_status).toBe(true);
    });

    test('should mark notification as unread', async () => {
      // Create and mark as read
      const createResponse = await createNotification({
        notification: 'Notification to be marked as unread',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      await request(API_URL)
        .put(`/api/notifications/${notificationId}`)
        .send({ read_status: true });

      // Mark as unread
      const updateResponse = await request(API_URL)
        .put(`/api/notifications/${notificationId}`)
        .send({ read_status: false });

      expect(updateResponse.status).toBe(201);
      expect(updateResponse.body.notification.read_status).toBe(false);
    });

    test('should use PATCH method to update notification status', async () => {
      const createResponse = await createNotification({
        notification: 'Test PATCH update',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      const response = await request(API_URL)
        .patch(`/api/notifications/${notificationId}`)
        .send({ read_status: true });

      expect(response.status).toBe(201);
      expect(response.body.notification.read_status).toBe(true);
    });

    test('should reject update with non-boolean read_status', async () => {
      const createResponse = await createNotification({
        notification: 'Test invalid status',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      const response = await request(API_URL)
        .put(`/api/notifications/${notificationId}`)
        .send({ read_status: 'read' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/boolean/i);
    });

    test('should reject update for non-existent notification', async () => {
      const response = await request(API_URL)
        .put('/api/notifications/99999999')
        .send({ read_status: true });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('User Story: Delete Notification', () => {
    /**
     * User Story: As a user, I want to delete notifications
     * so that I can keep my notification list clean.
     * 
     * Acceptance Criteria:
     * - User can delete a notification by ID
     * - Deleted notification is removed from database
     * - System confirms successful deletion
     */

    test('should delete notification successfully', async () => {
      const createResponse = await createNotification({
        notification: 'Notification to be deleted',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      const deleteResponse = await request(API_URL)
        .delete(`/api/notifications/${notificationId}`);

      expect(deleteResponse.status).toBe(200);
      expect(deleteResponse.body).toHaveProperty('success', true);

      // Remove from cleanup array since it's already deleted
      createdNotificationIds = createdNotificationIds.filter(id => id !== notificationId);
    });

    test('should reject deletion without notification ID', async () => {
      const response = await request(API_URL)
        .delete('/api/notifications/');

      expect(response.status).toBe(404);
    });

    test('should handle deletion of already deleted notification', async () => {
      const createResponse = await createNotification({
        notification: 'Double delete test',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      // First deletion
      await request(API_URL).delete(`/api/notifications/${notificationId}`);

      // Second deletion attempt
      const response = await request(API_URL)
        .delete(`/api/notifications/${notificationId}`);

      // Should succeed (no error) as the notification is already gone
      expect(response.status).toBe(200);
      
      createdNotificationIds = createdNotificationIds.filter(id => id !== notificationId);
    });
  });

  describe('User Story: Task Assignment Notification', () => {
    /**
     * User Story: As a user, when a task is assigned to me
     * I want to receive a notification
     * so that I know about my new responsibilities.
     * 
     * Acceptance Criteria:
     * - Notification includes task title, assigner name, and deadline
     * - Notification is sent to the new task owner
     * - Notification type is 'task_assignment'
     */

    test('should create task assignment notification', async () => {
      const taskId = await createTestTask(TEST_USERS.user1, 'Assignment Test Task');

      const response = await request(API_URL)
        .post('/api/notifications/task-assignment')
        .send({
          taskId: taskId,
          assignerId: TEST_USERS.user1,
          newOwnerId: TEST_USERS.user2
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toMatch(/task assignment notification created/i);

      // Verify notification was created
      const notificationsResponse = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user2}`);

      const taskNotification = notificationsResponse.body.notifications.find(
        n => n.type === 'task_assignment' && n.notification.includes('Assignment Test Task')
      );

      expect(taskNotification).toBeDefined();
      expect(taskNotification.received_by).toBe(TEST_USERS.user2);
      
      if (taskNotification?.id) {
        createdNotificationIds.push(taskNotification.id);
      }
    });

    test('should reject task assignment without required fields', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/task-assignment')
        .send({ taskId: 'test-task' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should include deadline in task assignment notification', async () => {
      const deadline = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const taskData = {
        title: 'Task with Deadline',
        description: 'Testing deadline in notification',
        status: 'ongoing',
        owner: TEST_USERS.user1,
        createdBy: TEST_USERS.user1,
        deadline: deadline.toISOString()
      };

      const taskResponse = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);

      const taskId = taskResponse.body.task?.id;
      if (taskId) createdTaskIds.push(taskId);

      await request(API_URL)
        .post('/api/notifications/task-assignment')
        .send({
          taskId: taskId,
          assignerId: TEST_USERS.user1,
          newOwnerId: TEST_USERS.user3
        });

      const notificationsResponse = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user3}`);

      const taskNotification = notificationsResponse.body.notifications.find(
        n => n.type === 'task_assignment' && n.notification.includes('Task with Deadline')
      );

      expect(taskNotification).toBeDefined();
      expect(taskNotification.notification).toMatch(/due date:/i);
      
      if (taskNotification?.id) {
        createdNotificationIds.push(taskNotification.id);
      }
    });
  });

  describe('User Story: Task Collaborator Notification', () => {
    /**
     * User Story: As a user, when I am added/removed as a task collaborator
     * I want to receive a notification
     * so that I know about my collaboration status changes.
     * 
     * Acceptance Criteria:
     * - Notification shows who added/removed the user
     * - Notification includes task title
     * - Different notification types for add vs remove
     */

    test('should create notification when collaborator is added', async () => {
      const taskId = await createTestTask(TEST_USERS.user1, 'Collaboration Task');

      const response = await request(API_URL)
        .post('/api/notifications/task-collaborator')
        .send({
          taskId: taskId,
          collaboratorId: TEST_USERS.user2,
          action: 'add',
          actionBy: TEST_USERS.user1
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');

      const notificationsResponse = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user2}`);

      const collabNotification = notificationsResponse.body.notifications.find(
        n => n.type === 'collaborator_added' && n.notification.includes('Collaboration Task')
      );

      expect(collabNotification).toBeDefined();
      expect(collabNotification.notification).toMatch(/added you as a collaborator/i);
      
      if (collabNotification?.id) {
        createdNotificationIds.push(collabNotification.id);
      }
    });

    test('should create notification when collaborator is removed', async () => {
      const taskId = await createTestTask(TEST_USERS.user1, 'Removal Task');

      const response = await request(API_URL)
        .post('/api/notifications/task-collaborator')
        .send({
          taskId: taskId,
          collaboratorId: TEST_USERS.user3,
          action: 'remove',
          actionBy: TEST_USERS.user1
        });

      expect(response.status).toBe(201);

      const notificationsResponse = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user3}`);

      const collabNotification = notificationsResponse.body.notifications.find(
        n => n.type === 'collaborator_removed' && n.notification.includes('Removal Task')
      );

      expect(collabNotification).toBeDefined();
      expect(collabNotification.notification).toMatch(/removed you as a collaborator/i);
      
      if (collabNotification?.id) {
        createdNotificationIds.push(collabNotification.id);
      }
    });

    test('should reject collaborator notification without required fields', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/task-collaborator')
        .send({ taskId: 'test-task', action: 'add' });

      expect(response.status).toBe(400);
    });
  });

  describe('User Story: Project Ownership Change Notification', () => {
    /**
     * User Story: As a project member, when project ownership changes
     * I want to receive a notification
     * so that I am aware of the leadership change.
     * 
     * Acceptance Criteria:
     * - All project members receive the notification
     * - Notification includes project title and new owner name
     * - Both old and new owner receive notifications
     */

    test('should create ownership change notifications for all members', async () => {
      const projectId = await createTestProject(TEST_USERS.user1);

      // Add collaborator to project
      await request(API_URL)
        .post(`/api/projects/${projectId}/invite`)
        .send({ collaborator_id: TEST_USERS.user2 });

      const response = await request(API_URL)
        .post('/api/notifications/project-ownership-change')
        .send({
          projectId: projectId,
          currentOwnerId: TEST_USERS.user1,
          newOwnerId: TEST_USERS.user2
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('message');

      // Verify old owner received notification
      const oldOwnerNotifs = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user1}`);

      const oldOwnerNotif = oldOwnerNotifs.body.notifications.find(
        n => n.type === 'project_ownership_changed' && n.notification.includes('transferred')
      );

      expect(oldOwnerNotif).toBeDefined();
      if (oldOwnerNotif?.id) createdNotificationIds.push(oldOwnerNotif.id);

      // Verify new owner received notification
      const newOwnerNotifs = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user2}`);

      const newOwnerNotif = newOwnerNotifs.body.notifications.find(
        n => n.type === 'project_ownership_changed' && n.notification.includes('transferred')
      );

      expect(newOwnerNotif).toBeDefined();
      if (newOwnerNotif?.id) createdNotificationIds.push(newOwnerNotif.id);
    });

    test('should reject ownership change notification without required fields', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/project-ownership-change')
        .send({ projectId: 'test-project' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('User Story: Collaboration Invite Notification', () => {
    /**
     * User Story: As a user, when someone invites me to collaborate
     * I want to receive a notification with task details
     * so that I can decide whether to accept.
     * 
     * Acceptance Criteria:
     * - Notification includes task/subtask title
     * - Notification shows inviter name
     * - Notification displays deadline if available
     * - Different messages for tasks vs subtasks
     */

    test('should create task collaboration invite notification', async () => {
      const deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Invited Task',
          inviterName: 'John Doe',
          deadline: deadline.toISOString(),
          receivedBy: TEST_USERS.user2,
          isSubtask: false
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('notification');
      expect(response.body.notification.type).toBe('task notification');
      expect(response.body.notification.notification).toContain('Invited Task');
      expect(response.body.notification.notification).toContain('John Doe');
      expect(response.body.notification.notification).toMatch(/due:/i);
      expect(response.body.notification.notification).toContain('task');
      
      if (response.body.notification?.id) {
        createdNotificationIds.push(response.body.notification.id);
      }
    });

    test('should create subtask collaboration invite notification', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Invited Subtask',
          inviterName: 'Jane Doe',
          deadline: null,
          receivedBy: TEST_USERS.user3,
          isSubtask: true
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.type).toBe('subtask notification');
      expect(response.body.notification.notification).toContain('subtask');
      expect(response.body.notification.notification).toContain('Invited Subtask');
      expect(response.body.notification.notification).toMatch(/no deadline/i);
      
      if (response.body.notification?.id) {
        createdNotificationIds.push(response.body.notification.id);
      }
    });

    test('should handle collaboration invite without deadline', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'No Deadline Task',
          inviterName: 'Test User',
          receivedBy: TEST_USERS.user1,
          isSubtask: false
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.notification).toMatch(/no deadline/i);
      
      if (response.body.notification?.id) {
        createdNotificationIds.push(response.body.notification.id);
      }
    });

    test('should reject invite without taskTitle', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          inviterName: 'Test User',
          receivedBy: TEST_USERS.user1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject invite without inviterName', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test Task',
          receivedBy: TEST_USERS.user1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject invite without receivedBy', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Test Task',
          inviterName: 'Test User'
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should default isSubtask to false when not provided', async () => {
      const response = await request(API_URL)
        .post('/api/notifications/collaboration-invite')
        .send({
          taskTitle: 'Default Type Task',
          inviterName: 'Test User',
          receivedBy: TEST_USERS.user1
        });

      expect(response.status).toBe(201);
      expect(response.body.notification.type).toBe('task notification');
      
      if (response.body.notification?.id) {
        createdNotificationIds.push(response.body.notification.id);
      }
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle special characters in notification messages', async () => {
      const message = 'Test <script>alert("xss")</script> & special chars\'s';

      const response = await createNotification({
        notification: message,
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      expect(response.status).toBe(201);
      const notifications = Array.isArray(response.body.notification) 
        ? response.body.notification 
        : [response.body.notification];
      expect(notifications[0].notification).toContain('special chars');
    });

    test('should handle very long notification messages', async () => {
      const longMessage = 'A'.repeat(500);

      const response = await createNotification({
        notification: longMessage,
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      expect(response.status).toBe(201);
      const notifications = Array.isArray(response.body.notification) 
        ? response.body.notification 
        : [response.body.notification];
      expect(notifications[0].notification).toHaveLength(500);
    });

    test('should handle multiple notifications for same user', async () => {
      const count = 5;
      const createPromises = [];

      for (let i = 0; i < count; i++) {
        createPromises.push(
          createNotification({
            notification: `Bulk notification ${i + 1}`,
            type: 'general notification',
            received_by: TEST_USERS.user3
          })
        );
      }

      const results = await Promise.all(createPromises);
      
      results.forEach(res => {
        expect(res.status).toBe(201);
      });

      const response = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user3}`);

      const bulkNotifs = response.body.notifications.filter(
        n => n.notification.includes('Bulk notification')
      );

      expect(bulkNotifs.length).toBeGreaterThanOrEqual(count);
    });

    test('should handle rapid notification creation', async () => {
      const rapidPromises = Array(10).fill(null).map((_, i) =>
        createNotification({
          notification: `Rapid ${i}`,
          type: 'general notification',
          received_by: TEST_USERS.user1
        })
      );

      const results = await Promise.all(rapidPromises);
      
      results.forEach(res => {
        expect(res.status).toBe(201);
      });
    });

    test('should handle invalid notification ID format', async () => {
      const response = await request(API_URL)
        .put('/api/notifications/invalid-id')
        .send({ read_status: true });

      // API may return 400-level or 500-level error for invalid ID format
      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    test('should handle invalid user ID in retrieval', async () => {
      const response = await request(API_URL)
        .get('/api/notifications/not-a-uuid');

      // API may return 500 for invalid UUID or 200 with empty array
      expect([200, 500]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body.notifications).toEqual([]);
      }
    });
  });

  describe('Performance Tests', () => {
    test('should retrieve notifications efficiently', async () => {
      const startTime = Date.now();
      
      await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user1}`);
      
      const responseTime = Date.now() - startTime;

      expect(responseTime).toBeLessThan(3000); // Should respond within 3 seconds
    });

    test('should handle concurrent notification updates', async () => {
      // Create notification
      const createResponse = await createNotification({
        notification: 'Concurrent update test',
        type: 'general notification',
        received_by: TEST_USERS.user1
      });

      const notifications = Array.isArray(createResponse.body.notification) 
        ? createResponse.body.notification 
        : [createResponse.body.notification];
      const notificationId = notifications[0].id;

      // Perform concurrent updates
      const updatePromises = [
        request(API_URL).put(`/api/notifications/${notificationId}`).send({ read_status: true }),
        request(API_URL).put(`/api/notifications/${notificationId}`).send({ read_status: false }),
        request(API_URL).put(`/api/notifications/${notificationId}`).send({ read_status: true })
      ];

      const results = await Promise.all(updatePromises);
      
      // All should succeed
      results.forEach(res => {
        expect(res.status).toBe(201);
      });

      // Final state should be one of the updates
      const finalResponse = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user1}`);

      const updatedNotif = finalResponse.body.notifications.find(n => n.id === notificationId);
      expect(updatedNotif).toBeDefined();
      expect(typeof updatedNotif.read_status).toBe('boolean');
    });
  });
});

// Cleanup created resources
afterAll(async () => {
  // Delete notifications
  for (const notificationId of createdNotificationIds) {
    await request(API_URL)
      .delete(`/api/notifications/${notificationId}`)
      .catch(() => {}); // Ignore errors
  }

  // Delete tasks
  for (const taskId of createdTaskIds) {
    await request(API_URL)
      .delete(`/api/tasks/${taskId}`)
      .send({ userId: TEST_USERS.user1 })
      .catch(() => {});
  }

  // Delete projects
  for (const projectId of createdProjectIds) {
    await request(API_URL)
      .delete(`/api/projects/${projectId}`)
      .catch(() => {});
  }
});
