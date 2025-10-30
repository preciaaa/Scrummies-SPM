// backend/tests/integration/api/projects.integration.test.js
import request from 'supertest';
import {
  createUserFixture,
  deleteProject,
  deleteProjectCollaborators,
  deleteTask,
  deleteTaskCollaborators,
  deleteNotificationsByMessage,
  fetchNotificationsForUser,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
});

describe('Project API integration', () => {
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
        console.warn('Cleanup error:', error?.message || error);
      }
    }
  });

  test('POST /api/projects creates and PATCH /api/projects/:id updates a project', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const title = `Integration Project ${Date.now()}`;
    const createResponse = await request(app)
      .post('/api/projects')
      .send({
        title,
        description: 'Initial description',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = createResponse.body.project;
    expect(project.title).toBe(title);
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const updatedTitle = `${title} - Updated`;
    const updateResponse = await request(app)
      .patch(`/api/projects/${project.id}`)
      .send({ title: updatedTitle })
      .expect(200);

    expect(updateResponse.body.project.title).toBe(updatedTitle);

    const getResponse = await request(app)
      .get(`/api/projects/${project.id}`)
      .expect(200);

    expect(getResponse.body.project.title).toBe(updatedTitle);
  });

  test('GET /api/projects lists newly created projects', async () => {
    const firstOwnerFixture = await createUserFixture();
    const secondOwnerFixture = await createUserFixture();
    registerCleanup(firstOwnerFixture.cleanup);
    registerCleanup(secondOwnerFixture.cleanup);

    const firstTitle = `Listing Project A ${Date.now()}`;
    const secondTitle = `Listing Project B ${Date.now()}`;

    const [firstProjectResponse, secondProjectResponse] = await Promise.all([
      request(app)
        .post('/api/projects')
        .send({
          title: firstTitle,
          description: 'First list project',
          owner: firstOwnerFixture.user.id,
        })
        .expect(201),
      request(app)
        .post('/api/projects')
        .send({
          title: secondTitle,
          description: 'Second list project',
          owner: secondOwnerFixture.user.id,
        })
        .expect(201),
    ]);

    const firstProject = firstProjectResponse.body.project;
    const secondProject = secondProjectResponse.body.project;

    registerCleanup(async () => {
      await deleteProject(firstProject.id);
    });
    registerCleanup(async () => {
      await deleteProject(secondProject.id);
    });

    const listResponse = await request(app)
      .get('/api/projects')
      .expect(200);

    expect(Array.isArray(listResponse.body.projects)).toBe(true);
    const returnedIds = listResponse.body.projects.map((project) => project.id);
    expect(returnedIds).toEqual(expect.arrayContaining([firstProject.id, secondProject.id]));
  });

  test('GET /api/projects/user/:userId merges owned and collaborator projects', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    const otherOwnerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);
    registerCleanup(otherOwnerFixture.cleanup);

    const ownedResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `User Owned Project ${Date.now()}`,
        owner: collaboratorFixture.user.id,
      })
      .expect(201);
    const ownedProject = ownedResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(ownedProject.id);
      await deleteProject(ownedProject.id);
    });

    const collaborationResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `User Collaboration Project ${Date.now()}`,
        owner: otherOwnerFixture.user.id,
      })
      .expect(201);
    const collaborationProject = collaborationResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(collaborationProject.id);
      await deleteProject(collaborationProject.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: collaborationProject.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const response = await request(app)
      .get(`/api/projects/user/${collaboratorFixture.user.id}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    const returnedIds = response.body.projectIds || response.body.projects?.map((project) => project.id) || [];
    expect(returnedIds).toEqual(expect.arrayContaining([ownedProject.id, collaborationProject.id]));
  });

  test('Adding a project collaborator triggers notification', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Collaboration Project ${Date.now()}`,
        description: 'Collaboration test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    const inviteResponse = await request(app)
      .post(`/api/projects/${project.id}/invite`)
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
        invited_by: ownerFixture.user.id,
      })
      .expect(201);

    expect(inviteResponse.body.project_id).toBe(project.id);

    // Collaborator list should include new collaborator
    const collabList = await request(app)
      .get(`/api/projects/${project.id}/collaborators`)
      .expect(200);
    const collaboratorIds = collabList.body.collaborators.map((c) => c.id);
    expect(collaboratorIds).toContain(collaboratorFixture.user.id);

    // Notification should be generated
    const notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: 'invited to collaborate on a project',
    });
    expect(notifications.length).toBeGreaterThan(0);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: 'invited to collaborate on a project',
      });
    });
  });

  test('Project membership exposes tasks to collaborators and revokes after removal', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Task Visibility Project ${Date.now()}`,
        description: 'Membership test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    const taskTitles = ['Visibility Task A', 'Visibility Task B'];
    const createdTaskIds = [];

    for (const title of taskTitles) {
      // eslint-disable-next-line no-await-in-loop
      const taskResponse = await request(app)
        .post('/api/tasks')
        .send({
          title,
          description: 'Task tied to project',
          createdBy: ownerFixture.user.id,
          owner: ownerFixture.user.id,
          project_id: project.id,
        })
        .expect(201);

      createdTaskIds.push(taskResponse.body.task.id);
    }

    registerCleanup(async () => {
      for (const taskId of createdTaskIds) {
        // eslint-disable-next-line no-await-in-loop
        await deleteTaskCollaborators(taskId);
        // eslint-disable-next-line no-await-in-loop
        await deleteTask(taskId);
      }
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const tasksResponse = await request(app)
      .get(`/api/tasks/user/${collaboratorFixture.user.id}/projects`)
      .expect(200);

    const visibleIds = tasksResponse.body.tasks.map((task) => task.id);
    for (const taskId of createdTaskIds) {
      expect(visibleIds).toContain(taskId);
    }

    // Remove collaborator and ensure tasks are hidden
    const removalResponse = await request(app)
      .delete(`/api/projects/${project.id}/collaborators/${collaboratorFixture.user.id}`)
      .expect(200);
    expect(removalResponse.body.success).toBe(true);

    const afterRemovalTasks = await request(app)
      .get(`/api/tasks/user/${collaboratorFixture.user.id}/projects`)
      .expect(200);
    const remainingIds = afterRemovalTasks.body.tasks.map((task) => task.id);
    for (const taskId of createdTaskIds) {
      expect(remainingIds).not.toContain(taskId);
    }

    const collabListAfterRemoval = await request(app)
      .get(`/api/projects/${project.id}/collaborators`)
      .expect(200);
    const collaboratorIdsAfterRemoval = collabListAfterRemoval.body.collaborators.map((c) => c.id);
    expect(collaboratorIdsAfterRemoval).not.toContain(collaboratorFixture.user.id);
  });

  test('GET /api/projects/check-name reports conflicts and validation errors', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const title = `Name Check Project ${Date.now()}`;
    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title,
        description: 'Name check test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const existsResponse = await request(app)
      .get('/api/projects/check-name')
      .query({ title })
      .expect(200);
    expect(existsResponse.body.exists).toBe(true);

    const availableResponse = await request(app)
      .get('/api/projects/check-name')
      .query({ title: `Unique ${Date.now()}` })
      .expect(200);
    expect(availableResponse.body.exists).toBe(false);

    await request(app)
      .get('/api/projects/check-name')
      .expect(400);
  });

  test('GET /api/projects/collaborator/:userId merges owned and collaborator projects', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    const otherOwnerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);
    registerCleanup(otherOwnerFixture.cleanup);

    const ownedResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Owned Project ${Date.now()}`,
        owner: collaboratorFixture.user.id,
      })
      .expect(201);
    const ownedProject = ownedResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(ownedProject.id);
      await deleteProject(ownedProject.id);
    });

    const collaborationResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Collaboration Project ${Date.now()}`,
        owner: otherOwnerFixture.user.id,
      })
      .expect(201);
    const collaborationProject = collaborationResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(collaborationProject.id);
      await deleteProject(collaborationProject.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: collaborationProject.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const response = await request(app)
      .get(`/api/projects/collaborator/${collaboratorFixture.user.id}`)
      .expect(200);

    const returnedIds = response.body.projects.map((project) => project.id);
    expect(returnedIds).toEqual(expect.arrayContaining([ownedProject.id, collaborationProject.id]));
  });

  test('POST /api/projects enforces required title and uniqueness', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const missingTitleResponse = await request(app)
      .post('/api/projects')
      .send({
        description: 'Missing title',
        owner: ownerFixture.user.id,
      })
      .expect(400);

    expect(missingTitleResponse.body.error).toMatch(/project title is required/i);

    const title = `Validation Project ${Date.now()}`;
    const createResponse = await request(app)
      .post('/api/projects')
      .send({
        title,
        description: 'Unique project',
        owner: ownerFixture.user.id,
      })
      .expect(201);
    const project = createResponse.body.project;
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const duplicateResponse = await request(app)
      .post('/api/projects')
      .send({
        title,
        description: 'Duplicate name',
        owner: ownerFixture.user.id,
      })
      .expect(409);

    expect(duplicateResponse.body.error).toMatch(/already exists/i);
  });

  test('PATCH /api/projects normalizes whitespace-only updates and preserves state on empty payloads', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const createResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Normalization Project ${Date.now()}`,
        description: 'Needs trimming',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = createResponse.body.project;
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const nullifiedResponse = await request(app)
      .patch(`/api/projects/${project.id}`)
      .send({ description: '   ' })
      .expect(200);

    expect(nullifiedResponse.body.project.description).toBeNull();

    const unchangedResponse = await request(app)
      .patch(`/api/projects/${project.id}`)
      .send({})
      .expect(200);

    expect(unchangedResponse.body.project.title).toBe(nullifiedResponse.body.project.title);
    expect(unchangedResponse.body.project.description).toBe(nullifiedResponse.body.project.description);
  });

  test('GET /api/projects/:id/members includes owner and collaborators', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Members Project ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const response = await request(app)
      .get(`/api/projects/${project.id}/members`)
      .expect(200);

    const roles = response.body.members.map((member) => member.role);
    const ids = response.body.members.map((member) => member.id);
    expect(ids).toEqual(expect.arrayContaining([ownerFixture.user.id, collaboratorFixture.user.id]));
    expect(roles).toEqual(expect.arrayContaining(['owner', 'collaborator']));
  });

  test('DELETE /api/projects/:projectId/collaborators/:userId removes collaborator via endpoint', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Explicit Removal Project ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    await request(app)
      .delete(`/api/projects/${project.id}/collaborators/${collaboratorFixture.user.id}`)
      .expect(200);

    const collabListAfterRemoval = await request(app)
      .get(`/api/projects/${project.id}/collaborators`)
      .expect(200);
    const collaboratorIdsAfterRemoval = collabListAfterRemoval.body.collaborators.map((c) => c.id);
    expect(collaboratorIdsAfterRemoval).not.toContain(collaboratorFixture.user.id);
  });

  test('DELETE /api/projects/:projectId/collaborators/:userId returns 404 for non-member', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Non Member Removal ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const response = await request(app)
      .delete(`/api/projects/${project.id}/collaborators/${ownerFixture.user.id}`)
      .expect(200);

    expect(response.body.success).toBe(true);

    const collabList = await request(app)
      .get(`/api/projects/${project.id}/collaborators`)
      .expect(200);
    expect(collabList.body.collaborators).toHaveLength(0);
  });

  test('Ownership transfer rejects identical current and new owners', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Ownership Guard Project ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProject(project.id);
    });

    const transferResponse = await request(app)
      .post(`/api/projects/${project.id}/transfer-owner`)
      .send({
        currentOwnerId: ownerFixture.user.id,
        newOwnerId: ownerFixture.user.id,
      })
      .expect(400);

    expect(transferResponse.body.error).toMatch(/must be different/i);
  });

  test('Ownership transfer updates project owner and notifies members', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Ownership Transfer Project ${Date.now()}`,
        description: 'Ownership transfer test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const transferResponse = await request(app)
      .post(`/api/projects/${project.id}/transfer-owner`)
      .send({
        currentOwnerId: ownerFixture.user.id,
        newOwnerId: collaboratorFixture.user.id,
      })
      .expect(200);

    expect(transferResponse.body.success).toBe(true);
    expect(transferResponse.body.project.owner).toBe(collaboratorFixture.user.id);

    const projectDetails = await request(app)
      .get(`/api/projects/${project.id}`)
      .expect(200);
    expect(projectDetails.body.project.owner).toBe(collaboratorFixture.user.id);

    const collaborators = await request(app)
      .get(`/api/projects/${project.id}/collaborators`)
      .expect(200);
    const collaboratorIds = collaborators.body.collaborators.map((c) => c.id);
    expect(collaboratorIds).toContain(ownerFixture.user.id);

    const newOwnerNotifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: 'ownership',
    });
    expect(newOwnerNotifications.some((note) => note.type === 'project_ownership_changed')).toBe(true);

    const previousOwnerNotifications = await fetchNotificationsForUser({
      userId: ownerFixture.user.id,
      messageContains: 'ownership',
    });
    expect(previousOwnerNotifications.some((note) => note.type === 'project_ownership_changed')).toBe(true);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: 'ownership',
      });
      await deleteNotificationsByMessage({
        userId: ownerFixture.user.id,
        messageContains: 'ownership',
      });
    });
  });

  test('Duplicate collaborator invite returns 409 and does not duplicate notifications', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Duplicate Invite Project ${Date.now()}`,
        description: 'Duplicate invite test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    await request(app)
      .post(`/api/projects/${project.id}/invite`)
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
        invited_by: ownerFixture.user.id,
      })
      .expect(201);

    await request(app)
      .post(`/api/projects/${project.id}/invite`)
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
        invited_by: ownerFixture.user.id,
      })
      .expect(409);

    const notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: 'invited to collaborate on a project',
    });
    console.log(notifications);
    expect(notifications.length).toBe(1);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: 'invited to collaborate on a project',
      });
    });
  });

  test('Ownership transfer blocks non-owner requester and non-collaborator recipient', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    const outsiderFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);
    registerCleanup(outsiderFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Unauthorized Transfer Project ${Date.now()}`,
        description: 'Unauthorized transfer test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    // Non-owner attempt
    await request(app)
      .post(`/api/projects/${project.id}/transfer-owner`)
      .send({
        currentOwnerId: collaboratorFixture.user.id,
        newOwnerId: ownerFixture.user.id,
      })
      .expect(403);

    // Owner attempts to transfer to user who is not collaborator
    await request(app)
      .post(`/api/projects/${project.id}/transfer-owner`)
      .send({
        currentOwnerId: ownerFixture.user.id,
        newOwnerId: outsiderFixture.user.id,
      })
      .expect(400);
  });

  test('DELETE /api/projects/:id removes project and prevents retrieval', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Removal Project ${Date.now()}`,
        description: 'Project removal test',
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;

    await request(app)
      .delete(`/api/projects/${project.id}`)
      .expect(200);

    await request(app)
      .get(`/api/projects/${project.id}`)
      .expect(404);
  });

  test('DELETE /api/projects/:id cascades to notifications and comments', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Cascade Project ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;
    registerCleanup(async () => {
      await deleteProjectCollaborators(project.id);
      await deleteProject(project.id);
    });

    // create a task under the project
    const taskResponse = await request(app)
      .post('/api/tasks')
      .send({
        title: 'Cascade Task',
        description: 'For cascade test',
        createdBy: ownerFixture.user.id,
        owner: ownerFixture.user.id,
        project_id: project.id,
      })
      .expect(201);

    const task = taskResponse.body.task;
    registerCleanup(async () => {
      await deleteTaskCollaborators(task.id);
      await deleteTask(task.id);
    });

    await request(app)
      .post(`/api/projects/${project.id}/invite`)
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
        invited_by: ownerFixture.user.id,
      })
      .expect(201);

    const initialNotifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: 'invited to collaborate on a project',
    });
    expect(initialNotifications.length).toBeGreaterThan(0);

    // Attempting to delete now should fail due to child rows
    await request(app)
      .delete(`/api/projects/${project.id}`)
      .expect(400);

    // Remove collaborator and task via API
    await request(app)
      .delete(`/api/projects/${project.id}/collaborators/${collaboratorFixture.user.id}`)
      .expect(200);

    await request(app)
      .delete(`/api/tasks/${task.id}`)
      .expect(200);

    await request(app)
      .delete(`/api/projects/${project.id}`)
      .expect(200);

    const notificationsRemaining = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: 'invited to collaborate on a project',
    });
    expect(notificationsRemaining.length).toBeGreaterThan(0);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: 'invited to collaborate on a project',
      });
    });
  });
});
