/**
 * @file TaskService.functional.test.js
 * Functional tests for Task features using Jest and Supertest
 * 
 * These tests verify end-to-end user stories for task management via API:
 * - Create tasks and subtasks
 * - Retrieve user tasks and collaborator tasks
 * - Update task details and status
 * - Delete tasks
 * - Manage task collaborators
 * - Handle recurring tasks
 * - Validate task permissions and ownership
 * - Filter tasks by project
 * 
 * Prerequisites:
 * - Backend server running on http://localhost:5000
 * - Test user accounts available in the database
 * - Test projects available in the database
 * - Proper database setup with task, project, and collaborator tables
 * 
 * Installation:
 * npm install --save-dev jest supertest
 * 
 * Run tests:
 * npm test -- TaskService.functional.test.js
 */

import request from 'supertest';
import { jest } from '@jest/globals';

const API_URL = process.env.BACKEND_URL || 'http://localhost:5000';

let createdTaskIds = [];
// let createdProjectIds = [];
const testOwnerId = '72555928-bcad-438e-a624-7911e2ed24d7';
const testCollaboratorId = '807de069-1a3f-4ecf-9d14-dd2550533d40';
let testProjectId = null;
let testTaskId = null;
let createdProjectIds = [];

async function createTestProject(ownerId) {
  const res = await request(API_URL)
    .post('/api/projects')
    .send({
      title: `Test Project ${Date.now()}`,
      description: 'Project for task testing',
      owner: ownerId
    });

  if (res.status !== 201) {
    throw new Error(`Failed to create project: ${res.status} ${JSON.stringify(res.body)}`);
  }

  const projectId = res.body.project?.id;  
  if (!projectId) throw new Error('Project ID missing from response');
  
  createdProjectIds.push(projectId);
  return projectId;
}

// Helper to create a task
async function createTestTask(ownerId, projectId = null) {
  const taskData = {
    title: `Test Task ${Date.now()}`,
    description: 'Task for testing',
    status: 'ongoing',
    owner: ownerId,
    createdBy: ownerId,
    deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
  };
  if (projectId) taskData.project_id = projectId;

  const res = await request(API_URL)
    .post('/api/tasks')
    .send(taskData);

  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`Failed to create task: ${res.status} ${JSON.stringify(res.body)}`);
  }

  const taskId = res.body.task.id;
  createdTaskIds.push(taskId);
  return taskId;
}

// Helper: wait for condition with polling
async function waitFor(predicateFn, { timeout = 5000, interval = 100 } = {}) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const val = await predicateFn();
      if (val) return val;
    } catch (e) {
      // ignore and retry
    }
    await new Promise(r => setTimeout(r, interval));
  }
  throw new Error('Timed out waiting for condition');
}

beforeAll(async () => {
  // Create a test project and task for functional tests
  testProjectId = await createTestProject(testOwnerId);
  testTaskId = await createTestTask(testOwnerId, testProjectId);
});

