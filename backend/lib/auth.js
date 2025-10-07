// import { supabaseClient as supabase } from "./supabaseClient"
// const supabase = require('./supabaseClient');
import { supabaseClient as supabase } from './supabaseClient.js'

// Sign up a new employee
const signUpEmployee = async ({ fullname, email, password, role_id, department_id }) => {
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
const signInEmployee = async ({ email, password }) => {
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
const signOutEmployee = async () => {
  await supabase.auth.signOut()
}

// Get current user session
const getUser = async () => {
  const { data } = await supabase.auth.getUser()
  return data.user
}

export { signUpEmployee, signInEmployee, signOutEmployee, getUser }
