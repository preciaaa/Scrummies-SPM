// Mock environment variables for Supabase
import { vi } from 'vitest'

// Set up environment variables before any imports
process.env.VITE_SUPABASE_URL = 'https://mock-supabase-url.supabase.co'
process.env.VITE_SUPABASE_ANON_KEY = 'mock-supabase-anon-key'

// Mock fetch globally
globalThis.fetch = globalThis.fetch || (() => Promise.resolve({ json: () => ({}) }));

// Mock Supabase client
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      getSession: vi.fn(),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }))
    },
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn()
    }))
  }))
}))