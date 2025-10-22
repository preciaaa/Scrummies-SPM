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
  deleteComment,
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

    expect(Array.isArray(response.body.tasks)).toBe(true);
    const taskIds = response.body.tasks.map((task) => task.id);
    expect(taskIds).toContain(fixture.task.id);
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
});

describe('Comment API integration', () => {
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

  test('POST /api/comments/:taskId creates comment and notifies owner and collaborators', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const otherCollaboratorFixture = await createUserFixture();
    registerCleanup(otherCollaboratorFixture.cleanup);

    await addCollaboratorsToTask(taskFixture.task.id, [
      authorFixture.user.id,
      otherCollaboratorFixture.user.id,
    ]);

    registerCleanup(async () => {
      await deleteTaskCollaborators(taskFixture.task.id);
    });

    const commentContent = `Integration comment ${Date.now()}`;

    const response = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: commentContent,
        author_id: authorFixture.user.id,
      })
      .expect(201);

    const createdComment = response.body.comment;
    expect(createdComment).toBeDefined();
    expect(createdComment.content).toBe(commentContent);

    registerCleanup(async () => {
      await deleteComment(createdComment.id);
      await deleteNotificationsByMessage({
        userId: taskFixture.user.id,
        messageContains: commentContent.slice(0, 20),
      });
      await deleteNotificationsByMessage({
        userId: otherCollaboratorFixture.user.id,
        messageContains: commentContent.slice(0, 20),
      });
    });

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    const commentIds = listResponse.body.comments.map((comment) => comment.id);
    expect(commentIds).toContain(createdComment.id);

    const ownerNotifications = await fetchNotificationsForUser({
      userId: taskFixture.user.id,
      messageContains: commentContent.slice(0, 20),
    });
    expect(ownerNotifications.some((note) => note.type === 'comment')).toBe(true);

    const collaboratorNotifications = await fetchNotificationsForUser({
      userId: otherCollaboratorFixture.user.id,
      messageContains: commentContent.slice(0, 20),
    });
    expect(collaboratorNotifications.some((note) => note.type === 'comment')).toBe(true);
  });

  test('POST /api/comments/:taskId rejects empty content', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const response = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: '   ',
        author_id: authorFixture.user.id,
      })
      .expect(400);

    expect(response.body.error).toMatch(/cannot be empty/i);
  });

  test('PUT /api/comments/:commentId updates content for author', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: 'Original content',
        author_id: authorFixture.user.id,
      })
      .expect(201);

    const createdComment = createResponse.body.comment;
    registerCleanup(async () => {
      await deleteComment(createdComment.id);
    });

    const updatedContent = 'Updated content';
    const updateResponse = await request(app)
      .put(`/api/comments/${createdComment.id}`)
      .send({
        content: updatedContent,
        userId: authorFixture.user.id,
      })
      .expect(200);

    expect(updateResponse.body.comment.content).toBe(updatedContent);

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    const updatedComment = listResponse.body.comments.find((comment) => comment.id === createdComment.id);
    expect(updatedComment?.content).toBe(updatedContent);
  });

  test('PUT /api/comments/:commentId blocks edits from non-author', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const otherUserFixture = await createUserFixture();
    registerCleanup(otherUserFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: 'Locked comment',
        author_id: authorFixture.user.id,
      })
      .expect(201);

    const createdComment = createResponse.body.comment;
    registerCleanup(async () => {
      await deleteComment(createdComment.id);
    });

    await request(app)
      .put(`/api/comments/${createdComment.id}`)
      .send({
        content: 'Hacker edit attempt',
        userId: otherUserFixture.user.id,
      })
      .expect(403);

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    const fetchedComment = listResponse.body.comments.find((comment) => comment.id === createdComment.id);
    expect(fetchedComment?.content).toBe('Locked comment');
  });

  test('DELETE /api/comments/:commentId removes comment for author', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: 'Disposable comment',
        author_id: authorFixture.user.id,
      })
      .expect(201);

    const createdComment = createResponse.body.comment;

    await request(app)
      .delete(`/api/comments/${createdComment.id}`)
      .send({ userId: authorFixture.user.id })
      .expect(200);

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    const commentIds = listResponse.body.comments.map((comment) => comment.id);
    expect(commentIds).not.toContain(createdComment.id);
  });

  test('DELETE /api/comments/:commentId blocks non-author deletion', async () => {
    const taskFixture = await createTaskFixture();
    registerCleanup(taskFixture.cleanup);

    const authorFixture = await createUserFixture();
    registerCleanup(authorFixture.cleanup);

    const otherUserFixture = await createUserFixture();
    registerCleanup(otherUserFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        content: 'Protected comment',
        author_id: authorFixture.user.id,
      })
      .expect(201);

    const createdComment = createResponse.body.comment;
    registerCleanup(async () => {
      await deleteComment(createdComment.id);
    });

    await request(app)
      .delete(`/api/comments/${createdComment.id}`)
      .send({ userId: otherUserFixture.user.id })
      .expect(403);

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    const commentIds = listResponse.body.comments.map((comment) => comment.id);
    expect(commentIds).toContain(createdComment.id);
  });
});
