import { jest } from '@jest/globals';
import { signUpEmployee, signInEmployee, signOutEmployee, getUser } from '../../lib/auth.js';

jest.setTimeout(30000);

// Mock Supabase client
const mockSupabaseClient = {
  auth: {
    signUp: jest.fn(),
    signInWithPassword: jest.fn(),
    signOut: jest.fn(),
    getUser: jest.fn()
  },
  from: jest.fn((table) => {
    if (table === 'profiles') {
      return {
        upsert: jest.fn().mockResolvedValue({ data: null, error: null }),
        select: jest.fn(() => ({
          eq: jest.fn((field, value) => ({
            single: jest.fn().mockResolvedValue({ 
              data: {
                id: value,
                fullname: 'Test User',
                email: value === 'test-user-id' ? 'user@example.com' : 
                       value === 'profile-user-id' ? 'profile@example.com' : 'test@example.com',
                role_id: value === 'profile-user-id' ? 3 : 2,
                department_id: value === 'profile-user-id' ? 2 : 1
              }, 
              error: null 
            })
          }))
        }))
      };
    }
    return {
      upsert: jest.fn().mockResolvedValue({ data: null, error: null }),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn().mockResolvedValue({ data: null, error: null })
        }))
      }))
    };
  })
};

// Mock the supabaseClient module
jest.unstable_mockModule('../../lib/supabaseClient.js', () => ({
  supabaseClient: mockSupabaseClient
}));

