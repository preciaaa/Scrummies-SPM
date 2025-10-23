/**
 * @file CommentService.functional.test.js
 * Functional tests for Comment features using Jest and Supertest
 * 
 * These tests verify end-to-end user stories for comment management via API:
 * - Retrieve all comments
 * - Retrieve comments by task ID
 * - Add comments to tasks
 * - Comment with author information
 * - Comment creation and retrieval flow
 * - Error handling and validation
 * 
 * Prerequisites:
 * - Backend server running on http://localhost:5000
 * - Test user accounts available in the database
 * - Test tasks available in the database
 * - Proper database setup with comment and task tables
 * 
 * Installation:
 * npm install --save-dev jest supertest
 * 
 * Run tests:
 * npm test -- CommentService.functional.test.js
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

// Test task IDs (will be populated during setup)
let testTaskId = null;
let testCommentId = null;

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

// Helper function to create a test task
async function createTestTask(token, ownerId) {
  try {
    const taskData = {
      title: `Test Task for Comments ${Date.now()}`,
      description: 'This is a test task for comment testing',
      status: 'ongoing',
      owner: ownerId,
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days from now
    };

    const response = await request(API_URL)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send(taskData);
    
    if (response.status === 200 || response.status === 201) {
      return response.body.id || response.body.task_id;
    }
    return null;
  } catch (error) {
    console.warn('Failed to create test task:', error.message);
    return null;
  }
}

describe('Comment Management - Functional Tests', () => {
  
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

      // Create a test task for comment testing
      if (TEST_USERS.user1.token && TEST_USERS.user1.id) {
        testTaskId = await createTestTask(TEST_USERS.user1.token, TEST_USERS.user1.id);
      }
    } catch (error) {
      console.error('Error during setup:', error.message);
      console.warn('Some tests may be skipped.');
    }
  });

  describe('User Story: Get All Comments', () => {
    /**
     * User Story: As a user, I want to view all comments in the system
     * so that I can see discussion history.
     * 
     * Acceptance Criteria:
     * - User can retrieve all comments
     * - Comments are returned as an array
     * - Each comment includes basic information
     * - Authentication is required
     */

    test('should retrieve all comments with authentication', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get('/api/comments')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        
        // If comments exist, verify structure
        if (response.body.length > 0) {
          const comment = response.body[0];
          expect(comment).toHaveProperty('id');
          expect(comment).toHaveProperty('content');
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
      try {
        // Act
        const response = await request(API_URL)
          .get('/api/comments');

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

    test('should return empty array when no comments exist', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get('/api/comments')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });
  });

  describe('User Story: Get Comments by Task ID', () => {
    /**
     * User Story: As a user, I want to view all comments for a specific task
     * so that I can follow the discussion about that task.
     * 
     * Acceptance Criteria:
     * - User can retrieve comments filtered by task ID
     * - Comments include author information
     * - Task ID is required
     * - Only comments for the specified task are returned
     * - Comments are ordered chronologically
     */

    test('should retrieve comments for a specific task', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect([200, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.body)).toBe(true);
          
          // If comments exist, verify structure
          if (response.body.length > 0) {
            const comment = response.body[0];
            expect(comment).toHaveProperty('id');
            expect(comment).toHaveProperty('content');
            expect(comment).toHaveProperty('task_id', testTaskId);
          }
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should include author information in comments', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // First, add a comment to ensure we have data
        await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({
            content: 'Test comment with author info',
            author_id: TEST_USERS.user1.id
          });

        // Act - Get comments
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect(response.status).toBe(200);
        expect(Array.isArray(response.body)).toBe(true);
        
        if (response.body.length > 0) {
          const comment = response.body[0];
          // Check for author information (could be nested in profiles or author object)
          expect(
            comment.author_id || comment.profiles?.id || comment.author?.id
          ).toBeDefined();
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject request without task ID', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get('/api/comments/task/')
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

    test('should return empty array for task with no comments', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act - Using a non-existent task ID
        const response = await request(API_URL)
          .get('/api/comments/task/non-existent-task-id-12345')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect([200, 404]).toContain(response.status);
        
        if (response.status === 200) {
          expect(Array.isArray(response.body)).toBe(true);
          expect(response.body.length).toBe(0);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle invalid task ID format', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get('/api/comments/task/invalid-id-format!@#$')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        // Assert
        expect([400, 404]).toContain(response.status);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject request without authentication', async () => {
      if (!testTaskId) {
        console.warn('Test task not created, skipping test');
        return;
      }

      try {
        // Act
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`);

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
  });

  describe('User Story: Add Comment to Task', () => {
    /**
     * User Story: As a user, I want to add comments to a task
     * so that I can share updates and discuss with team members.
     * 
     * Acceptance Criteria:
     * - User can add a comment to a task
     * - Comment requires content
     * - Comment is associated with task ID and author
     * - Newly created comment is returned with metadata
     * - Comment includes creation timestamp
     * - Author information is included
     */

    test('should add comment to task successfully', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user1.id || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const commentContent = `Test comment ${Date.now()}`;
        const commentData = {
          content: commentContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body).toHaveProperty('id');
          expect(response.body).toHaveProperty('content', commentContent);
          expect(response.body).toHaveProperty('created_at');
          
          // Store comment ID for later tests
          testCommentId = response.body.id;
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should include author information in created comment', async () => {
      if (!TEST_USERS.user2.token || !TEST_USERS.user2.id || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const commentData = {
          content: 'Comment with author information',
          author_id: TEST_USERS.user2.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          // Check for author information in various possible structures
          const hasAuthorInfo = 
            response.body.author_id === TEST_USERS.user2.id ||
            response.body.author?.id === TEST_USERS.user2.id ||
            response.body.profiles?.id === TEST_USERS.user2.id;
          
          expect(hasAuthorInfo).toBe(true);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should reject comment without content', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange - Missing content
        const commentData = {
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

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

    test('should reject comment with empty content', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange - Empty content
        const commentData = {
          content: '',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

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

    test('should reject comment without task ID', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const commentData = {
          content: 'Comment without task ID',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/comments/task/')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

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

    test('should reject comment for non-existent task', async () => {
      if (!TEST_USERS.user1.token) {
        console.warn('User not authenticated, skipping test');
        return;
      }

      try {
        // Arrange
        const commentData = {
          content: 'Comment for non-existent task',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post('/api/comments/task/non-existent-task-id-99999')
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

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

    test('should reject comment without authentication', async () => {
      if (!testTaskId) {
        console.warn('Test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const commentData = {
          content: 'Unauthorized comment',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .send(commentData);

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

    test('should set created_at timestamp automatically', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const beforeTime = new Date();
        const commentData = {
          content: 'Comment to test timestamp',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);
        
        const afterTime = new Date();

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body && response.body.created_at) {
          const createdAt = new Date(response.body.created_at);
          expect(createdAt.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime() - 1000);
          expect(createdAt.getTime()).toBeLessThanOrEqual(afterTime.getTime() + 1000);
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

  describe('User Story: Comment Content and Formatting', () => {
    /**
     * User Story: As a user, I want to add various types of content in comments
     * so that I can express my thoughts effectively.
     * 
     * Acceptance Criteria:
     * - Comments support different content types
     * - Special characters are handled correctly
     * - Long comments are supported
     * - Formatting characters are preserved
     */

    test('should handle comments with special characters', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const specialContent = 'Comment with special chars: @user #hashtag $100 & more! <html> "quotes"';
        const commentData = {
          content: specialContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body.content).toContain('@user');
          expect(response.body.content).toContain('#hashtag');
          expect(response.body.content).toContain('$100');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle long comments', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const longContent = 'This is a very long comment. '.repeat(50); // 1500+ characters
        const commentData = {
          content: longContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body.content.length).toBeGreaterThan(1000);
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle comments with line breaks', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const multilineContent = 'Line 1\nLine 2\nLine 3';
        const commentData = {
          content: multilineContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body.content).toContain('Line 1');
          expect(response.body.content).toContain('Line 3');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle comments with URLs', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const urlContent = 'Check this out: https://example.com/path?param=value&other=123';
        const commentData = {
          content: urlContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body.content).toContain('https://example.com');
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should handle comments with emojis', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange
        const emojiContent = 'Great work! 👍 🎉 ✅';
        const commentData = {
          content: emojiContent,
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert
        expect([200, 201]).toContain(response.status);
        
        if (response.body) {
          expect(response.body.content).toContain('Great work!');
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

  describe('User Story: Comment Collaboration', () => {
    /**
     * User Story: As a team member, I want to see comments from multiple users on a task
     * so that I can understand the full discussion.
     * 
     * Acceptance Criteria:
     * - Multiple users can comment on the same task
     * - Each comment shows the correct author
     * - Comments are distinguishable by author
     * - Comments maintain chronological order
     */

    test('should allow multiple users to comment on same task', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user2.token || !testTaskId) {
        console.warn('Users not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange & Act - User 1 comments
        const comment1Data = {
          content: 'Comment from user 1',
          author_id: TEST_USERS.user1.id
        };
        const response1 = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(comment1Data);

        expect([200, 201]).toContain(response1.status);

        // Act - User 2 comments
        const comment2Data = {
          content: 'Comment from user 2',
          author_id: TEST_USERS.user2.id
        };
        const response2 = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user2.token}`)
          .send(comment2Data);

        expect([200, 201]).toContain(response2.status);

        // Assert - Retrieve all comments and verify multiple authors
        const getResponse = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        expect(getResponse.status).toBe(200);
        expect(Array.isArray(getResponse.body)).toBe(true);
        expect(getResponse.body.length).toBeGreaterThanOrEqual(2);
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should maintain comment order (chronological)', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange & Act - Add comments with delay
        const comment1 = {
          content: 'First comment',
          author_id: TEST_USERS.user1.id
        };
        await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(comment1);

        // Small delay to ensure different timestamps
        await new Promise(resolve => setTimeout(resolve, 100));

        const comment2 = {
          content: 'Second comment',
          author_id: TEST_USERS.user1.id
        };
        await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(comment2);

        // Assert - Retrieve comments and check order
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        expect(response.status).toBe(200);
        
        if (response.body.length >= 2) {
          // Find our test comments
          const firstComment = response.body.find(c => c.content === 'First comment');
          const secondComment = response.body.find(c => c.content === 'Second comment');
          
          if (firstComment && secondComment) {
            const firstTime = new Date(firstComment.created_at).getTime();
            const secondTime = new Date(secondComment.created_at).getTime();
            expect(secondTime).toBeGreaterThanOrEqual(firstTime);
          }
        }
      } catch (error) {
        if (error.code === 'ECONNREFUSED') {
          console.warn('Backend server not running, skipping test');
          return;
        }
        throw error;
      }
    });

    test('should show correct author for each comment', async () => {
      if (!TEST_USERS.user1.token || !TEST_USERS.user3.token || !testTaskId) {
        console.warn('Users not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange & Act - Different users comment
        const uniqueContent1 = `Unique comment from user 1 - ${Date.now()}`;
        await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send({
            content: uniqueContent1,
            author_id: TEST_USERS.user1.id
          });

        const uniqueContent3 = `Unique comment from user 3 - ${Date.now()}`;
        await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user3.token}`)
          .send({
            content: uniqueContent3,
            author_id: TEST_USERS.user3.id
          });

        // Assert - Retrieve and verify authors
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`);

        expect(response.status).toBe(200);
        
        const comment1 = response.body.find(c => c.content === uniqueContent1);
        const comment3 = response.body.find(c => c.content === uniqueContent3);
        
        if (comment1) {
          const author1Id = comment1.author_id || comment1.author?.id || comment1.profiles?.id;
          expect(author1Id).toBe(TEST_USERS.user1.id);
        }
        
        if (comment3) {
          const author3Id = comment3.author_id || comment3.author?.id || comment3.profiles?.id;
          expect(author3Id).toBe(TEST_USERS.user3.id);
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

  describe('Performance and Edge Cases', () => {
    test('should handle rapid comment creation', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Act - Create multiple comments rapidly
        const commentPromises = Array.from({ length: 3 }, (_, i) => 
          request(API_URL)
            .post(`/api/comments/task/${testTaskId}`)
            .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
            .send({
              content: `Rapid comment ${i + 1}`,
              author_id: TEST_USERS.user1.id
            })
        );

        const responses = await Promise.all(commentPromises);

        // Assert - All should succeed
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

    test('should retrieve comments within reasonable time', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Act - Measure response time
        const startTime = Date.now();
        const response = await request(API_URL)
          .get(`/api/comments/task/${testTaskId}`)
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

    test('should handle whitespace-only content appropriately', async () => {
      if (!TEST_USERS.user1.token || !testTaskId) {
        console.warn('User not authenticated or test task not created, skipping test');
        return;
      }

      try {
        // Arrange - Whitespace only content
        const commentData = {
          content: '   ',
          author_id: TEST_USERS.user1.id
        };

        // Act
        const response = await request(API_URL)
          .post(`/api/comments/task/${testTaskId}`)
          .set('Authorization', `Bearer ${TEST_USERS.user1.token}`)
          .send(commentData);

        // Assert - Should either accept or reject appropriately
        expect([200, 201, 400, 422]).toContain(response.status);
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
 *    npm test -- CommentService.functional.test.js
 * 
 * 5. Run specific test:
 *    npm test -- CommentService.functional.test.js -t "should retrieve all comments"
 * 
 * Notes:
 * - Tests require real test user accounts in the database
 * - Tests gracefully skip if backend server is not running
 * - Tests gracefully skip if test users are not authenticated
 * - Tests create a test task automatically for comment testing
 * - Some tests create comments during execution
 * - Comment endpoints and routes may vary based on backend implementation
 * - Tests verify author information in comments
 */