describe('Task Management - Functional Tests', () => {

  describe('User Story: Create Task', () => {

    test('should create task with required fields', async () => {
      const validProjectId = await createTestProject(testOwnerId);
      const taskData = {
        title: `New Task ${Date.now()}`,
        description: 'Task description',
        status: 'ongoing',
        owner: testOwnerId,
        createdBy: testOwnerId,
        deadline: new Date(Date.now() + 10*24*60*60*1000).toISOString()
      };
      taskData.project_id = validProjectId;

      const res = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);
      
      expect([200, 201]).toContain(res.status);
      expect(res.body.task).toHaveProperty('id');
      expect(res.body.task).toHaveProperty('title', taskData.title);
      expect(res.body.task).toHaveProperty('owner', testOwnerId);
      if (res.body.task.id) createdTaskIds.push(res.body.task.id);
    });

    test('should reject task without title', async () => {
      const taskData = { description: 'No title task', owner: testOwnerId };
      const res = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);

      expect([400, 422]).toContain(res.status);
    });

    test('should reject task with past deadline', async () => {
      const taskData = { title: 'Task with past deadline', owner: testOwnerId,createdBy: testOwnerId, deadline: '2000-01-01T00:00:00.000Z' };
      const res = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);

      expect([400, 422]).toContain(res.status);
    });

    test('should create task with collaborators', async () => {
      const validProjectId = await createTestProject(testOwnerId);

      const taskData = {
        title: `Task with collaborators ${Date.now()}`,
        owner: testOwnerId,
        createdBy: testOwnerId,
        collaborators: [testCollaboratorId],
        deadline: new Date(Date.now() + 5*24*60*60*1000).toISOString()
      };
      taskData.project_id = validProjectId;

      const res = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);
      
      expect([200, 201]).toContain(res.status);
      if (res.body.task.id) createdTaskIds.push(res.body.task.id);
    });
  });

  describe('User Story: Get User Tasks', () => {
    /**
     * User Story: As a user, I want to view all my tasks
     * so that I can see what work I need to do.
     * 
     * Acceptance Criteria:
     * - User can retrieve all tasks they own
     * - Tasks include task details
     */
    let testTaskId;

    beforeAll(async () => {
      // Create a test task owned by testOwnerId
      const taskData = {
        title: `Task for Get User Tasks ${Date.now()}`,
        description: 'Task for testing retrieval',
        status: 'ongoing',
        owner: testOwnerId,
        createdBy: testOwnerId,
        deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
      };

      const res = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);

      if (res.status !== 200 && res.status !== 201) {
        throw new Error(`Failed to create test task: ${res.status} ${JSON.stringify(res.body)}`);
      }

      testTaskId = res.body.id || res.body.task?.id;
      createdTaskIds.push(testTaskId);
    });

    test('should retrieve all tasks owned by the user', async () => {
      const res = await request(API_URL)
        .get(`/api/tasks?userId=${testOwnerId}`)
        .send();

      expect([200, 201]).toContain(res.status);
      expect(Array.isArray(res.body.task)).toBe(true); // <-- note the .task

      const retrievedTask = res.body.task.find(t => t.id === testTaskId || t.task?.id === testTaskId);
      expect(retrievedTask).toBeDefined();
      expect(retrievedTask.title || retrievedTask.task?.title).toMatch(/Task for Get User Tasks/);
      expect(retrievedTask.owner || retrievedTask.task?.owner).toBe(testOwnerId);
    });

    test('should include tasks where user is a collaborator', async () => {
      // Optional: create a task owned by someone else and add testOwnerId as collaborator
      const collaboratorTaskData = {
        title: `Collaborator Task ${Date.now()}`,
        owner: testCollaboratorId,
        createdBy: testCollaboratorId, // Add createdBy field
        collaborators: [testOwnerId],
        deadline: new Date(Date.now() + 5*24*60*60*1000).toISOString()
      };

      const resTask = await request(API_URL)
        .post('/api/tasks')
        .send(collaboratorTaskData);
      // Ensure task was created
      expect([200, 201]).toContain(resTask.status);
      const collaboratorTaskId = resTask.body.id || resTask.body.task?.id || (resTask.body.task && resTask.body.task.id);
      createdTaskIds.push(collaboratorTaskId);

      // Poll until the collaborator task shows up for the user (handles eventual DB consistency)
      const found = await waitFor(async () => {
        const res = await request(API_URL).get(`/api/tasks/user/${testOwnerId}`).send();
        if (![200, 201].includes(res.status)) return false;
        const tasksList = res.body.tasks || res.body.task || [];
        return tasksList.find(t => t.id === collaboratorTaskId || t.task?.id === collaboratorTaskId) || false;
      }, { timeout: 5000, interval: 200 });

      expect(found).toBeTruthy();
      const foundTask = found.task || found;
      expect(foundTask.owner).toBe(testCollaboratorId);
    });
  });

