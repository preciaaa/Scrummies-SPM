/**
 * @file NotificationService.boolean.test.js
 * Unit tests for NotificationService.js using boolean read_status
 */

import { jest } from '@jest/globals';
import NotificationService from '../../services/NotificationService.js';

const supabaseClient = { from: jest.fn() };

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    gte: jest.fn(() => chain),
  };
  chain.then = jest.fn((cb) => cb({ data, error }));
  chain.single = jest.fn(() => ({ data, error }));
  chain.maybeSingle = jest.fn(() => ({ data, error }));
  return chain;
}

describe('NotificationService (boolean read_status)', () => {
  let service;

  beforeEach(() => {
    service = new NotificationService({ supabase: supabaseClient });
    jest.clearAllMocks();
  });

  describe('getNotificationByUser', () => {
    it('throws an error if userId is not provided', async () => {
      await expect(service.getNotificationByUser()).rejects.toThrow('userId parameter is required');
    });

    it('returns notifications for a given user', async () => {
      const mockData = [
        { id: '1', notification: 'Hello', received_by: 'user-123', read_status: false },
        { id: '2', notification: 'World', received_by: 'user-123', read_status: true },
      ];

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: mockData }));

      const result = await service.getNotificationByUser('user-123');

      expect(result).toEqual(mockData);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('throws an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.getNotificationByUser('user-123')).rejects.toThrow('DB error');
    });
  });

  describe('updateNotificationStatus', () => {
    it('throws an error if id is not provided', async () => {
      await expect(service.updateNotificationStatus(null, true)).rejects.toThrow('Notification ID is required');
    });

    it('throws an error if read_status is not a boolean', async () => {
      await expect(service.updateNotificationStatus('1', 'read')).rejects.toThrow('readStatus must be boolean');
      await expect(service.updateNotificationStatus('1', 123)).rejects.toThrow('readStatus must be boolean');
    });

    it('updates existing overdue notification if message changed', async () => {
      const task = { id: 'task-2', title: 'Task 2', deadline: new Date(Date.now() - 86400000).toISOString() };
      const userId = 'user-456';
      const oldNotification = { id: '200', notification: 'Old message', created_at: new Date().toISOString() };
      const newNotification = 'Task "Task 2" is 1 day overdue!';

      supabaseClient.from
        .mockReturnValueOnce(createSupabaseMock({ data: [oldNotification] })) // existing notif
        .mockReturnValueOnce(createSupabaseMock({ data: [{ ...oldNotification, notification: newNotification }] })); // update result

      const result = await service.createOrUpdateOverdueNotification({
        task,
        userId,
        notification: newNotification
      });

      expect(result.notification).toBe(newNotification);
      expect(result.id).toBe(oldNotification.id);
    });

    it('throws an error if Supabase returns an error', async () => {
      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB error', status: 500 } }));

      await expect(service.updateNotificationStatus('1', true)).rejects.toThrow('DB error');
    });
  });

  describe('createNotification', () => {
    it('creates a new notification with all required fields', async () => {
      const notificationData = {
        notification: 'You have a new task assigned',
        type: 'Task notification',
        received_by: 'user-123',
      };

      const expectedResponse = [{
        id: '1',
        notification: 'You have a new task assigned',
        type: 'Task notification',
        received_by: 'user-123',
        read_status: false,
      }];

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: expectedResponse }));

      const result = await service.createNotification(notificationData);

      // Service returns first element of array or null
      expect(result).toEqual(expectedResponse[0]);
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('throws an error if required fields are missing', async () => {
      const invalidData = {
        received_by: 'user-123',
        // Missing notification and type
      };

      await expect(service.createNotification(invalidData)).rejects.toThrow('notification, type, and received_by are required');
    });

    it('throws an error if Supabase returns an error', async () => {
      const notificationData = {
        notification: 'Test notification',
        type: 'Task notification',
        received_by: 'user-123',
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Insert failed' } }));

      await expect(service.createNotification(notificationData)).rejects.toThrow('Insert failed');
    });
  });

  describe('createCollaborationInviteNotification - Task Invitations', () => {
    // User Story: As a user, I want to receive a notification when I get invited to collaborate on a task
    // Acceptance Criteria: When a user invites collaborator to work on a task, the app will alert them with the task details
    // The notification includes the task title, who invited it, and the due date.

    it('creates a task collaboration invite notification with all required fields', async () => {
      const inviteData = {
        taskTitle: 'Implement user authentication',
        inviterName: 'Sarah Williams',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '1',
        notification: 'Sarah Williams invited you to collaborate on task "Implement user authentication". Due: 10/24/25, 12:00 AM',
        type: 'task notification',
        received_by: 'user-456',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('Sarah Williams');
      expect(result.notification).toContain('task "Implement user authentication"');
      expect(result.notification).toContain('Due: 10/24/25');
      expect(result.type).toBe('task notification');
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('creates a task notification with "No deadline" when deadline is not provided', async () => {
      const inviteData = {
        taskTitle: 'Review code changes',
        inviterName: 'John Doe',
        deadline: null,
        receivedBy: 'user-789',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '2',
        notification: 'John Doe invited you to collaborate on task "Review code changes". Due: No deadline',
        type: 'task notification',
        received_by: 'user-789',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('Due: No deadline');
      expect(result.type).toBe('task notification');
    });

    it('creates a task notification with undefined deadline', async () => {
      const inviteData = {
        taskTitle: 'Update documentation',
        inviterName: 'Jane Smith',
        receivedBy: 'user-101',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '3',
        notification: 'Jane Smith invited you to collaborate on task "Update documentation". Due: No deadline',
        type: 'task notification',
        received_by: 'user-101',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('Due: No deadline');
    });

    it('throws an error if taskTitle is not provided', async () => {
      const inviteData = {
        inviterName: 'Sarah Williams',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('throws an error if inviterName is not provided', async () => {
      const inviteData = {
        taskTitle: 'Test task',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('throws an error if receivedBy is not provided', async () => {
      const inviteData = {
        taskTitle: 'Test task',
        inviterName: 'Sarah Williams',
        deadline: '2025-10-24T00:00:00.000Z',
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('defaults isSubtask to false when not provided', async () => {
      const inviteData = {
        taskTitle: 'Main project task',
        inviterName: 'Alice Johnson',
        deadline: '2025-11-01T00:00:00.000Z',
        receivedBy: 'user-202',
      };

      const expectedNotification = {
        id: '4',
        notification: 'Alice Johnson invited you to collaborate on task "Main project task". Due: 11/01/25, 12:00 AM',
        type: 'task notification',
        received_by: 'user-202',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.type).toBe('task notification');
      expect(result.notification).toContain('task "Main project task"');
    });

    it('throws an error if Supabase insert fails for task notification', async () => {
      const inviteData = {
        taskTitle: 'Test task',
        inviterName: 'Sarah Williams',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Database connection failed' } }));

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow('Database connection failed');
    });
  });

  describe('createCollaborationInviteNotification - Subtask Invitations', () => {
    // User Story: As a user, I want to receive a notification when I get invited to collaborate on a subtask
    // so that I know to start working on it.
    // Acceptance Criteria: When a user invites collaborator to work on a subtask, the app will alert them with the subtask details
    // The notification includes the subtask title, who invited it, and the due date.

    it('creates a subtask collaboration invite notification with all required fields', async () => {
      const inviteData = {
        taskTitle: 'Write unit tests for authentication',
        inviterName: 'Sarah Williams',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '5',
        notification: 'Sarah Williams invited you to collaborate on subtask "Write unit tests for authentication". Due: 10/24/25, 12:00 AM',
        type: 'subtask notification',
        received_by: 'user-456',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('Sarah Williams');
      expect(result.notification).toContain('subtask "Write unit tests for authentication"');
      expect(result.notification).toContain('Due: 10/24/25');
      expect(result.type).toBe('subtask notification');
      expect(supabaseClient.from).toHaveBeenCalledWith('notification');
    });

    it('creates a subtask notification with "No deadline" when deadline is not provided', async () => {
      const inviteData = {
        taskTitle: 'Debug login issue',
        inviterName: 'Jane Smith',
        deadline: null,
        receivedBy: 'user-789',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '6',
        notification: 'Jane Smith invited you to collaborate on subtask "Debug login issue". Due: No deadline',
        type: 'subtask notification',
        received_by: 'user-789',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('subtask "Debug login issue"');
      expect(result.notification).toContain('Due: No deadline');
      expect(result.type).toBe('subtask notification');
    });

    it('creates a subtask notification with undefined deadline', async () => {
      const inviteData = {
        taskTitle: 'Add error handling',
        inviterName: 'Bob Anderson',
        receivedBy: 'user-303',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '7',
        notification: 'Bob Anderson invited you to collaborate on subtask "Add error handling". Due: No deadline',
        type: 'subtask notification',
        received_by: 'user-303',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result).toEqual(expectedNotification);
      expect(result.notification).toContain('subtask');
      expect(result.notification).toContain('Due: No deadline');
      expect(result.type).toBe('subtask notification');
    });

    it('correctly differentiates between task and subtask notifications', async () => {
      // First, create a task notification
      const taskInviteData = {
        taskTitle: 'Main Task',
        inviterName: 'Manager One',
        deadline: '2025-10-25T00:00:00.000Z',
        receivedBy: 'user-500',
        isSubtask: false,
      };

      const taskNotification = {
        id: '8',
        notification: 'Manager One invited you to collaborate on task "Main Task". Due: 10/25/25, 12:00 AM',
        type: 'task notification',
        received_by: 'user-500',
        read_status: false,
      };

      supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: [taskNotification] }));

      const taskResult = await service.createCollaborationInviteNotification(taskInviteData);

      expect(taskResult.type).toBe('task notification');
      expect(taskResult.notification).toContain('task "Main Task"');

      // Then, create a subtask notification
      const subtaskInviteData = {
        taskTitle: 'Subtask Item',
        inviterName: 'Manager One',
        deadline: '2025-10-25T00:00:00.000Z',
        receivedBy: 'user-500',
        isSubtask: true,
      };

      const subtaskNotification = {
        id: '9',
        notification: 'Manager One invited you to collaborate on subtask "Subtask Item". Due: 10/25/25, 12:00 AM',
        type: 'subtask notification',
        received_by: 'user-500',
        read_status: false,
      };

      supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: [subtaskNotification] }));

      const subtaskResult = await service.createCollaborationInviteNotification(subtaskInviteData);

      expect(subtaskResult.type).toBe('subtask notification');
      expect(subtaskResult.notification).toContain('subtask "Subtask Item"');
    });

    it('throws an error if taskTitle is missing for subtask', async () => {
      const inviteData = {
        inviterName: 'Jane Smith',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
        isSubtask: true,
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('throws an error if inviterName is missing for subtask', async () => {
      const inviteData = {
        taskTitle: 'Test subtask',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
        isSubtask: true,
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('throws an error if receivedBy is missing for subtask', async () => {
      const inviteData = {
        taskTitle: 'Test subtask',
        inviterName: 'Jane Smith',
        deadline: '2025-10-24T00:00:00.000Z',
        isSubtask: true,
      };

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow(
        'taskTitle, inviterName, and receivedBy are required'
      );
    });

    it('throws an error if Supabase insert fails for subtask notification', async () => {
      const inviteData = {
        taskTitle: 'Test subtask',
        inviterName: 'Jane Smith',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-456',
        isSubtask: true,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ error: { message: 'Network error' } }));

      await expect(service.createCollaborationInviteNotification(inviteData)).rejects.toThrow('Network error');
    });

    it('formats deadline correctly for subtask notification', async () => {
      const inviteData = {
        taskTitle: 'testing subtask notif rd 2',
        inviterName: 'Jane Smith',
        deadline: '2025-10-24T00:00:00.000Z',
        receivedBy: 'user-600',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '10',
        notification: 'Jane Smith invited you to collaborate on subtask "testing subtask notif rd 2". Due: 10/24/25, 12:00 AM',
        type: 'subtask notification',
        received_by: 'user-600',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toMatch(/Due: \d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2} (AM|PM)/);
      expect(result.notification).toContain('subtask "testing subtask notif rd 2"');
    });

    it('sets read_status to false for new subtask collaboration notification', async () => {
      const inviteData = {
        taskTitle: 'Implement feature X',
        inviterName: 'Project Lead',
        deadline: '2025-10-30T00:00:00.000Z',
        receivedBy: 'user-700',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '11',
        notification: 'Project Lead invited you to collaborate on subtask "Implement feature X". Due: 10/30/25, 12:00 AM',
        type: 'subtask notification',
        received_by: 'user-700',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.read_status).toBe(false);
    });
  });

  describe('Edge Cases for Collaboration Notifications', () => {
    it('handles special characters in task title', async () => {
      const inviteData = {
        taskTitle: 'Fix "bug" in <script> tag & validation',
        inviterName: 'Tech Lead',
        deadline: '2025-11-15T00:00:00.000Z',
        receivedBy: 'user-800',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '12',
        notification: 'Tech Lead invited you to collaborate on task "Fix "bug" in <script> tag & validation". Due: 11/15/25, 12:00 AM',
        type: 'task notification',
        received_by: 'user-800',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toContain('Fix "bug" in <script> tag & validation');
    });

    it('handles special characters in subtask title', async () => {
      const inviteData = {
        taskTitle: 'Test: API endpoint /users/{id} validation',
        inviterName: 'QA Engineer',
        deadline: null,
        receivedBy: 'user-900',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '13',
        notification: 'QA Engineer invited you to collaborate on subtask "Test: API endpoint /users/{id} validation". Due: No deadline',
        type: 'subtask notification',
        received_by: 'user-900',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toContain('Test: API endpoint /users/{id} validation');
      expect(result.type).toBe('subtask notification');
    });

    it('handles very long task titles', async () => {
      const longTitle = 'Implement comprehensive authentication system with OAuth2, JWT tokens, password reset functionality, email verification, and multi-factor authentication';
      const inviteData = {
        taskTitle: longTitle,
        inviterName: 'Sarah Williams',
        deadline: '2025-12-01T00:00:00.000Z',
        receivedBy: 'user-1000',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '14',
        notification: `Sarah Williams invited you to collaborate on task "${longTitle}". Due: 12/01/25, 12:00 AM`,
        type: 'task notification',
        received_by: 'user-1000',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toContain(longTitle);
    });

    it('handles inviter names with special characters', async () => {
      const inviteData = {
        taskTitle: 'Review code',
        inviterName: "O'Connor-Smith Jr.",
        deadline: '2025-10-28T00:00:00.000Z',
        receivedBy: 'user-1100',
        isSubtask: true,
      };

      const expectedNotification = {
        id: '15',
        notification: "O'Connor-Smith Jr. invited you to collaborate on subtask \"Review code\". Due: 10/28/25, 12:00 AM",
        type: 'subtask notification',
        received_by: 'user-1100',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toContain("O'Connor-Smith Jr.");
    });

    it('handles different date formats correctly', async () => {
      const inviteData = {
        taskTitle: 'End of year review',
        inviterName: 'Manager',
        deadline: '2025-12-31T23:59:59.000Z',
        receivedBy: 'user-1200',
        isSubtask: false,
      };

      const expectedNotification = {
        id: '16',
        notification: 'Manager invited you to collaborate on task "End of year review". Due: 12/31/25, 11:59 PM',
        type: 'task notification',
        received_by: 'user-1200',
        read_status: false,
      };

      supabaseClient.from.mockReturnValue(createSupabaseMock({ data: [expectedNotification] }));

      const result = await service.createCollaborationInviteNotification(inviteData);

      expect(result.notification).toMatch(/Due: \d{2}\/\d{2}\/\d{2}, \d{1,2}:\d{2} (AM|PM)/);
    });
  });

  describe('NotificationService - Additional methods', () => {
    let service;

    beforeEach(() => {
      service = new NotificationService({ supabase: supabaseClient });
      jest.clearAllMocks();
    });

    describe('createOrUpdateOverdueNotification', () => {
      let task, userId, notificationMessage;

      beforeEach(() => {
        jest.clearAllMocks();
        task = { id: 'task-1', title: 'Overdue Task', deadline: new Date(Date.now() - 86400000).toISOString() };
        userId = 'user-123';
        notificationMessage = `Task "${task.title}" is 1 day overdue!`;
      });

      it('creates a new overdue notification if none exists', async () => {
        const newNotif = { id: '100', notification: notificationMessage };

        supabaseClient.from
          .mockReturnValueOnce(createSupabaseMock({ data: [] })) // check existing
          .mockReturnValueOnce(createSupabaseMock({ data: [newNotif] })); // insert

        const result = await service.createOrUpdateOverdueNotification({ task, userId, notification: notificationMessage });

        expect(result).toEqual(newNotif);
        expect(supabaseClient.from).toHaveBeenCalledWith('notification');
      });

      it('updates existing overdue notification if message changed', async () => {
        const existing = {
          id: '200',
          notification: 'Old message',
          created_at: new Date().toISOString(),
        };

        const updatedNotification = { ...existing, notification: `Task "${task.title}" is 1 day overdue!` };

        supabaseClient.from
          .mockReturnValueOnce(createSupabaseMock({ data: existing })) // fetch existing
          .mockReturnValueOnce(createSupabaseMock({ data: [updatedNotification] })); // update

        const result = await service.createOrUpdateOverdueNotification({
          task,
          userId,
          notification: updatedNotification.notification,
        });

        expect(result).toEqual(updatedNotification);
      });

      it('returns null if task has no deadline', async () => {
        const taskWithoutDeadline = { id: 'task-3', title: 'No Deadline' };

        const result = await service.createOrUpdateOverdueNotification({
          task: taskWithoutDeadline,
          userId,
          notification: 'Task is overdue!',
        });

        expect(result).toBeNull();
      });
    });


    describe('createTaskAssignmentNotification', () => {
      it('creates task assignment notification successfully', async () => {
        const taskData = { title: 'Assign Task', deadline: '2025-10-25T00:00:00.000Z' };
        const assignerProfile = { fullname: 'Alice' };

        // Mock task fetch
        supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: taskData }));
        // Mock assigner profile fetch
        supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ data: assignerProfile }));
        // Mock createNotification
        service.createNotification = jest.fn().mockResolvedValue(true);

        const result = await service.createTaskAssignmentNotification('task-1', 'assigner-1', 'user-1');

        expect(result).toBe(true);
        expect(service.createNotification).toHaveBeenCalled();
      });

      it('returns false if task fetch fails', async () => {
        supabaseClient.from.mockReturnValueOnce(createSupabaseMock({ error: { message: 'DB error' } }));
        const result = await service.createTaskAssignmentNotification('task-1', 'assigner-1', 'user-1');
        expect(result).toBe(false); 
      });

    });

    describe('createProjectOwnershipChangeNotifications', () => {
      it('creates notifications for all recipients', async () => {
        const project = { title: 'Project X' };
        const collaborators = [{ collaborator_id: 'user-2' }, { collaborator_id: 'user-3' }];

        supabaseClient.from
          .mockReturnValueOnce(createSupabaseMock({ data: project }))          // project fetch
          .mockReturnValueOnce(createSupabaseMock({ data: { fullname: 'New Owner' } })) // new owner fetch
          .mockReturnValueOnce(createSupabaseMock({ data: collaborators }))   // collaborators fetch
          .mockReturnValueOnce(createSupabaseMock({ data: [] }));             // insert notifications

        const result = await service.createProjectOwnershipChangeNotifications({
          projectId: 'proj-1',
          currentOwnerId: 'user-1',
          newOwnerId: 'user-4'
        });

        expect(result).toBe(true);
        expect(supabaseClient.from).toHaveBeenCalledWith('notification');
      });

      it('returns false if insertion fails', async () => {
        const project = { title: 'Project X' };
        const collaborators = [{ collaborator_id: 'user-2' }];

        supabaseClient.from
          .mockReturnValueOnce(createSupabaseMock({ data: project })) 
          .mockReturnValueOnce(createSupabaseMock({ data: { fullname: 'New Owner' } }))
          .mockReturnValueOnce(createSupabaseMock({ data: collaborators }))
          .mockReturnValueOnce(createSupabaseMock({ error: { message: 'Insert failed' } }));

        const result = await service.createProjectOwnershipChangeNotifications({
          projectId: 'proj-1',
          currentOwnerId: 'user-1',
          newOwnerId: 'user-4'
        });

        expect(result).toBe(false);
      });
    });
  });

});