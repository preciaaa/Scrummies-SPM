import cron from "node-cron";
import { supabaseClient as supabase } from './supabaseClient.js';

console.log("🚀 Recurrence scheduler starting...");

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
      const nextDue = new Date(lastRecurred.getTime() + t.setInterval * 24 * 60 * 60 * 1000);

      console.log(`Task ${t.id} interval=${t.setInterval} nextDue=${nextDue.toISOString()} now=${now.toISOString()}`);

      if (now >= nextDue) {
        console.log(`📅 Recurring new task for ID ${t.id}: ${t.title}`);

        const { error: insertError } = await supabase
          .from("task")
          .insert([{
            title: t.title,
            description: t.description,
            priority: t.priority,
            status: "ongoing",
            deadline: t.deadline,
            project_id: t.project_id,
            createdBy: t.createdBy,
            owner: t.owner,
            isRecurringTask: true,
            setInterval: t.setInterval,
            created_at: now.toISOString(),
            last_updated: now.toISOString(),
            last_recurred_at: now.toISOString()
          }]);

        if (insertError) {
          console.error(`❌ Insert failed for ${t.id}:`, insertError);
        } else {
          await supabase
            .from("task")
            .update({ last_recurred_at: now.toISOString() })
            .eq("id", t.id);
          console.log(`✅ New recurring task inserted for ${t.id}`);
        }
      }
    }

    console.log("✅ Recurrence check finished.");
  } catch (err) {
    console.error("❌ Cron execution error:", err);
  }
});

console.log("🕒 Cron job scheduled — waiting for first tick...");