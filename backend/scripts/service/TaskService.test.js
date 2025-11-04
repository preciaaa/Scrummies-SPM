/**
 * @file taskService.test.js
 * Unit tests for TaskService.js
 */

import { jest } from '@jest/globals';
import TaskService from '../../services/TaskService.js';

// Create a mock supabase client
const supabaseClient = {
  from: jest.fn(),
};
// -----------------------------------------------
// Helper to mock Supabase chains
function createSupabaseMock({ data = [], error = null } = {}) {
  const chain = {};
  chain.select = jest.fn(() => chain);
  chain.eq = jest.fn(() => chain);
  chain.in = jest.fn(() => chain);
  chain.maybeSingle = jest.fn(() => chain);
  chain.single = jest.fn(() => chain);
  chain.order = jest.fn(() => chain);
  chain.insert = jest.fn(() => chain);
  chain.update = jest.fn(() => chain);
  chain.delete = jest.fn(() => chain);
  chain.then = jest.fn((callback) => callback({ data, error }));
  return chain;
}

// Mock NotificationService used inside TaskService
jest.unstable_mockModule('../../services/NotificationService.js', () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      createTaskAssignmentNotification: jest.fn(),
      createTaskReassignmentNotification: jest.fn(),
      createSubtaskReassignmentNotification: jest.fn(),
    })),
  };
});

// -----------------------------------------------
// Recurring Task Tests
describe('Recurring Task Operations', () => {
  let service;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TaskService({ supabase: supabaseClient });
  });

  test('creates a recurring main task successfully', async () => {
    const newTask = { id: 101, title: 'Recurring Task', createdBy: 'u1', isRecurringTask: true, setInterval: 3 };

    // Mock supabase insert
    const supabaseMock = {
      from: jest.fn().mockImplementation((tableName) => {
        if (tableName === 'task') {
          return {
            insert: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: newTask, error: null }),
              }),
            }),
          };
        }
        if (tableName === 'task_collaborator') {
          return { insert: jest.fn().mockResolvedValue({ data: [], error: null }) };
        }
        return { insert: jest.fn(), select: jest.fn() };
      }),
    };

    const service = new TaskService({ supabase: supabaseMock });
    jest.spyOn(service, 'validateProjectAccess').mockResolvedValue(true);

    const result = await service.createTask({
      title: 'Recurring Task',
      createdBy: 'u1',
      project_id: 1,
      isRecurringTask: true,
      setInterval: 3,
      collaborators: ['u2'],
    });

    expect(result).toEqual(newTask);
  });

  test('throws error for recurring task with invalid interval', async () => {
    jest.spyOn(service, 'validateProjectAccess').mockResolvedValue(true);

    await expect(service.createTask({
      title: 'Bad Recurring Task',
      createdBy: 'u1',
      project_id: 1,
      isRecurringTask: true,
      setInterval: -5,
    })).rejects.toThrow('Invalid recurrence interval');

    await expect(service.createTask({
      title: 'Bad Recurring Task',
      createdBy: 'u1',
      project_id: 1,
      isRecurringTask: true,
      setInterval: 'abc',
    })).rejects.toThrow('Invalid recurrence interval');
  });

  test('subtask inherits recurrence from parent', async () => {
    // First call: fetch parent task
    const mockParentTask = createSupabaseMock({
      data: { id: 10, isRecurringTask: true, setInterval: 7, last_recurred_at: '2025-10-14T00:00:00Z' },
    });
    // Second call: insert subtask
    const mockInsertSubtask = createSupabaseMock({
      data: { id: 11, title: 'Inherited Subtask', parent_task_id: 10, createdBy: 'u1' },
    });

    supabaseClient.from
      .mockReturnValueOnce(mockParentTask)   // fetch parent
      .mockReturnValueOnce(mockInsertSubtask); // insert subtask

    const result = await service.createTask({
      title: 'Inherited Subtask',
      createdBy: 'u1',
      parent_task_id: 10,
      owner: 'u1',
    });

    expect(result).toEqual({
      id: 11,
      title: 'Inherited Subtask',
      parent_task_id: 10,
      createdBy: 'u1',
    });
    expect(supabaseClient.from).toHaveBeenCalledWith('task');
  });
});

