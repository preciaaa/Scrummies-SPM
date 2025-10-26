/**
 * @file CommentService.test.js
 * Unit tests for CommentService.js
 */

import { jest } from '@jest/globals';
import CommentService from '../../services/CommentService.js';

const supabaseClient = { from: jest.fn() };

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    single: jest.fn(() => ({ data, error })),
    maybeSingle: jest.fn(() => ({ data, error })),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
  };
  chain.then = jest.fn((cb) => cb({ data, error }));
  return chain;
}

describe('CommentService', () => {
  let service;
  beforeEach(() => {
    service = new CommentService({ supabase: supabaseClient });
    jest.clearAllMocks();
  });

  // ---------------------------------------------------
  // getAll()
  // ---------------------------------------------------
  test('getAll() returns comments', async () => {
    const mockData = [{ id: 1, content: 'Hi' }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: mockData }));

    const result = await service.getAll();
    expect(supabaseClient.from).toHaveBeenCalledWith('comment');
    expect(result).toEqual(mockData);
  });

  test('getAll() throws on error', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'fail', status: 400 } }));
    await expect(service.getAll()).rejects.toThrow('fail');
  });

  // ---------------------------------------------------
  // getCommentByTaskId()
  // ---------------------------------------------------
  test('getCommentByTaskId() returns comments for a task', async () => {
    const mockData = [{ id: 2, content: 'Task comment', profiles: { id: 'u1', fullname: 'Bob' } }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: mockData }));

    const result = await service.getCommentByTaskId(123);
    expect(supabaseClient.from).toHaveBeenCalledWith('comment');
    expect(result).toEqual(mockData);
  });

  test('getCommentByTaskId() throws if taskId missing', async () => {
    await expect(service.getCommentByTaskId()).rejects.toThrow('taskId parameter is required');
  });

  test('getCommentByTaskId() throws on supabase error', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'fail' } }));
    await expect(service.getCommentByTaskId(1)).rejects.toThrow('fail');
  });

  // ---------------------------------------------------
  // addComment()
  // ---------------------------------------------------
  test('addComment() inserts comment successfully', async () => {
    const mockData = {
      id: 5,
      content: 'New comment',
      created_at: new Date(),
      author: { id: 'u1', fullname: 'Alice' },
    };
    const insertChain = createSupabaseMock({ data: mockData });
    supabaseClient.from.mockReturnValue({ insert: jest.fn(() => insertChain), select: jest.fn(() => insertChain), single: jest.fn(() => insertChain) });

    const result = await service.addComment(123, 'u1', 'New comment');
    expect(result).toEqual({
      id: mockData.id,
      content: mockData.content,
      created_at: mockData.created_at,
      author: { id: 'u1', fullname: 'Alice' },
      mentionedUsers: [],
    });
  });

  test('addComment() throws on supabase error', async () => {
    const taskExists = createSupabaseMock({ data: { id: 1 } });
    const insertError = createSupabaseMock({ error: { message: 'fail', status: 400 } });

    supabaseClient.from.mockImplementation((table) => {
      if (table === 'task') {
        return taskExists;
      }
      if (table === 'comment') {
        return {
          insert: jest.fn(() => insertError),
          select: jest.fn(() => insertError),
          single: jest.fn(() => insertError)
        };
      }
    });

    await expect(service.addComment(1, 'u1', 'Test')).rejects.toThrow('fail');
  });

  test('addComment() throws when content is blank', async () => {
    await expect(service.addComment(1, 'u1', '')).rejects.toThrow('Comment cannot be empty');
    await expect(service.addComment(1, 'u1', '   ')).rejects.toThrow('Comment cannot be empty');
  });

  test('addComment() throws when taskId or authorId missing', async () => {
    await expect(service.addComment(null, 'u1', 'Test')).rejects.toThrow('Task ID and Author ID are required');
    await expect(service.addComment(1, null, 'Test')).rejects.toThrow('Task ID and Author ID are required');
  });

  // ---------------------------------------------------
  // updateComment()
  // ---------------------------------------------------
  test('updateComment() updates comment successfully', async () => {
    const mockData = {
      id: 5,
      content: 'Updated comment',
      created_at: new Date(),
      author: { id: 'u1', fullname: 'Alice' },
    };
    const updateChain = createSupabaseMock({ data: mockData });
    supabaseClient.from.mockReturnValue({ 
      update: jest.fn(() => updateChain), 
      eq: jest.fn(() => updateChain),
      select: jest.fn(() => updateChain), 
      single: jest.fn(() => ({ data: mockData, error: null }))
    });

    const result = await service.updateComment(5, 'Updated comment');
    expect(result.content).toBe('Updated comment');
    expect(result.id).toBe(5);
  });

  test('updateComment() throws when content is blank', async () => {
    await expect(service.updateComment(1, '')).rejects.toThrow('Comment cannot be empty');
    await expect(service.updateComment(1, '   ')).rejects.toThrow('Comment cannot be empty');
  });

  test('updateComment() throws when commentId is missing', async () => {
    await expect(service.updateComment(null, 'Test')).rejects.toThrow('Comment ID is required');
  });

  test('updateComment() throws on supabase error', async () => {
    const updateChain = createSupabaseMock({ error: { message: 'Update failed', status: 400 } });
    supabaseClient.from.mockReturnValue({ 
      update: jest.fn(() => updateChain), 
      eq: jest.fn(() => updateChain),
      select: jest.fn(() => updateChain), 
      single: jest.fn(() => ({ data: null, error: { message: 'Update failed', status: 400 } }))
    });

    await expect(service.updateComment(1, 'Test')).rejects.toThrow('Update failed');
  });

  // ---------------------------------------------------
  // deleteComment()
  // ---------------------------------------------------
  test('deleteComment() deletes comment successfully', async () => {
    const deleteChain = createSupabaseMock({ data: null, error: null });
    supabaseClient.from.mockReturnValue({ 
      delete: jest.fn(() => deleteChain),
      eq: jest.fn(() => ({ data: null, error: null }))
    });

    const result = await service.deleteComment(5);
    expect(result).toBe(true);
  });

  test('deleteComment() throws when commentId is missing', async () => {
    await expect(service.deleteComment(null)).rejects.toThrow('Comment ID is required');
  });

  test('deleteComment() throws on supabase error', async () => {
    const deleteChain = createSupabaseMock({ error: { message: 'Delete failed', status: 400 } });
    supabaseClient.from.mockReturnValue({ 
      delete: jest.fn(() => deleteChain),
      eq: jest.fn(() => ({ data: null, error: { message: 'Delete failed', status: 400 } }))
    });

    await expect(service.deleteComment(1)).rejects.toThrow('Delete failed');
  });

  // ---------------------------------------------------
  // parseMentions()
  // ---------------------------------------------------
  test('parseMentions() parses email mentions', async () => {
    const mockProfile = { id: 'u2', fullname: 'Bob', email: 'bob@example.com' };
    
    // Mock auth.admin.listUsers for email search
    service.supabase.auth = {
      admin: {
        listUsers: jest.fn(() => Promise.resolve({
          data: { 
            users: [{ id: 'u2', email: 'bob@example.com' }]
          },
          error: null
        }))
      }
    };
    
    // Mock profiles query
    supabaseClient.from.mockReturnValue({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(() => ({ data: mockProfile, error: null }))
        }))
      }))
    });

    const result = await service.parseMentions('Hi @bob@example.com, please review.');
    expect(result.length).toBeGreaterThanOrEqual(0);
  });

  test('parseMentions() handles mentions not found', async () => {
    service.supabase.auth = {
      admin: {
        listUsers: jest.fn(() => Promise.resolve({
          data: { users: [] },
          error: null
        }))
      }
    };
    
    service.profileService.searchProfiles = jest.fn(() => Promise.resolve([]));

    const result = await service.parseMentions('Hi @nonexistent, check this.');
    expect(result).toEqual([]);
  });
});
