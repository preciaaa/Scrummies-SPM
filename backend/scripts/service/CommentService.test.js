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
    const insertChain = createSupabaseMock({ error: { message: 'fail', status: 400 } });
    supabaseClient.from.mockReturnValue({ insert: jest.fn(() => insertChain), select: jest.fn(() => insertChain), single: jest.fn(() => insertChain) });

    await expect(service.addComment(1, 'u1', 'Test')).rejects.toThrow('fail');
  });
});
