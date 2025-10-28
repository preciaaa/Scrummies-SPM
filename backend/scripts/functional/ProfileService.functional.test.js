/**
 * ProfileService Functional Tests
 * Tests the Profile API endpoints with mocked services
 */

import request from 'supertest';
import { jest } from '@jest/globals';
import express from 'express';

jest.setTimeout(10000);

// Create Express app
const app = express();
app.use(express.json());

// Mock services
const mockProfileService = {
  authenticate: jest.fn(),
  signUp: jest.fn(),
  getRoles: jest.fn(),
  getDepartments: jest.fn(),
  getCurrentUser: jest.fn(),
  getDepartmentMembers: jest.fn(),
  addProjectCollaborator: jest.fn(),
  getAll: jest.fn(),
  searchProfiles: jest.fn(),
  searchProfilesByDepartment: jest.fn(),
  getById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  supabase: {
    auth: {
      admin: {
        getUserById: jest.fn()
      }
    }
  },
  createError: (message, status) => {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }
};

// Define routes with mocked controllers inline
app.post('/api/profiles/auth', async (req, res) => {
  try {
    const result = await mockProfileService.authenticate(req.body);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/profiles/signup', async (req, res) => {
  try {
    const { email, password, fullname, role_id, department_id } = req.body;
    
    if (!email || !password || !fullname || !role_id || !department_id) {
      throw mockProfileService.createError('Missing required fields', 400);
    }
    
    const result = await mockProfileService.signUp(req.body);
    res.status(201).json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.get('/api/profiles/auth/currentUser', async (req, res) => {
  try {
    const token = req.headers.authorization || req.headers.Authorization;
    
    if (!token) {
      throw mockProfileService.createError('No token provided', 401);
    }
    
    const result = await mockProfileService.getCurrentUser(token);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 401).json({ error: error.message });
  }
});

app.get('/api/profiles/roles', (req, res) => {
  res.json(mockProfileService.getRoles());
});

app.get('/api/profiles/departments', (req, res) => {
  res.json(mockProfileService.getDepartments());
});

app.get('/api/profiles/department/:departmentId', async (req, res) => {
  try {
    const { departmentId } = req.params;
    const profiles = await mockProfileService.getDepartmentMembers(departmentId);
    res.json({ profiles });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.post('/api/profiles/project_collaborator', async (req, res) => {
  try {
    const collaborator = await mockProfileService.addProjectCollaborator(req.body);
    res.status(201).json({ collaborator });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.get('/api/profiles/search', async (req, res) => {
  try {
    const { query, projectId, departmentId } = req.query;
    
    if (!query || query.length < 2) {
      throw mockProfileService.createError('Query must be at least 2 characters', 400);
    }
    
    let profiles;
    if (departmentId) {
      profiles = await mockProfileService.searchProfilesByDepartment(query, projectId, departmentId);
    } else {
      profiles = await mockProfileService.searchProfiles(query, projectId);
    }
    
    res.json({ profiles });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.get('/api/profiles', async (req, res) => {
  try {
    const profiles = await mockProfileService.getAll();
    res.json({ profiles });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.get('/api/profiles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const profile = await mockProfileService.getById(id);
    
    // Mock getting email from auth.users
    let email = null;
    try {
      const { data: authData } = await mockProfileService.supabase.auth.admin.getUserById(id);
      email = authData?.user?.email || null;
    } catch (authError) {
      // Email fetch failed, continue without it
    }
    
    res.json({ profile: { ...profile, email } });
  } catch (error) {
    res.status(error.statusCode || 404).json({ error: error.message });
  }
});

app.post('/api/profiles', async (req, res) => {
  try {
    const profile = await mockProfileService.create(req.body);
    res.status(201).json({ profile });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.put('/api/profiles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const profile = await mockProfileService.update(id, req.body);
    res.json({ profile });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

app.delete('/api/profiles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await mockProfileService.delete(id);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

beforeEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  jest.clearAllMocks();
});

describe('Profile Management - Functional Tests', () => {

  describe('POST /api/profiles/auth - Authenticate User', () => {
    test('should authenticate user with valid credentials', async () => {
      const authResult = {
        user: { id: 'user-1', email: 'user@company.com', fullname: 'Test User' },
        token: 'mock-jwt-token'
      };

      mockProfileService.authenticate.mockResolvedValue(authResult);

      const response = await request(app)
        .post('/api/profiles/auth')
        .send({ email: 'user@company.com', password: 'Password123!' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('token');
      expect(mockProfileService.authenticate).toHaveBeenCalledWith({
        email: 'user@company.com',
        password: 'Password123!'
      });
    });

    test('should reject authentication with invalid credentials', async () => {
      const error = mockProfileService.createError('Invalid credentials', 401);
      mockProfileService.authenticate.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/profiles/auth')
        .send({ email: 'wrong@company.com', password: 'WrongPass' });

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject authentication with missing credentials', async () => {
      const error = mockProfileService.createError('Missing credentials', 400);
      mockProfileService.authenticate.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/profiles/auth')
        .send({ email: 'user@company.com' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/profiles/signup - Sign Up User', () => {
    test('should create new user with valid data', async () => {
      const newUser = {
        user: {
          id: 'user-new',
          email: 'newuser@company.com',
          fullname: 'New User',
          role_id: 3,
          department_id: 1
        },
        token: 'mock-jwt-token'
      };

      mockProfileService.signUp.mockResolvedValue(newUser);

      const response = await request(app)
        .post('/api/profiles/signup')
        .send({
          email: 'newuser@company.com',
          password: 'StrongPassword123!',
          fullname: 'New User',
          role_id: 3,
          department_id: 1
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('newuser@company.com');
    });

    test('should reject signup with missing role', async () => {
      const response = await request(app)
        .post('/api/profiles/signup')
        .send({
          email: 'test@company.com',
          password: 'Password123!',
          fullname: 'Test User',
          department_id: 1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject signup with missing department', async () => {
      const response = await request(app)
        .post('/api/profiles/signup')
        .send({
          email: 'test@company.com',
          password: 'Password123!',
          fullname: 'Test User',
          role_id: 3
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject signup with duplicate email', async () => {
      const error = mockProfileService.createError('Email already exists', 409);
      mockProfileService.signUp.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/profiles/signup')
        .send({
          email: 'existing@company.com',
          password: 'Password123!',
          fullname: 'Test User',
          role_id: 3,
          department_id: 1
        });

      expect(response.status).toBe(409);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject signup with missing email', async () => {
      const response = await request(app)
        .post('/api/profiles/signup')
        .send({
          password: 'Password123!',
          fullname: 'Test User',
          role_id: 3,
          department_id: 1
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/profiles/auth/currentUser - Get Current User', () => {
    test('should retrieve current user profile with valid token', async () => {
      const currentUser = {
        user: { id: 'user-1', email: 'user@company.com', fullname: 'Test User' }
      };

      mockProfileService.getCurrentUser.mockResolvedValue(currentUser);

      const response = await request(app)
        .get('/api/profiles/auth/currentUser')
        .set('Authorization', 'Bearer mock-token');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('user');
    });

    test('should reject request without token', async () => {
      const response = await request(app)
        .get('/api/profiles/auth/currentUser');

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject request with invalid token', async () => {
      const error = mockProfileService.createError('Invalid token', 401);
      mockProfileService.getCurrentUser.mockRejectedValue(error);

      const response = await request(app)
        .get('/api/profiles/auth/currentUser')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/profiles/roles - Get Roles', () => {
    test('should retrieve list of roles', async () => {
      const roles = [
        { id: 1, name: 'Director' },
        { id: 2, name: 'Manager' },
        { id: 3, name: 'Employee' }
      ];

      mockProfileService.getRoles.mockReturnValue(roles);

      const response = await request(app).get('/api/profiles/roles');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(3);
      expect(response.body[0]).toHaveProperty('name');
    });
  });

  describe('GET /api/profiles/departments - Get Departments', () => {
    test('should retrieve list of departments', async () => {
      const departments = [
        { id: 1, name: 'Engineering' },
        { id: 2, name: 'Marketing' },
        { id: 3, name: 'Sales' }
      ];

      mockProfileService.getDepartments.mockReturnValue(departments);

      const response = await request(app).get('/api/profiles/departments');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body).toHaveLength(3);
      expect(response.body[0]).toHaveProperty('name');
    });
  });

  describe('GET /api/profiles/department/:departmentId - Get Department Members', () => {
    test('should retrieve department members', async () => {
      const members = [
        { id: 'user-1', fullname: 'User One', department_id: 1 },
        { id: 'user-2', fullname: 'User Two', department_id: 1 }
      ];

      mockProfileService.getDepartmentMembers.mockResolvedValue(members);

      const response = await request(app).get('/api/profiles/department/1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      expect(response.body.profiles).toHaveLength(2);
      expect(mockProfileService.getDepartmentMembers).toHaveBeenCalledWith('1');
    });

    test('should return empty array for department with no members', async () => {
      mockProfileService.getDepartmentMembers.mockResolvedValue([]);

      const response = await request(app).get('/api/profiles/department/9999');

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(0);
    });

    test('should handle errors for invalid department', async () => {
      const error = mockProfileService.createError('Department not found', 404);
      mockProfileService.getDepartmentMembers.mockRejectedValue(error);

      const response = await request(app).get('/api/profiles/department/invalid');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/profiles - Get All Profiles', () => {
    test('should retrieve all profiles', async () => {
      const profiles = [
        { id: 'user-1', fullname: 'User One', role_id: 1 },
        { id: 'user-2', fullname: 'User Two', role_id: 2 },
        { id: 'user-3', fullname: 'User Three', role_id: 3 }
      ];

      mockProfileService.getAll.mockResolvedValue(profiles);

      const response = await request(app).get('/api/profiles');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(Array.isArray(response.body.profiles)).toBe(true);
      expect(response.body.profiles).toHaveLength(3);
    });

    test('should handle service errors', async () => {
      const error = mockProfileService.createError('Database error', 500);
      mockProfileService.getAll.mockRejectedValue(error);

      const response = await request(app).get('/api/profiles');

      expect(response.status).toBe(500);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('GET /api/profiles/search - Search Profiles', () => {
    test('should search profiles by name', async () => {
      const searchResults = [
        { id: 'user-1', fullname: 'John User', role_id: 1 },
        { id: 'user-2', fullname: 'Jane User', role_id: 2 }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(searchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'User' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profiles');
      expect(response.body.profiles).toHaveLength(2);
      expect(mockProfileService.searchProfiles).toHaveBeenCalledWith('User', undefined);
    });

    test('should reject search with query too short', async () => {
      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'a' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });

    test('should search profiles with project filter', async () => {
      const searchResults = [
        { id: 'user-1', fullname: 'User One' }
      ];

      mockProfileService.searchProfiles.mockResolvedValue(searchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'User', projectId: 'project-1' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(1);
      expect(mockProfileService.searchProfiles).toHaveBeenCalledWith('User', 'project-1');
    });

    test('should search profiles by department', async () => {
      const searchResults = [
        { id: 'user-1', fullname: 'User One', department_id: 1 }
      ];

      mockProfileService.searchProfilesByDepartment.mockResolvedValue(searchResults);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'User', departmentId: '1' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(1);
      expect(mockProfileService.searchProfilesByDepartment).toHaveBeenCalledWith('User', undefined, '1');
    });

    test('should handle empty search results', async () => {
      mockProfileService.searchProfiles.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'NonExistent' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(0);
    });
  });

  describe('GET /api/profiles/:id - Get Profile by ID', () => {
    test('should retrieve profile by valid user ID', async () => {
      const profile = {
        id: 'user-1',
        fullname: 'Test User',
        role_id: 2,
        department_id: 1
      };

      mockProfileService.getById.mockResolvedValue(profile);
      mockProfileService.supabase.auth.admin.getUserById.mockResolvedValue({
        data: { user: { email: 'user@company.com' } }
      });

      const response = await request(app).get('/api/profiles/user-1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profile');
      expect(response.body.profile.id).toBe('user-1');
      expect(response.body.profile.email).toBe('user@company.com');
    });

    test('should return error for non-existent user ID', async () => {
      const error = mockProfileService.createError('Profile not found', 404);
      mockProfileService.getById.mockRejectedValue(error);

      const response = await request(app).get('/api/profiles/nonexistent-id');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should handle profile without email', async () => {
      const profile = {
        id: 'user-1',
        fullname: 'Test User'
      };

      mockProfileService.getById.mockResolvedValue(profile);
      mockProfileService.supabase.auth.admin.getUserById.mockRejectedValue(
        new Error('Email not found')
      );

      const response = await request(app).get('/api/profiles/user-1');

      expect(response.status).toBe(200);
      expect(response.body.profile.id).toBe('user-1');
      expect(response.body.profile.email).toBeNull();
    });
  });

  describe('POST /api/profiles - Create Profile', () => {
    test('should create new profile', async () => {
      const newProfile = {
        id: 'user-new',
        fullname: 'New User',
        role_id: 3,
        department_id: 1
      };

      mockProfileService.create.mockResolvedValue(newProfile);

      const response = await request(app)
        .post('/api/profiles')
        .send({
          fullname: 'New User',
          role_id: 3,
          department_id: 1
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('profile');
      expect(response.body.profile.fullname).toBe('New User');
    });

    test('should reject profile creation with invalid data', async () => {
      const error = mockProfileService.createError('Invalid profile data', 400);
      mockProfileService.create.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/profiles')
        .send({ fullname: '' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/profiles/:id - Update Profile', () => {
    test('should update profile successfully', async () => {
      const updatedProfile = {
        id: 'user-1',
        fullname: 'Updated Name',
        role_id: 2
      };

      mockProfileService.update.mockResolvedValue(updatedProfile);

      const response = await request(app)
        .put('/api/profiles/user-1')
        .send({ fullname: 'Updated Name' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('profile');
      expect(response.body.profile.fullname).toBe('Updated Name');
      expect(mockProfileService.update).toHaveBeenCalledWith('user-1', { fullname: 'Updated Name' });
    });

    test('should reject update for non-existent profile', async () => {
      const error = mockProfileService.createError('Profile not found', 404);
      mockProfileService.update.mockRejectedValue(error);

      const response = await request(app)
        .put('/api/profiles/nonexistent-id')
        .send({ fullname: 'Test' });

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });

    test('should reject update with invalid data', async () => {
      const error = mockProfileService.createError('Invalid update data', 400);
      mockProfileService.update.mockRejectedValue(error);

      const response = await request(app)
        .put('/api/profiles/user-1')
        .send({ role_id: 'invalid' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/profiles/:id - Delete Profile', () => {
    test('should delete profile successfully', async () => {
      const deleteResult = { success: true, message: 'Profile deleted' };

      mockProfileService.delete.mockResolvedValue(deleteResult);

      const response = await request(app).delete('/api/profiles/user-1');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success', true);
      expect(mockProfileService.delete).toHaveBeenCalledWith('user-1');
    });

    test('should handle deletion of non-existent profile', async () => {
      const error = mockProfileService.createError('Profile not found', 404);
      mockProfileService.delete.mockRejectedValue(error);

      const response = await request(app).delete('/api/profiles/nonexistent-id');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/profiles/project_collaborator - Add Project Collaborator', () => {
    test('should add project collaborator successfully', async () => {
      const collaborator = {
        id: 'collab-1',
        project_id: 'project-1',
        user_id: 'user-1'
      };

      mockProfileService.addProjectCollaborator.mockResolvedValue(collaborator);

      const response = await request(app)
        .post('/api/profiles/project_collaborator')
        .send({ project_id: 'project-1', user_id: 'user-1' });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('collaborator');
      expect(response.body.collaborator.project_id).toBe('project-1');
    });

    test('should handle errors when adding collaborator', async () => {
      const error = mockProfileService.createError('Failed to add collaborator', 400);
      mockProfileService.addProjectCollaborator.mockRejectedValue(error);

      const response = await request(app)
        .post('/api/profiles/project_collaborator')
        .send({ project_id: 'invalid' });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Edge Cases', () => {
    test('should handle special characters in search query', async () => {
      mockProfileService.searchProfiles.mockResolvedValue([]);

      const response = await request(app)
        .get('/api/profiles/search')
        .query({ query: 'Test@#$%' });

      expect(response.status).toBe(200);
      expect(response.body.profiles).toHaveLength(0);
    });

    test('should handle very long profile names', async () => {
      const longName = 'A'.repeat(1000);
      const profile = {
        id: 'user-1',
        fullname: longName
      };

      mockProfileService.create.mockResolvedValue(profile);

      const response = await request(app)
        .post('/api/profiles')
        .send({ fullname: longName, role_id: 3, department_id: 1 });

      expect(response.status).toBe(201);
      expect(response.body.profile.fullname).toHaveLength(1000);
    });

    test('should handle concurrent search requests', async () => {
      mockProfileService.searchProfiles.mockResolvedValue([
        { id: 'user-1', fullname: 'User' }
      ]);

      const searches = [
        request(app).get('/api/profiles/search').query({ query: 'User' }),
        request(app).get('/api/profiles/search').query({ query: 'Test' }),
        request(app).get('/api/profiles/search').query({ query: 'Manager' })
      ];

      const responses = await Promise.all(searches);
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('profiles');
      });
    });
  });
});
