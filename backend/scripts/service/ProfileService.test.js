/**
 * @file ProfileService.test.js
 * Unit tests for ProfileService.js
 */

import { jest } from '@jest/globals';
import ProfileService from '../../services/ProfileService.js';
import AuthService from '../../services/AuthService.js';

// Helper to create a chainable Supabase mock
function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    upsert: jest.fn(() => chain),
    single: jest.fn(() => ({ data, error })),
    maybeSingle: jest.fn(() => ({ data, error })),
    ilike: jest.fn(() => chain),
  };
  chain.then = jest.fn(cb => cb({ data, error }));
  return chain;
}

function createIlikeChain({ data = null, error = null } = {}) {
  const chain = createSupabaseMock({ data, error });
  chain.select.mockReturnValue(chain);
  chain.ilike.mockReturnValueOnce({ data, error });
  return chain;
}

describe('ProfileService', () => {
  let supabase;
  let authService;
  let service;

  beforeEach(() => {
    supabase = { from: jest.fn(), auth: { admin: { getUserById: jest.fn(), listUsers: jest.fn() } } };
    authService = { signIn: jest.fn(), signUp: jest.fn(), getUser: jest.fn() };
    service = new ProfileService({ supabase, authService });
    jest.clearAllMocks();
  });

  // ---------------------------------------------------
  // authenticate()
  // ---------------------------------------------------
  test('authenticate() throws if email or password missing', async () => {
    await expect(service.authenticate({ email: '', password: 'pass' })).rejects.toThrow(
      'Email and password are required.'
    );
    await expect(service.authenticate({ email: 'a@b.com', password: '' })).rejects.toThrow(
      'Email and password are required.'
    );
  });

  test('authenticate() calls authService.signIn', async () => {
    authService.signIn.mockResolvedValue({ user: { id: 'u1' } });
    const result = await service.authenticate({ email: 'a@b.com', password: '123' });
    expect(authService.signIn).toHaveBeenCalledWith({ email: 'a@b.com', password: '123' });
    expect(result).toEqual({ user: { id: 'u1' } });
  });

  // ---------------------------------------------------
  // signUp()
  // ---------------------------------------------------
  test('signUp() throws if role or department missing', async () => {
    await expect(service.signUp({ email: 'a@b.com', password: '123', fullname: 'Test' })).rejects.toThrow(
      'Role and Department are required'
    );
  });

  test('signUp() throws if Supabase returns no user', async () => {
    authService.signUp.mockResolvedValue({ user: null });

    await expect(
      service.signUp({
        email: 'a@b.com',
        password: '123',
        fullname: 'Test User',
        role_id: 1,
        department_id: 2,
      })
    ).rejects.toThrow('Signup failed: no user returned from Supabase');

    expect(supabase.from).not.toHaveBeenCalled();
  });

  test('signUp() inserts profile and returns user+profile', async () => {
    const mockUser = { id: 'u1' };
    authService.signUp.mockResolvedValue({ user: mockUser });

    const profileData = { id: 'u1', fullname: 'Test User', role_id: 1, department_id: 2 };
    const mockChain = createSupabaseMock({ data: profileData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.signUp({
      email: 'a@b.com',
      password: '123',
      fullname: 'Test User',
      role_id: 1,
      department_id: 2,
    });

    expect(result).toEqual({ user: mockUser, profile: profileData });
    expect(supabase.from).toHaveBeenCalledWith('profiles');
  });

  test('signUp() propagates profile insert errors', async () => {
    const mockUser = { id: 'u1' };
    authService.signUp.mockResolvedValue({ user: mockUser });

    const profileError = { message: 'Insert failed', status: 409 };
    supabase.from.mockReturnValue(createSupabaseMock({ data: null, error: profileError }));

    await expect(
      service.signUp({
        email: 'a@b.com',
        password: '123',
        fullname: 'Test User',
        role_id: 1,
        department_id: 2,
      })
    ).rejects.toThrow('Insert failed');
  });

  // ---------------------------------------------------
  // getRoles() and getDepartments()
  // ---------------------------------------------------
  test('getRoles() returns list of roles', () => {
    const roles = service.getRoles();
    expect(roles).toEqual(expect.arrayContaining([{ role_id: 1, name: 'Director' }]));
  });

  test('getDepartments() returns list of departments', () => {
    const depts = service.getDepartments();
    expect(depts).toEqual(expect.arrayContaining([{ dept_id: 1, name: 'Sales' }]));
  });

  // ---------------------------------------------------
  // getCurrentUser()
  // ---------------------------------------------------
  test('getCurrentUser() throws if no user', async () => {
    authService.getUser.mockResolvedValue({ user: null });
    await expect(service.getCurrentUser('token')).rejects.toThrow('Unauthorized');
  });

  test('getCurrentUser() returns user and profile', async () => {
    authService.getUser.mockResolvedValue({ user: { id: 'u1' } });
    const profileData = { id: 'u1', fullname: 'Test User', role_id: 1, department_id: 2 };
    supabase.from.mockReturnValue(createSupabaseMock({ data: profileData }));

    const result = await service.getCurrentUser('token');
    expect(result).toEqual({ user: { id: 'u1' }, profile: profileData });
  });

  test('getCurrentUser() throws when profile fetch fails', async () => {
    authService.getUser.mockResolvedValue({ user: { id: 'u1' } });
    supabase.from.mockReturnValue(createSupabaseMock({ error: { message: 'boom', status: 500 } }));

    await expect(service.getCurrentUser('token')).rejects.toThrow('Failed to fetch profile');
  });

  // ---------------------------------------------------
  // getDepartmentMembers()
  // ---------------------------------------------------
  test('getDepartmentMembers() returns profiles', async () => {
    const profiles = [{ id: 'u1', fullname: 'User1' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data: profiles }));
    const result = await service.getDepartmentMembers(1);
    expect(result).toEqual(profiles);
  });

  // ---------------------------------------------------
  // addProjectCollaborator()
  // ---------------------------------------------------
  test('addProjectCollaborator() inserts collaborator', async () => {
    const collab = { project_id: 1, collaborator_id: 'u1' };
    supabase.from.mockReturnValue(createSupabaseMock({ data: collab }));
    const result = await service.addProjectCollaborator(collab);
    expect(result).toEqual(collab);
  });

  // ---------------------------------------------------
  // CRUD: getAll, getById, create, update, delete
  // ---------------------------------------------------
  test('getAll() returns all profiles', async () => {
    const data = [{ id: 'u1', fullname: 'User1' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data }));
    const result = await service.getAll();
    expect(result).toEqual(data);
  });

  test('getAll() throws when Supabase fails', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: { message: 'DB fail', status: 500 } }));
    await expect(service.getAll()).rejects.toThrow('DB fail');
  });

  test('getById() returns profile', async () => {
    const data = { id: 'u1', fullname: 'User1' };
    supabase.from.mockReturnValue(createSupabaseMock({ data }));
    const result = await service.getById('u1');
    expect(result).toEqual(data);
  });

  test('create() inserts new profile', async () => {
    const payload = { id: 'u2', fullname: 'New User' };
    supabase.from.mockReturnValue(createSupabaseMock({ data: payload }));
    const result = await service.create(payload);
    expect(result).toEqual(payload);
  });

  test('create() throws on insert error', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: { message: 'Insert fail', status: 400 } }));
    await expect(service.create({ id: 'u2' })).rejects.toThrow('Insert fail');
  });

  test('update() updates profile', async () => {
    const payload = { fullname: 'Updated User' };
    const data = { id: 'u1', fullname: 'Updated User' };
    supabase.from.mockReturnValue(createSupabaseMock({ data }));
    const result = await service.update('u1', payload);
    expect(result).toEqual(data);
  });

  test('update() throws on update error', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: { message: 'Update fail', status: 400 } }));
    await expect(service.update('u1', { fullname: 'x' })).rejects.toThrow('Update fail');
  });

  test('delete() deletes profile', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ data: null }));
    const result = await service.delete('u1');
    expect(result.message).toMatch(/deleted successfully/);
  });

  test('delete() throws on delete error', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: { message: 'Delete fail', status: 400 } }));
    await expect(service.delete('u1')).rejects.toThrow('Delete fail');
  });

  // ---------------------------------------------------
  // searchProfiles() minimal logic test
  // ---------------------------------------------------
  test('searchProfiles() throws if query too short', async () => {
    await expect(service.searchProfiles('a')).rejects.toThrow('Search query must be at least 2 characters');
  });

  test('searchProfiles() throws when profile search fails', async () => {
    supabase.from.mockReturnValueOnce(createIlikeChain({ error: { message: 'Search failed', status: 500 } }));

    await expect(service.searchProfiles('Alice')).rejects.toThrow('Search failed');
  });

  test('returns profiles by name', async () => {
    const mockProfiles = [{ id: 'u1', fullname: 'Alice', role_id: 1, department_id: 1 }];
    supabase.from.mockReturnValueOnce(createIlikeChain({ data: mockProfiles, error: null }));

    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: 'alice@test.com' } } });
    supabase.auth.admin.listUsers.mockResolvedValue({ data: { users: [] }, error: null });

    const results = await service.searchProfiles('Alice');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: 'u1', fullname: 'Alice', email: 'alice@test.com' });
  });

  test('searchProfiles excludes existing collaborators and project owner', async () => {
    const profiles = [
        { id: 'u1', fullname: 'Alice', role_id: 1, department_id: 1 },
        { id: 'u2', fullname: 'Bob', role_id: 2, department_id: 2 },
    ];

    supabase.from
        // Profiles search
        .mockReturnValueOnce(
        createSupabaseMock({ data: profiles })
        )
        // Project collaborators
        .mockReturnValueOnce(
        createSupabaseMock({ data: [{ collaborator_id: 'u2' }] })
        )
        // Project owner
        .mockReturnValueOnce(
        createSupabaseMock({ data: { owner: 'u1' } })
        );

    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: null } } });
    supabase.auth.admin.listUsers.mockResolvedValue({ data: { users: [] }, error: null });

    const results = await service.searchProfiles('Al', 'proj1');
    expect(results).toHaveLength(0); // Both users excluded
    });

  test('searchProfiles() throws when collaborator lookup fails', async () => {
    const mockProfiles = [{ id: 'u1', fullname: 'Alice', role_id: 1, department_id: 1 }];

    const profileSearchChain = createIlikeChain({ data: mockProfiles, error: null });
    const collaboratorChain = createSupabaseMock({ error: { message: 'Collaborator fail', status: 500 } });

    supabase.from.mockReturnValueOnce(profileSearchChain).mockReturnValueOnce(collaboratorChain);

    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: null } } });
    supabase.auth.admin.listUsers.mockResolvedValue({ data: { users: [] }, error: null });

    await expect(service.searchProfiles('Alice', 'proj1')).rejects.toThrow('Collaborator fail');
  });

  test('returns profiles found by email', async () => {
    const profiles = [];

    supabase.from.mockReturnValueOnce(createIlikeChain({ data: profiles, error: null }));

    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: null } } });
    supabase.auth.admin.listUsers.mockResolvedValue({
      data: {
        users: [{ id: 'u3', email: 'charlie@test.com' }],
      },
      error: null,
    });

    const profileByEmailChain = createSupabaseMock();
    profileByEmailChain.select.mockReturnValue(profileByEmailChain);
    profileByEmailChain.eq.mockImplementationOnce(() => ({
      single: jest.fn().mockResolvedValue({
        data: { id: 'u3', fullname: 'Charlie', role_id: 3, department_id: 1 },
        error: null,
      }),
    }));

    supabase.from.mockReturnValueOnce(profileByEmailChain);

    const results = await service.searchProfiles('charlie');
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ id: 'u3', fullname: 'Charlie', email: 'charlie@test.com' });
  });

  // ----------------------------------
  // searchProfilesByDepartment()
  // ----------------------------------
  test('throws if departmentId missing', async () => {
    await expect(service.searchProfilesByDepartment('Alice', null, null)).rejects.toThrow('Department ID is required');
  });

  test('searchProfilesByDepartment() throws when search fails', async () => {
    const deptSearchChain = createIlikeChain({ error: { message: 'Search failed', status: 500 } });
    deptSearchChain.eq.mockReturnValue(deptSearchChain);

    supabase.from.mockReturnValueOnce(deptSearchChain);

    await expect(service.searchProfilesByDepartment('Alice', null, 1)).rejects.toThrow('Search failed');
  });

  test('searchProfilesByDepartment filters by department', async () => {
    const profiles = [{ id: 'u1', fullname: 'Alice', role_id: 1, department_id: 1 }];
    const deptSearchChain = createIlikeChain({ data: profiles, error: null });
    deptSearchChain.eq.mockReturnValue(deptSearchChain);

    supabase.from.mockReturnValueOnce(deptSearchChain);

    supabase.auth.admin.getUserById.mockResolvedValue({ data: { user: { email: 'alice@test.com' } } });
    supabase.auth.admin.listUsers.mockResolvedValue({ data: { users: [] }, error: null });

    const results = await service.searchProfilesByDepartment('Alice', null, 1);
    expect(results).toHaveLength(1);
    expect(results[0].department_id).toBe(1);
  });
});