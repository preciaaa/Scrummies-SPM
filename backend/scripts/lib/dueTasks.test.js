// scripts/lib/dueTasks.test.js
import { jest } from "@jest/globals";
import * as dueTasksLib from "../../lib/dueTasks.js";

describe("Deadline notifier", () => {
  let notificationServiceInstance;
  let mockSupabase;
  let mockTasks;

  beforeEach(() => {
    // Reset tasks
    mockTasks = [
      {
        id: "task-1",
        title: "Task 1",
        owner: "user-1",
        createdBy: "user-2",
        status: "ongoing",
        deadline: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2h from now
      },
      {
        id: "task-2",
        title: "Task 2",
        owner: null,
        createdBy: "user-3",
        status: "unassigned",
        deadline: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(), // 3h from now
      },
    ];

    // Mock NotificationService
    notificationServiceInstance = {
      createNotification: jest.fn().mockResolvedValue(true),
    };

    // Chainable eq mock for notifications
    const eqMock = jest.fn().mockImplementation(() => ({
      eq: jest.fn().mockImplementation(() => ({
        eq: jest.fn().mockResolvedValue({ data: [], error: null }),
      })),
    }));

    // Mock select for notifications
    const selectMock = jest.fn().mockReturnValue({ eq: eqMock });

    // Mock supabase.from
    mockSupabase = {
      from: jest.fn().mockImplementation((table) => {
        if (table === "task") {
          return {
            select: jest.fn().mockReturnThis(),
            in: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            lte: jest.fn().mockResolvedValue({ data: mockTasks, error: null }),
          };
        } else if (table === "notification") {
          return { select: selectMock };
        }
      }),
    };
  });

  it("creates notifications for tasks due in the next 24 hours", async () => {
    const tasks = await dueTasksLib.checkUpcomingDeadlines(
      notificationServiceInstance,
      mockSupabase
    );

    // Should return our 2 mock tasks
    expect(tasks).toHaveLength(2);

    // Each task should trigger a notification
    expect(notificationServiceInstance.createNotification).toHaveBeenCalledTimes(2);

    // Verify one notification call
    expect(notificationServiceInstance.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "deadline_warning",
        received_by: expect.any(String),
        notification: expect.stringContaining("Task"),
      })
    );
  });

  it("does nothing if no tasks are due", async () => {
    // Return empty tasks
    const mockSupabase = {
      from: jest.fn(() => ({
        select: jest.fn(() => ({
          in: jest.fn(() => ({
            gte: jest.fn(() => ({
              lte: jest.fn().mockResolvedValue({ data: [], error: null }),
            })),
          })),
        })),
      })),
    };

    const tasks = await dueTasksLib.checkUpcomingDeadlines(
      notificationServiceInstance,
      mockSupabase
    );

    // Should return empty array
    expect(tasks).toHaveLength(0);

    // No notifications created
    expect(notificationServiceInstance.createNotification).not.toHaveBeenCalled();
  });
});

describe("Overdue notifier", () => {
  let notificationServiceInstance;
  let mockSupabase;
  let mockTasks;

  beforeEach(() => {
    mockTasks = [
      {
        id: "task-1",
        title: "Task 1",
        owner: "user-1",
        createdBy: "user-2",
        status: "ongoing",
        deadline: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      },
    ];

    notificationServiceInstance = {
      createNotification: jest.fn().mockResolvedValue(true),
    };

    mockSupabase = {
      from: jest.fn().mockImplementation((table) => {
        if (table === "task") {
          return {
            select: jest.fn().mockReturnThis(),
            lt: jest.fn().mockReturnThis(),
            is: jest.fn().mockResolvedValue({ data: mockTasks, error: null }),
          };
        } else if (table === "task_collaborators") {
          return {
            select: jest.fn().mockReturnThis(),
            eq: jest.fn().mockResolvedValue({ data: [], error: null }), // return empty collaborators
          };
        } else if (table === "notification") {
          return {
            insert: jest.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        return { select: jest.fn().mockReturnThis(), eq: jest.fn().mockResolvedValue({ data: [], error: null }) };
      }),
    };

  });

  it("creates notifications for overdue tasks", async () => {
    // Mark task as overdue
    mockTasks[0].deadline = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

    const tasks = await dueTasksLib.checkOverdueTasks(
      notificationServiceInstance,
      mockSupabase
    );

    expect(tasks).toHaveLength(1);
    expect(notificationServiceInstance.createNotification).toHaveBeenCalledTimes(1);
    expect(notificationServiceInstance.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "overdue_task",
        received_by: expect.any(String),
        notification: expect.stringContaining("Task"),
      })
    );
  });
});
