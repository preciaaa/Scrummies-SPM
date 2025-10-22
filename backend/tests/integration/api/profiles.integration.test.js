// backend/tests/integration/api/profiles.integration.test.js
import request from 'supertest';
import {
  ensureRole,
  ensureDepartment,
  deleteRole,
  deleteDepartment,
  deleteProfile,
  deleteAuthUser,
  createUserFixture,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;
let sharedRole;
let sharedDepartment;
let alternateDepartment;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
  sharedRole = await ensureRole('Director');
  sharedDepartment = await ensureDepartment('Sales');
  alternateDepartment = await ensureDepartment('Finance');
});

afterAll(async () => {
  if (alternateDepartment?.isNew) {
    await deleteDepartment(alternateDepartment.dept_id);
  }
  if (sharedDepartment?.isNew) {
    await deleteDepartment(sharedDepartment.dept_id);
  }
  if (sharedRole?.isNew) {
    await deleteRole(sharedRole.role_id);
  }
});

describe('Profile Auth API integration', () => {
  const cleanupCallbacks = [];

  const registerCleanup = (fn) => {
    cleanupCallbacks.push(fn);
  };

  afterEach(async () => {
    while (cleanupCallbacks.length) {
      const cleanup = cleanupCallbacks.pop();
      try {
        // eslint-disable-next-line no-await-in-loop
        await cleanup();
      } catch (error) {
        console.warn('Cleanup error:', error.message);
      }
    }
  });

  test('POST /api/profiles/signup creates user profile', async () => {
    const suffix = Date.now();
    const role = await ensureRole(`Integration Signup Role ${suffix}`);
    const department = await ensureDepartment(`Integration Signup Department ${suffix}`);

    const email = `signup${suffix}@example.com`;
    const password = `Password${suffix}!`;
    const fullname = `Signup Tester ${suffix}`;

    const response = await request(app)
      .post('/api/profiles/signup')
      .send({
        email,
        password,
        fullname,
        role_id: role.role_id,
        department_id: department.dept_id,
      })
      .expect(201);

    expect(response.body.user).toBeDefined();
    expect(response.body.profile).toBeDefined();

    const userId = response.body.user.id;
    expect(response.body.profile.role_id).toBe(role.role_id);
    expect(response.body.profile.department_id).toBe(department.dept_id);

    registerCleanup(async () => {
      await deleteProfile(userId);
      await deleteAuthUser(userId);

      if (role.isNew) {
        await deleteRole(role.role_id);
      }
      if (department.isNew) {
        await deleteDepartment(department.dept_id);
      }
    });
  });

  test('POST /api/profiles/signup rejects missing role', async () => {
    const suffix = Date.now();
    await request(app)
      .post('/api/profiles/signup')
      .send({
        email: `invalid${suffix}@example.com`,
        password: 'Password123!',
        fullname: 'Invalid User',
        department_id: 1,
      })
      .expect(400);
  });

  test('POST /api/profiles/auth signs in existing user', async () => {
    const fixture = await createUserFixture({
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    registerCleanup(fixture.cleanup);

    const response = await request(app)
      .post('/api/profiles/auth')
      .send({ email: fixture.email, password: fixture.password })
      .expect(200);

    expect(response.body.user.id).toBe(fixture.user.id);
    expect(response.body.profile.id).toBe(fixture.user.id);
    expect(response.body.session?.access_token).toBeTruthy();
  });

  test('POST /api/profiles/auth rejects invalid credentials', async () => {
    const fixture = await createUserFixture({
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    registerCleanup(fixture.cleanup);

    const response = await request(app)
      .post('/api/profiles/auth')
      .send({ email: fixture.email, password: `${fixture.password}wrong` })
      .expect(400);

    expect(response.body.error).toBeDefined();
  });

  test('GET /api/profiles/auth/currentUser returns current user from token', async () => {
    const fixture = await createUserFixture({
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    registerCleanup(fixture.cleanup);

    const authResponse = await request(app)
      .post('/api/profiles/auth')
      .send({ email: fixture.email, password: fixture.password })
      .expect(200);

    const token = authResponse.body.session.access_token;

    const response = await request(app)
      .get('/api/profiles/auth/currentUser')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.user.id).toBe(fixture.user.id);
    expect(response.body.profile.id).toBe(fixture.user.id);
  });
});

describe('Profile reference data API integration', () => {
  test('GET /api/profiles/roles returns role metadata', async () => {
    const response = await request(app).get('/api/profiles/roles').expect(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ role_id: 1, name: 'Director' }),
        expect.objectContaining({ role_id: 2, name: 'Manager' }),
      ]),
    );
  });

  test('GET /api/profiles/departments returns department metadata', async () => {
    const response = await request(app).get('/api/profiles/departments').expect(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ dept_id: 1, name: 'Sales' }),
        expect.objectContaining({ dept_id: 5, name: 'IT' }),
      ]),
    );
  });

  test('GET /api/profiles/department/:id returns department members', async () => {
    const userOne = await createUserFixture({
      fullname: `Dept User One ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    const userTwo = await createUserFixture({
      fullname: `Dept User Two ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });

    const cleanupCallbacks = [
      userOne.cleanup,
      userTwo.cleanup,
    ];

    const response = await request(app)
      .get(`/api/profiles/department/${userOne.department.dept_id}`)
      .expect(200);

    const ids = response.body.profiles.map((profile) => profile.id);
    expect(ids).toEqual(expect.arrayContaining([userOne.user.id, userTwo.user.id]));

    // cleanup in reverse order
    // eslint-disable-next-line no-restricted-syntax
    for (const fn of cleanupCallbacks.reverse()) {
      // eslint-disable-next-line no-await-in-loop
      await fn();
    }
  });
});

