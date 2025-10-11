/**
 * Jest Test Setup File
 * 
 * This file runs before each test suite to configure the test environment
 */

// Set test environment variables
process.env.NODE_ENV = 'test';

// Mock Supabase client globally
jest.mock('../lib/supabaseClient.js', () => ({
  supabaseClient: {
    from: jest.fn(() => ({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      single: jest.fn().mockReturnThis(),
    })),
    auth: {
      getUser: jest.fn(),
      signIn: jest.fn(),
      signOut: jest.fn(),
    }
  }
}));

// Set longer timeout for integration tests
jest.setTimeout(10000);

// Global test helpers
global.testHelpers = {
  /**
   * Create a mock authenticated user
   */
  mockAuthUser: (id = 'test-user-123', email = 'test@test.com') => ({
    id,
    email,
    created_at: new Date().toISOString()
  }),

  /**
   * Create a mock project
   */
  mockProject: (overrides = {}) => ({
    id: 'project-123',
    name: 'Test Project',
    description: 'Test Description',
    owner_id: 'test-user-123',
    created_at: new Date().toISOString(),
    ...overrides
  }),

  /**
   * Create a mock profile
   */
  mockProfile: (overrides = {}) => ({
    id: 'user-123',
    full_name: 'Test User',
    email: 'test@test.com',
    role: 'Developer',
    department_id: 'dept-1',
    ...overrides
  }),

  /**
   * Create a mock collaborator
   */
  mockCollaborator: (overrides = {}) => ({
    id: 'user-123',
    full_name: 'Test Collaborator',
    email: 'collaborator@test.com',
    role: 'Developer',
    department_id: 'dept-1',
    status: 'active',
    ...overrides
  })
};

// Suppress console logs during tests (optional)
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
//   warn: jest.fn(),
//   error: jest.fn(),
// };
