/**
 * @file ProjectService.test.js
 * Unit tests for ProjectService.js
 */

import { jest } from '@jest/globals';
import ProjectService from '../../services/ProjectService';

// Create a mock supabase client
const supabaseClient = {
  from: jest.fn(),
};

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    in: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    ilike: jest.fn(() => chain),
    single: jest.fn(async () => ({ data, error })),
    maybeSingle: jest.fn(async () => ({ data, error })),
  };

  // allow `.then()` style (for async/await)
  chain.then = jest.fn((cb) => cb({ data, error }));

  return chain;
}

describe('ProjectService', () => {
  let supabase;
  let service;

  const mockNotificationService = {
    createNotification: jest.fn().mockResolvedValue(true),
    createProjectOwnershipChangeNotifications: jest.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    supabase = { from: jest.fn() };
    service = new ProjectService({ supabase, notificationService: mockNotificationService });
  });



  // ---------------------------------------------------
  // getAll()
  // ---------------------------------------------------
  test('getAll() returns data when no error', async () => {
    const mockData = [{ id: 1, title: 'A' }];
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.getAll();

    expect(supabase.from).toHaveBeenCalledWith('project');
    expect(result).toEqual(mockData);
  });

  test('getAll() throws on error', async () => {
    const mockChain = createSupabaseMock({ error: { message: 'fail', status: 400 } });
    supabase.from.mockReturnValue(mockChain);

    await expect(service.getAll()).rejects.toThrow('fail');
  });

  // ---------------------------------------------------
  // checkNameExists()
  // ---------------------------------------------------
  test('checkNameExists() throws if title missing', async () => {
    await expect(service.checkNameExists('')).rejects.toThrow('Project name is required');
  });

  test('checkNameExists() returns true if project exists', async () => {
    const mockData = [{ id: 1 }];
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.checkNameExists('Existing');
    expect(result).toBe(true);
  });

  test('checkNameExists() returns false if project not found', async () => {
    const mockChain = createSupabaseMock({ data: [] });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.checkNameExists('New');
    expect(result).toBe(false);
  });

  // ---------------------------------------------------
  // create()
  // ---------------------------------------------------
  test('create() throws if no title', async () => {
    await expect(service.create({ title: ' ' })).rejects.toThrow('Project title is required');
  });

  test('create() inserts new project', async () => {
    // First call: existence check -> no existing project
    const checkMock = createSupabaseMock({ data: null });
    // Second call: insert returns the newly created project
    const insertMock = createSupabaseMock({ data: { id: 1, title: 'My Project' } });

    // supabase.from() will be called twice in create():
    // 1) to check existing title (maybeSingle)
    // 2) to insert the new project
    supabase.from
      .mockReturnValueOnce(checkMock)
      .mockReturnValueOnce(insertMock);

    const result = await service.create({ title: 'My Project', owner: 'user123' });
    expect(result).toEqual({ id: 1, title: 'My Project' });
  });

  // ---------------------------------------------------
  // getById()
  // ---------------------------------------------------
  test('getById() returns project data', async () => {
    const mockData = { id: 5, title: 'Proj' };
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.getById(5);
    expect(result).toEqual(mockData);
  });

  test('getById() throws 404 on error', async () => {
    const mockChain = createSupabaseMock({ error: { message: 'Not found', status: 406 } });
    supabase.from.mockReturnValue(mockChain);
    await expect(service.getById(1)).rejects.toThrow('Not found');
  });

  // ---------------------------------------------------
  // update()
  // ---------------------------------------------------
  test('update() updates title and description', async () => {
    const mockData = { id: 1, title: 'Updated', description: 'Desc' };
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.update(1, { title: 'Updated', description: 'Desc' });
    expect(result).toEqual(mockData);
  });

  // ---------------------------------------------------
  // delete()
  // ---------------------------------------------------
  test('delete() removes project', async () => {
    const mockChain = createSupabaseMock({ data: null, error: null });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.delete(1);
    expect(result.message).toMatch(/deleted/);
  });

  test('delete() throws if supabase error', async () => {
    const mockChain = createSupabaseMock({ error: { message: 'Bad', status: 400 } });
    supabase.from.mockReturnValue(mockChain);
    await expect(service.delete(99)).rejects.toThrow('Bad');
  });

    // ---------------------------------------------------
  // getUserProjects()
  // ---------------------------------------------------
  test('getUserProjects() throws if userId missing', async () => {
    await expect(service.getUserProjects()).rejects.toThrow('userId parameter is required');
  });

  test('getUserProjects() filters by owner and teamMembers', async () => {
    // Mock owned projects
    const ownedMock = createSupabaseMock({ data: [{ id: 1, owner: 'u1', title: 'Owned Project' }] });
    // Mock collaborator projects
    const collabMock = createSupabaseMock({ data: [{ project: { id: 2, owner: 'u2', title: 'Collab Project' } }] });

    supabase.from
      .mockReturnValueOnce(ownedMock) 
      .mockReturnValueOnce(collabMock); 

    const projects = await service.getUserProjects('u1');

    expect(projects).toEqual([
      { id: 1, owner: 'u1', title: 'Owned Project' },
      { id: 2, owner: 'u2', title: 'Collab Project' }
    ]);
  });

  // ---------------------------------------------------
  // getAllUserProjects()
  // ---------------------------------------------------
  test('getAllUserProjects() combines owned and collaborator projects', async () => {
    const owned = [{ id: 1, title: 'Owned' }];
    const collab = [{ project: { id: 2, title: 'Collab' } }];

    const fromMock = jest.fn()
      .mockReturnValueOnce(createSupabaseMock({ data: owned })) // owned
      .mockReturnValueOnce(createSupabaseMock({ data: collab })); // collaborator

    supabase.from = fromMock;

    const result = await service.getAllUserProjects('user1');
    expect(result).toHaveLength(2);
    expect(result.map(p => p.id)).toEqual(expect.arrayContaining([1, 2]));
  });

  // ---------------------------------------------------
  // getCollaboratorProjects()
  // ---------------------------------------------------
  test('getCollaboratorProjects() merges owned + collab', async () => {
    const collab = [{ project: { id: 2, title: 'From collab' } }];
    const owned = [{ id: 1, title: 'From owned' }];
    const fromMock = jest.fn()
      .mockReturnValueOnce(createSupabaseMock({ data: collab })) // collab
      .mockReturnValueOnce(createSupabaseMock({ data: owned })); // owned
    supabase.from = fromMock;

    const result = await service.getCollaboratorProjects('user1');
    expect(result.map(p => p.id)).toEqual(expect.arrayContaining([1, 2]));
  });

  // ---------------------------------------------------
  // addCollaborator()
  // ---------------------------------------------------
  test('addCollaborator() inserts collaborator and returns data', async () => {
    const mockData = { id: 1, project_id: 1, collaborator_id: 'u2' };
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.addCollaborator({ project_id: 1, collaborator_id: 'u2' });
    expect(result).toEqual(mockData);
  });

  // ---------------------------------------------------
  // inviteCollaborator()
  // ---------------------------------------------------
  test('inviteCollaborator() throws if user already collaborator', async () => {
    // Project owner check
    const projectMock = createSupabaseMock({ data: { owner: 'u1' } });
    // Existing collaborator found
    const existingMock = createSupabaseMock({ data: { id: 1 } });

    supabase.from
      .mockReturnValueOnce(projectMock)   // project owner
      .mockReturnValueOnce(existingMock); // existing collaborator

    await expect(
      service.inviteCollaborator({ project_id: 1, collaborator_id: 'u2', invited_by: 'u1' })
    ).rejects.toThrow('already a collaborator');
  });

  test('inviteCollaborator() inserts new collaborator and creates notification', async () => {
    const projectMock = createSupabaseMock({ data: { owner: 'u1' } });
    const noExistingMock = createSupabaseMock({ data: null });
    const insertMock = createSupabaseMock({ data: { id: 5 } });
    const notificationMock = createSupabaseMock({ data: null });

    supabase.from
      .mockReturnValueOnce(projectMock)      // project owner check
      .mockReturnValueOnce(noExistingMock)   // existing collaborator check
      .mockReturnValueOnce(insertMock)       // insert collaborator
      .mockReturnValueOnce(notificationMock);// insert notification

    const result = await service.inviteCollaborator({ project_id: 1, collaborator_id: 'u2', invited_by: 'u1' });

    expect(result).toEqual({ id: 5 });
  });


  // ---------------------------------------------------
  // getCollaborators()
  // ---------------------------------------------------
  test('getCollaborators() returns list of collaborators', async () => {
    // Mock project_collaborator and profiles
    const collaboratorData = [{ collaborator_id: 'u2' }];
    const profileData = [{ id: 'u2', fullname: 'Jane Doe', role_id: 'admin' }];

    const fromMock = jest.fn()
      .mockReturnValueOnce(createSupabaseMock({ data: collaboratorData })) // collaborators
      .mockReturnValueOnce(createSupabaseMock({ data: profileData })); // profiles

    supabase.from = fromMock;

    const result = await service.getCollaborators(1);
    expect(result).toEqual([
      { id: 'u2', fullname: 'Jane Doe', role_id: 'admin', status: 'active' },
    ]);
  });

  test('getCollaborators() returns [] if none found', async () => {
    const fromMock = jest.fn().mockReturnValueOnce(createSupabaseMock({ data: [] }));
    supabase.from = fromMock;
    const result = await service.getCollaborators(123);
    expect(result).toEqual([]);
  });

  // ---------------------------------------------------
  // removeCollaborator()
  // ---------------------------------------------------
  test('removeCollaborator() deletes collaborator and task assignments', async () => {
    // Mock deletes and selects
    const fromMock = jest.fn()
      .mockReturnValueOnce(createSupabaseMock({ data: null })) // delete collaborator
      .mockReturnValueOnce(createSupabaseMock({ data: [{ id: 10 }] })) // fetch tasks
      .mockReturnValueOnce(createSupabaseMock({ data: null })); // delete assignments

    supabase.from = fromMock;

    const result = await service.removeCollaborator(1, 'u1');
    expect(result.success).toBe(true);
  });

  // ---------------------------------------------------
  // transferOwnership()
  // ---------------------------------------------------
  test('transferOwnership() validates inputs and ownership', async () => {
    await expect(service.transferOwnership({})).rejects.toThrow(/required/);

    const fromMock = jest.fn()
      // get project (owner mismatch)
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 1, owner: 'ownerA' } }))
    supabase.from = fromMock;

    await expect(service.transferOwnership({ projectId: 1, currentOwnerId: 'ownerB', newOwnerId: 'u2' }))
      .rejects.toThrow(/Only the current project owner/);
  });

  test('transferOwnership() requires newOwner be collaborator', async () => {
    const fromMock = jest.fn()
      // get project (owner ok)
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 1, owner: 'ownerA' } }))
      // collaborator check (none)
      .mockReturnValueOnce(createSupabaseMock({ data: null }));
    supabase.from = fromMock;

    await expect(service.transferOwnership({ projectId: 1, currentOwnerId: 'ownerA', newOwnerId: 'u2' }))
      .rejects.toThrow(/existing project collaborator/);
  });

  test('transferOwnership() updates owner and adjusts collaborators', async () => {
    const fromMock = jest.fn()
      // get project
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 1, owner: 'ownerA' } }))
      // collaborator check (exists)
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 10 } }))
      // update owner
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 1, owner: 'u2' } }))
      // prev owner collab check (none)
      .mockReturnValueOnce(createSupabaseMock({ data: null }))
      // insert prev owner collab
      .mockReturnValueOnce(createSupabaseMock({ data: { id: 11 } }))
      // cleanup remove new owner from collabs
      .mockReturnValueOnce(createSupabaseMock({ data: null }));
    supabase.from = fromMock;

    const result = await service.transferOwnership({ projectId: 1, currentOwnerId: 'ownerA', newOwnerId: 'u2' });
    expect(result.success).toBe(true);
    expect(result.project.owner).toBe('u2');
  });
});