describe('Authentication Service - Functional Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset the from mock to default behavior
    mockSupabaseClient.from = jest.fn((table) => {
      if (table === 'profiles') {
        return {
          upsert: jest.fn().mockResolvedValue({ data: null, error: null }),
          select: jest.fn(() => ({
            eq: jest.fn((field, value) => ({
              single: jest.fn().mockResolvedValue({ 
                data: {
                  id: value,
                  fullname: value === 'profile-user-id' ? 'Profile User' : 'Test User',
                  email: value === 'test-user-id' ? 'user@example.com' : 
                         value === 'profile-user-id' ? 'profile@example.com' :
                         value === 'concurrent-user' ? 'concurrent@example.com' : 'test@example.com',
                  role_id: value === 'profile-user-id' ? 3 : 2,
                  department_id: value === 'profile-user-id' ? 2 : 1
                }, 
                error: null 
              })
            }))
          }))
        };
      }
      return {
        upsert: jest.fn().mockResolvedValue({ data: null, error: null }),
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn().mockResolvedValue({ data: null, error: null })
          }))
        }))
      };
    });
  });

  describe('User Story: Employee Sign Up', () => {
    test('should successfully sign up a new employee with valid credentials', async () => {
      const mockUser = {
        id: 'new-user-id',
        email: 'newuser@example.com'
      };

      mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      const userData = {
        fullname: 'New Employee',
        email: 'newuser@example.com',
        password: 'securepassword123',
        role_id: 3,
        department_id: 2
      };

      const result = await signUpEmployee(userData);

      expect(mockSupabaseClient.auth.signUp).toHaveBeenCalledWith({
        email: userData.email,
        password: userData.password
      });
      expect(result).toEqual(mockUser);
    });

    test('should handle sign up error when email already exists', async () => {
      mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('User already registered')
      });

      const userData = {
        fullname: 'Duplicate User',
        email: 'existing@example.com',
        password: 'password123',
        role_id: 3,
        department_id: 1
      };

      await expect(signUpEmployee(userData)).rejects.toThrow('User already registered');
    });

    test('should handle sign up with all role types', async () => {
      const roles = [
        { role_id: 1, name: 'Director' },
        { role_id: 2, name: 'Manager' },
        { role_id: 3, name: 'Employee' },
        { role_id: 4, name: 'Intern' }
      ];

      for (const role of roles) {
        const mockUser = { id: `user-${role.role_id}`, email: `${role.name.toLowerCase()}@example.com` };
        mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
          data: { user: mockUser },
          error: null
        });

        const result = await signUpEmployee({
          fullname: role.name,
          email: mockUser.email,
          password: 'password123',
          role_id: role.role_id,
          department_id: 1
        });

        expect(result).toEqual(mockUser);
      }
    });

    test('should handle sign up with different departments', async () => {
      const departments = [1, 2, 3, 4, 5, 6, 7];

      for (const deptId of departments) {
        const mockUser = { id: `user-dept-${deptId}`, email: `dept${deptId}@example.com` };
        mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
          data: { user: mockUser },
          error: null
        });

        const result = await signUpEmployee({
          fullname: `Department ${deptId} User`,
          email: mockUser.email,
          password: 'password123',
          role_id: 3,
          department_id: deptId
        });

        expect(result).toEqual(mockUser);
      }
    });
  });

  describe('User Story: Employee Sign In', () => {
    test('should successfully sign in with valid credentials', async () => {
      const mockUser = { id: 'test-user-id', email: 'user@example.com' };
      const mockProfile = {
        id: 'test-user-id',
        fullname: 'Test User',
        email: 'user@example.com',
        role_id: 2,
        department_id: 1
      };

      mockSupabaseClient.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      const result = await signInEmployee({
        email: 'user@example.com',
        password: 'password123'
      });

      expect(mockSupabaseClient.auth.signInWithPassword).toHaveBeenCalledWith({
        email: 'user@example.com',
        password: 'password123'
      });
      expect(result).toHaveProperty('user', mockUser);
      expect(result).toHaveProperty('profile', mockProfile);
    });

    test('should handle sign in error with invalid credentials', async () => {
      mockSupabaseClient.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Invalid login credentials')
      });

      await expect(signInEmployee({
        email: 'wrong@example.com',
        password: 'wrongpassword'
      })).rejects.toThrow('Invalid login credentials');
    });

    test('should handle sign in with empty password', async () => {
      mockSupabaseClient.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Password is required')
      });

      await expect(signInEmployee({
        email: 'user@example.com',
        password: ''
      })).rejects.toThrow('Password is required');
    });

    test('should retrieve profile after successful sign in', async () => {
      const mockUser = { id: 'profile-user-id', email: 'profile@example.com' };
      const mockProfile = {
        id: 'profile-user-id',
        fullname: 'Profile User',
        email: 'profile@example.com',
        role_id: 3,
        department_id: 2
      };

      mockSupabaseClient.auth.signInWithPassword.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      const result = await signInEmployee({
        email: 'profile@example.com',
        password: 'password123'
      });

      expect(result.profile).toBeDefined();
      expect(result.profile).toHaveProperty('id');
      expect(result.profile).toHaveProperty('role_id');
    });
  });

  describe('User Story: Employee Sign Out', () => {
    test('should successfully sign out current user', async () => {
      mockSupabaseClient.auth.signOut.mockResolvedValueOnce({ error: null });

      await expect(signOutEmployee()).resolves.not.toThrow();
      expect(mockSupabaseClient.auth.signOut).toHaveBeenCalled();
    });

    test('should handle sign out when no user is logged in', async () => {
      mockSupabaseClient.auth.signOut.mockResolvedValueOnce({ error: null });

      await expect(signOutEmployee()).resolves.not.toThrow();
    });
  });

  describe('User Story: Get Current User Session', () => {
    test('should retrieve current authenticated user', async () => {
      const mockUser = {
        id: 'current-user-id',
        email: 'current@example.com'
      };

      mockSupabaseClient.auth.getUser.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      const result = await getUser();

      expect(mockSupabaseClient.auth.getUser).toHaveBeenCalled();
      expect(result).toEqual(mockUser);
    });

    test('should return null when no user is authenticated', async () => {
      mockSupabaseClient.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: null
      });

      const result = await getUser();

      expect(result).toBeNull();
    });

    test('should handle session expired scenario', async () => {
      mockSupabaseClient.auth.getUser.mockResolvedValueOnce({
        data: { user: null },
        error: new Error('Session expired')
      });

      const result = await getUser();

      expect(result).toBeNull();
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle network errors during sign up', async () => {
      mockSupabaseClient.auth.signUp.mockRejectedValueOnce(
        new Error('Network error')
      );

      await expect(signUpEmployee({
        fullname: 'Network Test',
        email: 'network@example.com',
        password: 'password123',
        role_id: 3,
        department_id: 1
      })).rejects.toThrow('Network error');
    });

    test('should handle profile creation failure after successful auth sign up', async () => {
      const mockUser = { id: 'new-user', email: 'new@example.com' };
      
      mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      mockSupabaseClient.from = jest.fn(() => ({
        upsert: jest.fn().mockResolvedValue({
          data: null,
          error: new Error('Profile creation failed')
        })
      }));

      await expect(signUpEmployee({
        fullname: 'Profile Error User',
        email: 'new@example.com',
        password: 'password123',
        role_id: 3,
        department_id: 1
      })).rejects.toThrow('Profile creation failed');
    });

    test('should handle special characters in fullname', async () => {
      const mockUser = { id: 'special-char-user', email: 'special@example.com' };
      
      mockSupabaseClient.auth.signUp.mockResolvedValueOnce({
        data: { user: mockUser },
        error: null
      });

      const result = await signUpEmployee({
        fullname: "O'Brien-Smith",
        email: 'special@example.com',
        password: 'password123',
        role_id: 3,
        department_id: 1
      });

      expect(result).toEqual(mockUser);
    });

    test('should handle concurrent sign in attempts', async () => {
      const credentials = { email: 'concurrent@example.com', password: 'password123' };
      const mockUser = { id: 'concurrent-user', email: credentials.email };

      mockSupabaseClient.auth.signInWithPassword.mockResolvedValue({
        data: { user: mockUser },
        error: null
      });

      const attempts = [
        signInEmployee(credentials),
        signInEmployee(credentials),
        signInEmployee(credentials)
      ];

      const results = await Promise.all(attempts);

      results.forEach(result => {
        expect(result.user).toEqual(mockUser);
      });
    });
  });
});
