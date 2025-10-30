// backend/lib/supabaseAdmin.js
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
dotenv.config({ path: envFile });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Debug check
console.log("Supabase URL exists:", !!supabaseUrl);
console.log("Service Role Key exists:", !!supabaseServiceKey);

if (!supabaseUrl) {
  throw new Error("❌ Missing SUPABASE_URL environment variable");
}
if (!supabaseServiceKey) {
  throw new Error("❌ Missing SUPABASE_SERVICE_ROLE_KEY environment variable");
}

// ✅ Create client
export const supabaseClient = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
  db: {
    schema: "public",
  },
});