describe('Profile search API integration', () => {
  const cleanupCallbacks = [];

  const registerCleanup = (fn) => {
    cleanupCallbacks.push(fn);
  };

  afterEach(async () => {
    while (cleanupCallbacks.length) {
      const cleanup = cleanupCallbacks.pop();
      try {
        // eslint-disable-next-line no-await-in-loop
        await cleanup();
      } catch (error) {
        console.warn('Cleanup error:', error.message);
      }
    }
  });

  test('GET /api/profiles/search returns matches by query', async () => {
    const firstUser = await createUserFixture({
      fullname: `SearchUser Alpha ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    const secondUser = await createUserFixture({
      fullname: `SearchUser Beta ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });

    registerCleanup(firstUser.cleanup);
    registerCleanup(secondUser.cleanup);

    const response = await request(app)
      .get('/api/profiles/search')
      .query({ query: 'SearchUser' })
      .expect(200);

    const ids = response.body.profiles.map((profile) => profile.id);
    expect(ids).toEqual(expect.arrayContaining([firstUser.user.id, secondUser.user.id]));
  });

  test('GET /api/profiles/search with department filter returns department matches only', async () => {
    const deptUserOne = await createUserFixture({
      fullname: `DeptSearch One ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    const deptUserTwo = await createUserFixture({
      fullname: `DeptSearch Two ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: sharedDepartment.dept_id,
      departmentName: sharedDepartment.name,
      preserveRoleDepartment: true,
    });
    const outsider = await createUserFixture({
      fullname: `DeptSearch Outsider ${Date.now()}`,
      roleId: sharedRole.role_id,
      roleName: sharedRole.name,
      departmentId: alternateDepartment.dept_id,
      departmentName: alternateDepartment.name,
      preserveRoleDepartment: true,
    });

    registerCleanup(deptUserOne.cleanup);
    registerCleanup(deptUserTwo.cleanup);
    registerCleanup(outsider.cleanup);

    const response = await request(app)
      .get('/api/profiles/search')
      .query({
        query: 'DeptSearch',
        departmentId: deptUserOne.department.dept_id,
      })
      .expect(200);

    const ids = response.body.profiles.map((profile) => profile.id);
    expect(ids).toEqual(expect.arrayContaining([deptUserOne.user.id, deptUserTwo.user.id]));
    expect(ids).not.toContain(outsider.user.id);
  });
});
