// scripts/lib/dueTasks.test.js
import { jest } from "@jest/globals";
import * as dueTasksLib from "../../lib/dueTasks.js";

describe("Deadline notifier", () => {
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
      {
        id: "task-2",
        title: "Task 2",
        owner: null,
        createdBy: "user-3",
        status: "unassigned",
        deadline: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
      },
    ];

    notificationServiceInstance = {
      createNotification: jest.fn().mockResolvedValue(true),
    };

    mockSupabase = {
      from: jest.fn((table) => {
        if (table === "task") {
          return {
            select: jest.fn().mockReturnThis(),
            in: jest.fn().mockReturnThis(),
            gte: jest.fn().mockReturnThis(),
            lte: jest.fn().mockResolvedValue({ data: mockTasks, error: null }),
          };
        }
        if (table === "notification") {
          return {
            select: jest.fn(() => ({
              eq: jest.fn(() => ({
                eq: jest.fn(() => ({
                  eq: jest.fn(() => ({
                    gte: jest.fn().mockResolvedValue({ data: [], error: null }),
                  })),
                })),
              })),
            })),
          };
        }
        return { select: jest.fn().mockReturnThis() };
      }),
    };
  });

  it("creates notifications for tasks due in the next 24 hours, including fallback for null owner", async () => {
    const tasks = await dueTasksLib.checkUpcomingDeadlines(
      notificationServiceInstance,
      mockSupabase
    );

    expect(tasks).toHaveLength(2);
    expect(notificationServiceInstance.createNotification).toHaveBeenCalledTimes(2);

    const calls = notificationServiceInstance.createNotification.mock.calls.map(c => c[0]);
    const recipients = calls.map(c => c.received_by);
    expect(recipients).toContain("user-1");
    expect(recipients).toContain("user-3"); // fallback from createdBy
  });

  it("does nothing if no tasks are due", async () => {
    const emptyMockSupabase = {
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
      emptyMockSupabase
    );

    expect(tasks).toHaveLength(0);
    expect(notificationServiceInstance.createNotification).not.toHaveBeenCalled();
  });
});

describe("Overdue notifier", () => {
  let notificationServiceInstance;
  let mockSupabase;
  let mockTasks;
  let mockProfiles;

  beforeEach(() => {
    // Sample overdue tasks
    mockTasks = [
      {
        id: "task-1",
        title: "Task 1",
        owner: "user-1",
        createdBy: "user-2",
        status: "ongoing",
        deadline: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        parent_task_id: null,
      },
      {
        id: "task-2",
        title: "Task 2",
        owner: null,
        createdBy: "user-3",
        status: "unassigned",
        deadline: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
        parent_task_id: null,
      },
    ];

    // Profiles including managers
    mockProfiles = [
      { id: "user-1", role_id: 3, department_id: 10, fullname: "Alice" },
      { id: "user-3", role_id: 3, department_id: 20, fullname: "Charlie" },
      { id: "user-99", role_id: 2, department_id: 10, fullname: "Bob" },
    ];

    // Mock notification service
    notificationServiceInstance = {
      createOrUpdateOverdueNotification: jest.fn().mockResolvedValue(true),
    };

    const chainableQuery = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn(function (col, val) {
        // If querying role_id=2, return managers
        if (col === "role_id" && val === 2) {
          return this; 
        }
        return this;
      }),
      in: jest.fn(function (col, vals) {
        return this; 
      }),
      gte: jest.fn(function () { return this; }),
      lte: jest.fn(function () { return this; }),
      lt: jest.fn(function () { return this; }),
      is: jest.fn(function () { return this; }),
      
      then: jest.fn(function (resolve) {
        if (this._table === "task") resolve({ data: mockTasks, error: null });
        else if (this._table === "task_collaborator") resolve({ data: [], error: null });
        else if (this._table === "profiles") resolve({ data: mockProfiles, error: null });
        else if (this._table === "notification") resolve({ data: [], error: null });
      }),
    };

    // Supabase mock
    mockSupabase = {
      from: jest.fn((table) => {
        const query = Object.create(chainableQuery);
        query._table = table;
        return query;
      }),
    };
  });

  it("creates notifications for overdue tasks including managers and fallback for null owner", async () => {
    const tasks = await dueTasksLib.checkOverdueTasks(
      notificationServiceInstance,
      mockSupabase
    );

    // Ensure both tasks were processed
    expect(tasks).toHaveLength(2);

    const calls = notificationServiceInstance.createOrUpdateOverdueNotification.mock.calls.map(c => c[0]);
    const recipients = calls.map(c => c.userId);

    // Owner, fallback createdBy, and manager must be included
    expect(recipients).toContain("user-1");
    expect(recipients).toContain("user-3");
    expect(recipients).toContain("user-99");

    // Check structure of each notification
    calls.forEach(call => {
      expect(call).toEqual(expect.objectContaining({
        task: expect.any(Object),
        userId: expect.any(String),
        isSubtask: expect.any(Boolean),
      }));
      expect(call.assigneeName === null || typeof call.assigneeName === "string").toBe(true);
    });
  });
});