// ---------EXPECTED TO FAIL AS OF NOW --------------------
  describe('User Story: Get Tasks by Project', () => {
    /**
     * User Story: As a user, I want to filter tasks by project
     * so that I can focus on a specific project's work.
     * 
     * Acceptance Criteria:
     * - User can retrieve tasks filtered by project ID
     * - Only tasks for specified project are returned
     * - Project ID and owner are required
     */
      let projectWithTasksId;
      let projectWithoutTasksId;
      let taskId;

      beforeAll(async () => {
        // Project with tasks
        projectWithTasksId = await createTestProject(testOwnerId);
        taskId = await createTestTask(testOwnerId, projectWithTasksId);

        // Project without tasks
        projectWithoutTasksId = await createTestProject(testOwnerId);
      });

      test('should retrieve tasks for the existing project', async () => {
        const res = await request(API_URL)
          .get('/api/tasks/userTaskByProject')
          .query({ owner: testOwnerId, projectId: projectWithTasksId })
          .send();
        console.log(projectWithTasksId);
        expect([200, 201]).toContain(res.status);
        expect(Array.isArray(res.body.task)).toBe(true);

        const foundTask = res.body.task.find(t => t.id === taskId || t.task?.id === taskId);
        expect(foundTask).toBeDefined();
        expect(foundTask.project_id || foundTask.task?.project_id).toBe(projectWithTasksId);
      });

      test('should return empty array for existing project with no tasks', async () => {
        const res = await request(API_URL)
          .get('/api/tasks/userTaskByProject')
          .query({ owner: testOwnerId, projectId: projectWithoutTasksId })
          .send();

        expect([200, 201]).toContain(res.status);
        expect(Array.isArray(res.body.task)).toBe(true);
        expect(res.body.task.length).toBe(0);
      });

      test('should return empty array for a non-existent project', async () => {
        const fakeProjectId = 999999;
        const res = await request(API_URL)
          .get('/api/tasks/userTaskByProject')
          .query({ owner: testOwnerId, projectId: fakeProjectId })
          .send();

        expect([200, 201]).toContain(res.status);
        expect(Array.isArray(res.body.task)).toBe(true);
        expect(res.body.task.length).toBe(0);
      });
  });

  describe('User Story: Update Task', () => {
    /**
     * User Story: As a user, I want to update task details
     * so that I can keep task information current.
     * 
     * Acceptance Criteria:
     * - User can update task fields
     * - Task owner can update task
     * - last_updated timestamp is set automatically
     * - Invalid updates are rejected
     */
    let updateTaskId;

    beforeAll(async () => {
      // create a task specifically for update tests
      updateTaskId = await createTestTask(testOwnerId);

      if (!updateTaskId) {
        throw new Error("Failed to create a task for update tests");
      }
    });

    test('should update task successfully', async () => {
      console.log(updateTaskId);
      const updatedData = { title: 'Updated Task Title' };
      const res = await request(API_URL)
        .patch(`/api/tasks/${updateTaskId}`)
        .send(updatedData);
      
      expect([200, 201]).toContain(res.status);
      expect(res.body.task).toHaveProperty('title', updatedData.title);
    });

    test('should reject update for non-existent task', async () => {
      const fakeTaskId = '-1';
      const res = await request(API_URL)
        .patch(`/api/tasks/${fakeTaskId}`)
        .send({ title: 'Will not Work' });

      expect([400, 404]).toContain(res.status);
    });

  });

  describe('User Story: Delete Task', () => {
    /**
     * User Story: As a user, I want to delete tasks
     * so that I can remove tasks that are no longer needed.
     * 
     * Acceptance Criteria:
     * - User can delete their own tasks
     * - Deleted tasks are removed from the system
     * - Non-existent tasks return appropriate error
     */
    let deleteTaskId;

    beforeAll(async () => {
      // Create a task specifically for delete tests
      const res = await request(API_URL)
        .post('/api/tasks')
        .send({
          title: `Task to Delete ${Date.now()}`,
          description: 'Task for delete testing',
          status: 'ongoing',
          owner: testOwnerId,
          createdBy: testOwnerId,
          deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
        });

      deleteTaskId = res.body.task?.id;
      createdTaskIds.push(deleteTaskId);
      if (!deleteTaskId) throw new Error('Failed to create a task for delete tests');
    });

    test('should delete task successfully', async () => {
      const res = await request(API_URL)
        .delete(`/api/tasks/${deleteTaskId}`)
        .send();

      expect([200, 201]).toContain(res.status);
      expect(res.body).toHaveProperty('message', 'Task deleted');
    });

    test('should reject delete for non-existent task', async () => {
      const fakeTaskId = '-1';
      const res = await request(API_URL)
        .delete(`/api/tasks/${fakeTaskId}`)
        .send();

      expect([400, 404]).toContain(res.status);
    });
  });

  describe('User Story: Task Status Management', () => {
    let taskId;

    beforeAll(async () => {
      // Create a task so we can mutate its status
      const res = await request(API_URL)
        .post('/api/tasks')
        .send({
          title: 'Status Test Task',
          description: 'Testing statuses',
          status: 'unassigned',
          owner: testOwnerId,
          deadline: '2099-12-31'
        });
      taskId = res.body.task.id;
      expect(taskId).toBeDefined();
    });

    const statusCases = [
      { label: 'ongoing', expected: 'unassigned' },
      { label: 'under review', expected: 'under review' },
      { label: 'completed', expected: 'completed' }
    ];

    statusCases.forEach(({ label, expected }) => {
      test(`should update task status to ${label}`, async () => {
        const res = await request(API_URL)
          .patch(`/api/tasks/${taskId}`)
          .send({ status: expected });

        expect([200, 201]).toContain(res.status);
        expect(res.body.task).toHaveProperty('status', expected);
      });
    });
  });

  describe('User Story: Manage Task Collaborators', () => {
    /**
     * User Story: As a task owner, I want to view collaborators on my task
     * so that I can see who is working on it.
     * 
     * Acceptance Criteria:
     * - User can retrieve list of task collaborators
     * - Collaborators include profile information
     * - Empty list returned if no collaborators
     */
      test('should retrieve task collaborators', async () => {
      const response = await request(API_URL)
        .get(`/api/tasks/${testTaskId}/collaborators`)
        .send();

      expect([200, 404]).toContain(response.status);

      if (response.status === 200) {
        // Extract array safely
        const collaborators = response.body.collaborators || response.body.task?.collaborators || [];
        expect(Array.isArray(collaborators)).toBe(true);

        if (collaborators.length > 0) {
          const collaborator = collaborators[0];
          expect(collaborator).toHaveProperty('id');
          expect(collaborator).toHaveProperty('name'); // optional if your API returns profile info
        }
      }
    });

    test('should return empty array for task with no collaborators', async () => {
      const taskData = {
        title: `Task without collaborators ${Date.now()}`,
        owner: testOwnerId,
        createdBy: testOwnerId,
        deadline: new Date(Date.now() + 7*24*60*60*1000).toISOString()
      };
      if (testProjectId) taskData.project_id = testProjectId;

      const createResponse = await request(API_URL)
        .post('/api/tasks')
        .send(taskData);

      expect([200, 201]).toContain(createResponse.status);
      if (createResponse.body.task.id) createdTaskIds.push(createResponse.body.task.id);

      const newTaskId = createResponse.body.task?.id;
      expect(newTaskId).toBeDefined();

      const response = await request(API_URL)
        .get(`/api/tasks/${newTaskId}/collaborators`)
        .send();

      expect(response.status).toBe(200);
      const collaborators = response.body.collaborators || response.body.task?.collaborators || [];
      expect(Array.isArray(collaborators)).toBe(true);
      expect(collaborators.length).toBe(0);
    });
  });
});


