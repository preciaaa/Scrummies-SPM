// backend/tests/integration/api/tasks.integration.test.js
import request from 'supertest';
import {
  createTaskFixture,
  createUserFixture,
  createProjectFixture,
  fetchTaskCollaborators,
  fetchNotificationsForUser,
  deleteNotificationsByMessage,
  deleteTaskCollaborators,
  deleteTask,
  supabase,
  createSubtaskRecord,
  addCollaboratorsToTask,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
});

describe('Task API integration', () => {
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

  test('GET /api/tasks/user/:id returns tasks owned by the user', async () => {
    const fixture = await createTaskFixture();
    registerCleanup(fixture.cleanup);

    const response = await request(app)
      .get(`/api/tasks/user/${fixture.user.id}`)
      .expect(200);

    expect(Array.isArray(response.body.mainTasks)).toBe(true);
    const taskIds = response.body.mainTasks.map((task) => task.id);
    expect(taskIds).toContain(fixture.task.id);
  });

  test('GET /api/tasks?userId merges owned and collaborator tasks', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    const ownedTaskFixture = await createTaskFixture({ ownerFixture: collaboratorFixture });
    registerCleanup(ownedTaskFixture.cleanup);

    const collaboratorTaskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(collaboratorTaskFixture.cleanup);

    await addCollaboratorsToTask(collaboratorTaskFixture.task.id, [collaboratorFixture.user.id]);
    registerCleanup(async () => {
      await deleteTaskCollaborators(collaboratorTaskFixture.task.id);
    });

    const response = await request(app)
      .get('/api/tasks')
      .query({ userId: collaboratorFixture.user.id })
      .expect(200);

    expect(Array.isArray(response.body.task)).toBe(true);
    const returnedIds = response.body.task.map((task) => task.id);
    expect(returnedIds).toEqual(expect.arrayContaining([
      ownedTaskFixture.task.id,
      collaboratorTaskFixture.task.id,
    ]));
  });

  test('GET /api/tasks/userTaskByProject filters tasks by owner and project', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: ownerFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    const taskFixture = await createTaskFixture({
      ownerFixture,
      projectFixture,
    });
    registerCleanup(taskFixture.cleanup);

    const response = await request(app)
      .get('/api/tasks/userTaskByProject')
      .query({
        owner: ownerFixture.user.id,
        projectId: projectFixture.project.id,
      })
      .expect(200);

    expect(Array.isArray(response.body.task)).toBe(true);
    expect(response.body.task.some((task) => task.id === taskFixture.task.id)).toBe(true);
  });

  test('GET /api/tasks/:id fetches task details', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const response = await request(app)
      .get(`/api/tasks/${taskFixture.task.id}`)
      .expect(200);

    expect(response.body.task).toBeDefined();
    expect(response.body.task.id).toBe(taskFixture.task.id);
    expect(response.body.task.title).toBe(taskFixture.task.title);
  });

  test('POST /api/tasks creates a task, assigns collaborators, and sends notifications', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: ownerFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    const taskTitle = `API Task ${Date.now()}`;
    const deadline = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    const response = await request(app)
      .post('/api/tasks')
      .send({
        title: taskTitle,
        description: 'Task created via integration test',
        createdBy: ownerFixture.user.id,
        owner: ownerFixture.user.id,
        project_id: projectFixture.project.id,
        collaborators: [collaboratorFixture.user.id],
        deadline,
        priority: 'high',
      })
      .expect(201);

    const createdTask = response.body.task;
    expect(createdTask).toBeDefined();
    expect(createdTask.title).toBe(taskTitle);
    expect(createdTask.project_id).toBe(projectFixture.project.id);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: taskTitle,
      });
      await deleteTaskCollaborators(createdTask.id);
      await supabase.from('task').delete().eq('id', createdTask.id);
    });

    const collaboratorIds = await fetchTaskCollaborators(createdTask.id);
    expect(collaboratorIds).toEqual(
      expect.arrayContaining([
        collaboratorFixture.user.id,
        ownerFixture.user.id,
      ]),
    );

    const notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: taskTitle,
    });

    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications[0].type).toBe('task notification');
  });

  test('POST /api/tasks/:taskId/collaborators adds collaborator and emits notification', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    await request(app)
      .post(`/api/tasks/${baseFixture.task.id}/collaborators`)
      .send({
        collaborators: [collaboratorFixture.user.id],
        inviterId: baseFixture.user.id,
      })
      .expect(200);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: collaboratorFixture.user.id,
        messageContains: baseFixture.task.title,
      });
      await deleteTaskCollaborators(baseFixture.task.id);
    });

    const collaborators = await fetchTaskCollaborators(baseFixture.task.id);
    expect(collaborators).toEqual(
      expect.arrayContaining([collaboratorFixture.user.id]),
    );

    const notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: baseFixture.task.title,
    });

    expect(notifications.length).toBeGreaterThan(0);
    const notificationTypes = notifications.map((note) => note.type);
    expect(notificationTypes).toContain('task notification');
  });

  test('GET /api/tasks/:taskId/collaborators returns collaborators with profile data', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    await addCollaboratorsToTask(baseFixture.task.id, [collaboratorFixture.user.id]);
    registerCleanup(async () => {
      await deleteTaskCollaborators(baseFixture.task.id);
    });

    const response = await request(app)
      .get(`/api/tasks/${baseFixture.task.id}/collaborators`)
      .expect(200);

    expect(Array.isArray(response.body.collaborators)).toBe(true);
    expect(response.body.collaborators.some((collab) => collab.id === collaboratorFixture.user.id)).toBe(true);
  });

  test('POST /api/tasks/assign reassigns task and notifies new owner', async () => {
    const sharedDepartment = `Integration Dept ${Date.now()}`;

    const managerFixture = await createUserFixture({
      roleName: 'Manager',
      departmentName: sharedDepartment,
    });
    registerCleanup(managerFixture.cleanup);

    const assigneeFixture = await createUserFixture({
      departmentName: sharedDepartment,
    });
    registerCleanup(assigneeFixture.cleanup);

    const taskTitle = `Assignable Task ${Date.now()}`;
    const taskFixture = await createTaskFixture({
      ownerFixture: managerFixture,
      taskOverrides: { title: taskTitle },
    });
    registerCleanup(taskFixture.cleanup);

    registerCleanup(async () => {
      await deleteNotificationsByMessage({
        userId: assigneeFixture.user.id,
        messageContains: taskTitle,
      });
    });

    const response = await request(app)
      .post('/api/tasks/assign')
      .send({
        taskId: taskFixture.task.id,
        assignerId: managerFixture.user.id,
        newOwnerId: assigneeFixture.user.id,
      })
      .expect(200);

    expect(response.body.task).toBeDefined();
    expect(response.body.task.owner).toBe(assigneeFixture.user.id);

    const notifications = await fetchNotificationsForUser({
      userId: assigneeFixture.user.id,
      messageContains: taskTitle,
    });

    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications[0].type).toBe('task_assignment');
  });

  test('POST /api/tasks/assign blocks unauthorized assigner', async () => {
    const sharedDepartment = `Integration Dept ${Date.now()}`;

    const unauthorizedAssigner = await createUserFixture({
      roleName: 'Employee',
      departmentName: sharedDepartment,
    });
    registerCleanup(unauthorizedAssigner.cleanup);

    const assigneeFixture = await createUserFixture({
      departmentName: sharedDepartment,
    });
    registerCleanup(assigneeFixture.cleanup);

    const taskFixture = await createTaskFixture({
      ownerFixture: unauthorizedAssigner,
      taskOverrides: { title: `Locked Task ${Date.now()}` },
    });
    registerCleanup(taskFixture.cleanup);

    const response = await request(app)
      .post('/api/tasks/assign')
      .send({
        taskId: taskFixture.task.id,
        assignerId: unauthorizedAssigner.user.id,
        newOwnerId: assigneeFixture.user.id,
      })
      .expect(403);

    expect(response.body.error).toMatch(/do not have permission/i);
  });

  test('POST /api/tasks/:taskId/collaborators rejects empty list', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const response = await request(app)
      .post(`/api/tasks/${baseFixture.task.id}/collaborators`)
      .send({
        collaborators: [],
        inviterId: baseFixture.user.id,
      })
      .expect(400);

    expect(response.body.error).toMatch(/collaborators array is required/i);
  });

  test('DELETE /api/tasks/:taskId/collaborators/:collaboratorId removes collaborator from task and subtasks', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    await addCollaboratorsToTask(baseFixture.task.id, [collaboratorFixture.user.id]);

    const subtask = await createSubtaskRecord({
      parentTaskId: baseFixture.task.id,
      ownerId: baseFixture.user.id,
      createdBy: baseFixture.user.id,
      projectId: baseFixture.project.id,
    });

    registerCleanup(async () => {
      await deleteTask(subtask.id);
    });

    await addCollaboratorsToTask(subtask.id, [collaboratorFixture.user.id]);

    const response = await request(app)
      .delete(`/api/tasks/${baseFixture.task.id}/collaborators/${collaboratorFixture.user.id}`)
      .expect(200);

    expect(response.body.success).toBe(true);

    const parentCollaborators = await fetchTaskCollaborators(baseFixture.task.id);
    const subtaskCollaborators = await fetchTaskCollaborators(subtask.id);

    expect(parentCollaborators).not.toContain(collaboratorFixture.user.id);
    expect(subtaskCollaborators).not.toContain(collaboratorFixture.user.id);
  });

  test('DELETE /api/tasks/:taskId/collaborators/:collaboratorId returns 404 when collaborator missing', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const collaboratorFixture = await createUserFixture();
    registerCleanup(collaboratorFixture.cleanup);

    const response = await request(app)
      .delete(`/api/tasks/${baseFixture.task.id}/collaborators/${collaboratorFixture.user.id}`)
      .expect(404);

    expect(response.body.error).toMatch(/not part of this task/i);
  });

  test('GET /api/tasks/:taskId/subtasks returns subtasks with metadata', async () => {
    const baseFixture = await createTaskFixture();
    registerCleanup(baseFixture.cleanup);

    const subtask = await createSubtaskRecord({
      parentTaskId: baseFixture.task.id,
      ownerId: baseFixture.user.id,
      createdBy: baseFixture.user.id,
      projectId: baseFixture.project.id,
    });
    registerCleanup(async () => {
      await deleteTask(subtask.id);
    });

    const response = await request(app)
      .get(`/api/tasks/${baseFixture.task.id}/subtasks`)
      .expect(200);

    expect(response.body.count).toBeGreaterThan(0);
    expect(response.body.subtasks.some((item) => item.id === subtask.id)).toBe(true);
  });

  test('PATCH /api/tasks/:id updates task properties', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const response = await request(app)
      .patch(`/api/tasks/${taskFixture.task.id}`)
      .send({
        status: 'completed',
        description: 'Updated via integration test',
      })
      .expect(200);

    expect(response.body.task.status).toBe('completed');
    expect(response.body.task.description).toBe('Updated via integration test');
    expect(response.body.task.completed_datetime).toBeTruthy();
  });

  test('PATCH /api/tasks/subtask/:id updates subtask', async () => {
    const parentFixture = await createTaskFixture();
    registerCleanup(parentFixture.cleanup);

    const subtask = await createSubtaskRecord({
      parentTaskId: parentFixture.task.id,
      ownerId: parentFixture.user.id,
      createdBy: parentFixture.user.id,
      projectId: parentFixture.project.id,
    });
    registerCleanup(async () => {
      await deleteTask(subtask.id);
    });

    const response = await request(app)
      .patch(`/api/tasks/subtask/${subtask.id}`)
      .send({ status: 'under review' })
      .expect(200);

    expect(response.body.subtask.status).toBe('under review');
  });

  test('DELETE /api/tasks/:id removes task and prevents retrieval', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    await request(app)
      .delete(`/api/tasks/${taskFixture.task.id}`)
      .expect(200);

    await request(app)
      .get(`/api/tasks/${taskFixture.task.id}`)
      .expect(404);
  });
});
