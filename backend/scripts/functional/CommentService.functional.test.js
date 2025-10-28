/**
 * CommentService Functional Tests
 * Tests the Comment API endpoints with mocked services
 */

import request from 'supertest';
import { jest } from '@jest/globals';
import express from 'express';

jest.setTimeout(10000);

// Create Express app
const app = express();
app.use(express.json());

// Mock services
const mockCommentService = {
  getAll: jest.fn(),
  getCommentByTaskId: jest.fn(),
  addComment: jest.fn(),
  updateComment: jest.fn(),
  deleteComment: jest.fn(),
  supabase: {
    from: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    single: jest.fn()
  },
  createError: (message, status) => {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }
};

const mockNotificationService = {
  createNotification: jest.fn()
};

// Define routes with mocked controllers inline
app.get('/api/comments', async (req, res) => {
  try {
    const comments = await mockCommentService.getAll();
    res.json(comments);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
});

app.get('/api/comments/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;
    const comments = await mockCommentService.getCommentByTaskId(taskId);
    res.json({ comments });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/comments/:taskId', async (req, res) => {
  try {
    const { content, author_id } = req.body;
    const { taskId } = req.params;

    if (!content || !author_id) {
      throw mockCommentService.createError('Content and author_id are required', 400);
    }

    const comment = await mockCommentService.addComment(taskId, author_id, content);

    // Mock notification creation
    const { data: task } = await mockCommentService.supabase.single();
    if (task) {
      await mockNotificationService.createNotification({});
    }

    res.status(201).json({ comment });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.put('/api/comments/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;
    const { content, userId } = req.body;

    if (!commentId || !userId || !content) {
      throw mockCommentService.createError('Comment ID, User ID, and content are required', 400);
    }

    // Check ownership
    const { data: existingComment, error: commentError } = await mockCommentService.supabase.single();

    if (commentError || !existingComment) {
      throw mockCommentService.createError('Comment not found', 404);
    }

    if (existingComment.author_id !== userId) {
      throw mockCommentService.createError('You are not authorized to edit this comment', 403);
    }

    const updatedComment = await mockCommentService.updateComment(commentId, content);

    res.status(200).json({ comment: updatedComment });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.delete('/api/comments/:commentId', async (req, res) => {
  try {
    const { commentId } = req.params;
    const { userId } = req.body;

    if (!commentId || !userId) {
      throw mockCommentService.createError('Comment ID and User ID are required', 400);
    }

    // Check ownership
    const { data: comment, error: commentError } = await mockCommentService.supabase.single();

    if (commentError || !comment) {
      throw mockCommentService.createError('Comment not found', 404);
    }

    if (comment.author_id !== userId) {
      throw mockCommentService.createError('You are not authorized to delete this comment', 403);
    }

    await mockCommentService.deleteComment(commentId);

    res.status(200).json({ message: 'Comment deleted successfully' });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCommentService.supabase.from.mockReturnThis();
  mockCommentService.supabase.select.mockReturnThis();
  mockCommentService.supabase.eq.mockReturnThis();
});

afterAll(() => {
  jest.clearAllMocks();
});

describe('Comment Management - Functional Tests', () => {

  describe('GET /api/comments - Get All Comments', () => {
    test('should retrieve all comments successfully', async () => {
      const mockComments = [
        { id: 1, content: 'Comment 1', task_id: 1, author_id: 'user-1' },
        { id: 2, content: 'Comment 2', task_id: 1, author_id: 'user-2' }
      ];

      mockCommentService.getAll.mockResolvedValue(mockComments);

      const response = await request(app).get('/api/comments');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(2);
      expect(mockCommentService.getAll).toHaveBeenCalledTimes(1);
    });

    test('should return empty array when no comments exist', async () => {
      mockCommentService.getAll.mockResolvedValue([]);

      const response = await request(app).get('/api/comments');

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(0);
    });

    test('should handle service errors', async () => {
      const error = new Error('Database error');
      error.statusCode = 500;
      mockCommentService.getAll.mockRejectedValue(error);

      const response = await request(app).get('/api/comments');

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('message');
    });
  });

  describe('GET /api/comments/:taskId - Get Comments by Task', () => {
    test('should retrieve comments for a task', async () => {
      const mockComments = [
        { id: 1, content: 'Comment 1', task_id: 100, author_id: 'user-1' }
      ];

      mockCommentService.getCommentByTaskId.mockResolvedValue(mockComments);

      const response = await request(app).get('/api/comments/100');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('comments');
      expect(Array.isArray(response.body.comments)).toBe(true);
      expect(mockCommentService.getCommentByTaskId).toHaveBeenCalledWith('100');
    });

    test('should return empty array for task with no comments', async () => {
      mockCommentService.getCommentByTaskId.mockResolvedValue([]);

      const response = await request(app).get('/api/comments/200');

      expect(response.status).toBe(200);
      expect(response.body.comments).toHaveLength(0);
    });

    test('should handle errors', async () => {
      const error = mockCommentService.createError('Task not found', 404);
      mockCommentService.getCommentByTaskId.mockRejectedValue(error);

      const response = await request(app).get('/api/comments/999');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/comments/:taskId - Add Comment', () => {
    test('should add comment successfully', async () => {
      const newComment = {
        content: 'New comment',
        author_id: 'user-1'
      };

      const mockCreatedComment = {
        id: 1,
        content: 'New comment',
        task_id: '100',
        author_id: 'user-1'
      };

      mockCommentService.addComment.mockResolvedValue(mockCreatedComment);
      mockCommentService.supabase.single.mockResolvedValue({ data: { owner: 'owner-1', title: 'Task' }, error: null });
      mockNotificationService.createNotification.mockResolvedValue({ id: '1' });

      const response = await request(app)
        .post('/api/comments/100')
        .send(newComment);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('comment');
      expect(response.body.comment.content).toBe('New comment');
      expect(mockCommentService.addComment).toHaveBeenCalledWith('100', 'user-1', 'New comment');
    });

    test('should reject comment without content', async () => {
      const response = await request(app)
        .post('/api/comments/100')
        .send({ author_id: 'user-1' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/content/i);
    });

    test('should reject comment without author_id', async () => {
      const response = await request(app)
        .post('/api/comments/100')
        .send({ content: 'Test' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/author/i);
    });

    test('should handle service errors', async () => {
      const error = mockCommentService.createError('Task not found', 404);
      mockCommentService.addComment.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/comments/999')
        .send({ content: 'Test', author_id: 'user-1' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/comments/:commentId - Update Comment', () => {
    test('should update comment successfully', async () => {
      const existingComment = {
        id: 1,
        author_id: 'user-1',
        task_id: 100
      };

      const updatedComment = {
        id: 1,
        content: 'Updated',
        author_id: 'user-1'
      };

      mockCommentService.supabase.single.mockResolvedValue({ data: existingComment, error: null });
      mockCommentService.updateComment.mockResolvedValue(updatedComment);

      const response = await request(app)
        .put('/api/comments/1')
        .send({ content: 'Updated', userId: 'user-1' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('comment');
      expect(response.body.comment.content).toBe('Updated');
    });

    test('should reject update without userId', async () => {
      const response = await request(app)
        .put('/api/comments/1')
        .send({ content: 'Updated' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject unauthorized update', async () => {
      const existingComment = {
        id: 1,
        author_id: 'user-1',
        task_id: 100
      };

      mockCommentService.supabase.single.mockResolvedValue({ data: existingComment, error: null });

      const response = await request(app)
        .put('/api/comments/1')
        .send({ content: 'Updated', userId: 'user-2' });

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle non-existent comment', async () => {
      mockCommentService.supabase.single.mockResolvedValue({ data: null, error: { message: 'Not found' } });

      const response = await request(app)
        .put('/api/comments/999')
        .send({ content: 'Updated', userId: 'user-1' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/comments/:commentId - Delete Comment', () => {
    test('should delete comment successfully', async () => {
      const existingComment = {
        id: 1,
        author_id: 'user-1'
      };

      mockCommentService.supabase.single.mockResolvedValue({ data: existingComment, error: null });
      mockCommentService.deleteComment.mockResolvedValue({ message: 'Deleted' });

      const response = await request(app)
        .delete('/api/comments/1')
        .send({ userId: 'user-1' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
      expect(mockCommentService.deleteComment).toHaveBeenCalledWith('1');
    });

    test('should reject delete without userId', async () => {
      const response = await request(app)
        .delete('/api/comments/1')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject unauthorized delete', async () => {
      const existingComment = {
        id: 1,
        author_id: 'user-1'
      };

      mockCommentService.supabase.single.mockResolvedValue({ data: existingComment, error: null });

      const response = await request(app)
        .delete('/api/comments/1')
        .send({ userId: 'user-2' });

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle non-existent comment', async () => {
      mockCommentService.supabase.single.mockResolvedValue({ data: null, error: { message: 'Not found' } });

      const response = await request(app)
        .delete('/api/comments/999')
        .send({ userId: 'user-1' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
});