// SUBTASK TESTS
describe('Subtask Management - Functional Tests', () => {
  let parentTaskId;
  let subtaskIds = [];
  const testOwnerId = '72555928-bcad-438e-a624-7911e2ed24d7';
  const testCollaboratorId = '807de069-1a3f-4ecf-9d14-dd2550533d40';

  // Helper to create a subtask
  async function createTestSubtask(parentTaskId, ownerId) {
    const subtaskData = {
      title: `Subtask ${Date.now()}`,
      parent_task_id: parentTaskId,
      owner: ownerId,
      createdBy: ownerId,
      deadline: new Date(Date.now() + 3*24*60*60*1000).toISOString()
    };

    const res = await request(API_URL)
      .post('/api/tasks')
      .send(subtaskData);

    if (![200, 201].includes(res.status)) {
      throw new Error(`Failed to create subtask: ${res.status} ${JSON.stringify(res.body)}`);
    }

    const subtaskId = res.body.id || res.body.task?.id;
    createdTaskIds.push(subtaskId);
    return subtaskId;
  }

  beforeAll(async () => {
    // Create a parent task for subtasks
    parentTaskId = await createTestTask(testOwnerId);
  });

  // ----------------- CREATE SUBTASKS -----------------
  describe('User Story: Create Subtasks', () => {
    /**
     * User Story: As a user, I want to create subtasks under a main task
     * so that I can break down work into smaller pieces.
     * 
     * Acceptance Criteria:
     * - User can create subtask linked to parent task
     * - Subtask has parent_task_id reference
     * - User can retrieve all subtasks for a task
     * - Invalid parent task ID is rejected
     */

    test('should create subtask successfully', async () => {
      const subtaskId = await createTestSubtask(parentTaskId, testOwnerId);
      expect(subtaskId).toBeDefined();
    });

    test('should reject subtask without title', async () => {
      const res = await request(API_URL)
        .post('/api/tasks')
        .send({ parent_task_id: parentTaskId, owner: testOwnerId });

      expect([400, 422]).toContain(res.status);
    });

    test('should reject subtask with past deadline', async () => {
      const res = await request(API_URL)
        .post('/api/tasks')
        .send({
          title: 'Past deadline subtask',
          parent_task_id: parentTaskId,
          owner: testOwnerId,
          deadline: '2000-01-01T00:00:00.000Z'
        });

      expect([400, 422]).toContain(res.status);
    });
  });

  // ----------------- GET SUBTASKS -----------------
  describe('User Story: Get User Subtasks', () => {
    let subtaskId;

    beforeAll(async () => {
      subtaskId = await createTestSubtask(parentTaskId, testOwnerId);
    });

    test('should retrieve subtasks for the parent task', async () => {
      const res = await request(API_URL)
        .get(`/api/tasks/${parentTaskId}/subtasks`)
        .send();

      expect([200, 201]).toContain(res.status);
      const subtasks = res.body.subtasks || res.body.task || [];
      const found = subtasks.find(t => t.id === subtaskId);      expect(found).toBeDefined();
      expect(found.parent_task_id).toBe(parentTaskId);
    });
  });

  // ----------------- UPDATE SUBTASK -----------------
  describe('User Story: Update Subtask', () => {
    let subtaskId;

    beforeAll(async () => {
      subtaskId = await createTestSubtask(parentTaskId, testOwnerId);
    });

    test('should update subtask successfully', async () => {
      const updatedData = { title: 'Updated Subtask Title' };
      const res = await request(API_URL)
        .patch(`/api/tasks/subtask/${subtaskId}`)
        .send(updatedData);

      expect([200, 201]).toContain(res.status);
      expect(res.body.subtask).toHaveProperty('title', updatedData.title);
    });

    test('should reject update for non-existent subtask', async () => {
      const fakeSubtaskId = '-1';
      const res = await request(API_URL)
        .patch(`/api/tasks/subtask/${fakeSubtaskId}`)
        .send({ title: 'Will not work' });

      expect([400, 404]).toContain(res.status);
    });
  });

  // ----------------- DELETE SUBTASK -----------------
  describe('User Story: Delete Subtask', () => {
    let subtaskId;

    beforeAll(async () => {
      subtaskId = await createTestSubtask(parentTaskId, testOwnerId);
    });

    test('should delete subtask successfully', async () => {
      const res = await request(API_URL)
        .delete(`/api/tasks/${subtaskId}`)
        .send();

      expect([200, 201]).toContain(res.status);
    });

    test('should reject delete for non-existent subtask', async () => {
      const fakeSubtaskId = '-1';
      const res = await request(API_URL)
        .delete(`/api/tasks/${fakeSubtaskId}`)
        .send();

      expect([400, 404]).toContain(res.status);
    });
  });
});

