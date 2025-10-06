// import { supabaseClient as supabase } from "./supabaseClient"
// const supabase = require('./supabaseClient');
import cron from "node-cron";
import { supabaseClient as supabase } from './supabaseClient.js'

// Runs every day at midnight
cron.schedule("*/30 * * * *", async () => { // run every 30 min
  console.log("🔁 Checking recurring tasks...");

  const { data: tasks, error } = await supabase
    .from("task")
    .select("*")
    .eq("isRecurringTask", true);

  if (error) throw error;

  const now = new Date();

  for (const t of tasks) {
    const lastRecurred = new Date(t.last_recurred_at || t.created_at);
    const nextDue = new Date(lastRecurred.getTime() + t.setInterval * 24 * 60 * 60 * 1000);

    if (now >= nextDue) {
      console.log(`📅 Recurring new task for ID ${t.id}: ${t.title}`);

      const { error: insertError } = await supabase
        .from("task")
        .insert([{
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: "ongoing", // optionally reset status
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

      if (!insertError) {
        // Update the old one
        await supabase
          .from("task")
          .update({ last_recurred_at: now.toISOString() })
          .eq("id", t.id);
      }
    }
  }

  console.log("✅ Recurrence check finished.");
});

// Sign up a new employee
const signUpEmployee = async({ fullname, email, password, role_id, department_id }) => {
  // Step 1: sign up user in Supabase auth
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  })
  if (error) throw error

  const user = data.user
  console.log("New user after signup:", user)

  // Step 2: insert into profiles (must match RLS condition)
  if (user) {
    const { error: profileError } = await supabase.from('profiles').upsert({
      id: user.id,             // 👈 this must equal auth.uid()
      fullname,
      role_id,
      department_id,
      created_at: new Date(),
    })

    if (profileError) {
      console.error("Profile insert error:", profileError)
      throw profileError
    }
  }

  return user
}

// Sign in
const signInEmployee = async({ email, password }) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error

  // Fetch profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', data.user.id)
    .single()

  return { user: data.user, profile }
}

// Sign out
const signOutEmployee = async() => {
  await supabase.auth.signOut()
}

// Get current user session
const getUser = async() => {
  const { data } = await supabase.auth.getUser()
  return data.user
}

export { signUpEmployee, signInEmployee, signOutEmployee, getUser }
