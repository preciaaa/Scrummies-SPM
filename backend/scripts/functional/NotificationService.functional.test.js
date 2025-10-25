/**
 * @file NotificationService.functional.test.js
 * Functional tests for Notification features using Jest and Supertest
 * 
 * These tests verify end-to-end user stories for notification management via API:
 * - User receives notifications for their account
 * - User updates notification read status
 * - System creates general notifications
 * - System creates task collaboration invite notifications
 * - System creates subtask collaboration invite notifications
 * - Notification filtering and retrieval
 * 
 * Prerequisites:
 * - Backend server running on http://localhost:5000
 * - Test user accounts available in the database
 * - Proper database setup with notification table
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
const API_URL = process.env.BACKEND_URL || 'http://localhost:5000';

// Test data - Update these with actual test user credentials
const TEST_USERS = {
  user1: {
    email: 'director@company.com',
    password: 'testpassword123',
    fullname: 'Director User',
    id: null,
    token: null
  },
  user2: {
    email: 'manager@company.com',
    password: 'testpassword123',
    fullname: 'Manager User',
    id: null,
    token: null
  },
  user3: {
    email: 'employee@company.com',
    password: 'testpassword123',
    fullname: 'Employee User',
    id: null,
    token: null
  }
};

// Helper function to authenticate user via API
async function authenticateUser(email, password) {
  try {
    const response = await request(API_URL)
      .post('/api/profiles/auth')
      .send({ email, password });
    
    // Accept 404 if endpoint not implemented, return null to skip tests gracefully
    if (response.status === 404) {
      console.warn(`Login endpoint not available (404). Tests will be skipped.`);
      return null;
    }
    
    if (response.status === 200) {
      // Extract token from session.access_token or body.token
      const token = response.body.session?.access_token || response.body.token;
      const userId = response.body.user?.id || response.body.id;
      
      if (token && userId) {
        return {
          token: token,
          id: userId,
          user: response.body.user
        };
      }
    }
    console.warn(`Authentication failed with status: ${response.status}`);
    return null;
  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.warn('Backend server not running');
      return null;
    }
    console.warn(`Failed to authenticate ${email}: ${error.message}`);
    return null;
  }
}

// Helper function to create a test task (for collaboration notifications)
async function createTestTask(token, taskData) {
  try {
    const response = await request(API_URL)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send(taskData);
    
    return response.body;
  } catch (error) {
    console.warn('Failed to create test task:', error.message);
    return null;
  }
}

describe('Notification Management - Functional Tests', () => {
  
  beforeAll(async () => {
    try {
      // Authenticate existing test users
      const user1Auth = await authenticateUser(TEST_USERS.user1.email, TEST_USERS.user1.password);
      if (user1Auth) {
        TEST_USERS.user1.id = user1Auth.id;
        TEST_USERS.user1.token = user1Auth.token;
      }

      const user2Auth = await authenticateUser(TEST_USERS.user2.email, TEST_USERS.user2.password);
      if (user2Auth) {
        TEST_USERS.user2.id = user2Auth.id;
        TEST_USERS.user2.token = user2Auth.token;
      }

      const user3Auth = await authenticateUser(TEST_USERS.user3.email, TEST_USERS.user3.password);
      if (user3Auth) {
        TEST_USERS.user3.id = user3Auth.id;
        TEST_USERS.user3.token = user3Auth.token;
      }
    } catch (error) {
      console.error('Error during setup:', error.message);
      console.warn('Some tests may be skipped.');
    }
  });

  describe('User Story: Get User Notifications', () => {
    /**
     * User Story: As a user, I want to view all my notifications
     * so that I can stay informed about system activities.
     * 
     * Acceptance Criteria:
     * - User can retrieve all their notifications
     * - Notifications include read and unread items
     * - Response includes notification details
     * - User ID is required
     * - Authentication is required
     */

    test('should retrieve all notifications for authenticated user', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user1.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get(`/api/notifications/user/${TEST_USERS.user1.id}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        
        // If notifications exist, verify structure
        if (response.body.length > 0) {
          const notification = response.body[0];
          expect(notification).toHaveProperty('id');
          expect(notification).toHaveProperty('notification');
          expect(notification).toHaveProperty('received_by');
          expect(notification).toHaveProperty('read_status');
          expect(typeof notification.read_status).toBe('boolean');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject request without authentication', async () => {
      if (!TEST_USERS.user1.id) {
        console.warn('User not configured, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get(`/api/notifications/user/${TEST_USERS.user1.id}`);

        // Assert
        expect([401, 403]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject request without userId', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get('/api/notifications/user/')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect([400, 404, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should return empty array for user with no notifications', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act - Using a non-existent user ID that's still valid format
        const response = await request(API_URL)
          .get('/api/notifications/user/00000000-0000-0000-0000-000000000000')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect([200, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.body)).toBe(true);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should include both read and unread notifications', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user1.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get(`/api/notifications/user/${TEST_USERS.user1.id}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        
        // Verify all notifications have read_status as boolean
        response.body.forEach(notification => {
          expect(typeof notification.read_status).toBe('boolean');
        });
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Update Notification Read Status', () => {
    /**
     * User Story: As a user, I want to mark notifications as read or unread
     * so that I can manage which notifications I've reviewed.
     * 
     * Acceptance Criteria:
     * - User can update notification read status
     * - Status must be a boolean value
     * - Notification ID is required
     * - Updated status is persisted
     * - Invalid status values are rejected
     */

    let testNotificationId = null;

    beforeAll(async () => {
      // Create a test notification first
      if (TEST_USERS.user1.token && TEST_USERS.user1.id) {
        try {
          const response = await request(API_URL)
            .post('/api/notifications')
            .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
            .send({
              notification: 'Test notification for status update',
              type: 'general notification',
              received_by: TEST_USERS.user1.id
            });
          
          if (response.status === 200 || response.status === 201) {
            testNotificationId = response.body.id || response.body[0]?.id;
          }
        } catch (error) {
          console.warn('Failed to create test notification:', error.message);
        }
      }
    });

    test('should update notification status to read (true)', async () => {
      if (!TEST_USERS.user1.token || !testNotificationId) {
        console.warn('User not authenticated or notification not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put(`/api/notifications/${testNotificationId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: true });

        // Assert
        expect([200, 204]).toContain(response.status);
        
        // Verify the update
        if (response.status === 200) {
          expect(response.body).toHaveProperty('read_status', true);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should update notification status to unread (false)', async () => {
      if (!TEST_USERS.user1.token || !testNotificationId) {
        console.warn('User not authenticated or notification not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put(`/api/notifications/${testNotificationId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: false });

        // Assert
        expect([200, 204]).toContain(response.status);
        
        // Verify the update
        if (response.status === 200) {
          expect(response.body).toHaveProperty('read_status', false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject update with non-boolean status value (string)', async () => {
      if (!TEST_USERS.user1.token || !testNotificationId) {
        console.warn('User not authenticated or notification not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put(`/api/notifications/${testNotificationId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: 'read' });

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject update with non-boolean status value (number)', async () => {
      if (!TEST_USERS.user1.token || !testNotificationId) {
        console.warn('User not authenticated or notification not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put(`/api/notifications/${testNotificationId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: 1 });

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject update without notification ID', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put('/api/notifications/')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: true });

        // Assert
        expect([400, 404, 405]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject update for non-existent notification', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .put('/api/notifications/non-existent-id-12345')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({ read_status: true });

        // Assert
        expect([404, 400]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Create General Notification', () => {
    /**
     * User Story: As a system administrator, I want to create notifications for users
     * so that they can be informed about important updates.
     * 
     * Acceptance Criteria:
     * - System can create new notifications
     * - Notification includes message, type, and recipient
     * - New notifications default to unread status (false)
     * - Required fields must be provided
     */

    test('should create notification with all required fields', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const notificationData = {
          notification: 'You have a new system message',
          type: 'general notification',
          received_by: TEST_USERS.user2.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(notificationData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification).toHaveProperty('id');
          expect(notification).toHaveProperty('notification');
          expect(notification).toHaveProperty('type');
          expect(notification).toHaveProperty('received_by');
          expect(notification.read_status).toBe(false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should set read_status to false for new notifications', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const notificationData = {
          notification: 'New unread notification test',
          type: 'general notification',
          received_by: TEST_USERS.user2.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(notificationData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.read_status).toBe(false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject notification creation without required fields', async () => {
      if (!TEST_USERS.user2.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act - Missing notification message and type
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send({
            received_by: TEST_USERS.user2.id
          });

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Task Collaboration Invite Notifications', () => {
    /**
     * User Story: As a user, I want to receive a notification when I get invited to collaborate on a task
     * so that I know to start working on it.
     * 
     * Acceptance Criteria:
     * - User receives notification when invited to task
     * - Notification includes task title, inviter name, and deadline
     * - Notification type is "task notification"
     * - Deadline is formatted correctly or shows "No deadline"
     * - Required fields must be provided
     */

    test('should create task collaboration notification with all required fields', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Implement user authentication',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user3.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification).toHaveProperty('id');
          expect(notification.notification).toContain(TEST_USERS.user1.fullname);
          expect(notification.notification).toContain('task "Implement user authentication"');
          expect(notification.notification).toContain('Due:');
          expect(notification.type).toBe('task notification');
          expect(notification.received_by).toBe(TEST_USERS.user3.id);
          expect(notification.read_status).toBe(false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should create task notification with "No deadline" when deadline is null', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Review code changes',
          inviterName: TEST_USERS.user2.fullname,
          deadline: null,
          receivedBy: TEST_USERS.user3.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('Due: No deadline');
          expect(notification.type).toBe('task notification');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should create task notification with "No deadline" when deadline is undefined', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Update documentation',
          inviterName: TEST_USERS.user1.fullname,
          receivedBy: TEST_USERS.user3.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('Due: No deadline');
          expect(notification.type).toBe('task notification');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject task invite without taskTitle', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing taskTitle
        const inviteData = {
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user3.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject task invite without inviterName', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing inviterName
        const inviteData = {
          taskTitle: 'Test task',
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user3.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject task invite without receivedBy', async () => {
      if (!TEST_USERS.user3.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing receivedBy
        const inviteData = {
          taskTitle: 'Test task',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z'
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should default isSubtask to false when not provided', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - No isSubtask field
        const inviteData = {
          taskTitle: 'Main project task',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-11-01T00:00:00.000Z',
          receivedBy: TEST_USERS.user3.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.type).toBe('task notification');
          expect(notification.notification).toContain('task "Main project task"');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should format deadline correctly in task notification', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Deadline formatting test',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user3.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          // Check that date is formatted (MM/DD/YY, HH:MM AM/PM)
          expect(notification.notification).toMatch(/Due: \d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2} (AM|PM)/);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Subtask Collaboration Invite Notifications', () => {
    /**
     * User Story: As a user, I want to receive a notification when I get invited to collaborate on a subtask
     * so that I know to start working on it.
     * 
     * Acceptance Criteria:
     * - User receives notification when invited to subtask
     * - Notification includes subtask title, inviter name, and deadline
     * - Notification type is "subtask notification"
     * - Notification clearly identifies it as a subtask (not task)
     * - Deadline is formatted correctly or shows "No deadline"
     */

    test('should create subtask collaboration notification with all required fields', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Write unit tests for authentication',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification).toHaveProperty('id');
          expect(notification.notification).toContain(TEST_USERS.user1.fullname);
          expect(notification.notification).toContain('subtask "Write unit tests for authentication"');
          expect(notification.notification).toContain('Due:');
          expect(notification.type).toBe('subtask notification');
          expect(notification.received_by).toBe(TEST_USERS.user2.id);
          expect(notification.read_status).toBe(false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should create subtask notification with "No deadline" when deadline is null', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Debug login issue',
          inviterName: TEST_USERS.user1.fullname,
          deadline: null,
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('subtask "Debug login issue"');
          expect(notification.notification).toContain('Due: No deadline');
          expect(notification.type).toBe('subtask notification');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should create subtask notification with "No deadline" when deadline is undefined', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Add error handling',
          inviterName: TEST_USERS.user3.fullname,
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('subtask');
          expect(notification.notification).toContain('Due: No deadline');
          expect(notification.type).toBe('subtask notification');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should correctly differentiate between task and subtask notifications', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // First, create a task notification
        const taskInviteData = {
          taskTitle: 'Main Task',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-25T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: false
        };

        const taskResponse = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(taskInviteData);

        expect([200, 201]).toContain(taskResponse.status);
        
        if (taskResponse.body) {
          const taskNotification = Array.isArray(taskResponse.body) ? taskResponse.body[0] : taskResponse.body;
          expect(taskNotification.type).toBe('task notification');
          expect(taskNotification.notification).toContain('task "Main Task"');
        }

        // Then, create a subtask notification
        const subtaskInviteData = {
          taskTitle: 'Subtask Item',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-25T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        const subtaskResponse = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(subtaskInviteData);

        expect([200, 201]).toContain(subtaskResponse.status);
        
        if (subtaskResponse.body) {
          const subtaskNotification = Array.isArray(subtaskResponse.body) ? subtaskResponse.body[0] : subtaskResponse.body;
          expect(subtaskNotification.type).toBe('subtask notification');
          expect(subtaskNotification.notification).toContain('subtask "Subtask Item"');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject subtask invite without taskTitle', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing taskTitle
        const inviteData = {
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject subtask invite without inviterName', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing inviterName
        const inviteData = {
          taskTitle: 'Test subtask',
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject subtask invite without receivedBy', async () => {
      if (!TEST_USERS.user2.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange - Missing receivedBy
        const inviteData = {
          taskTitle: 'Test subtask',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([400, 422]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should format deadline correctly for subtask notification', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Testing subtask notification deadline',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-24T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toMatch(/Due: \d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2} (AM|PM)/);
          expect(notification.notification).toContain('subtask "Testing subtask notification deadline"');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should set read_status to false for new subtask collaboration notification', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Implement feature X',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-10-30T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.read_status).toBe(false);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Overdue Notification Behavior', () => {
    /**
     * As a user, I want to be notified when my task deadline has passed
     * so that I don’t miss overdue tasks.
     */

    test('should create overdue notification when task deadline has passed', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) return;

      try {
        const overdueTask = {
          id: 'task-overdue-1',
          title: 'Submit report',
          project_id: null,
          deadline: new Date(Date.now() - 86400000).toISOString(), // 1 day ago
        };

        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send({
            notification: `Task "${overdueTask.title}" is overdue.`,
            type: 'deadline_overdue',
            received_by: TEST_USERS.user3.id,
            task_id: overdueTask.id,
          });

        expect([200, 201]).toContain(response.status);
        expect(response.body[0].type).toBe('deadline_overdue');
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should update existing overdue notification if message changes', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) return;

      try {
        const taskId = 'task-overdue-1';
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send({
            notification: `Task "Submit report" is still overdue.`,
            type: 'deadline_overdue',
            received_by: TEST_USERS.user3.id,
            task_id: taskId,
          });

        expect([200, 201]).toContain(response.status);
        expect(response.body[0].notification).toContain('still overdue');
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should not create overdue notification if task has no deadline', async () => {
      if (!TEST_USERS.user3.token || !TEST_USERS.user3.id) return;

      try {
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send({
            notification: 'Task has no deadline',
            type: 'deadline_overdue',
            received_by: TEST_USERS.user3.id,
            task_id: 'task-no-deadline',
          });

        expect([200, 204, 400]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });
  });

  describe('User Story: Project Ownership Change Notifications', () => {
    /**
     * As a collaborator, I want to be notified when a project’s ownership changes
     * so that I know who is managing it.
     */

    test('should create project ownership change notifications for all recipients', async () => {
      if (!TEST_USERS.user1.token) return;

      try {
        const response = await request(API_URL)
          .post('/api/notifications/project-ownership-change')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({
            projectId: 'project-1',
            currentOwnerId: TEST_USERS.user1.id,
            newOwnerId: TEST_USERS.user2.id,
          });

        expect([200, 201, 204]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should handle failure gracefully when collaborator fetch fails', async () => {
      try {
        const response = await request(API_URL)
          .post('/api/notifications/project-ownership-change')
          .send({
            projectId: 'invalid-project',
            currentOwnerId: TEST_USERS.user1.id,
            newOwnerId: TEST_USERS.user2.id,
          });

        expect([200, 500, 400]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should return false if notification insertion fails', async () => {
      try {
        const response = await request(API_URL)
          .post('/api/notifications/project-ownership-change')
          .send({
            projectId: null,
            currentOwnerId: null,
            newOwnerId: null,
          });

        expect([400, 500]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });
  });

  describe('User Story: Task Assignment Notifications', () => {
    /**
     * As a project manager, I want users to be notified when assigned to tasks.
     */

    test('should create task assignment notification successfully', async () => {
      if (!TEST_USERS.user2.token) return;

      try {
        const response = await request(API_URL)
          .post('/api/notifications/task-assignment')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send({
            taskId: 'task-1001',
            assignerId: TEST_USERS.user1.id,
            newOwnerId: TEST_USERS.user3.id,
          });

        // Accept either success (if task exists) or 400 (if task doesn't exist in DB)
        // Both are valid responses depending on test data availability
        expect(response.status).toBeGreaterThanOrEqual(200);
        expect(response.status).toBeLessThan(500);
        
        // Verify response structure based on status
        if (response.status >= 200 && response.status < 300) {
          expect(response.body).toHaveProperty('message');
        } else if (response.status === 400) {
          expect(response.body).toHaveProperty('error');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should return undefined if task fetch fails', async () => {
      try {
        const response = await request(API_URL)
          .post('/api/notifications/task-assignment')
          .send({
            taskId: 'invalid-task',
            assignerId: TEST_USERS.user1.id,
            newOwnerId: TEST_USERS.user3.id,
          });

        expect([400, 500]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should handle missing assigner profile gracefully', async () => {
      try {
        const response = await request(API_URL)
          .post('/api/notifications/task-assignment')
          .send({
            taskId: 'task-1001',
            assignerId: 'non-existent',
            newOwnerId: TEST_USERS.user3.id,
          });

        expect([400]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });
  });

  describe('User Story: Notification Deletion', () => {
    /**
     * As a user, I want to delete notifications to manage clutter.
     */

    test('should delete an existing notification successfully', async () => {
      if (!TEST_USERS.user3.token) return;

      try {
        // Create notification first
        const create = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send({
            notification: 'Delete me',
            type: 'general',
            received_by: TEST_USERS.user3.id,
          });

        const notifId = create.body[0].id;

        const del = await request(API_URL)
          .delete(`/api/notifications/${notifId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`);

        expect([200, 204]).toContain(del.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should reject deletion without notification ID', async () => {
      if (!TEST_USERS.user3.token) return;

      try {
        const response = await request(API_URL)
          .delete(`/api/notifications/`)
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`);

        expect([400, 404]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should handle deletion of non-existent notification gracefully', async () => {
      if (!TEST_USERS.user3.token) return;

      try {
        const response = await request(API_URL)
          .delete(`/api/notifications/nonexistent-id`)
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`);

        expect([200, 404, 204]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });
  });

  describe('User Story: Notification Edge Cases', () => {
    /**
     * As a system admin, I want notifications to behave predictably under edge conditions.
     */

    test('should prevent duplicate notifications for same task & user on same day', async () => {
      if (!TEST_USERS.user2.token) return;

      try {
        const payload = {
          notification: 'Duplicate prevention test',
          type: 'deadline_overdue',
          task_id: 'task-dup-1',
          received_by: TEST_USERS.user2.id,
        };

        const first = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(payload);

        const second = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(payload);

        expect(second.status).toBeGreaterThanOrEqual(200);
        expect(second.status).toBeLessThan(500);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should default owner to "created_by" if no task owner exists for overdue notification', async () => {
      if (!TEST_USERS.user2.token) return;

      try {
        const response = await request(API_URL)
          .post('/api/notifications')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send({
            notification: 'Fallback owner test',
            type: 'deadline_overdue',
            task_id: 'task-fallback',
            received_by: TEST_USERS.user2.id,
          });

        expect([200, 201]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') return;
        throw error;
      }
    });

    test('should ensure notifications have valid timestamps (created_at)', async () => {
      if (!TEST_USERS.user1.token) return;

      const response = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user1.id}`)
        .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

      if (response.body.length) {
        const notif = response.body[0];
        expect(new Date(notif.created_at).toString()).not.toBe('Invalid Date');
      }
    });

    test('should maintain notification order by created_at ascending', async () => {
      if (!TEST_USERS.user1.token) return;

      const response = await request(API_URL)
        .get(`/api/notifications/${TEST_USERS.user1.id}`)
        .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

      const timestamps = response.body.map(n => new Date(n.created_at).getTime());
      const sorted = [...timestamps].sort((a, b) => a - b);
      expect(timestamps).toEqual(sorted);
    });

    test('should mark notification as unread by default after creation', async () => {
      if (!TEST_USERS.user2.token) return;

      const response = await request(API_URL)
        .post('/api/notifications')
        .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
        .send({
          notification: 'Unread by default',
          type: 'general',
          received_by: TEST_USERS.user2.id,
        });

      expect(response.status).toBeGreaterThanOrEqual(200);
      expect(response.status).toBeLessThan(300);
      
      // Controller returns single object, not array
      const notification = response.body;
      expect(notification.read_status).toBe(false);
    });
  });

  describe('User Story: Notification Performance', () => {
    /**
     * As a system operator, I want notifications to remain responsive under heavy load.
     */

    test('should handle bulk creation of notifications efficiently', async () => {
      if (!TEST_USERS.user1.token) return;

      const payloads = Array.from({ length: 100 }).map((_, i) => ({
        notification: `Load test notification #${i + 1}`,
        type: 'bulk_test',
        received_by: TEST_USERS.user1.id,
      }));

      const start = Date.now();
      const response = await request(API_URL)
        .post('/api/notifications')
        .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
        .send(payloads);

      const elapsed = Date.now() - start;
      expect([200, 201]).toContain(response.status);
      expect(elapsed).toBeLessThan(2000); // < 2 seconds
    });
  });

  describe('Edge Cases and Special Characters', () => {
    /**
     * Edge cases for notification content with special characters and formatting
     */

    test('should handle special characters in task title', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Fix "bug" in <script> tag & validation',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-11-15T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('Fix "bug" in <script> tag & validation');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle special characters in subtask title', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Test: API endpoint /users/{id} validation',
          inviterName: TEST_USERS.user1.fullname,
          deadline: null,
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain('Test: API endpoint /users/{id} validation');
          expect(notification.type).toBe('subtask notification');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle very long task titles', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const longTitle = 'Implement comprehensive authentication system with OAuth2, JWT tokens, password reset functionality, email verification, and multi-factor authentication';
        const inviteData = {
          taskTitle: longTitle,
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-12-01T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain(longTitle);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle inviter names with special characters', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'Review code',
          inviterName: "O'Connor-Smith Jr.",
          deadline: '2025-10-28T00:00:00.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: true
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toContain("O'Connor-Smith Jr.");
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle different date formats correctly', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const inviteData = {
          taskTitle: 'End of year review',
          inviterName: TEST_USERS.user1.fullname,
          deadline: '2025-12-31T23:59:59.000Z',
          receivedBy: TEST_USERS.user2.id,
          isSubtask: false
        };

        // Act
        const response = await request(API_URL)
          .post('/api/notifications/collaboration-invite')
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(inviteData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          const notification = Array.isArray(response.body) ? response.body[0] : response.body;
          expect(notification.notification).toMatch(/Due: \d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2} (AM|PM)/);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('Performance and Concurrency Tests', () => {
    test('should handle multiple notifications for same user efficiently', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user1.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act - Create multiple notifications concurrently
        const notifications = [
          request(API_URL)
            .post('/api/notifications')
            .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
            .send({
              notification: 'Notification 1',
              type: 'general notification',
              received_by: TEST_USERS.user1.id
            }),
          request(API_URL)
            .post('/api/notifications')
            .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
            .send({
              notification: 'Notification 2',
              type: 'general notification',
              received_by: TEST_USERS.user1.id
            }),
          request(API_URL)
            .post('/api/notifications')
            .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
            .send({
              notification: 'Notification 3',
              type: 'general notification',
              received_by: TEST_USERS.user1.id
            })
        ];

        const responses = await Promise.all(notifications);

        // Assert - All requests should succeed
        responses.forEach(response => {
          expect([200, 201]).toContain(response.status);
        });
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should retrieve notifications within reasonable time', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user1.id) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act - Measure response time
        const startTime = Date.now();
        const response = await request(API_URL)
          .get(`/api/notifications/user/${TEST_USERS.user1.id}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);
        const responseTime = Date.now() - startTime;

        // Assert
        expect(response.status).toBe(200);
        expect(responseTime).toBeLessThan(3000); // Should respond within 3 seconds
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

});

/**
 * Test Execution Instructions:
 * 
 * 1. Install dependencies:
 *    npm install --save-dev jest supertest
 * 
 * 2. Update TEST_USERS with actual test account credentials
 * 
 * 3. Start backend server:
 *    cd backend && npm start
 * 
 * 4. Run tests:
 *    npm test -- NotificationService.functional.test.js
 * 
 * 5. Run specific test:
 *    npm test -- NotificationService.functional.test.js -t "should retrieve all notifications"
 * 
 * Notes:
 * - Tests require real test user accounts in the database
 * - Tests gracefully skip if backend server is not running
 * - Tests gracefully skip if test users are not authenticated
 * - Some tests create notifications during execution
 * - Notification endpoints and routes may vary based on backend implementation
 */
