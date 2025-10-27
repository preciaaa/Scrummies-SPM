// backend/tests/integration/api/notifications.integration.test.js
import request from 'supertest';
import {
  createUserFixture,
  createTaskFixture,
  deleteTask,
  deleteNotificationsForUser,
  fetchNotificationsForUser,
  supabase as supabaseClient,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
});

describe('Notification API integration', () => {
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

  test('POST /api/notifications creates notifications that can be fetched via GET /api/notifications/:userId', async () => {
    const recipientFixture = await createUserFixture();
    registerCleanup(recipientFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(recipientFixture.user.id);
    });

    const payloads = [
      {
        notification: `Integration message ${Date.now()}`,
        type: 'custom_type_a',
        received_by: recipientFixture.user.id,
      },
      {
        notification: `Integration message ${Date.now() + 1}`,
        type: 'custom_type_b',
        received_by: recipientFixture.user.id,
      },
    ];

    for (const payload of payloads) {
      // eslint-disable-next-line no-await-in-loop
      const createResponse = await request(app)
        .post('/api/notifications')
        .send(payload)
        .expect(201);

      expect(Array.isArray(createResponse.body.notification)).toBe(true);
      const [created] = createResponse.body.notification;
      expect(created.notification).toBe(payload.notification);
      expect(created.type).toBe(payload.type);
      expect(created.received_by).toBe(recipientFixture.user.id);
      expect(created.read_status).toBe(false);
    }

    const getResponse = await request(app)
      .get(`/api/notifications/${recipientFixture.user.id}`)
      .expect(200);

    expect(Array.isArray(getResponse.body.notifications)).toBe(true);
    expect(getResponse.body.notifications).toHaveLength(2);
    const returnedMessages = getResponse.body.notifications.map((note) => note.notification);
    expect(returnedMessages).toEqual([payloads[0].notification, payloads[1].notification]);
    const creationOrder = getResponse.body.notifications.map((note) => note.created_at);
    expect(creationOrder).toEqual([...creationOrder].sort());
  });

  test('PATCH /api/notifications/updateStatus/:id toggles read status with validation', async () => {
    const recipientFixture = await createUserFixture();
    registerCleanup(recipientFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(recipientFixture.user.id);
    });

    const createResponse = await request(app)
      .post('/api/notifications')
      .send({
        notification: `Status toggle message ${Date.now()}`,
        type: 'toggle_test',
        received_by: recipientFixture.user.id,
      })
      .expect(201);

    const notification = createResponse.body.notification[0];

    const updateResponse = await request(app)
      .patch(`/api/notifications/updateStatus/${notification.id}`)
      .send({ read_status: true })
      .expect(201);

    expect(updateResponse.body.notification.read_status).toBe(true);

    const updatedList = await request(app)
      .get(`/api/notifications/${recipientFixture.user.id}`)
      .expect(200);
    const [updatedNotification] = updatedList.body.notifications;
    expect(updatedNotification.read_status).toBe(true);

    await request(app)
      .patch(`/api/notifications/updateStatus/${notification.id}`)
      .send({ read_status: 'yes' })
      .expect(400);
  });

  test('DELETE /api/notifications/:id removes notification', async () => {
    const recipientFixture = await createUserFixture();
    registerCleanup(recipientFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(recipientFixture.user.id);
    });

    const createResponse = await request(app)
      .post('/api/notifications')
      .send({
        notification: `Delete me ${Date.now()}`,
        type: 'deletion_test',
        received_by: recipientFixture.user.id,
      })
      .expect(201);

    const notification = createResponse.body.notification[0];

    await request(app)
      .delete(`/api/notifications/${notification.id}`)
      .expect(200);

    const remaining = await request(app)
      .get(`/api/notifications/${recipientFixture.user.id}`)
      .expect(200);
    expect(remaining.body.notifications).toHaveLength(0);
  });

  test('POST /api/notifications/task-assignment creates notification for new owner', async () => {
    const ownerFixture = await createUserFixture();
    const assigneeFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(assigneeFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(ownerFixture.user.id);
      await deleteNotificationsForUser(assigneeFixture.user.id);
    });

    const taskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(taskFixture.cleanup);

    await request(app)
      .post('/api/notifications/task-assignment')
      .send({
        taskId: taskFixture.task.id,
        assignerId: ownerFixture.user.id,
        newOwnerId: assigneeFixture.user.id,
      })
      .expect(201);

    const notifications = await fetchNotificationsForUser({
      userId: assigneeFixture.user.id,
      messageContains: taskFixture.task.title,
    });

    expect(notifications.length).toBeGreaterThan(0);
    expect(notifications[0].type).toBe('task_assignment');
  });

  test('POST /api/notifications/task-collaborator creates notifications for collaborator actions', async () => {
    const actorFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(actorFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(actorFixture.user.id);
      await deleteNotificationsForUser(collaboratorFixture.user.id);
    });

    const taskFixture = await createTaskFixture({ ownerFixture: actorFixture });
    registerCleanup(taskFixture.cleanup);

    await request(app)
      .post('/api/notifications/task-collaborator')
      .send({
        taskId: taskFixture.task.id,
        collaboratorId: collaboratorFixture.user.id,
        action: 'add',
        actionBy: actorFixture.user.id,
      })
      .expect(201);

    let notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: taskFixture.task.title,
    });
    expect(notifications.some((note) => note.type === 'collaborator_added')).toBe(true);

    await request(app)
      .post('/api/notifications/task-collaborator')
      .send({
        taskId: taskFixture.task.id,
        collaboratorId: collaboratorFixture.user.id,
        action: 'remove',
        actionBy: actorFixture.user.id,
      })
      .expect(201);

    notifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: taskFixture.task.title,
    });
    expect(notifications.some((note) => note.type === 'collaborator_removed')).toBe(true);
  });

  test('POST /api/notifications/project-ownership-change currently fails due to controller-service mismatch', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(ownerFixture.user.id);
      await deleteNotificationsForUser(collaboratorFixture.user.id);
    });

    const projectResponse = await request(app)
      .post('/api/projects')
      .send({
        title: `Notification Ownership ${Date.now()}`,
        owner: ownerFixture.user.id,
      })
      .expect(201);

    const project = projectResponse.body.project;

    registerCleanup(async () => {
      await supabaseClient.from('project_collaborator').delete().eq('project_id', project.id);
      await request(app).delete(`/api/projects/${project.id}`);
    });

    await request(app)
      .post('/api/projects/project_collaborators')
      .send({
        project_id: project.id,
        collaborator_id: collaboratorFixture.user.id,
      })
      .expect(201);

    const response = await request(app)
      .post('/api/notifications/project-ownership-change')
      .send({
        projectId: project.id,
        oldOwnerId: ownerFixture.user.id,
        newOwnerId: collaboratorFixture.user.id,
      });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.body.error || response.body.message || '').toMatch(/fail|unexpected|error|required/i);
  });

  test('POST /api/notifications/collaboration-invite currently fails due to signature mismatch', async () => {
    const inviterFixture = await createUserFixture();
    const inviteeFixture = await createUserFixture();
    registerCleanup(inviterFixture.cleanup);
    registerCleanup(inviteeFixture.cleanup);
    registerCleanup(async () => {
      await deleteNotificationsForUser(inviterFixture.user.id);
      await deleteNotificationsForUser(inviteeFixture.user.id);
    });

    const response = await request(app)
      .post('/api/notifications/collaboration-invite')
      .send({
        projectId: 123,
        inviteeId: inviteeFixture.user.id,
        inviterId: inviterFixture.user.id,
      });

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.body.error || response.body.message || '').toMatch(/fail|unexpected|error|required/i);
  });
});
