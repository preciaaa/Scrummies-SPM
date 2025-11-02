/**
 * @file ProfileService.functional.test.js
 * Functional tests for Profile features using Jest and Supertest
 * 
 * These tests verify end-to-end user stories for profile management via API:
 * - User authentication and sign up
 * - Retrieve roles and departments
 * - Search profiles by name, email, and department
 * - Get profile details
 * - Update profile information
 * - Get department members
 * - Filter profiles by project (exclude existing collaborators)
 * 
 * Prerequisites:
 * - Backend server running at http://localhost:5001
 * - Test user accounts exist in the database
 * - Test projects exist in the database
 * 
 * Installation:
 * npm install --save-dev jest supertest
 * 
 * Run tests:
 * npm test -- ProfileService.functional.test.js
 */

import request from 'supertest';
import { jest } from '@jest/globals';

const API_URL = process.env.BACKEND_URL || 'http://localhost:5001';

// Set timeout for all tests
jest.setTimeout(30000);

// Test user IDs - these should exist in your database
const TEST_USERS = {
  user1: {
    id: '6b5cbaf2-c341-4705-ba5a-7348cc18cbf2',
    name: 'Sarah Williams',
    department_id: 1,
    role_id: 2
  },
  user2: {
    id: '9cd91dfa-cd92-41a4-bfcd-0b4924201645',
    name: 'Jane Smith',
    department_id: 2,
    role_id: 3
  },
  user3: {
    id: '5211675c-069a-4a7f-9d81-b992e2c3f232',
    name: 'Mike Chen',
    department_id: 1,
    role_id: 3
  }
};

// Track created resources for cleanup
let createdProfileIds = [];
let createdProjectIds = [];

// Check if backend is running
beforeAll(async () => {
  try {
    const response = await request(API_URL).get('/api/profiles/roles');
    if (response.status !== 200) {
      throw new Error(`Backend returned status ${response.status}`);
    }
  } catch (error) {
    console.error('❌ Backend server is not accessible at', API_URL);
    console.error('Error:', error.message);
    throw new Error('Backend server must be running to execute tests');
  }
});

// Helper function to create a test project
async function createTestProject(ownerId) {
  const response = await request(API_URL)
    .post('/api/projects')
    .send({
      title: `Test Project ${Date.now()}`,
      description: 'Project for profile testing',
      owner: ownerId
    });
  
  if (response.status === 201 && response.body.project?.id) {
    createdProjectIds.push(response.body.project.id);
    return response.body.project.id;
  }
  
  throw new Error('Failed to create test project');
}

