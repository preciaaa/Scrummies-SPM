// scripts/testNotifications.js
import dotenv from "dotenv";
dotenv.config();

import { supabaseClient as supabase } from "../lib/supabaseClient.js";
import NotificationService from "../services/NotificationService.js";
import { checkUpcomingDeadlines, checkOverdueTasks } from "../lib/dueTasks.js";

async function runTest() {
  console.log("🚀 Running live notifications test...");

  const notifier = new NotificationService({ supabase });

  // --- Step 1: Insert mock tasks ---
  console.log("📝 Inserting mock tasks...");
  const now = new Date();
  const soon = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
  const overdue = new Date(now.getTime() - 60 * 60 * 1000); // 1 hour ago

  const mockTasks = [
    {
      title: "Test upcoming task",
      owner: "72555928-bcad-438e-a624-7911e2ed24d7", 
      createdBy: "72555928-bcad-438e-a624-7911e2ed24d7",
      status: "ongoing",
      deadline: soon.toISOString(),
    },
    {
      title: "Test overdue task",
      owner: "72555928-bcad-438e-a624-7911e2ed24d7",
      createdBy: "72555928-bcad-438e-a624-7911e2ed24d7",
      status: "ongoing",
      deadline: overdue.toISOString(),
    },
  ];

  for (const task of mockTasks) {
    const { data, error } = await supabase
      .from("task")
      .insert([task])
      .select()
      .single();
    if (error) console.error("❌ Failed to insert mock task:", error);
    else console.log(`✅ Inserted task: ${data.title} (ID ${data.id})`);
  }

  // --- Step 2: Run upcoming deadlines check ---
  console.log("\n🔔 Checking upcoming deadlines...");
  await checkUpcomingDeadlines(notifier, supabase);

  // --- Step 3: Run overdue tasks check ---
  console.log("\n⏰ Checking overdue tasks...");
  await checkOverdueTasks(notifier, supabase);

  // --- Step 4: Verify notifications in DB ---
    console.log("\n🔍 Verifying notifications...");

    const { data: notifications, error: notifError } = await supabase
    .from("notification")
    .select("id, task_id, notification, type, received_by, created_at")
    .or(
        `notification.ilike.%Test upcoming task%,notification.ilike.%Test overdue task%`
    )
    .order("id", { ascending: false });

    if (notifError) {
    console.error("❌ Error fetching notifications:", notifError);
    } else if (!notifications?.length) {
    console.warn("⚠️ No notifications found for mock tasks.");
    } else {
    console.log(`✅ Found ${notifications.length} notification(s) for mock tasks:`);
    notifications.forEach(n => {
        console.log(
        `  - ID: ${n.id}, Task: ${n.task_id}, Type: ${n.type}, Recipient: ${n.received_by}, Created: ${n.created_at}`
        );
    });
    }


  console.log("\n🎉 Test finished.");
}

runTest().catch(err => {
  console.error("❌ Test script error:", err);
});

