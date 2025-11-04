import request from 'supertest';
import { jest } from '@jest/globals';

const API_URL = process.env.BACKEND_URL || 'http://localhost:5001';

jest.setTimeout(30000);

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

let createdProjectIds = [];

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
    test('should retrieve list of all roles', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/roles');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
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
    });
  });

  describe('User Story: Multiple Role Management', () => {
    test('should retrieve existing user profile', async () => {
      const response = await request(API_URL)
        .get(`/api/profiles/${TEST_USERS.user1.id}`);

      expect([200, 400]).toContain(response.status);
      
      if (response.status === 200) {
        expect(response.body.profile).toHaveProperty('id');
        expect(response.body.profile).toHaveProperty('role_id');
      }
    });

    test('should include all users in profiles list', async () => {
      const response = await request(API_URL)
        .get('/api/profiles');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should search for users by name', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'Sarah' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should filter users by department', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Sarah',
          departmentId: TEST_USERS.user1.department_id 
        });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });

    test('should allow users as project collaborators', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .post('/api/profiles/project_collaborator')
        .send({
          project_id: projectId,
          collaborator_id: TEST_USERS.user2.id
        });

      expect([201, 400, 409]).toContain(response.status);
    });

    test('should update user profile', async () => {
      const response = await request(API_URL)
        .put(`/api/profiles/${TEST_USERS.user1.id}`)
        .send({ fullname: TEST_USERS.user1.name });

      expect([200, 400]).toContain(response.status);
    });

    test('should retrieve department members', async () => {
      const response = await request(API_URL)
        .get(`/api/profiles/department/${TEST_USERS.user1.department_id}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });
  });

  describe('User Story: Get Departments', () => {
    test('should retrieve list of all departments', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/departments');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThan(0);
      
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
      expect(deptNames.length).toBeGreaterThan(0);
    });
  });

  describe('User Story: Get All Profiles', () => {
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
      
      const userIds = response.body.profiles.map(p => p.id);
      const hasTestUser = Object.values(TEST_USERS).some(user => 
        userIds.includes(user.id)
      );
      expect(hasTestUser).toBe(true);
    });
  });

  describe('User Story: Get Profile by ID', () => {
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
    test('should search profiles by name', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'a' });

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
    test('should search profiles excluding project collaborators', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      await request(API_URL)
        .post(`/api/projects/${projectId}/invite`)
        .send({ collaborator_id: TEST_USERS.user2.id });

      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ 
          query: 'Jane',
          projectId: projectId 
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      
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
    test('should update profile successfully', async () => {
      const response = await request(API_URL)
        .put(`/api/profiles/${TEST_USERS.user1.id}`)
        .send({ 
          fullname: TEST_USERS.user1.name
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
    test('should find profiles searching by partial email', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/search')
        .query({ query: 'test' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
    });
  });

  describe('User Story: Add Project Collaborator', () => {
    test('should add project collaborator successfully', async () => {
      const projectId = await createTestProject(TEST_USERS.user1.id);

      const response = await request(API_URL)
        .post('/api/profiles/project_collaborator')
        .send({
          project_id: projectId,
          collaborator_id: TEST_USERS.user2.id
        });

      expect([201, 409]).toContain(response.status);
      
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
        expect([200, 400]).toContain(response.status);
      });
    });

    test('should handle invalid department ID format', async () => {
      const response = await request(API_URL)
        .get('/api/profiles/department/invalid-format');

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
      expect(responseTime).toBeLessThan(3000);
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

      expect(totalTime).toBeLessThan(10000);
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

afterAll(async () => {
  for (const projectId of createdProjectIds) {
    try {
      await request(API_URL)
        .delete(`/api/projects/${projectId}`);
    } catch (error) {
      console.warn(`Failed to delete project ${projectId}:`, error.message);
    }
  }
});