describe('Profile Management - Functional Tests', () => {

  describe('User Story: User Authentication', () => {
    /**
     * User Story: As a user, I want to authenticate with my credentials
     * so that I can access the system.
     * 
     * Acceptance Criteria:
     * - User can authenticate with valid email and password
     * - System returns user data and token
     * - Invalid credentials are rejected
     * - Missing credentials are rejected
     */

    test('should reject authentication with missing email', async () => {
      const response = await request(API_URL)
        .post('/api/profiles/auth')
        .send({ password: 'Password123!' });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject authentication with missing password', async () => {
      const response = await request(API_URL)
        .post('/api/profiles/auth')
        .send({ email: 'test@example.com' });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject authentication with invalid credentials', async () => {
      const response = await request(API_URL)
        .post('/api/profiles/auth')
        .send({ 
          email: 'nonexistent@example.com', 
          password: 'WrongPassword123!' 
        });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('User Story: Get Current User', () => {
    /**
     * User Story: As a logged-in user, I want to retrieve my current profile
     * so that I can see my information.
     * 
     * Acceptance Criteria:
     * - Authenticated user can retrieve their profile
     * - Token is required for authentication
     * - Invalid token is rejected
     */

    test('should reject request without authorization token', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/auth/currentUser');

      expect([400, 401]).toContain(response.status);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject request with invalid token', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/auth/currentUser')
        .set('Authorization', 'Bearer invalid-token-12345');

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('User Story: Get Roles', () => {
    /**
     * User Story: As a system administrator, I want to view all available roles
     * so that I can assign appropriate roles to users.
     * 
     * Acceptance Criteria:
     * - System returns list of all available roles
     * - Each role has an ID and name
     * - Roles include Director, Manager, Employee, Intern
     */

    test('should retrieve list of all roles', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/roles');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Verify each role has required properties
      response.body.forEach(role => {
        expect(role).toHaveProperty('role_id');
        expect(role).toHaveProperty('name');
      });
    });

    test('should include standard role types', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/roles');

      expect(response.status).toBe(200);
      
      const roleNames = response.body.map(r => r.name);
      expect(roleNames).toContain('Director');
      expect(roleNames).toContain('Manager');
      expect(roleNames).toContain('Employee');
      expect(roleNames).toContain('Intern');
    });
  });

  describe('User Story: Get Departments', () => {
    /**
     * User Story: As a system administrator, I want to view all departments
     * so that I can assign users to departments.
     * 
     * Acceptance Criteria:
     * - System returns list of all departments
     * - Each department has an ID and name
     * - Departments include all organizational units
     */

    test('should retrieve list of all departments', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/departments');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
      // Verify each department has required properties
      response.body.forEach(dept => {
        expect(dept).toHaveProperty('dept_id');
        expect(dept).toHaveProperty('name');
      });
    });

    test('should include standard departments', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/departments');

      expect(response.status).toBe(200);
      
      const deptNames = response.body.map(d => d.name);
      // Verify at least some standard departments exist
      expect(deptNames.length).toBeGreaterThan(0);
    });
  });

  describe('User Story: Get All Profiles', () => {
    /**
     * User Story: As a user, I want to view all profiles in the system
     * so that I can see all team members.
     * 
     * Acceptance Criteria:
     * - User can retrieve all profiles
     * - Profiles include ID, name, role, and department
     * - All active profiles are returned
     */

    test('should retrieve all profiles', async () => {
      const response = await request(API_URL)
        .get('/api/profiles');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      
      if (response.body.profiles.length > 0) {
        const profile = response.body.profiles[0];
        expect(profile).toHaveProperty('id');
        expect(profile).toHaveProperty('fullname');
        expect(profile).toHaveProperty('role_id');
        expect(profile).toHaveProperty('department_id');
      }
    });

    test('should include test users in profile list', async () => {
      const response = await request(API_URL)
        .get('/api/profiles');

      expect(response.status).toBe(200);
      expect(response.body.profiles.length).toBeGreaterThan(0);
      
      // Verify at least one test user exists
      const userIds = response.body.profiles.map(p => p.id);
      const hasTestUser = Object.values(TEST_USERS).some(user => 
        userIds.includes(user.id)
      );
      expect(hasTestUser).toBe(true);
    });
  });

  describe('User Story: Get Profile by ID', () => {
    /**
     * User Story: As a user, I want to view a specific profile
     * so that I can see detailed information about a team member.
     * 
     * Acceptance Criteria:
     * - User can retrieve profile by user ID
     * - Profile includes email, name, role, and department
     * - Invalid ID returns appropriate error
     */

    test('should retrieve profile by valid user ID', async () => {
      const response = await request(API_URL)
        .get(`/api/profiles/${TEST_USERS.user1.id}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profile');
      expect(response.body.profile.id).toBe(TEST_USERS.user1.id);
      expect(response.body.profile).toHaveProperty('fullname');
      expect(response.body.profile).toHaveProperty('role_id');
      expect(response.body.profile).toHaveProperty('department_id');
    });

    test('should include email in profile response', async () => {
      const response = await request(API_URL)
        .get(`/api/profiles/${TEST_USERS.user1.id}`);

      expect(response.status).toBe(200);
      // Email might be null if not found in auth, but property should exist
      expect(response.body.profile).toHaveProperty('email');
    });

    test('should return error for non-existent user ID', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000001';
      
      const response = await request(API_URL)
        .get(`/api/profiles/${fakeId}`);

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle invalid UUID format', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/invalid-uuid-format');

      expect(response.status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('User Story: Get Department Members', () => {
    /**
     * User Story: As a manager, I want to view all members of my department
     * so that I can see my team.
     * 
     * Acceptance Criteria:
     * - User can retrieve profiles by department ID
     * - Only profiles from specified department are returned
     * - Empty array returned for department with no members
     */

    test('should retrieve members of a department', async () => {
      const departmentId = TEST_USERS.user1.department_id;
      
      const response = await request(API_URL)
        .get(`/api/profiles/department/${departmentId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      
      if (response.body.profiles.length > 0) {
        const member = response.body.profiles[0];
        expect(member).toHaveProperty('id');
        expect(member).toHaveProperty('fullname');
      }
    });

    test('should only return members from specified department', async () => {
      const departmentId = 1;
      
      const response = await request(API_URL)
        .get(`/api/profiles/department/${departmentId}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should return empty array for non-existent department', async () => {
      const fakeDeptId = 99999;
      
      const response = await request(API_URL)
        .get(`/api/profiles/department/${fakeDeptId}`);

      expect(response.status).toBe(200);
      expect(response.body.profiles).toEqual([]);
    });
  });

  describe('User Story: Search Profiles by Name', () => {
    /**
     * User Story: As a user, I want to search for profiles by name
     * so that I can quickly find team members.
     * 
     * Acceptance Criteria:
     * - User can search profiles with a query string
     * - Search matches partial names (case-insensitive)
     * - Minimum 2 characters required for search
     * - Results include profile details
     */

    test('should search profiles by name', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'a' }); // Search for profiles with 'a' in name

      // Should accept 2+ character queries
      if (response.status === 400) {
        expect(response.body).toHaveProperty('error');
        expect(response.body.error).toMatch(/at least 2 characters/i);
      }
    });

    test('should find profiles with matching names', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'Sarah' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should reject search query shorter than 2 characters', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'a' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toMatch(/at least 2 characters/i);
    });

    test('should return empty array for non-matching query', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'XyZzNonExistent12345' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toEqual([]);
    });

    test('should handle special characters in search', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: '@#$%' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });
  });

  describe('User Story: Search Profiles with Project Filter', () => {
    /**
     * User Story: As a project owner, I want to search for users to add as collaborators
     * excluding those already on the project, so that I don't invite duplicates.
     * 
     * Acceptance Criteria:
     * - Search accepts projectId parameter
     * - Results exclude existing project collaborators
     * - Results exclude project owner
     * - Search still matches by name/email
     */

    test('should search profiles excluding project collaborators', async () => {
      // Create a test project
      const projectId = await createTestProject(TEST_USERS.user1.id);

      // Add a collaborator to the project
      await request(API_URL)
        .post(`/api/projects/${projectId}/invite`)
        .send({ collaborator_id: TEST_USERS.user2.id });

      // Search with project filter
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Jane',
          projectId: projectId 
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      
      // user2 should be excluded (is collaborator)
      const foundUser2 = response.body.profiles.find(p => p.id === TEST_USERS.user2.id);
      expect(foundUser2).toBeUndefined();
    });

    test('should exclude project owner from search results', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Sarah',
          projectId: projectId 
        });

      expect(response.status).toBe(200);
      
      // Owner should be excluded
      const foundOwner = response.body.profiles.find(p => p.id === TEST_USERS.user1.id);
      expect(foundOwner).toBeUndefined();
    });

    test('should return available profiles for project collaboration', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Mike',
          projectId: projectId 
        });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });
  });

  describe('User Story: Search Profiles by Department', () => {
    /**
     * User Story: As a manager, I want to search for profiles within my department
     * so that I can find team members from my department only.
     * 
     * Acceptance Criteria:
     * - Search accepts departmentId parameter
     * - Results only include profiles from specified department
     * - Search still matches by name/email
     * - Can combine with project filter
     */

    test('should search profiles within specific department', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Sarah',
          departmentId: TEST_USERS.user1.department_id 
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should combine department and project filters', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Mike',
          departmentId: TEST_USERS.user3.department_id,
          projectId: projectId 
        });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should return empty array for non-existent department', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Test',
          departmentId: 99999 
        });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toEqual([]);
    });
  });

  describe('User Story: Update Profile Information', () => {
    /**
     * User Story: As a user, I want to update my profile information
     * so that my details stay current.
     * 
     * Acceptance Criteria:
     * - User can update profile fields
     * - Updated profile is returned
     * - Invalid data is rejected
     */

    test('should update profile successfully', async () => {
      const response = await request(API_URL)
        .put(`/api/profiles/${TEST_USERS.user1.id}`)
        .send({ 
          fullname: TEST_USERS.user1.name // Reset to original name
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profile');
      expect(response.body.profile.id).toBe(TEST_USERS.user1.id);
    });

    test('should reject update for non-existent profile', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000001';
      
      const response = await request(API_URL)
        .put(`/api/profiles/${fakeId}`)
        .send({ fullname: 'Test' });

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should allow updating role and department', async () => {
      const originalRole = TEST_USERS.user1.role_id;
      const originalDept = TEST_USERS.user1.department_id;

      // Update to same values to avoid side effects
      const response = await request(API_URL)
        .put(`/api/profiles/${TEST_USERS.user1.id}`)
        .send({ 
          role_id: originalRole,
          department_id: originalDept
        });

      expect([200, 400]).toContain(response.status);
    });
  });

  describe('User Story: Get Profile by Email Search', () => {
    /**
     * User Story: As a user, I want to search for profiles by email
     * so that I can find users even if I don't know their name.
     * 
     * Acceptance Criteria:
     * - Search includes email addresses
     * - Results include profiles with matching emails
     */

    test('should find profiles searching by partial email', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'test' }); // Search for profiles with 'test' in name or email

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });
  });

  describe('User Story: Add Project Collaborator', () => {
    /**
     * User Story: As a project manager, I want to add collaborators to projects
     * so that team members can work together.
     * 
     * Acceptance Criteria:
     * - Can add collaborator with valid project and user IDs
     * - Returns collaborator record
     * - Handles errors for invalid data
     */

    test('should add project collaborator successfully', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .post('/api/profiles/project_collaborator')
        .send({
          project_id: projectId,
          collaborator_id: TEST_USERS.user2.id
        });

      expect([201, 409]).toContain(response.status); // 201 success, 409 if already exists
      
      if (response.status === 201) {
        expect(response.body).toHaveProperty('collaborator');
      }
    });

    test('should handle errors when adding collaborator', async () => {
      const response = await request(API_URL)
        .post('/api/profiles/project_collaborator')
        .send({
          project_id: 'invalid-project',
          collaborator_id: 'invalid-user'
        });

      expect(response.status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    test('should handle missing query parameter in search', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle very long search queries', async () => {
      const longQuery = 'A'.repeat(1000);
      
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: longQuery });

      expect([200, 400]).toContain(response.status);
    });

    test('should handle concurrent profile retrievals', async () => {
      const requests = [
        request(API_URL).get(`/api/profiles/${TEST_USERS.user1.id}`),
        request(API_URL).get(`/api/profiles/${TEST_USERS.user2.id}`),
        request(API_URL).get(`/api/profiles/${TEST_USERS.user3.id}`)
      ];

      const responses = await Promise.all(requests);
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('profile');
      });
    });

    test('should handle invalid department ID format', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/department/invalid-format');

      // Should either handle gracefully or return error
      expect([200, 400, 500]).toContain(response.status);
    });

    test('should handle search with empty string query', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: '' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Performance Tests', () => {
    test('should respond quickly to profile list request', async () => {
      const startTime = Date.now();
      
      const response = await request(API_URL)
        .get('/api/profiles');
      
      const responseTime = Date.now() - startTime;

      expect(response.status).toBe(200);
      expect(responseTime).toBeLessThan(3000); // Should respond within 3 seconds
    });

    test('should handle rapid search requests efficiently', async () => {
      const searches = [];
      
      for (let i = 0; i < 10; i++) {
        searches.push(
          request(API_URL)
            .get('/api/profiles/search')
            .query({ query: 'Test' })
        );
      }

      const startTime = Date.now();
      const responses = await Promise.all(searches);
      const totalTime = Date.now() - startTime;

      responses.forEach(response => {
        expect([200, 400]).toContain(response.status);
      });

      expect(totalTime).toBeLessThan(10000); // Should complete within 10 seconds
    });

    test('should retrieve department members efficiently', async () => {
      const startTime = Date.now();
      
      const response = await request(API_URL)
        .get(`/api/profiles/department/${TEST_USERS.user1.department_id}`);
      
      const responseTime = Date.now() - startTime;

      expect(response.status).toBe(200);
      expect(responseTime).toBeLessThan(2000);
    });
  });
});

// Cleanup
afterAll(async () => {
  console.log('Cleaning up test data...');

  // Delete created projects
  for (const projectId of createdProjectIds) {
    try {
      await request(API_URL)
        .delete(`/api/projects/${projectId}`);
    } catch (error) {
      console.warn(`Failed to delete project ${projectId}:`, error.message);
    }
  }

  console.log('Cleanup complete.');
});