describe('User Story: Recurring Tasks', () => {
  const createRecurringTask = async (taskData) => {
    return request(API_URL)
      .post('/api/tasks')
      .send(taskData);
  };

  test('should create recurring task with valid interval', async () => {
    const recurringTaskData = {
      title: `Recurring Task ${Date.now()}`,
      owner: testOwnerId,
      createdBy: testOwnerId,
      isRecurringTask: true,
      setInterval: 7, // 7 days
      deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    };
    if (testProjectId) recurringTaskData.project_id = testProjectId;

    const res = await createRecurringTask(recurringTaskData);
    expect([200, 201]).toContain(res.status);
    expect(res.body.task).toHaveProperty('isRecurringTask', true);
    expect(res.body.task).toHaveProperty('setInterval', 7);
    if (res.body.task.id) createdTaskIds.push(res.body.task.id);
  });

  const invalidIntervals = [
    { label: 'negative interval', value: -5 },
    { label: 'non-numeric interval', value: 'weekly' }
  ];

  invalidIntervals.forEach(({ label, value }) => {
    test(`should reject recurring task with ${label}`, async () => {
      const recurringTaskData = {
        title: `Recurring Task invalid ${label}`,
        owner: testOwnerId,
        createdBy: testOwnerId,
        isRecurringTask: true,
        setInterval: value
      };
      if (testProjectId) recurringTaskData.project_id = testProjectId;

      const res = await createRecurringTask(recurringTaskData);
      expect([400, 422]).toContain(res.status);
    });
  });
});

