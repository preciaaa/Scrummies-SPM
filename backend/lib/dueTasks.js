// lib/dueTasks.js
import cron from "node-cron";
import { supabaseClient as supabase } from "./supabaseClient.js";
import NotificationService from "../services/NotificationService.js";

console.log("🚀 Due tasks scheduler starting...");

export async function checkUpcomingDeadlines(
  notificationService = null,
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
    return [];
  }

  console.log(`⚠️ Found ${tasks.length} task(s) with approaching deadlines.`);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0); // for "once per day" check

  for (const task of tasks) {
    const recipientId = task.owner ?? task.createdBy;
    if (!recipientId) continue;

    const { data: existingNotifications } = await supabaseClient
      .from("notification")
      .select("id")
      .eq("type", "deadline_warning")
      .eq("received_by", recipientId)
      .eq("task_id", task.id)
      .gte("created_at", startOfToday.toISOString()); // only notifications today

    if (!existingNotifications?.length) {
      const message = `Task "${task.title}" is due soon (${new Date(task.deadline).toLocaleString()}).`;
      try {
        await notifier.createNotification({
          notification: message,
          type: "deadline_warning",
          received_by: recipientId,
          task_id: task.id,
        });
        console.log(`✅ Notification created for task ${task.id}`);
      } catch (notifyError) {
        console.error(`❌ Failed to create notification for task ${task.id}:`, notifyError);
      }
    } else {
      console.log(`ℹ️ Notification already sent today for task ${task.id}, skipping.`);
    }
  }

  console.log("✅ Deadline check finished.");
  return tasks;
}

export async function checkOverdueTasks(notificationService, supabaseInstance = null) {
  const supabaseClient = supabaseInstance ?? supabase;
  const notifier = notificationService ?? new NotificationService({ supabase: supabaseClient });

  const now = new Date().toISOString();

  // 1️⃣ Fetch overdue, incomplete tasks
  const { data: tasks, error } = await supabaseClient
    .from("task")
    .select("*")
    .in("status", ["ongoing", "unassigned", "under review"])
    .lt("deadline", now)
    .is("completed_datetime", null);

  if (error) {
    console.error("❌ Error fetching overdue tasks:", error);
    return [];
  }

  if (!tasks?.length) {
    console.log("📭 No overdue tasks found.");
    return [];
  }

  console.log(`⚠️ Found ${tasks.length} overdue task(s).`);

  // 2️⃣ Preload managers by department
  const { data: allManagers, error: mgrError } = await supabaseClient
    .from("profiles")
    .select("id, department_id")
    .eq("role_id", 2);

  if (mgrError) {
    console.error("❌ Error fetching managers:", mgrError);
    return [];
  }

  const managersByDept =
    allManagers?.reduce((map, m) => {
      if (!map[m.department_id]) map[m.department_id] = [];
      map[m.department_id].push(m.id);
      return map;
    }, {}) ?? {};

  // 3️⃣ Iterate each overdue task
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0); // only send once per day

  for (const task of tasks) {
    const isSubtask = !!task.parent_task_id;

    // --- Gather owner + collaborators
    let recipients = [task.owner ?? task.createdBy];

    const { data: collabs, error: collabError } = await supabaseClient
      .from("task_collaborator")
      .select("collaborator_id")
      .eq("task_id", task.id);

    if (collabError) console.error("Error fetching collaborators:", collabError);
    else if (collabs?.length) recipients.push(...collabs.map(c => c.collaborator_id));

    // --- Clean recipients
    recipients = recipients.filter(Boolean);
    if (!recipients.length) {
      console.log(`ℹ️ Task ${task.id} has no valid recipients, skipping.`);
      continue;
    }

    // --- Get recipient profiles
    const { data: profiles, error: profileError } = await supabaseClient
      .from("profiles")
      .select("id, role_id, department_id, fullname")
      .in("id", recipients);

    if (profileError) {
      console.error("Error fetching profiles:", profileError);
      continue;
    }

    const allRecipients = new Set(recipients);

    // --- Add managers for employees
    for (const profile of profiles) {
      if (profile.role_id === 3 && profile.department_id) {
        const deptManagers = managersByDept[profile.department_id];
        if (deptManagers?.length) deptManagers.forEach(id => allRecipients.add(id));
      }
    }

    // --- Calculate overdue days
    const deadlineDate = new Date(task.deadline);
    const nowDate = new Date();
    const diffDays = Math.ceil((nowDate - deadlineDate) / (1000 * 60 * 60 * 24));

    // --- Send notifications (once per user per day per task)
    let sent = false;
    for (const userId of allRecipients) {
      try {
        const { data: existingNotifications } = await supabaseClient
          .from("notification")
          .select("id")
          .eq("type", "deadline_overdue")
          .eq("received_by", userId)
          .eq("task_id", task.id)
          .gte("created_at", startOfToday.toISOString());

        if (existingNotifications?.length) continue;

        const assigneeProfile = profiles.find(p => p.id === task.owner);
        const assigneeName = assigneeProfile?.fullname ?? null;

        await notifier.createOrUpdateOverdueNotification({
          task,
          userId,
          isSubtask,
          assigneeName,
          notification: `Task "${task.title}" is overdue by ${diffDays} day${diffDays > 1 ? 's' : ''}.`,
        });

        sent = true;
      } catch (err) {
        console.error(`❌ Failed to send overdue notification:`, err);
      }
    }

    if (sent)
      console.log(`✅ Overdue notification sent for task "${task.title}" (overdue by ${diffDays} day${diffDays > 1 ? 's' : ''})`);
  }

  console.log("✅ Overdue task check finished.");
  return tasks;
}


// Cron Scheduling
if (process.env.NODE_ENV !== "test") {
  // Every minute: upcoming deadlines (safe with "once per day" logic)
  cron.schedule("* * * * *", () => {
    console.log("🔔 Running scheduled deadline check...");
    checkUpcomingDeadlines().catch(err =>
      console.error("❌ Cron job error:", err)
    );
  });

  // Every hour: overdue tasks
  cron.schedule("* * * * *", () => {
    console.log("⏰ Running scheduled overdue task check...");
    const notifier = new NotificationService({ supabase });
    checkOverdueTasks(notifier, supabase).catch(err =>
      console.error("❌ Overdue cron job error:", err)
    );
  });
}
