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
 * Backend server running at http://localhost:5000
 * Test user accounts exist in the database with IDs used in the tests:
 *  testAuthorId = '0fd92a73-de4d-4abd-b795-29f25510b19d'
 *  user1Id = ‘315195e9-0571-4402-8438-7dfffc7c95ba’
 *  user2Id = '0fd92a73-de4d-4abd-b795-29f25510b19d'
 * Database contains comment and task tables
 * Test data can be safely created and deleted

 * 
 * Installation:
 * npm install --save-dev jest supertest
 * 
 * Run tests:
 * npm test -- CommentService.functional.test.js
 */
import request from 'supertest';

let testTaskId = null;
let testCommentId = null;
let createdTaskIds = [];
let createdCommentIds = [];
const testAuthorId = '6b5cbaf2-c341-4705-ba5a-7348cc18cbf2';
const user1Id = '9cd91dfa-cd92-41a4-bfcd-0b4924201645';
const user2Id = '6b5cbaf2-c341-4705-ba5a-7348cc18cbf2';
const API_URL = 'http://localhost:5000';

import { supabaseClient } from '../../lib/supabaseClient.js';
import CommentService from '../../services/CommentService.js';

const commentService = new CommentService({ supabase: supabaseClient });

async function createComment(taskId, authorId, content) {
  const res = await request(API_URL)
    .post(`/api/comments/${taskId}`)
    .send({ content, author_id: authorId });
  
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`Failed to create comment: ${res.status} ${JSON.stringify(res.body)}`);
  }
  createdCommentIds.push(res.body.comment.id); 
  return res.body.comment;
}

async function createTestTask() {
  const res = await request(API_URL)
    .post('/api/tasks')
    .send({
      title: `Test Task ${Date.now()}`,
      description: 'Task for comment tests',
      status: 'ongoing',
      owner: testAuthorId,    
      createdBy: testAuthorId,  
      deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
    });

  if (res.status === 200 || res.status === 201) {
    console.log('Created test task:', res.body.task?.id);
    const taskId = res.body.task?.id;
    createdTaskIds.push(taskId);
    return taskId;
  }

  throw new Error(`Failed to create test task: ${res.status} ${JSON.stringify(res.body)}`);
}


beforeAll(async () => {
  // Initialize testTaskId before running tests
  testTaskId = await createTestTask();
  console.log(testTaskId);
});