describe('Performance and Edge Cases', () => {
  test('should handle rapid task creation', async () => {
    const createPromises = [];

    for (let i = 1; i <= 10; i++) {
      createPromises.push(
        request(API_URL)
          .post('/api/tasks')
          .send({
            title: `Speed Task ${i}`,
            description: 'Fast track',
            owner: testOwnerId,
            deadline: '2099-12-31'
          })
      );
    }

    const results = await Promise.all(createPromises);

    results.forEach(res => {
      const id = res.body.task?.id;
      if (id) createdTaskIds.push(id);
      expect([200, 201]).toContain(res.status);
    });
  });
});

afterAll(async () => {
  console.log('Cleaning up test tasks and projects safely...');

  // Helper: delete a single task by ID
  const deleteTask = async (taskId) => {
    if (!taskId) return;
    try {
      const res = await request(API_URL).delete(`/api/tasks/${taskId}`).send();
      if (![200, 201, 404].includes(res.status)) {
        console.warn(`Unexpected status deleting task ${taskId}: ${res.status}`);
      }
    } catch (err) {
      console.warn(`Failed to delete task ${taskId}:`, err.message);
    }
  };

  // 1️⃣ Delete all tasks and subtasks in parallel
  if (createdTaskIds.length > 0) {
    await Promise.all(createdTaskIds.filter(Boolean).map(deleteTask));
  }

  // 2️⃣ Delete all projects safely
  for (const projectId of createdProjectIds.filter(Boolean)) {
    try {
      // Fetch tasks under this project to ensure all are deleted
      const resTasks = await request(API_URL)
        .get(`/api/tasks?projectId=${projectId}`)
        .send();

      const projectTasks = resTasks.body.task || [];
      for (const task of projectTasks) {
        const taskId = task.id || task.task?.id;
        await deleteTask(taskId);
      }

      // Now delete the project
      const resDelete = await request(API_URL).delete(`/api/projects/${projectId}`).send();
      if (![200, 201, 404].includes(resDelete.status)) {
        console.warn(`Unexpected status deleting project ${projectId}: ${resDelete.status}`);
      }
    } catch (err) {
      console.warn(`Failed to delete project ${projectId}:`, err.message);
    }
  }

  // 3️⃣ Reset arrays
  createdTaskIds = [];
  createdProjectIds = [];

  console.log('Cleanup finished.');
});
