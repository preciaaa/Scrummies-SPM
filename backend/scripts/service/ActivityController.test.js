// scripts/service/ActivityController.test.js
import { jest } from "@jest/globals";
import ActivityController from "../../controllers/ActivityController.js";

describe("ActivityController", () => {
  let controller;
  let mockActivityService;
  let mockReq;
  let mockRes;

  beforeEach(() => {
    // Mock ActivityService
    mockActivityService = {
      logActivity: jest.fn(),
      getActivities: jest.fn(),
    };

    controller = new ActivityController({ ActivityService: mockActivityService });

    // Mock Express request and response objects
    mockReq = {
      body: {},
      query: {},
    };

    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("logActivity", () => {
    it("should successfully log activity with all required fields", async () => {
      const activityData = {
        type: "task_created",
        description: "Task created successfully",
        userId: 123,
        taskId: 456,
      };

      const mockActivity = {
        id: 1,
        type: "task_created",
        description: "Task created successfully",
        user_id: 123,
        task_id: 456,
        timestamp: new Date().toISOString(),
      };

      mockReq.body = activityData;
      mockActivityService.logActivity.mockResolvedValue(mockActivity);

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).toHaveBeenCalledWith({
        type: "task_created",
        description: "Task created successfully",
        userId: 123,
        taskId: 456,
      });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: "Activity successfully logged.",
        activity: mockActivity,
      });
    });

    it("should log activity without taskId", async () => {
      const activityData = {
        type: "project_created",
        description: "New project created",
        userId: 789,
      };

      const mockActivity = {
        id: 2,
        type: "project_created",
        description: "New project created",
        user_id: 789,
        task_id: null,
        timestamp: new Date().toISOString(),
      };

      mockReq.body = activityData;
      mockActivityService.logActivity.mockResolvedValue(mockActivity);

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).toHaveBeenCalledWith({
        type: "project_created",
        description: "New project created",
        userId: 789,
        taskId: null,
      });
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        message: "Activity successfully logged.",
        activity: mockActivity,
      });
    });

    it("should return 400 when type is missing", async () => {
      mockReq.body = {
        description: "Test description",
        userId: 123,
      };

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Missing required fields: type, description, and userId.",
      });
    });

    it("should return 400 when description is missing", async () => {
      mockReq.body = {
        type: "task_created",
        userId: 123,
      };

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Missing required fields: type, description, and userId.",
      });
    });

    it("should return 400 when userId is missing", async () => {
      mockReq.body = {
        type: "task_created",
        description: "Test description",
      };

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Missing required fields: type, description, and userId.",
      });
    });

    it("should return 400 when all required fields are missing", async () => {
      mockReq.body = {};

      await controller.logActivity(mockReq, mockRes);

      expect(mockActivityService.logActivity).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Missing required fields: type, description, and userId.",
      });
    });

    it("should handle service error with default 500 status", async () => {
      mockReq.body = {
        type: "task_created",
        description: "Test",
        userId: 123,
      };

      const error = new Error("Database connection failed");
      mockActivityService.logActivity.mockRejectedValue(error);

      await controller.logActivity(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Database connection failed",
      });
    });

    it("should handle service error with custom status code", async () => {
      mockReq.body = {
        type: "task_created",
        description: "Test",
        userId: 123,
      };

      const error = new Error("Not found");
      error.statusCode = 404;
      mockActivityService.logActivity.mockRejectedValue(error);

      await controller.logActivity(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Not found",
      });
    });

    it("should handle service returning error object (success: false)", async () => {
      mockReq.body = {
        type: "task_created",
        description: "Test",
        userId: 123,
      };

      const errorResponse = {
        success: false,
        message: "Failed to log activity: Invalid data",
      };

      mockActivityService.logActivity.mockResolvedValue(errorResponse);

      await controller.logActivity(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Failed to log activity: Invalid data",
      });
    });
  });

  describe("getActivities", () => {
    it("should retrieve activities without filters", async () => {
      const mockActivities = [
        {
          id: 1,
          type: "task_created",
          description: "Task 1 created",
          timestamp: new Date().toISOString(),
        },
        {
          id: 2,
          type: "task_updated",
          description: "Task 2 updated",
          timestamp: new Date().toISOString(),
        },
      ];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({
        type: undefined,
        taskId: undefined,
        userId: undefined,
        startDate: undefined,
        endDate: undefined,
      });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: mockActivities,
        count: 2,
      });
    });

    it("should filter activities by type", async () => {
      mockReq.query = { type: "task_created" };

      const mockActivities = [
        {
          id: 1,
          type: "task_created",
          description: "Task created",
          timestamp: new Date().toISOString(),
        },
      ];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({ type: "task_created" });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: mockActivities,
        count: 1,
      });
    });

    it("should filter activities by taskId", async () => {
      mockReq.query = { taskId: "123" };

      const mockActivities = [
        {
          id: 1,
          type: "task_updated",
          taskId: 123,
          timestamp: new Date().toISOString(),
        },
      ];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({ taskId: "123" });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: mockActivities,
        count: 1,
      });
    });

    it("should filter activities by userId", async () => {
      mockReq.query = { userId: "456" };

      const mockActivities = [];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({ userId: "456" });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: [],
        count: 0,
      });
    });

    it("should filter activities by date range", async () => {
      mockReq.query = {
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2025-01-31T23:59:59Z",
      };

      const mockActivities = [
        {
          id: 1,
          type: "task_created",
          timestamp: "2025-01-15T10:00:00Z",
        },
      ];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2025-01-31T23:59:59Z",
      });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: mockActivities,
        count: 1,
      });
    });

    it("should apply multiple filters together", async () => {
      mockReq.query = {
        type: "task_updated",
        taskId: "789",
        userId: "100",
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2025-01-31T23:59:59Z",
      };

      const mockActivities = [
        {
          id: 1,
          type: "task_updated",
          taskId: 789,
          userId: 100,
          timestamp: "2025-01-10T12:00:00Z",
        },
      ];

      mockActivityService.getActivities.mockResolvedValue(mockActivities);

      await controller.getActivities(mockReq, mockRes);

      expect(mockActivityService.getActivities).toHaveBeenCalledWith({
        type: "task_updated",
        taskId: "789",
        userId: "100",
        startDate: "2025-01-01T00:00:00Z",
        endDate: "2025-01-31T23:59:59Z",
      });
      expect(mockRes.json).toHaveBeenCalledWith({
        success: true,
        activities: mockActivities,
        count: 1,
      });
    });

    it("should handle service error with default 500 status", async () => {
      const error = new Error("Database query failed");
      mockActivityService.getActivities.mockRejectedValue(error);

      await controller.getActivities(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Database query failed",
      });
    });

    it("should handle service error with custom status code", async () => {
      const error = new Error("Unauthorized access");
      error.statusCode = 403;
      mockActivityService.getActivities.mockRejectedValue(error);

      await controller.getActivities(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Unauthorized access",
      });
    });
  });

  describe("handleError", () => {
    it("should handle errors through logActivity", async () => {
      mockReq.body = {
        type: "test",
        description: "test",
        userId: 1,
      };

      const error = new Error("Test error");
      error.statusCode = 418; // I'm a teapot
      mockActivityService.logActivity.mockRejectedValue(error);

      await controller.logActivity(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(418);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Test error",
      });
    });

    it("should handle errors through getActivities", async () => {
      const error = new Error("Another test error");
      error.statusCode = 503;
      mockActivityService.getActivities.mockRejectedValue(error);

      await controller.getActivities(mockReq, mockRes);

      expect(mockRes.status).toHaveBeenCalledWith(503);
      expect(mockRes.json).toHaveBeenCalledWith({
        success: false,
        error: "Another test error",
      });
    });
  });
});
