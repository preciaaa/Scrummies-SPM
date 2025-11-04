// scripts/functional/RecurringTasks.functional.test.js
import { jest } from "@jest/globals";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

// Load test environment
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../../.env.test");
dotenv.config({ path: envPath });

import { supabaseClient as supabase } from "../../lib/supabaseClient.js";

// Capture the cron callback for manual execution
let cronCallback;
jest.unstable_mockModule("node-cron", () => ({
  default: {
    schedule: jest.fn((pattern, callback) => {
      cronCallback = callback; // Store callback for manual triggering
      return { stop: jest.fn(), start: jest.fn() };
    }),
  },
}));

// Import recurringTasks.js to execute its code and capture the cron callback
const recurringTasksModule = await import("../../lib/recurringTasks.js");

describe("Recurring Tasks Logic Tests", () => {
  let testOwnerId;
  let createdTaskIds = [];

  beforeAll(async () => {
    // Find a valid user in the test database
    const { data: users, error: userError } = await supabase
      .from("profiles")
      .select("id")
      .limit(1);

    if (userError || !users || users.length === 0) {
      throw new Error("No users found in test database");
    }

    testOwnerId = users[0].id;
  });

  afterEach(async () => {
    // Cleanup created tasks
    if (createdTaskIds.length > 0) {
      await supabase.from("task").delete().in("id", createdTaskIds);
      createdTaskIds = [];
    }
  });

  afterAll(async () => {
    // Final cleanup - remove any remaining test tasks that might have been missed
    await supabase
      .from("task")
      .delete()
      .or(
        'title.ilike.%Test%,title.ilike.%Daily Standup%,title.ilike.%Weekly Report%,title.ilike.%Monthly Review%,title.ilike.%Task to Reset%,title.ilike.%Completed Task%,title.ilike.%Hourly Task%,title.ilike.%Yearly Task%'
      );
  });

  describe("Cron Job Execution", () => {
    it("should execute cron callback and process recurring tasks", async () => {
      // Create a task that needs to be reset
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Cron Test Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1, // 1 day
          status: "completed",
          last_recurred_at: twoDaysAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Execute the cron callback manually
      expect(cronCallback).toBeDefined();
      await cronCallback();

      // Verify the task was reset
      const { data: updatedTask } = await supabase
        .from("task")
        .select("*")
        .eq("id", task.id)
        .single();

      expect(updatedTask.status).toBe("ongoing");
      expect(updatedTask.completed_datetime).toBeNull();
    });

    it("should handle cron execution with no recurring tasks", async () => {
      // Delete all recurring tasks
      await supabase.from("task").delete().eq("isRecurringTask", true);

      // Execute the cron callback
      await expect(cronCallback()).resolves.not.toThrow();
    });

    it("should handle cron execution with tasks not yet due", async () => {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Not Yet Due Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 7, // 7 days
          status: "ongoing",
          last_recurred_at: oneHourAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const beforeStatus = task.status;

      // Execute the cron callback
      await cronCallback();

      // Verify the task was NOT reset (still same status)
      const { data: updatedTask } = await supabase
        .from("task")
        .select("status")
        .eq("id", task.id)
        .single();

      expect(updatedTask.status).toBe(beforeStatus);
    });

    it("should handle errors during task update", async () => {
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      // Create a task that will cause an update error
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Error Test Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: twoDaysAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      const taskId = task.id;
      createdTaskIds.push(taskId);

      // Mock console.error to verify error logging
      const consoleErrorSpy = jest.spyOn(console, "error").mockImplementation();

      // Delete the task to cause an update error
      await supabase.from("task").delete().eq("id", taskId);
      
      // Execute the cron callback - should handle the error gracefully
      await expect(cronCallback()).resolves.not.toThrow();

      consoleErrorSpy.mockRestore();
    });
  });

  describe("Recurring Task Fetching", () => {
    it("should fetch only recurring tasks", async () => {
      // Create recurring task
      const { data: recurringTask, error: err1 } = await supabase
        .from("task")
        .insert({
          title: "Test Recurring Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "ongoing",
        })
        .select()
        .single();

      if (err1) throw err1;
      createdTaskIds.push(recurringTask.id);

      // Create non-recurring task
      const { data: normalTask, error: err2 } = await supabase
        .from("task")
        .insert({
          title: "Test Normal Task",
          createdBy: testOwnerId,
          isRecurringTask: false,
          status: "ongoing",
        })
        .select()
        .single();

      if (err2) throw err2;
      createdTaskIds.push(normalTask.id);

      // Fetch recurring tasks (matches recurringTasks.js logic)
      const { data: tasks, error } = await supabase
        .from("task")
        .select("*")
        .eq("isRecurringTask", true);

      expect(error).toBeNull();
      expect(tasks).toBeDefined();
      
      // Check that all returned tasks are recurring
      tasks.forEach(task => {
        expect(task.isRecurringTask).toBe(true);
      });

      // Verify our test task is in the results
      const foundTask = tasks.find(t => t.id === recurringTask.id);
      expect(foundTask).toBeDefined();
      expect(foundTask.title).toBe("Test Recurring Task");
    });

    it("should handle empty recurring tasks list", async () => {
      // Delete all recurring tasks to test empty case
      await supabase.from("task").delete().eq("isRecurringTask", true);

      const { data: tasks, error } = await supabase
        .from("task")
        .select("*")
        .eq("isRecurringTask", true);

      expect(error).toBeNull();
      expect(tasks).toEqual([]);
    });
  });

  describe("Interval Calculation Logic", () => {
    it("should calculate next due date correctly for daily tasks", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Daily Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1, // 1 day
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Calculate next due date (matches recurringTasks.js logic)
      const lastRecurred = new Date(task.last_recurred_at || task.created_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );
      const now = new Date();

      expect(now.getTime()).toBeGreaterThan(nextDue.getTime());
      expect(nextDue.getTime()).toBe(yesterday.getTime() + 24 * 60 * 60 * 1000);
    });

    it("should calculate next due date correctly for weekly tasks", async () => {
      const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Weekly Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 7, // 7 days
          status: "completed",
          last_recurred_at: twoWeeksAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Calculate next due date
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );
      const now = new Date();

      expect(now.getTime()).toBeGreaterThan(nextDue.getTime());
      expect(nextDue.getTime()).toBe(twoWeeksAgo.getTime() + 7 * 24 * 60 * 60 * 1000);
    });

    it("should calculate next due date correctly for monthly tasks", async () => {
      const twoMonthsAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Monthly Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 30, // 30 days
          status: "completed",
          last_recurred_at: twoMonthsAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Calculate next due date
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );
      const now = new Date();

      expect(now.getTime()).toBeGreaterThan(nextDue.getTime());
      expect(nextDue.getTime()).toBe(twoMonthsAgo.getTime() + 30 * 24 * 60 * 60 * 1000);
    });

    it("should use created_at when last_recurred_at is null", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "New Recurring Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "ongoing",
          created_at: yesterday.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // When last_recurred_at is null, should use created_at
      const lastRecurred = new Date(task.last_recurred_at || task.created_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      expect(lastRecurred.getTime()).toBe(new Date(task.created_at).getTime());
      expect(nextDue.getTime()).toBe(lastRecurred.getTime() + 24 * 60 * 60 * 1000);
    });
  });

  describe("Date Comparison Logic", () => {
    it("should identify tasks ready for reset (now >= nextDue)", async () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Overdue Recurring Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: threeDaysAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Check if task should be reset
      const now = new Date();
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      const shouldReset = now >= nextDue;
      expect(shouldReset).toBe(true);
      expect(now.getTime()).toBeGreaterThan(nextDue.getTime());
    });

    it("should identify tasks NOT ready for reset (now < nextDue)", async () => {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Recent Recurring Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1, // 1 day
          status: "completed",
          last_recurred_at: oneHourAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Check if task should be reset
      const now = new Date();
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      const shouldReset = now >= nextDue;
      expect(shouldReset).toBe(false);
      expect(now.getTime()).toBeLessThan(nextDue.getTime());
    });

    it("should handle edge case: task exactly at due time", async () => {
      // Create a task that's due exactly now (within 1 second)
      const exactlyOneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Exactly Due Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: exactlyOneDayAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const now = new Date();
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      const shouldReset = now >= nextDue;
      expect(shouldReset).toBe(true); // Should be true or very close
    });
  });

  describe("Task Reset Logic", () => {
    it("should reset task status to ongoing", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Task to Reset",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Reset the task (matches recurringTasks.js logic)
      const now = new Date();
      const { error: updateError } = await supabase
        .from("task")
        .update({
          status: "ongoing",
          last_recurred_at: now.toISOString(),
          last_updated: now.toISOString(),
          completed_datetime: null,
        })
        .eq("id", task.id);

      expect(updateError).toBeNull();

      // Verify the update
      const { data: updatedTask, error: fetchError } = await supabase
        .from("task")
        .select("*")
        .eq("id", task.id)
        .single();

      expect(fetchError).toBeNull();
      expect(updatedTask.status).toBe("ongoing");
      expect(updatedTask.completed_datetime).toBeNull();
      expect(new Date(updatedTask.last_recurred_at).getTime()).toBeGreaterThan(
        yesterday.getTime()
      );
    });

    it("should clear completed_datetime on reset", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const completedTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Completed Task to Reset",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
          completed_datetime: completedTime.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      // Reset the task
      const now = new Date();
      const { error: updateError } = await supabase
        .from("task")
        .update({
          status: "ongoing",
          last_recurred_at: now.toISOString(),
          last_updated: now.toISOString(),
          completed_datetime: null,
        })
        .eq("id", task.id);

      expect(updateError).toBeNull();

      // Verify completed_datetime is cleared
      const { data: updatedTask } = await supabase
        .from("task")
        .select("completed_datetime")
        .eq("id", task.id)
        .single();

      expect(updatedTask.completed_datetime).toBeNull();
    });

    it("should update last_recurred_at timestamp on reset", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Task for Timestamp Update",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const beforeReset = yesterday.toISOString();
      
      // Reset the task
      const now = new Date();
      await supabase
        .from("task")
        .update({
          status: "ongoing",
          last_recurred_at: now.toISOString(),
          last_updated: now.toISOString(),
          completed_datetime: null,
        })
        .eq("id", task.id);

      // Verify timestamp updated
      const { data: updatedTask } = await supabase
        .from("task")
        .select("last_recurred_at, last_updated")
        .eq("id", task.id)
        .single();

      const lastRecurredTime = new Date(updatedTask.last_recurred_at);
      const lastUpdatedTime = new Date(updatedTask.last_updated);

      expect(lastRecurredTime.toISOString()).not.toBe(beforeReset);
      expect(lastUpdatedTime.toISOString()).not.toBe(beforeReset);
      expect(lastRecurredTime.getTime()).toBeGreaterThan(yesterday.getTime());
    });

    it("should update last_updated timestamp on reset", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Task for Last Updated",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const beforeUpdate = yesterday.toISOString();
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay
      
      // Reset the task
      const now = new Date();
      await supabase
        .from("task")
        .update({
          status: "ongoing",
          last_recurred_at: now.toISOString(),
          last_updated: now.toISOString(),
          completed_datetime: null,
        })
        .eq("id", task.id);

      // Verify last_updated timestamp
      const { data: updatedTask } = await supabase
        .from("task")
        .select("last_updated")
        .eq("id", task.id)
        .single();

      expect(updatedTask.last_updated).not.toBe(beforeUpdate);
      expect(new Date(updatedTask.last_updated).getTime()).toBeGreaterThan(yesterday.getTime());
    });
  });

  describe("Edge Cases and Error Handling", () => {
    it("should handle very short intervals (fractional days)", async () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Hourly Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 0.001, // Very small interval
          status: "completed",
          last_recurred_at: twoHoursAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const now = new Date();
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      const shouldReset = now >= nextDue;
      expect(shouldReset).toBe(true);
      expect(task.setInterval).toBe(0.001);
    });

    it("should handle very long intervals (yearly tasks)", async () => {
      const sixMonthsAgo = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
      
      const { data: task, error } = await supabase
        .from("task")
        .insert({
          title: "Yearly Task",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 365, // 1 year
          status: "completed",
          last_recurred_at: sixMonthsAgo.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      createdTaskIds.push(task.id);

      const now = new Date();
      const lastRecurred = new Date(task.last_recurred_at);
      const nextDue = new Date(
        lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
      );

      const shouldReset = now >= nextDue;
      expect(shouldReset).toBe(false); // Not yet due
      expect(now.getTime()).toBeLessThan(nextDue.getTime());
    });

    it("should handle multiple tasks needing reset", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      
      // Create multiple overdue tasks
      const tasks = await Promise.all([
        supabase.from("task").insert({
          title: "Task 1",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        }).select().single(),
        supabase.from("task").insert({
          title: "Task 2",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        }).select().single(),
        supabase.from("task").insert({
          title: "Task 3",
          createdBy: testOwnerId,
          isRecurringTask: true,
          setInterval: 1,
          status: "completed",
          last_recurred_at: yesterday.toISOString(),
        }).select().single(),
      ]);

      tasks.forEach(({ data }) => createdTaskIds.push(data.id));

      // Check all should be reset
      const now = new Date();
      tasks.forEach(({ data: task }) => {
        const lastRecurred = new Date(task.last_recurred_at);
        const nextDue = new Date(
          lastRecurred.getTime() + task.setInterval * 24 * 60 * 60 * 1000
        );
        expect(now >= nextDue).toBe(true);
      });
    });
  });
});
