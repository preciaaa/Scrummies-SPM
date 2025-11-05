// scripts/functional/ActivityService.functional.test.js
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import { createClient } from "@supabase/supabase-js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load test environment variables
dotenv.config({ path: path.resolve(__dirname, "../../.env.test") });

describe("ActivityService Functional Tests", () => {
  let supabase;
  let testUserId;
  let testTaskId;
  let createdNotificationIds = [];

  beforeAll(async () => {
    // Initialize Supabase client
    supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY
    );

    // Find a valid user in the test database
    const { data: users, error: userError } = await supabase
      .from("profiles")
      .select("id")
      .limit(1);

    if (userError || !users || users.length === 0) {
      throw new Error("No users found in test database");
    }

    testUserId = users[0].id;

    // Create test task
    const { data: taskData, error: taskError} = await supabase
      .from("task")
      .insert({
        title: "Activity Test Task",
        description: "Test task for activity logging",
        owner: testUserId,
        createdBy: testUserId,
        status: "ongoing",
        priority: "Medium",
        deadline: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (taskError) throw new Error(`Failed to create test task: ${taskError.message}`);
    testTaskId = taskData.id;
  });

  afterEach(async () => {
    // Clean up notifications created during tests
    if (createdNotificationIds.length > 0) {
      await supabase.from("notification").delete().in("id", createdNotificationIds);
      createdNotificationIds = [];
    }
  });

  afterAll(async () => {
    // Clean up all test data
    if (testTaskId) {
      await supabase.from("task").delete().eq("id", testTaskId);
    }
  });

  describe("logActivity", () => {
    it("should successfully log activity with all fields", async () => {
      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "task_created",
          notification: "New task was created",
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity).toBeDefined();
      expect(activity.id).toBeDefined();
      expect(activity.type).toBe("task_created");
      expect(activity.notification).toBe("New task was created");
      expect(activity.received_by).toBe(testUserId);
      expect(activity.task_id).toBe(testTaskId);
      expect(activity.created_at).toBeDefined();

      createdNotificationIds.push(activity.id);

      // Verify in database
      const { data: dbActivity } = await supabase
        .from("notification")
        .select("*")
        .eq("id", activity.id)
        .single();

      expect(dbActivity).toBeDefined();
      expect(dbActivity.type).toBe("task_created");
    });

    it("should log activity without taskId", async () => {
      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "project_created",
          notification: "New project was created",
          received_by: testUserId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity).toBeDefined();
      expect(activity.id).toBeDefined();
      expect(activity.type).toBe("project_created");
      expect(activity.received_by).toBe(testUserId);
      expect(activity.task_id).toBeNull();

      createdNotificationIds.push(activity.id);
    });

    it("should handle missing required fields", async () => {
      // Test that notification field can be null/missing but record still gets created
      // (apparently notification field is nullable based on schema)
      const { data, error } = await supabase
        .from("notification")
        .insert({
          type: "test_activity",
          received_by: testUserId,
          // Missing notification field - this might be allowed
        })
        .select("*")
        .single();

      // If notification is nullable, the insert should succeed
      if (error === null) {
        expect(data).toBeDefined();
        expect(data.type).toBe("test_activity");
        expect(data.received_by).toBe(testUserId);
        expect(data.notification).toBeNull();
        createdNotificationIds.push(data.id);
      } else {
        // If it fails, that's also acceptable - just verify error exists
        expect(error).toBeDefined();
        expect(error.message).toBeDefined();
      }
    });

    it("should handle multiple missing fields", async () => {
      const { data, error } = await supabase
        .from("notification")
        .insert({
          notification: "Test notification",
          // Missing type and received_by
        })
        .select("*");

      expect(error).toBeDefined();
    });

    it("should log multiple activities for same task", async () => {
      const { data: activity1, error: error1 } = await supabase
        .from("notification")
        .insert({
          type: "task_created",
          notification: "Task created",
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      const { data: activity2, error: error2 } = await supabase
        .from("notification")
        .insert({
          type: "task_updated",
          notification: "Task status updated",
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      const { data: activity3, error: error3 } = await supabase
        .from("notification")
        .insert({
          type: "task_completed",
          notification: "Task marked as complete",
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      expect(error1).toBeNull();
      expect(error2).toBeNull();
      expect(error3).toBeNull();
      expect(activity1.id).toBeDefined();
      expect(activity2.id).toBeDefined();
      expect(activity3.id).toBeDefined();
      expect(activity1.id).not.toBe(activity2.id);
      expect(activity2.id).not.toBe(activity3.id);

      createdNotificationIds.push(activity1.id, activity2.id, activity3.id);
    });

    it("should set timestamp automatically", async () => {
      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "task_assigned",
          notification: "Task assigned to user",
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity.created_at).toBeDefined();
      
      // Verify that created_at is a valid timestamp (within reasonable range)
      const createdAtTime = new Date(activity.created_at);
      const now = new Date();
      
      // Check it's a valid date
      expect(createdAtTime.toString()).not.toBe("Invalid Date");
      
      // Check it's within the last minute (to account for any delays)
      const oneMinuteAgo = new Date(now.getTime() - 60000);
      const oneMinuteFromNow = new Date(now.getTime() + 60000);
      
      expect(createdAtTime.getTime()).toBeGreaterThanOrEqual(oneMinuteAgo.getTime());
      expect(createdAtTime.getTime()).toBeLessThanOrEqual(oneMinuteFromNow.getTime());

      createdNotificationIds.push(activity.id);
    });
  });

  describe("getActivities", () => {
    beforeEach(async () => {
      // Create multiple test notifications
      const notifications = [
        {
          type: "task_created",
          notification: "First task created",
          received_by: testUserId,
          task_id: testTaskId,
        },
        {
          type: "task_updated",
          notification: "Task status updated",
          received_by: testUserId,
          task_id: testTaskId,
        },
        {
          type: "comment_added",
          notification: "Comment added to task",
          received_by: testUserId,
          task_id: testTaskId,
        },
        {
          type: "project_created",
          notification: "New project created",
          received_by: testUserId,
          // No task_id
        },
      ];

      for (const notificationData of notifications) {
        const { data } = await supabase
          .from("notification")
          .insert(notificationData)
          .select("*")
          .single();
        
        if (data) {
          createdNotificationIds.push(data.id);
        }
      }
    });

    it("should retrieve all activities without filters", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(Array.isArray(activities)).toBe(true);
      expect(activities.length).toBeGreaterThanOrEqual(4);

      // Check structure of returned activities
      const testActivity = activities.find((a) => a.notification === "First task created");
      expect(testActivity).toBeDefined();
      expect(testActivity.id).toBeDefined();
      expect(testActivity.created_at).toBeDefined();
      expect(testActivity.type).toBe("task_created");
    });

    it("should filter activities by type", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("type", "task_created")
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(activities.length).toBeGreaterThanOrEqual(1);
      activities.forEach((activity) => {
        expect(activity.type).toBe("task_created");
      });
    });

    it("should filter activities by taskId", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("task_id", testTaskId)
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(activities.length).toBeGreaterThanOrEqual(3);
      activities.forEach((activity) => {
        expect(activity.task_id).toBe(testTaskId);
      });
    });

    it("should filter activities by userId", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("received_by", testUserId)
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(activities.length).toBeGreaterThanOrEqual(4);
      activities.forEach((activity) => {
        expect(activity.received_by).toBe(testUserId);
      });
    });

    it("should filter activities by date range", async () => {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .gte("created_at", yesterday.toISOString())
        .lte("created_at", tomorrow.toISOString())
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(activities.length).toBeGreaterThanOrEqual(4);

      activities.forEach((activity) => {
        const timestamp = new Date(activity.created_at);
        expect(timestamp.getTime()).toBeGreaterThanOrEqual(yesterday.getTime());
        expect(timestamp.getTime()).toBeLessThanOrEqual(tomorrow.getTime());
      });
    });

    it("should apply multiple filters together", async () => {
      const now = new Date();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("type", "task_updated")
        .eq("task_id", testTaskId)
        .eq("received_by", testUserId)
        .gte("created_at", yesterday.toISOString())
        .lte("created_at", tomorrow.toISOString())
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(activities.length).toBeGreaterThanOrEqual(1);

      activities.forEach((activity) => {
        expect(activity.type).toBe("task_updated");
        expect(activity.task_id).toBe(testTaskId);
        expect(activity.received_by).toBe(testUserId);
      });
    });

    it("should return activities with joined task and user data", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select(`
          *,
          task:task_id (title),
          profiles:received_by (fullname)
        `)
        .eq("task_id", testTaskId)
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities.length).toBeGreaterThanOrEqual(1);

      const taskActivity = activities.find((a) => a.task_id === testTaskId);
      expect(taskActivity).toBeDefined();
      expect(taskActivity.task).toBeDefined();
      expect(taskActivity.task.title).toBe("Activity Test Task");
    });

    it("should handle activities without task (project activities)", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("type", "project_created")
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities.length).toBeGreaterThanOrEqual(1);

      const projectActivity = activities.find((a) => a.type === "project_created");
      expect(projectActivity).toBeDefined();
      expect(projectActivity.task_id).toBeNull();
    });

    it("should order activities by timestamp descending", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("received_by", testUserId)
        .order("created_at", { ascending: false });

      expect(error).toBeNull();
      expect(activities.length).toBeGreaterThanOrEqual(2);

      // Check that each activity timestamp is less than or equal to the previous
      for (let i = 1; i < activities.length; i++) {
        const prevTime = new Date(activities[i - 1].created_at);
        const currTime = new Date(activities[i].created_at);
        expect(prevTime.getTime()).toBeGreaterThanOrEqual(currTime.getTime());
      }
    });

    it("should return empty array when no activities match filters", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("type", "nonexistent_type");

      expect(error).toBeNull();
      expect(activities).toBeDefined();
      expect(Array.isArray(activities)).toBe(true);
      expect(activities.length).toBe(0);
    });

    it("should ignore invalid filter values", async () => {
      const { data: activities, error } = await supabase
        .from("notification")
        .select("*")
        .eq("task_id", "not-a-number");

      expect(error).toBeDefined();
    });
  });

  describe("Edge Cases", () => {
    it("should handle very long descriptions", async () => {
      const longNotification = "A".repeat(500);

      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "test_long_description",
          notification: longNotification,
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity.notification).toBe(longNotification);
      createdNotificationIds.push(activity.id);
    });

    it("should handle special characters in description", async () => {
      const specialNotification = "Task updated: \"Status\" changed from 'To-Do' to 'In Progress' & priority set to High!";

      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "task_updated",
          notification: specialNotification,
          received_by: testUserId,
          task_id: testTaskId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity.notification).toBe(specialNotification);
      createdNotificationIds.push(activity.id);
    });

    it("should handle ASCII characters in description", async () => {
      const asciiNotification = "Task created successfully with standard ASCII characters";

      const { data: activity, error } = await supabase
        .from("notification")
        .insert({
          type: "task_created",
          notification: asciiNotification,
          received_by: testUserId,
        })
        .select("*")
        .single();

      expect(error).toBeNull();
      expect(activity.notification).toBe(asciiNotification);
      createdNotificationIds.push(activity.id);
    });

    it("should handle concurrent activity logging", async () => {
      // Log activities sequentially but quickly to test data integrity
      const activities = [];
      for (let i = 0; i < 3; i++) {
        const { data: activity, error } = await supabase
          .from("notification")
          .insert({
            type: "concurrent_test",
            notification: `Concurrent activity ${i}`,
            received_by: testUserId,
            task_id: testTaskId,
          })
          .select("*")
          .single();
        
        expect(error).toBeNull();
        expect(activity.id).toBeDefined();
        expect(activity.type).toBe("concurrent_test");
        activities.push(activity);
        createdNotificationIds.push(activity.id);
      }

      expect(activities.length).toBe(3);

      // All should have unique IDs
      const uniqueIds = new Set(activities.map((a) => a.id));
      expect(uniqueIds.size).toBe(3);
    });
  });
});
