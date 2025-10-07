// backend/lib/recurringTasks.js
import cron from "node-cron";
import { supabaseClient as supabase } from "./supabaseClient.js";

console.log("🚀 Recurrence scheduler starting...");

// Runs every 30 minutes
cron.schedule("*/30 * * * *", async () => {
  console.log("🔁 Checking recurring tasks...");

  try {
    const { data: tasks, error } = await supabase
      .from("task")
      .select("*")
      .eq("isRecurringTask", true);

    if (error) throw error;
    if (!tasks?.length) {
      console.log("No recurring tasks found.");
      return;
    }

    const now = new Date();

    for (const t of tasks) {
      const lastRecurred = new Date(t.last_recurred_at || t.created_at);
      const nextDue = new Date(
        lastRecurred.getTime() + t.setInterval * 24 * 60 * 60 * 1000
      );

      console.log(
        `Task ${t.id} interval=${t.setInterval} nextDue=${nextDue.toISOString()} now=${now.toISOString()}`
      );

      // 🔁 If interval passed, reset the same task instead of inserting new one
      if (now >= nextDue) {
        console.log(`♻️ Resetting recurring task ID ${t.id}: ${t.title}`);

        const { error: updateError } = await supabase
          .from("task")
          .update({
            status: "ongoing",
            last_recurred_at: now.toISOString(),
            last_updated: now.toISOString(),
            completed_datetime: null,
          })
          .eq("id", t.id);

        if (updateError) {
          console.error(`❌ Failed to reset task ${t.id}:`, updateError);
        } else {
          console.log(`✅ Task ${t.id} reset successfully.`);
        }
      }
    }

    console.log("✅ Recurrence check finished.");
  } catch (err) {
    console.error("❌ Cron execution error:", err);
  }
});

console.log("🕒 Cron job scheduled — waiting for first tick...");
