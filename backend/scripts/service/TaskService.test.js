/**
 * @file taskService.test.js
 * Unit tests for TaskService.js
 */

const TaskService = require('../../services/TaskService');
const { supabaseClient } = require('../../lib/supabaseClient');

// Mock the Supabase client
jest.mock('../../lib/supabaseClient', () => ({
  supabaseClient: {
    from: jest.fn(),
  },
}));

describe('TaskService', () => {
  let service;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new TaskService({ supabase: supabaseClient });
  });

  // -----------------------------------------------
  // Mock Supabase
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
    chain.then = jest.fn((callback) => callback({ data, error })); // for async/await
    return chain;
    }


  // -----------------------------------------------
  // getTasksIncludingCollaborator
  test('throws error if userId not provided in getTasksIncludingCollaborator', async () => {
    await expect(service.getTasksIncludingCollaborator()).rejects.toThrow(
      'userId query parameter is required'
    );
  });

  test('fetches owner and collaborator tasks correctly', async () => {
    // Mock collaborator IDs
    const mockCollabRecords = [{ task_id: 2 }];
    const mockOwnerTasks = [{ id: 1, owner: 'user1' }];
    const mockCollabTasks = [{ id: 2, owner: 'user2' }];

    supabaseClient.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollabRecords })) // task_collaborator
      .mockReturnValueOnce(createSupabaseMock({ data: mockOwnerTasks })) // owner tasks
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollabTasks })); // collaborator tasks

    const result = await service.getTasksIncludingCollaborator('user1');

    expect(result).toEqual([
      { id: 1, owner: 'user1' },
      { id: 2, owner: 'user2' },
    ]);
    expect(supabaseClient.from).toHaveBeenCalledTimes(3);
  });

  test('throws createError if Supabase returns an error in collaborator query', async () => {
    supabaseClient.from.mockReturnValueOnce(
      createSupabaseMock({ error: { message: 'DB fail', status: 500 } })
    );

    await expect(service.getTasksIncludingCollaborator('user1')).rejects.toThrow(
      'DB fail'
    );
  });

  // -----------------------------------------------
  // getUserTasks
  test('getUserTasks returns tasks correctly', async () => {
    const tasks = [{ id: 10, owner: 'user1' }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: tasks }));

    const result = await service.getUserTasks('user1');
    expect(result).toEqual(tasks);
  });

  test('getUserTasks throws error if Supabase returns an error', async () => {
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({ error: { message: 'Query failed', status: 500 } })
    );

    await expect(service.getUserTasks('user1')).rejects.toThrow('Query failed');
  });

  // -----------------------------------------------
  // getUserTasksByProject
  test('getUserTasksByProject filters tasks by owner and projectId', async () => {
    const tasks = [{ id: 5, project_id: 1, owner: 'user1' }];
    supabaseClient.from.mockReturnValue(createSupabaseMock({ data: tasks }));

    const result = await service.getUserTasksByProject({
      owner: 'user1',
      projectId: 1,
    });
    expect(result).toEqual(tasks);
  });

  test('getUserTasksByProject throws error on failure', async () => {
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({ error: { message: 'Project query fail', status: 400 } })
    );
    await expect(
      service.getUserTasksByProject({ owner: 'user1', projectId: 1 })
    ).rejects.toThrow('Project query fail');
  });

  // -----------------------------------------------
  // getCollaboratorsByTaskId
  test('getCollaboratorsByTaskId returns profile list correctly', async () => {
    supabaseClient.from
      .mockReturnValueOnce(createSupabaseMock({ data: [{ collaborator_id: 'u2' }] })) // collaborator IDs
      .mockReturnValueOnce(
        createSupabaseMock({ data: [{ id: 'u2', fullname: 'User Two' }] })
      ); // profiles

    const result = await service.getCollaboratorsByTaskId(1);
    expect(result).toEqual([{ id: 'u2', fullname: 'User Two' }]);
  });

  test('getCollaboratorsByTaskId returns empty list if no collaborators', async () => {
    supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: [] }));
    const result = await service.getCollaboratorsByTaskId(1);
    expect(result).toEqual([]);
  });

  test('getCollaboratorsByTaskId throws error if Supabase fails', async () => {
    supabaseClient.from.mockReturnValueOnce(
      createSupabaseMock({ error: { message: 'DB error', status: 500 } })
    );
    await expect(service.getCollaboratorsByTaskId(1)).rejects.toThrow('DB error');
  });

  // -----------------------------------------------
  // createTask
  test('createTask throws error if title is missing', async () => {
    await expect(
      service.createTask({ createdBy: 'u1' })
    ).rejects.toThrow('Task title is required');
  });

  test('createTask validates invalid recurrence interval', async () => {
    jest.spyOn(service, 'validateProjectAccess').mockImplementation(() => Promise.resolve(true));

    await expect(
        service.createTask({
        title: 'Test Task',
        project_id: 1, 
        createdBy: 'u1',
        isRecurringTask: true,
        setInterval: -3, 
        })
    ).rejects.toThrow('Invalid recurrence interval');
    });


  test('createTask inserts into Supabase successfully', async () => {
    const mockInsert = createSupabaseMock({
      data: { id: 100, title: 'My Task', createdBy: 'u1' },
    });
    const mockCollaboratorInsert = createSupabaseMock({ data: [] });

    supabaseClient.from
      .mockReturnValueOnce(createSupabaseMock()) // validateProjectAccess (project_collaborator)
      .mockReturnValueOnce(mockInsert) // insert into task
      .mockReturnValueOnce(mockCollaboratorInsert); // insert into task_collaborator

    const result = await service.createTask({
      title: 'My Task',
      createdBy: 'u1',
      project_id: 1,
      collaborators: ['u2'],
    });

    expect(result).toEqual({ id: 100, title: 'My Task', createdBy: 'u1' });
  });

  // -----------------------------------------------
  // updateTask
  test('updateTask updates and returns data', async () => {
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({ data: { id: 1, status: 'ongoing' } })
    );

    const result = await service.updateTask(1, { status: 'ongoing' });
    expect(result).toEqual({ id: 1, status: 'ongoing' });
  });

  test('updateTask throws error if update fails', async () => {
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({ error: { message: 'Update failed', status: 400 } })
    );

    await expect(service.updateTask(1, {})).rejects.toThrow('Update failed');
  });

  // -----------------------------------------------
  // deleteTask
  test('deleteTask deletes successfully', async () => {
    supabaseClient.from.mockReturnValue(createSupabaseMock({}));
    const result = await service.deleteTask(1);
    expect(result).toEqual({ message: 'Task deleted' });
  });

  test('deleteTask throws error if Supabase fails', async () => {
    supabaseClient.from.mockReturnValue(
      createSupabaseMock({ error: { message: 'Delete failed', status: 400 } })
    );
    await expect(service.deleteTask(1)).rejects.toThrow('Delete failed');
  });

  // =============================
  // SUBTASK SECTION
  // =============================

  describe('Subtask Operations', () => {
    test('getSubtasks returns all subtasks for parent', async () => {
      const subtasks = [
        { id: 1, parent_task_id: 10, title: 'Subtask A' },
        { id: 2, parent_task_id: 10, title: 'Subtask B' },
      ];

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: subtasks }));

      const result = await service.getSubtasks(10);
      expect(result).toEqual(subtasks);
      expect(supabaseClient.from).toHaveBeenCalledWith('task');
    });

    test('getSubtasks throws error if Supabase fails', async () => {
      supabaseClient.from.mockReturnValue(
        createSupabaseMock({ error: { message: 'Subtask query failed', status: 500 } })
      );
      await expect(service.getSubtasks(10)).rejects.toThrow('Subtask query failed');
    });

    test('createTask creates a subtask successfully when parent_task_id provided', async () => {
      supabaseClient.from
        .mockReturnValueOnce(createSupabaseMock({ data: { id: 5, parent_task_id: 1, title: 'Subtask Alpha' } }));

      const result = await service.createTask({
        title: 'Subtask Alpha',
        createdBy: 'u1',
        parent_task_id: 1, // key part
      });

      expect(result).toEqual({
        id: 5,
        title: 'Subtask Alpha',
        parent_task_id: 1,
      });
      expect(supabaseClient.from).toHaveBeenCalledWith('task');
    });

    test('updateSubtask updates record successfully', async () => {
        const updated = { id: 3, title: 'Updated Subtask' };
        supabaseClient.from
            .mockReturnValueOnce(createSupabaseMock({ data: updated }));
        const result = await service.updateSubtask(3, { title: 'Updated Subtask' });
        expect(result).toEqual(updated);
    });

    test('updateSubtask throws error if update fails', async () => {
      supabaseClient.from.mockReturnValue(
        createSupabaseMock({ error: { message: 'Update failed', status: 400 } })
      );
      await expect(service.updateSubtask(3, {})).rejects.toThrow('Update failed');
    });
  });
});
