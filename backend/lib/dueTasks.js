// lib/dueTasks.js
import cron from "node-cron";
import { supabaseClient as supabase } from "./supabaseClient.js";
import NotificationService from "../services/NotificationService.js";

export async function checkUpcomingDeadlines(
  notificationService = null, // optional for tests
  supabaseInstance = null
) {
  const now = new Date();
  const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const supabaseClient = supabaseInstance ?? supabase;
  const notifier = notificationService ?? new NotificationService({ supabase: supabaseClient });

  const { data: tasks, error } = await supabaseClient
    .from("task")
    .select("id, title, owner, createdBy, status, deadline")
    .in("status", ["ongoing", "unassigned", "under review"])
    .gte("deadline", now.toISOString())
    .lte("deadline", next24h.toISOString());

  if (error) throw error;

  if (!tasks?.length) {
    console.log("📭 No upcoming deadlines found in next 24 hours.");
    return tasks;
  }

  console.log(`⚠️ Found ${tasks.length} task(s) with approaching deadlines.`);

  for (const task of tasks) {
    const recipientId = task.owner ?? task.createdBy;

    const { data: existingNotifications } = await supabaseClient
      .from("notification")
      .select("id")
      .eq("type", "deadline_warning")
      .eq("received_by", recipientId)
      .eq("task_id", task.id);

    if (!existingNotifications?.length) {
      const message = `Task "${task.title}" is due soon (${new Date(task.deadline).toLocaleString()}).`;
      try {
        await notifier.createNotification({
          notification: message,
          type: "deadline_warning",
          received_by: recipientId,
        });
        console.log(`✅ Notification created for task ${task.id}`);
      } catch (notifyError) {
        console.error(`❌ Failed to create notification for task ${task.id}:`, notifyError);
      }
    } else {
      console.log(`ℹ️ Notification already exists for task ${task.id}, skipping.`);
    }
  }

  console.log("✅ Deadline check finished.");

  return tasks;
}

export async function checkOverdueTasks(notificationService, supabase) {
  const now = new Date().toISOString();

  // Fetch tasks/subtasks that are overdue and not completed
  const { data: tasks, error } = await supabase
    .from("task")
    .select("*")
    .lt("deadline", now)
    .is("completed_datetime", null);

  if (error) {
    console.error("Error fetching overdue tasks:", error);
    return [];
  }

  for (const task of tasks) {
    const isSubtask = !!task.parent_task_id;

    // Determine recipients: owner + collaborators
    let recipients = [task.owner];

    const { data: collabs } = await supabase
      .from("task_collaborators")
      .select("collaborator_id")
      .eq("task_id", task.id);

    if (collabs?.length) {
      recipients = [...recipients, ...collabs.map(c => c.collaborator_id)];
    }

    // Remove duplicates and current user if needed
    const uniqueRecipients = [...new Set(recipients)];

    for (const userId of uniqueRecipients) {
      await notificationService.createNotification({
        type: "overdue_task",
        received_by: userId,
        notification: `${isSubtask ? "Subtask" : "Task"} "${task.title}" is overdue!`,
      });
    }
  }

  return tasks;
}

// Cron scheduling remains unchanged
if (process.env.NODE_ENV !== "test") {
  cron.schedule("0 * * * *", () => {
    console.log("🔔 Running scheduled deadline check...");
    checkUpcomingDeadlines().catch(err => console.error("❌ Cron job error:", err));
  });
}