describe('TaskService', () => {
  let service;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TaskService({ supabase: supabaseClient });
  });
  // -----------------------------------------------
  // getTasksIncludingCollaborator
  test('throws error if userId not provided', async () => {
    await expect(service.getTasksIncludingCollaborator()).rejects.toThrow(
      'userId query parameter is required'
    );
  });

  test('fetches owner and collaborator tasks', async () => {
    const mockCollabRecords = [{ task_id: 2 }];
    const mockOwnerTasks = [{ id: 1, owner: 'user1' }];
    const mockCollabTasks = [{ id: 2, owner: 'user2' }];

    supabaseClient.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollabRecords }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockOwnerTasks }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollabTasks }));

    const result = await service.getTasksIncludingCollaborator('user1');

    expect(result).toEqual([
      { id: 1, owner: 'user1' },
      { id: 2, owner: 'user2' },
    ]);
    expect(supabaseClient.from).toHaveBeenCalledTimes(3);
  });

  test('throws error if collaborator query fails', async () => {
    supabaseClient.from.mockReturnValueOnce(
      createSupabaseMock({ error: { message: 'DB fail', status: 500 } })
    );
    await expect(service.getTasksIncludingCollaborator('user1')).rejects.toThrow('DB fail');
  });

  // -----------------------------------------------
  // getUserTasks
  test('returns tasks correctly', async () => {
    const tasks = [{ id: 10, owner: 'user1' }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: tasks }));
    const result = await service.getUserTasks('user1');
    expect(result).toEqual(tasks);
  });

  test('throws error if query fails', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Query failed', status: 500 } }));
    await expect(service.getUserTasks('user1')).rejects.toThrow('Query failed');
  });

  // -----------------------------------------------
  // getUserTasksByProject
  test('filters tasks by owner and projectId', async () => {
    const tasks = [{ id: 5, project_id: 1, owner: 'user1' }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: tasks }));

    const result = await service.getUserTasksByProject({ owner: 'user1', projectId: 1 });
    expect(result).toEqual(tasks);
  });

  test('throws error on failure', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Project query fail', status: 400 } }));
    await expect(service.getUserTasksByProject({ owner: 'user1', projectId: 1 })).rejects.toThrow('Project query fail');
  });

  // -----------------------------------------------
  // getCollaboratorsByTaskId
  test('returns profile list correctly', async () => {
    supabaseClient.from
      .mockReturnValueOnce(createSupabaseMock({ data: [{ collaborator_id: 'u2' }] }))
      .mockReturnValueOnce(createSupabaseMock({ data: [{ id: 'u2', fullname: 'User Two' }] }));

    const result = await service.getCollaboratorsByTaskId(1);
    expect(result).toEqual([{ id: 'u2', fullname: 'User Two' }]);
  });

  test('returns empty list if no collaborators', async () => {
    supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: [] }));
    const result = await service.getCollaboratorsByTaskId(1);
    expect(result).toEqual([]);
  });

  test('throws error if Supabase fails', async () => {
    supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));
    await expect(service.getCollaboratorsByTaskId(1)).rejects.toThrow('DB error');
  });

  // -----------------------------------------------
  // createTask
  describe('createTask', () => {
    test('throws error if title is missing', async () => {
      await expect(service.createTask({ createdBy: 'u1' })).rejects.toThrow('Task title is required');
    });

    test('throws error for invalid recurrence interval', async () => {
      jest.spyOn(service, 'validateProjectAccess').mockResolvedValue(true);
      await expect(service.createTask({
        title: 'Test Task',
        project_id: 1,
        createdBy: 'u1',
        isRecurringTask: true,
        setInterval: -3,
      })).rejects.toThrow('Invalid recurrence interval');
    });

    test('allows deadlines in the past for overdue tracking', async () => {
      const newTask = { id: 200, title: 'Task with past deadline', createdBy: 'u1' };

      const supabaseMock = {
        from: jest.fn().mockImplementation((tableName) => {
          if (tableName === 'task') {
            return {
              insert: jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                  single: jest.fn().mockResolvedValue({ data: newTask, error: null }),
                }),
              }),
            };
          }

          return { insert: jest.fn().mockResolvedValue({ data: [], error: null }) };
        }),
      };

      const serviceWithMock = new TaskService({ supabase: supabaseMock });
      jest.spyOn(serviceWithMock, 'validateProjectAccess').mockResolvedValue(true);
      jest.spyOn(serviceWithMock, 'addCollaboratorsToTask').mockResolvedValue([]);

      await expect(serviceWithMock.createTask({
        title: 'Task with past deadline',
        createdBy: 'u1',
        project_id: 1,
        deadline: '2000-01-01',
      })).resolves.toEqual(newTask);
    });

    test('inserts main task and collaborators successfully', async () => {
      const newTask = { id: 100, title: 'My Task', createdBy: 'u1' };

      // Create a fully independent supabase mock
      const supabaseMock = {
        from: jest.fn().mockImplementation((tableName) => {
          if (tableName === 'task') {
            return {
              insert: jest.fn().mockReturnValue({
                select: jest.fn().mockReturnValue({
                  single: jest.fn().mockResolvedValue({ data: newTask, error: null }),
                }),
              }),
            };
          }
          if (tableName === 'task_collaborator') {
            return {
              insert: jest.fn().mockResolvedValue({ data: [], error: null }),
            };
          }
          return { insert: jest.fn(), select: jest.fn() };
        }),
      };

      const service = new TaskService({ supabase: supabaseMock });
      jest.spyOn(service, 'validateProjectAccess').mockResolvedValue(true);
      const result = await service.createTask({
        title: 'My Task',
        createdBy: 'u1',
        project_id: 1,
        collaborators: ['u2'],
      });
      expect(result).toEqual({ id: 100, title: 'My Task', createdBy: 'u1' });
    });

    test('throws 403 if user is not project owner or collaborator', async () => {
      jest.spyOn(service, 'validateProjectAccess').mockRejectedValue(new Error('You are not a collaborator of this project'));

      await expect(service.createTask({
        title: 'Task with invalid access',
        createdBy: 'u1',
        project_id: 1,
      })).rejects.toThrow('You are not a collaborator of this project');
    });

    test('sends notification when creating a task for another user', async () => {
      const mockNotificationService = {
        createTaskAssignmentNotification: jest.fn(),
      };

      const supabaseMock = {
        from: jest.fn().mockReturnValue({
          insert: jest.fn().mockReturnValue({
            select: jest.fn().mockReturnValue({
              single: jest.fn().mockResolvedValue({
                data: { id: 1, title: 'Task' },
                error: null,
              }),
            }),
          }),
        }),
      };

      const service = new TaskService({ supabase: supabaseMock });
      service.notificationService = mockNotificationService;

      jest.spyOn(service, 'validateProjectAccess').mockResolvedValue(true);

      await service.createTask({
        title: 'Notify Task',
        createdBy: 'u1',
        owner: 'u2',
        project_id: 1,
      });

      // ✅ Fixed expectation — matches actual call signature (taskId, createdBy, owner)
      expect(mockNotificationService.createTaskAssignmentNotification).toHaveBeenCalledWith(
        1, 'u1', 'u2'
      );
    });
  });

  // -----------------------------------------------
  // updateTask
  describe('updateTask', () => {
    test('updates a task normally', async () => {
      const updatedTask = { id: 1, status: 'confirmed', title: 'Test Task', last_updated: new Date().toISOString(), };
      // Create a supabase mock that returns the updated task
      const supabaseMock = {
        from: jest.fn().mockReturnValue({
          update: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: updatedTask, error: null }),
              }),
            }),
          }),
        }),
      };

      const service = new TaskService({ supabase: supabaseMock });
      const result = await service.updateTask(1, { status: 'confirmed' });
      expect(result.status).toBe('confirmed');
      expect(result.last_updated).toBeDefined();
      expect(result.id).toBe(1);
    });

    test('sends notification when assigning task to another user', async () => {
      const mockNotificationService = {
      createTaskAssignmentNotification: jest.fn(),
      };

      const supabaseMock = {
        from: jest.fn((table) => {
          if (table === 'profiles') {
            return {
              select: jest.fn(() => ({
                eq: jest.fn(() => ({
                  single: jest.fn().mockResolvedValue({
                    data: { id: 'u1', fullname: 'User One', role_id: 10, department_id: 'D1' },
                    error: null,
                  }),
                })),
              })),
            };
          }
      if (table === 'role') {
        return {
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({
              data: { name: 'Manager' },
              error: null,
            }),
          })),
        })),
        };
      }
      if (table === 'task') {
        return {
          update: jest.fn(() => ({
            eq: jest.fn(() => ({
              select: jest.fn(() => ({
                single: jest.fn().mockResolvedValue({ data: { id: 10, owner: 'u2' }, error: null }),
              })),
            })),
          })),
        };
      }
      return {};
      }),
      };

      const service = new TaskService({ supabase: supabaseMock, notificationService: mockNotificationService });

      // ✅ Correct object parameter signature
      await service.assignTask({ taskId: 10, newOwnerId: 'u2', assignerId: 'u1' });

      expect(mockNotificationService.createTaskAssignmentNotification).toHaveBeenCalledWith(10, 'u1', 'u2');
      });

    test('throws error if update fails', async () => {
      const supabaseMock = {
        from: jest.fn().mockReturnValue({
          update: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: jest.fn().mockResolvedValue({ data: null, error: { message: 'Update failed', status: 400 } }),
              }),
            }),
          }),
        }),
      };
      const service = new TaskService({ supabase: supabaseMock });
      await expect(service.updateTask(1, {})).rejects.toThrow('Update failed');
    });
  });

  // -----------------------------------------------
  // deleteTask
  test('deletes successfully', async () => {
    // Mock returns an array with the deleted task
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({
        data: [{ id: 1, title: 'Test Task' }], // array with one deleted task
        error: null
      })
    );

    const result = await service.deleteTask(1);
    expect(result).toEqual({ message: 'Task deleted' });
  });

  test('throws error if delete fails', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Delete failed', status: 400 } }));
    await expect(service.deleteTask(1)).rejects.toThrow('Delete failed');
  });

  // -----------------------------------------------
  // Subtasks
  describe('Subtask Operations', () => {
    test('getSubtasks returns all subtasks', async () => {
      const subtasks = [
        { id: 1, parent_task_id: 10, title: 'Subtask A' },
        { id: 2, parent_task_id: 10, title: 'Subtask B' },
      ];
      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: subtasks }));

      const result = await service.getSubtasks(10);
      expect(result).toEqual(subtasks);
      expect(supabaseClient.from).toHaveBeenCalledWith('task');
    });

    test('throws error if Subtask query fails', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Subtask query failed', status: 500 } }));
      await expect(service.getSubtasks(10)).rejects.toThrow('Subtask query failed');
    });

    test('creates a subtask successfully without adding collaborators', async () => {
      // First call: fetch parent task
      const mockParentTask = createSupabaseMock({
        data: { id: 1, isRecurringTask: false, setInterval: null, last_recurred_at: null },
      });

      // Second call: insert subtask
      const mockInsertSubtask = createSupabaseMock({
        data: { id: 5, title: 'Subtask Alpha', parent_task_id: 1, createdBy: 'u1' },
      });

      supabaseClient.from
        .mockReturnValueOnce(mockParentTask)   // fetch parent
        .mockReturnValueOnce(mockInsertSubtask); // insert subtask

      const result = await service.createTask({
        title: 'Subtask Alpha',
        createdBy: 'u1',
        parent_task_id: 1,
        owner: 'u1',
      });

      expect(result).toEqual({
        id: 5,
        title: 'Subtask Alpha',
        parent_task_id: 1,
        createdBy: 'u1',
      });
      expect(supabaseClient.from).toHaveBeenCalledWith('task');
    });

    test('throws error if parent_task_id references non-existent task', async () => {
      const mockInsert = createSupabaseMock({ data: null, error: { message: 'Parent task not found', status: 404 } });
      supabaseClient.from.mockReturnValueOnce(mockInsert);

      await expect(service.createTask({
        title: 'Subtask with invalid parent',
        createdBy: 'u1',
        parent_task_id: 999,
      })).rejects.toThrow('Parent task not found');

      expect(supabaseClient.from).toHaveBeenCalledWith('task');
    });

    test('updateSubtask updates record successfully', async () => {
      const currentSubtask = { id: 3, title: 'Old Subtask', owner: 'user1', is_subtask: true };
      const updated = { id: 3, title: 'Updated Subtask', owner: 'user1', is_subtask: true };
      
      // Mock the initial fetch of current subtask
      supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: currentSubtask }));
      // Mock the update
      supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: updated }));
      
      const result = await service.updateSubtask(3, { title: 'Updated Subtask' });
      expect(result).toEqual(updated);
    });

    test('throws error if updateSubtask fails', async () => {
      // Mock the initial fetch with error
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Subtask query failed', status: 404 } }));
      await expect(service.updateSubtask(3, {})).rejects.toThrow('Subtask query failed');
    });
  });

  test('sends notification when subtask owner changes', async () => {
    const mockNotificationService = {
    createTaskAssignmentNotification: jest.fn(),
    };

    const supabaseMock = {
      from: jest.fn((table) => {
      if (table === 'task') {
      return {
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest
            .fn()
            // First call: fetch current subtask
            .mockResolvedValueOnce({ data: { owner: 'oldUser', parent_task_id: 1 }, error: null })
            // Second call: update subtask
            .mockResolvedValueOnce({ data: { id: 1, owner: 'newUser' }, error: null }),
            })),
          })),
          update: jest.fn(() => ({
            eq: jest.fn(() => ({
              select: jest.fn(() => ({
              single: jest.fn().mockResolvedValue({ data: { id: 1, owner: 'newUser' }, error: null }),
              })),
            })),
          })),
          };
        }
        if (table === 'profiles') {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({ single: jest.fn().mockResolvedValue({ data: { id: 'oldUser', role_id: 1, department_id: 2 }, error: null }) })),
            })),
          };
        }
        if (table === 'role') {
        return {
          select: jest.fn(() => ({
            eq: jest.fn(() => ({ single: jest.fn().mockResolvedValue({ data: { name: 'Admin' }, error: null }) })),
          })),
        };
        }
        return {};
        }),
      };

    const service = new TaskService({ supabase: supabaseMock, notificationService: mockNotificationService });

    // ✅ Must include assignerId
    await service.updateSubtask(1, { owner: 'newUser', assignerId: 'oldUser' });

    expect(mockNotificationService.createTaskAssignmentNotification).toHaveBeenCalledWith(1, 'oldUser', 'newUser');
  });
});
