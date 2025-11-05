// scripts/service/ActivityService.test.js
import { jest } from "@jest/globals";
import ActivityService from "../../services/ActivityService.js";

describe("ActivityService", () => {
  let activityService;
  let mockSupabase;
  let mockAuthService;

  beforeEach(() => {
    // Mock AuthService
    mockAuthService = {
      // Add any methods if needed
    };

    // Mock Supabase client
    mockSupabase = {
      from: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
    };

    activityService = new ActivityService({
      supabase: mockSupabase,
      authService: mockAuthService,
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("createError", () => {
    it("should create an error with message and default status 500", () => {
      const error = activityService.createError("Test error");
      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe("Test error");
      expect(error.statusCode).toBe(500);
    });

    it("should create an error with custom status", () => {
      const error = activityService.createError("Not found", 404);
      expect(error.statusCode).toBe(404);
      expect(error.message).toBe("Not found");
    });
  });

  describe("logActivity", () => {
    it("should successfully log activity with all required fields", async () => {
      const mockActivity = {
        id: 1,
        type: "task_created",
        description: "New task created",
        user_id: 123,
        task_id: 456,
        timestamp: "2025-11-05T10:00:00Z",
      };

      mockSupabase.single.mockResolvedValue({ data: mockActivity, error: null });

      const result = await activityService.logActivity({
        type: "task_created",
        description: "New task created",
        userId: 123,
        taskId: 456,
      });

      expect(mockSupabase.from).toHaveBeenCalledWith("activity");
      expect(mockSupabase.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "task_created",
          description: "New task created",
          user_id: 123,
          task_id: 456,
          timestamp: expect.any(String),
        })
      );
      expect(mockSupabase.select).toHaveBeenCalledWith("*");
      expect(result).toEqual(mockActivity);
    });

    it("should log activity without taskId when not provided", async () => {
      const mockActivity = {
        id: 2,
        type: "project_created",
        description: "New project created",
        user_id: 789,
        task_id: null,
        timestamp: "2025-11-05T10:00:00Z",
      };

      mockSupabase.single.mockResolvedValue({ data: mockActivity, error: null });

      const result = await activityService.logActivity({
        type: "project_created",
        description: "New project created",
        userId: 789,
      });

      expect(mockSupabase.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "project_created",
          description: "New project created",
          user_id: 789,
          timestamp: expect.any(String),
        })
      );
      expect(mockSupabase.insert).toHaveBeenCalledWith(
        expect.not.objectContaining({
          task_id: expect.anything(),
        })
      );
      expect(result).toEqual(mockActivity);
    });

    it("should handle taskId as null explicitly", async () => {
      const mockActivity = {
        id: 3,
        type: "comment_added",
        description: "Comment added",
        user_id: 100,
        timestamp: "2025-11-05T10:00:00Z",
      };

      mockSupabase.single.mockResolvedValue({ data: mockActivity, error: null });

      await activityService.logActivity({
        type: "comment_added",
        description: "Comment added",
        userId: 100,
        taskId: null,
      });

      expect(mockSupabase.insert).toHaveBeenCalledWith(
        expect.not.objectContaining({
          task_id: expect.anything(),
        })
      );
    });

    it("should return error object when type is missing", async () => {
      const result = await activityService.logActivity({
        description: "Test",
        userId: 123,
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("Failed to log activity");
      expect(result.message).toContain("type");
    });

    it("should return error object when description is missing", async () => {
      const result = await activityService.logActivity({
        type: "test_type",
        userId: 123,
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("description");
    });

    it("should return error object when userId is missing", async () => {
      const result = await activityService.logActivity({
        type: "test_type",
        description: "Test description",
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("userId");
    });

    it("should return error object when multiple fields are missing", async () => {
      const result = await activityService.logActivity({
        userId: 123,
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("type");
      expect(result.message).toContain("description");
    });

    it("should handle database insert error", async () => {
      const dbError = {
        message: "Database connection failed",
        status: 503,
      };

      mockSupabase.single.mockResolvedValue({ data: null, error: dbError });

      const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();

      const result = await activityService.logActivity({
        type: "task_updated",
        description: "Task updated",
        userId: 123,
        taskId: 456,
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("Failed to log activity");
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Supabase insert error in logActivity:",
        dbError
      );

      consoleErrorSpy.mockRestore();
    });

    it("should include taskId when provided as 0", async () => {
      const mockActivity = {
        id: 4,
        type: "test_type",
        description: "Test",
        user_id: 123,
        task_id: 0,
        timestamp: "2025-11-05T10:00:00Z",
      };

      mockSupabase.single.mockResolvedValue({ data: mockActivity, error: null });

      await activityService.logActivity({
        type: "test_type",
        description: "Test",
        userId: 123,
        taskId: 0,
      });

      expect(mockSupabase.insert).toHaveBeenCalledWith(
        expect.objectContaining({
          task_id: 0,
        })
      );
    });
  });

  describe("getActivities", () => {
    const mockActivitiesData = [
      {
        id: 1,
        timestamp: "2025-11-05T10:00:00Z",
        type: "task_created",
        description: "Task created",
        task_id: 100,
        user_id: 200,
        task: { title: "Test Task 1" },
        user: { fullname: "John Doe" },
      },
      {
        id: 2,
        timestamp: "2025-11-05T09:00:00Z",
        type: "task_updated",
        description: "Task updated",
        task_id: 101,
        user_id: 201,
        task: { title: "Test Task 2" },
        user: { fullname: "Jane Smith" },
      },
    ];

    beforeEach(() => {
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lte: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      });
    });

    it("should fetch all activities without filters", async () => {
      const result = await activityService.getActivities({});

      expect(mockSupabase.from).toHaveBeenCalledWith("activity");
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: 1,
        type: "task_created",
        description: "Task created",
        taskId: 100,
        userId: 200,
        taskTitle: "Test Task 1",
        userName: "John Doe",
      });
    });

    it("should filter activities by type", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [mockActivitiesData[0]], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await activityService.getActivities({ type: "task_created" });

      expect(mockQuery.eq).toHaveBeenCalledWith("type", "task_created");
      expect(result).toHaveLength(1);
    });

    it("should filter activities by taskId", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [mockActivitiesData[0]], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({ taskId: "100" });

      expect(mockQuery.eq).toHaveBeenCalledWith("task_id", 100);
    });

    it("should filter activities by userId", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [mockActivitiesData[1]], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({ userId: "201" });

      expect(mockQuery.eq).toHaveBeenCalledWith("user_id", 201);
    });

    it("should filter activities by startDate", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({ startDate: "2025-11-01T00:00:00Z" });

      expect(mockQuery.gte).toHaveBeenCalledWith("timestamp", "2025-11-01T00:00:00Z");
    });

    it("should filter activities by endDate", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        lte: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({ endDate: "2025-11-30T23:59:59Z" });

      expect(mockQuery.lte).toHaveBeenCalledWith("timestamp", "2025-11-30T23:59:59Z");
    });

    it("should apply multiple filters together", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lte: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [mockActivitiesData[0]], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({
        type: "task_created",
        taskId: "100",
        userId: "200",
        startDate: "2025-11-01T00:00:00Z",
        endDate: "2025-11-30T23:59:59Z",
      });

      expect(mockQuery.eq).toHaveBeenCalledWith("type", "task_created");
      expect(mockQuery.eq).toHaveBeenCalledWith("task_id", 100);
      expect(mockQuery.eq).toHaveBeenCalledWith("user_id", 200);
      expect(mockQuery.gte).toHaveBeenCalledWith("timestamp", "2025-11-01T00:00:00Z");
      expect(mockQuery.lte).toHaveBeenCalledWith("timestamp", "2025-11-30T23:59:59Z");
    });

    it("should handle activities with missing task data", async () => {
      const activityWithoutTask = {
        id: 3,
        timestamp: "2025-11-05T08:00:00Z",
        type: "system_event",
        description: "System event",
        task_id: null,
        user_id: 300,
        task: null,
        user: { fullname: "Admin User" },
      };

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [activityWithoutTask], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await activityService.getActivities({});

      expect(result[0].taskTitle).toBe("Unknown Task");
      expect(result[0].userName).toBe("Admin User");
    });

    it("should handle activities with missing user data", async () => {
      const activityWithoutUser = {
        id: 4,
        timestamp: "2025-11-05T07:00:00Z",
        type: "automated_task",
        description: "Automated task",
        task_id: 400,
        user_id: null,
        task: { title: "Automated Task" },
        user: null,
      };

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: [activityWithoutUser], error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const result = await activityService.getActivities({});

      expect(result[0].taskTitle).toBe("Automated Task");
      expect(result[0].userName).toBe("System/Unknown User");
    });

    it("should ignore invalid taskId filter", async () => {
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      });

      const result = await activityService.getActivities({ taskId: "invalid" });

      // Should still return data, just without applying the filter
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it("should ignore invalid userId filter", async () => {
      mockSupabase.from.mockReturnValue({
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      });

      const result = await activityService.getActivities({ userId: "not-a-number" });

      // Should still return data, just without applying the filter
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it("should handle database query error", async () => {
      const dbError = {
        message: "Query failed",
        status: 500,
      };

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: null, error: dbError })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();

      await expect(activityService.getActivities({})).rejects.toThrow("Query failed");

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Supabase select error in getActivities:",
        dbError
      );

      consoleErrorSpy.mockRestore();
    });

    it("should order activities by timestamp descending", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        then: jest.fn((resolve) => resolve({ data: mockActivitiesData, error: null })),
      };

      mockSupabase.from.mockReturnValue(mockQuery);

      await activityService.getActivities({});

      expect(mockQuery.order).toHaveBeenCalledWith("timestamp", { ascending: false });
    });
  });
});
