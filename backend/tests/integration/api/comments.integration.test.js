// backend/tests/integration/api/comments.integration.test.js
import request from 'supertest';
import {
  createUserFixture,
  createTaskFixture,
  deleteComment,
  deleteNotificationsForUser,
  addCollaboratorsToTask,
  fetchNotificationsForUser,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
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
        console.warn('Cleanup error:', error?.message || error);
      }
    }
  });

  test('GET /api/comments/:taskId lists comments in chronological order', async () => {
    const ownerFixture = await createUserFixture();
    const commenterFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(commenterFixture.cleanup);

    const taskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(taskFixture.cleanup);

    const createdCommentIds = [];
    registerCleanup(async () => {
      for (const commentId of createdCommentIds) {
        // eslint-disable-next-line no-await-in-loop
        await deleteComment(commentId);
      }
    });

    const initialResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);
    expect(initialResponse.body.comments).toHaveLength(0);

    const contents = [
      `First integration comment ${Date.now()}`,
      `Second integration comment ${Date.now()}`,
    ];

    for (const content of contents) {
      // eslint-disable-next-line no-await-in-loop
      const createResponse = await request(app)
        .post(`/api/comments/${taskFixture.task.id}`)
        .send({
          author_id: commenterFixture.user.id,
          content,
        })
        .expect(201);

      const comment = createResponse.body.comment;
      createdCommentIds.push(comment.id);
      expect(comment.content).toBe(content);
      expect(comment.author.id).toBe(commenterFixture.user.id);
    }

    const listResponse = await request(app)
      .get(`/api/comments/${taskFixture.task.id}`)
      .expect(200);

    expect(listResponse.body.comments).toHaveLength(2);
    const returnedContents = listResponse.body.comments.map((comment) => comment.content);
    expect(returnedContents).toEqual(contents);
  });

  test('POST /api/comments/:taskId enforces content validation and triggers notifications', async () => {
    const ownerFixture = await createUserFixture();
    const commenterFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(commenterFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    registerCleanup(async () => {
      await deleteNotificationsForUser(ownerFixture.user.id);
      await deleteNotificationsForUser(collaboratorFixture.user.id);
      await deleteNotificationsForUser(commenterFixture.user.id);
    });

    const taskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(taskFixture.cleanup);

    await addCollaboratorsToTask(taskFixture.task.id, [collaboratorFixture.user.id]);

    const validationResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        author_id: commenterFixture.user.id,
        content: '   ',
      })
      .expect(400);
    expect(validationResponse.body.error || '').toMatch(/cannot be empty/i);

    const content = `Notification comment ${Date.now()}`;
    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        author_id: commenterFixture.user.id,
        content,
      })
      .expect(201);

    const comment = createResponse.body.comment;
    registerCleanup(async () => {
      await deleteComment(comment.id);
    });

    const ownerNotifications = await fetchNotificationsForUser({
      userId: ownerFixture.user.id,
      messageContains: taskFixture.task.title,
    });
    expect(ownerNotifications.some((note) => note.type === 'comment')).toBe(true);

    const collaboratorNotifications = await fetchNotificationsForUser({
      userId: collaboratorFixture.user.id,
      messageContains: taskFixture.task.title,
    });
    expect(collaboratorNotifications.some((note) => note.type === 'comment')).toBe(true);
  });

  test('PUT /api/comments/:commentId updates comment for author and blocks others', async () => {
    const ownerFixture = await createUserFixture();
    const authorFixture = await createUserFixture();
    const outsiderFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(authorFixture.cleanup);
    registerCleanup(outsiderFixture.cleanup);

    const taskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(taskFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        author_id: authorFixture.user.id,
        content: 'Original content',
      })
      .expect(201);

    const comment = createResponse.body.comment;
    registerCleanup(async () => {
      await deleteComment(comment.id);
    });

    const updateResponse = await request(app)
      .put(`/api/comments/${comment.id}`)
      .send({
        userId: authorFixture.user.id,
        content: ' Updated content ',
      })
      .expect(200);

    expect(updateResponse.body.comment.content).toBe('Updated content');

    await request(app)
      .put(`/api/comments/${comment.id}`)
      .send({
        userId: outsiderFixture.user.id,
        content: 'Another edit attempt',
      })
      .expect(403);
  });

  test('DELETE /api/comments/:commentId removes comment for author and blocks others', async () => {
    const ownerFixture = await createUserFixture();
    const authorFixture = await createUserFixture();
    const outsiderFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(authorFixture.cleanup);
    registerCleanup(outsiderFixture.cleanup);

    const taskFixture = await createTaskFixture({ ownerFixture });
    registerCleanup(taskFixture.cleanup);

    const createResponse = await request(app)
      .post(`/api/comments/${taskFixture.task.id}`)
      .send({
        author_id: authorFixture.user.id,
        content: 'Comment to delete',
      })
      .expect(201);

    const comment = createResponse.body.comment;

    await request(app)
      .delete(`/api/comments/${comment.id}`)
      .send({ userId: outsiderFixture.user.id })
      .expect(403);

    await request(app)
      .delete(`/api/comments/${comment.id}`)
      .send({ userId: authorFixture.user.id })
      .expect(200);

    await request(app)
      .delete(`/api/comments/${comment.id}`)
      .send({ userId: authorFixture.user.id })
      .expect(404);
  });
});
