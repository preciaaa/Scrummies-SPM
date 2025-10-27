// backend/tests/integration/api/auth.integration.test.js
import request from 'supertest';
import {
  ensureDepartment,
  ensureRole,
  deleteDepartment,
  deleteRole,
  deleteProfile,
  deleteAuthUser,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
});

const uniqueEmail = () => `integration-auth-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
const uniquePassword = () => `TestPassw0rd!${Math.random().toString(16).slice(2, 8)}`;

describe('Auth API integration', () => {
  const cleanupCallbacks = [];
  let roleRecord;
  let departmentRecord;

  const registerCleanup = (fn) => {
    cleanupCallbacks.push(fn);
  };

  beforeAll(async () => {
    roleRecord = await ensureRole('Integration Auth Role');
    departmentRecord = await ensureDepartment('Integration Auth Department');
  });

  afterEach(async () => {
    while (cleanupCallbacks.length) {
      const cleanup = cleanupCallbacks.pop();
      try {
        // eslint-disable-next-line no-await-in-loop
        await cleanup();
      } catch (error) {
        console.warn('Cleanup error:', error?.message || error);
      }
    }
  });

  afterAll(async () => {
    if (roleRecord?.isNew) {
      await deleteRole(roleRecord.role_id);
    }
    if (departmentRecord?.isNew) {
      await deleteDepartment(departmentRecord.dept_id);
    }
  });

  async function signUpTestUser({ email = uniqueEmail(), password = uniquePassword(), fullname = 'Integration User' } = {}) {
    const response = await request(app)
      .post('/api/auth/signup')
      .send({
        fullname,
        email,
        password,
        role_id: roleRecord.role_id,
        department_id: departmentRecord.dept_id,
      })
      .expect(201);

    const userId = response.body.user?.id;

    registerCleanup(async () => {
      if (userId) {
        await deleteProfile(userId);
        await deleteAuthUser(userId);
      }
    });

    return {
      userId,
      email,
      password,
    };
  }

  test('POST /api/auth/signup registers a user and prevents duplicates', async () => {
    const email = uniqueEmail();
    const password = uniquePassword();

    const firstSignup = await request(app)
      .post('/api/auth/signup')
      .send({
        fullname: 'Auth Integration User',
        email,
        password,
        role_id: roleRecord.role_id,
        department_id: departmentRecord.dept_id,
      })
      .expect(201);

    const createdUserId = firstSignup.body.user.id;
    expect(createdUserId).toBeDefined();

    registerCleanup(async () => {
      await deleteProfile(createdUserId);
      await deleteAuthUser(createdUserId);
    });

    const duplicateSignup = await request(app)
      .post('/api/auth/signup')
      .send({
        fullname: 'Auth Integration User',
        email,
        password,
        role_id: roleRecord.role_id,
        department_id: departmentRecord.dept_id,
      })
      .expect(409);

    expect(duplicateSignup.body.error).toMatch(/exists|duplicate/i);
  });

  test('POST /api/auth/signup validates required fields', async () => {
    const response = await request(app)
      .post('/api/auth/signup')
      .send({
        fullname: 'Missing Fields User',
        role_id: roleRecord.role_id,
        department_id: departmentRecord.dept_id,
      })
      .expect(400);

    expect(response.body.error).toMatch(/required/i);
  });

  test('POST /api/auth/login authenticates valid credentials and rejects invalid ones', async () => {
    const email = uniqueEmail();
    const password = uniquePassword();
    const signup = await signUpTestUser({ email, password });

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);

    expect(loginResponse.body.token).toBeTruthy();
    expect(loginResponse.body.user.email).toBe(email);

    await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'WrongPassword123!' })
      .expect(401);

    await request(app)
      .post('/api/auth/login')
      .send({ email })
      .expect(400);

    // Return useful data for subsequent tests
    return signup;
  });

  test('POST /api/auth/logout returns success', async () => {
    const response = await request(app)
      .post('/api/auth/logout')
      .expect(200);

    expect(response.body.message).toMatch(/logout successful/i);
  });

  test('GET /api/auth/user returns user for valid token and handles invalid tokens', async () => {
    const { userId } = await signUpTestUser();
    const token = `mock-token-${userId}`;

    const validResponse = await request(app)
      .get('/api/auth/user')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(validResponse.body.user.id).toBe(userId);

    await request(app)
      .get('/api/auth/user')
      .set('Authorization', 'Bearer invalid-token-12345')
      .expect(401);

    await request(app)
      .get('/api/auth/user')
      .expect(401);
  });
});