describe('Comment Management - Functional Tests', () => {
  const API_URL = 'http://localhost:5000';


  describe('User Story: Get All Comments', () => {
    /**
     * User Story: As a user, I want to view all comments in the system
     * so that I can see discussion history.
     * 
     * Acceptance Criteria:
     * - User can retrieve all comments
     * - Comments are returned as an array
     * - Each comment includes basic information
     */
    test('should retrieve all comments', async () => {
      const response = await request(API_URL)
        .get('/api/comments')
        .expect(200)

      expect(Array.isArray(response.body)).toBe(true);

      if (response.body.length > 0) {
        const comment = response.body[0];
        expect(comment).toHaveProperty('id');
        expect(comment).toHaveProperty('content');
      }
    });

    test('should return an empty array if no comments exist', async () => {
      // Create a new task that will have no comments
      const resTask = await request(API_URL)
        .post('/api/tasks')
        .send({
          title: `Empty Task ${Date.now()}`,
          description: 'Task with no comments',
          status: 'ongoing',
          owner: testAuthorId,
          createdBy: testAuthorId,
          deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
        })
        .expect(201);

      const emptyTaskId = resTask.body.task.id;

      // Fetch comments for this new task
      const response = await request(API_URL)
        .get(`/api/comments/${emptyTaskId}`)
        .expect(200);

      expect(Array.isArray(response.body.comments)).toBe(true);
      expect(response.body.comments.length).toBe(0);
    });
  });

  describe('Get Comments by Task ID', () => {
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
      const response = await request(API_URL).get(`/api/comments/${testTaskId}`).expect(200);
      const comments = response.body.comments || [];
      expect(Array.isArray(comments)).toBe(true);    
    });

    test('should return empty array for non-existent task', async () => {
      const response = await request(API_URL).get('/api/comments/-1').expect(200);
      const comments = response.body.comments || [];
      expect(Array.isArray(comments)).toBe(true);
      expect(comments.length).toBe(0);
    });

    test('should return empty array for task with no comments', async () => {
      // Create a new task with no comments
      const taskId = await createTestTask();

      const response = await request(API_URL)
        .get(`/api/comments/${taskId}`)
        .expect(200);

      const comments = response.body.comments || [];
      expect(Array.isArray(comments)).toBe(true);
      expect(comments.length).toBe(0);
    });

    test('should handle invalid task ID format', async () => {
      const invalidTaskId = 'invalid-id-123';

      const response = await request(API_URL)
        .get(`/api/comments/${invalidTaskId}`)
        .expect(400); 

        expect(response.body).toHaveProperty('error');
        expect(response.body.error).toMatch(/taskId/i); 
    });
  });

  describe('Add Comment', () => {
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
    test('should add a comment successfully', async () => {
      const comment = await createComment(testTaskId, testAuthorId, 'Test comment content');
      expect(comment).toHaveProperty('id');
      expect(comment.content).toBe('Test comment content');
      testCommentId = comment.id;
    });

    test('should reject comment without content', async () => {
      await request(API_URL)
        .post(`/api/comments/${testTaskId}`)
        .send({ author_id: testAuthorId })
        .expect(400);
    });

    test('should reject comment with empty content', async () => {
      const response = await request(API_URL)
        .post(`/api/comments/${testTaskId}`)
        .send({ content: '', author_id: testAuthorId })
        .expect(400); 

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/cannot be empty/i);
    });

    test('should reject comment without task ID', async () => {
      const response = await request(API_URL)
        .post('/api/comments/') 
        .send({ content: 'Test', author_id: testAuthorId })
        .expect(404); 
    });
    test('should reject comment for non-existent task', async () => {
      const nonExistentTaskId = 999999; 
      const response = await request(API_URL)
        .post(`/api/comments/${nonExistentTaskId}`)
        .send({ content: 'Test comment', author_id: testAuthorId })
        .expect(400); 

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/task.*exist/i); 
    });
  });

  describe('Update Comment', () => {
    test('should update comment content', async () => {
      if (!testCommentId) return;
      const response = await request(API_URL)
        .put(`/api/comments/${testCommentId}`)
        .send({ content: 'Updated content', userId: testAuthorId }) 
        .expect(200);
      expect(response.body.comment.content).toBe('Updated content'); 
    });
  });

  describe('Delete Comment', () => {
    test('should delete a comment', async () => {
      if (!testCommentId) return;
      const response = await request(API_URL)
        .delete(`/api/comments/${testCommentId}`)
        .send({ userId: testAuthorId }) 
        .expect(200);
      expect(response.body).toHaveProperty('message');
    });
  });


  describe('Comment Formatting', () => {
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
    test('should handle special characters', async () => {
      const content = 'Special chars: @user #hashtag $100 & more!';
      const comment = await createComment(testTaskId, testAuthorId, content);
      expect(comment.content).toContain('@user');
      expect(comment.content).toContain('#hashtag');
      expect(comment.content).toContain('$100');
    });

    test('should handle multiline comments', async () => {
      const content = 'Line1\nLine2\nLine3';
      const comment = await createComment(testTaskId, testAuthorId, content);
      expect(comment.content).toContain('Line1');
      expect(comment.content).toContain('Line3');
    });

    test('should handle comments with URLs', async () => {
      const content = 'Visit https://example.com/path';
      const comment = await createComment(testTaskId, testAuthorId, content);
      expect(comment.content).toContain('https://example.com');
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

    test('should store comments from multiple users correctly', async () => {
      const user1Comment = await createComment(testTaskId, user1Id, 'Comment from user 1');
      const user2Comment = await createComment(testTaskId, user2Id, 'Comment from user 2');

      const response = await request(API_URL).get(`/api/comments/${testTaskId}`).expect(200);
      const comments = response.body.comments;

      expect(comments.length).toBeGreaterThanOrEqual(2);

      const c1 = comments.find(c => c.author.id === user1Id && c.content === 'Comment from user 1');
      const c2 = comments.find(c => c.author.id === user2Id && c.content === 'Comment from user 2');

      expect(c1).toBeDefined();
      expect(c2).toBeDefined();

      // Check chronological order
      expect(new Date(c1.created_at) <= new Date(c2.created_at)).toBe(true);
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle rapid comment creation', async () => {
      const commentsToCreate = 10; 
      const contentPrefix = 'Rapid comment';

      const creationPromises = [];
      for (let i = 0; i < commentsToCreate; i++) {
        creationPromises.push(createComment(testTaskId, testAuthorId, `${contentPrefix} ${i + 1}`));
      }

      // Run all creations in parallel
      const createdComments = await Promise.all(creationPromises);

      expect(createdComments.length).toBe(commentsToCreate);

      // Fetch comments and ensure all were saved
      const response = await request(API_URL)
        .get(`/api/comments/${testTaskId}`)
        .expect(200);

      const comments = response.body.comments || [];
      const contents = comments.map(c => c.content);

      for (let i = 0; i < commentsToCreate; i++) {
        expect(contents).toContain(`${contentPrefix} ${i + 1}`);
      }
    });
  });


});

// Clean database at the end of functional test
afterAll(async () => {
  for (const commentId of createdCommentIds) {
    await request(API_URL)
      .delete(`/api/comments/${commentId}`)
      .send({ userId: testAuthorId })
      .catch(() => {}); // ignore errors
  }

  for (const taskId of createdTaskIds) {
    await request(API_URL)
      .delete(`/api/tasks/${taskId}`)
      .send({ userId: testAuthorId })
      .catch(() => {});
  }
});

