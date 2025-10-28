import request from 'supertest';
import { jest } from '@jest/globals';
import express from 'express';

const app = express();
app.use(express.json());

const mockTaskService = {
  getTasksIncludingCollaborator: jest.fn(),
  getUserTasks: jest.fn(),
  getUserTasksByProject: jest.fn(),
  getByIdEnriched: jest.fn(),
  createTask: jest.fn(),
  updateTask: jest.fn(),
  deleteTask: jest.fn(),
  assignTask: jest.fn(),
  getTaskCollaborators: jest.fn(),
  addCollaboratorsToTask: jest.fn(),
  removeTaskCollaborator: jest.fn(),
  removeCollaboratorFromSubtasks: jest.fn(),
  getSubtasks: jest.fn(),
  updateSubtask: jest.fn(),
  getCollaboratorsByTaskId: jest.fn(),
  getProjectsForUser: jest.fn(),
  getTasksByProjectIds: jest.fn(),
  filterProjectTasks: jest.fn(),
  supabase: {
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn()
        }))
      }))
    }))
  },
  createError: (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
  }
};

const mockNotificationService = {
  createCollaborationInviteNotification: jest.fn()
};

// GET / - Get tasks including collaborator
app.get('/api/tasks', async (req, res) => {
  try {
    const tasks = await mockTaskService.getTasksIncludingCollaborator(req.query.userId);
    res.json({ task: tasks });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// POST / - Create task
app.post('/api/tasks', async (req, res) => {
  try {
    const task = await mockTaskService.createTask(req.body);
    
    const { collaborators, createdBy } = req.body;
    
    if (collaborators && Array.isArray(collaborators) && collaborators.length > 0) {
      const notificationPromises = collaborators.map(async (collaboratorId) => {
        if (String(collaboratorId) !== String(createdBy)) {
          await mockNotificationService.createCollaborationInviteNotification({
            taskTitle: task.title,
            inviterName: 'Task Creator',
            deadline: task.deadline,
            receivedBy: collaboratorId
          });
        }
      });
      await Promise.all(notificationPromises);
    }
    
    res.status(201).json({ task });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /userTasksIncludingCollaborator - Get tasks including collaborator
app.get('/api/tasks/userTasksIncludingCollaborator', async (req, res) => {
  try {
    const tasks = await mockTaskService.getTasksIncludingCollaborator(req.query.userId);
    res.json({ task: tasks });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /userTask - Get user tasks
app.get('/api/tasks/userTask', async (req, res) => {
  try {
    const tasks = await mockTaskService.getUserTasks(req.query.userId);
    res.json({ tasks });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /userTaskByProject - Get user tasks by project
app.get('/api/tasks/userTaskByProject', async (req, res) => {
  try {
    const tasks = await mockTaskService.getUserTasksByProject({
      owner: req.query.owner,
      createdBy: req.query.createdBy,
      projectId: req.query.projectId,
    });
    res.json({ task: tasks });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// POST /assign - Assign task
app.post('/api/tasks/assign', async (req, res) => {
  try {
    const task = await mockTaskService.assignTask(req.body);
    res.json({ task });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /:taskId/collaborators - Get task collaborators
app.get('/api/tasks/:taskId/collaborators', async (req, res) => {
  try {
    const collaborators = await mockTaskService.getTaskCollaborators(req.params.taskId);
    res.json({ collaborators });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// POST /:taskId/collaborators - Add collaborators
app.post('/api/tasks/:taskId/collaborators', async (req, res) => {
  try {
    const { taskId } = req.params;
    const { collaborators, inviterId } = req.body;

    if (!Array.isArray(collaborators) || collaborators.length === 0) {
      return res.status(400).json({
        error: 'Collaborators array is required and must not be empty'
      });
    }

    await mockTaskService.addCollaboratorsToTask(taskId, collaborators, false, null);
    const task = await mockTaskService.getByIdEnriched(taskId);
    
    const notificationPromises = collaborators.map(async (collaboratorId) => {
      if (String(collaboratorId) !== String(inviterId || task.owner)) {
        await mockNotificationService.createCollaborationInviteNotification({
          taskTitle: task.title,
          inviterName: 'A user',
          deadline: task.deadline,
          receivedBy: collaboratorId,
          isSubtask: !!task.parent_task_id
        });
      }
    });
    await Promise.all(notificationPromises);
    
    res.json({ 
      message: 'Collaborators added successfully',
      success: true,
      count: collaborators.length
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// DELETE /:taskId/collaborators/:collaboratorId - Remove task collaborator
app.delete('/api/tasks/:taskId/collaborators/:collaboratorId', async (req, res) => {
  try {
    const { taskId, collaboratorId } = req.params;
    await mockTaskService.removeTaskCollaborator(taskId, collaboratorId);
    await mockTaskService.removeCollaboratorFromSubtasks(taskId, collaboratorId);
    res.json({
      message: `Removed collaborator ${collaboratorId} from task ${taskId} and its subtasks`,
      success: true
    });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /:taskId/subtasks - Get subtasks
app.get('/api/tasks/:taskId/subtasks', async (req, res) => {
  try {
    const parentTaskId = req.params.taskId;
    const subtasks = await mockTaskService.getSubtasks(parentTaskId);
    
    const enrichedSubtasks = await Promise.all(
      subtasks.map(async (subtask) => {
        const collaborators = await mockTaskService.getCollaboratorsByTaskId(subtask.id);
        return { ...subtask, collaborators };
      })
    );
    
    res.json({ subtasks: enrichedSubtasks, count: enrichedSubtasks.length });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// PATCH /subtask/:id - Update subtask
app.patch('/api/tasks/subtask/:id', async (req, res) => {
  try {
    const subtask = await mockTaskService.updateSubtask(req.params.id, req.body);
    res.json({ subtask });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /:id - Get task by ID
app.get('/api/tasks/:id', async (req, res) => {
  try {
    const task = await mockTaskService.getByIdEnriched(req.params.id);
    res.json({ task });
  } catch (error) {
    res.status(error.statusCode || 404).json({ error: error.message });
  }
});

// GET /user/:id - Get user tasks by user ID
app.get('/api/tasks/user/:id', async (req, res) => {
  try {
    const tasks = await mockTaskService.getUserTasks(req.params.id);
    res.json({ tasks });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// DELETE /:id - Delete task
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const result = await mockTaskService.deleteTask(req.params.id);
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// PATCH /:id - Update task
app.patch('/api/tasks/:id', async (req, res) => {
  try {
    const task = await mockTaskService.updateTask(req.params.id, req.body);
    res.json({ task });
  } catch (error) {
    res.status(error.statusCode || 400).json({ error: error.message });
  }
});

// GET /user/:userId/projects - Get tasks by project membership
app.get('/api/tasks/user/:userId/projects', async (req, res) => {
  try {
    const { userId } = req.params;
    const projectIds = await mockTaskService.getProjectsForUser(userId);
    
    if (!projectIds.length) {
      return res.json({ tasks: [] });
    }
    
    const tasks = await mockTaskService.getTasksByProjectIds(projectIds);
    const filteredTasks = await mockTaskService.filterProjectTasks(tasks, userId);
    
    res.json({ tasks: filteredTasks });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message });
  }
});

beforeEach(() => {
  jest.clearAllMocks();
});

afterAll(() => {
  jest.clearAllMocks();
});

describe('Task Management - Functional Tests', () => {
  
  describe('POST /api/tasks - Create Task', () => {
    test('should create task with required fields', async () => {
      const taskData = {
        title: 'New Task',
        description: 'Task description',
        status: 'ongoing',
        owner: 'user1',
        createdBy: 'user1',
        deadline: '2025-12-31T00:00:00.000Z'
      };
      
      const createdTask = { id: 'task1', ...taskData };
      mockTaskService.createTask.mockResolvedValue(createdTask);
      
      const response = await request(app)
        .post('/api/tasks')
        .send(taskData);
      
      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('task');
      expect(response.body.task.id).toBe('task1');
      expect(response.body.task.title).toBe('New Task');
      expect(mockTaskService.createTask).toHaveBeenCalledWith(taskData);
    });
    
    test('should reject task without title', async () => {
      mockTaskService.createTask.mockRejectedValue(
        mockTaskService.createError('Title is required', 400)
      );
      
      const response = await request(app)
        .post('/api/tasks')
        .send({ description: 'No title task', owner: 'user1' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    test('should reject task with past deadline', async () => {
      mockTaskService.createTask.mockRejectedValue(
        mockTaskService.createError('Deadline cannot be in the past', 400)
      );
      
      const response = await request(app)
        .post('/api/tasks')
        .send({
          title: 'Task with past deadline',
          owner: 'user1',
          deadline: '2000-01-01T00:00:00.000Z'
        });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    test('should create task with collaborators and send notifications', async () => {
      const taskData = {
        title: 'Task with collaborators',
        owner: 'user1',
        createdBy: 'user1',
        collaborators: ['user2', 'user3'],
        deadline: '2025-12-31T00:00:00.000Z'
      };
      
      const createdTask = { id: 'task2', ...taskData };
      mockTaskService.createTask.mockResolvedValue(createdTask);
      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue({});
      
      const response = await request(app)
        .post('/api/tasks')
        .send(taskData);
      
      expect(response.status).toBe(201);
      expect(mockNotificationService.createCollaborationInviteNotification).toHaveBeenCalledTimes(2);
    });
  });
  
  describe('GET /api/tasks - Get Tasks Including Collaborator', () => {
    test('should retrieve all tasks for a user', async () => {
      const mockTasks = [
        { id: 'task1', title: 'Task 1', owner: 'user1' },
        { id: 'task2', title: 'Task 2', owner: 'user1' }
      ];
      
      mockTaskService.getTasksIncludingCollaborator.mockResolvedValue(mockTasks);
      
      const response = await request(app).get('/api/tasks?userId=user1');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('task');
      expect(response.body.task).toHaveLength(2);
      expect(mockTaskService.getTasksIncludingCollaborator).toHaveBeenCalledWith('user1');
    });
    
    test('should return empty array when user has no tasks', async () => {
      mockTaskService.getTasksIncludingCollaborator.mockResolvedValue([]);
      
      const response = await request(app).get('/api/tasks?userId=user999');
      
      expect(response.status).toBe(200);
      expect(response.body.task).toHaveLength(0);
    });
    
    test('should handle errors when retrieving tasks', async () => {
      mockTaskService.getTasksIncludingCollaborator.mockRejectedValue(
        mockTaskService.createError('Failed to retrieve tasks', 400)
      );
      
      const response = await request(app).get('/api/tasks?userId=user1');
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/tasks/userTaskByProject - Get User Tasks by Project', () => {
    test('should retrieve tasks for existing project', async () => {
      const mockTasks = [
        { id: 'task1', title: 'Task 1', project_id: 'project1' }
      ];
      
      mockTaskService.getUserTasksByProject.mockResolvedValue(mockTasks);
      
      const response = await request(app)
        .get('/api/tasks/userTaskByProject?owner=user1&projectId=project1');
      
      expect(response.status).toBe(200);
      expect(response.body.task).toHaveLength(1);
      expect(response.body.task[0].project_id).toBe('project1');
    });
    
    test('should return empty array for project with no tasks', async () => {
      mockTaskService.getUserTasksByProject.mockResolvedValue([]);
      
      const response = await request(app)
        .get('/api/tasks/userTaskByProject?owner=user1&projectId=project2');
      
      expect(response.status).toBe(200);
      expect(response.body.task).toHaveLength(0);
    });
    
    test('should handle errors when retrieving project tasks', async () => {
      mockTaskService.getUserTasksByProject.mockRejectedValue(
        mockTaskService.createError('Failed to retrieve project tasks', 400)
      );
      
      const response = await request(app)
        .get('/api/tasks/userTaskByProject?owner=user1&projectId=project1');
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/tasks/:id - Get Task by ID', () => {
    test('should retrieve task by valid ID', async () => {
      const mockTask = {
        id: 'task1',
        title: 'Task 1',
        owner: 'user1',
        status: 'ongoing'
      };
      
      mockTaskService.getByIdEnriched.mockResolvedValue(mockTask);
      
      const response = await request(app).get('/api/tasks/task1');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('task');
      expect(response.body.task.id).toBe('task1');
    });
    
    test('should return 404 for non-existent task', async () => {
      mockTaskService.getByIdEnriched.mockRejectedValue(
        mockTaskService.createError('Task not found', 404)
      );
      
      const response = await request(app).get('/api/tasks/task999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('PATCH /api/tasks/:id - Update Task', () => {
    test('should update task successfully', async () => {
      const updatedTask = {
        id: 'task1',
        title: 'Updated Task Title',
        status: 'completed'
      };
      
      mockTaskService.updateTask.mockResolvedValue(updatedTask);
      
      const response = await request(app)
        .patch('/api/tasks/task1')
        .send({ title: 'Updated Task Title', status: 'completed' });
      
      expect(response.status).toBe(200);
      expect(response.body.task.title).toBe('Updated Task Title');
      expect(response.body.task.status).toBe('completed');
    });
    
    test('should reject update for non-existent task', async () => {
      mockTaskService.updateTask.mockRejectedValue(
        mockTaskService.createError('Task not found', 404)
      );
      
      const response = await request(app)
        .patch('/api/tasks/task999')
        .send({ title: 'Will not work' });
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
    
    test('should update task status', async () => {
      const statusUpdates = ['ongoing', 'under review', 'completed'];
      
      for (const status of statusUpdates) {
        const updatedTask = { id: 'task1', status };
        mockTaskService.updateTask.mockResolvedValue(updatedTask);
        
        const response = await request(app)
          .patch('/api/tasks/task1')
          .send({ status });
        
        expect(response.status).toBe(200);
        expect(response.body.task.status).toBe(status);
      }
    });
  });
  
  describe('DELETE /api/tasks/:id - Delete Task', () => {
    test('should delete task successfully', async () => {
      mockTaskService.deleteTask.mockResolvedValue({
        message: 'Task deleted'
      });
      
      const response = await request(app).delete('/api/tasks/task1');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message', 'Task deleted');
    });
    
    test('should reject delete for non-existent task', async () => {
      mockTaskService.deleteTask.mockRejectedValue(
        mockTaskService.createError('Task not found', 404)
      );
      
      const response = await request(app).delete('/api/tasks/task999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/tasks/:taskId/collaborators - Get Task Collaborators', () => {
    test('should retrieve task collaborators', async () => {
      const mockCollaborators = [
        { id: 'user2', name: 'John Doe' },
        { id: 'user3', name: 'Jane Smith' }
      ];
      
      mockTaskService.getTaskCollaborators.mockResolvedValue(mockCollaborators);
      
      const response = await request(app).get('/api/tasks/task1/collaborators');
      
      expect(response.status).toBe(200);
      expect(response.body.collaborators).toHaveLength(2);
      expect(mockTaskService.getTaskCollaborators).toHaveBeenCalledWith('task1');
    });
    
    test('should return empty array for task with no collaborators', async () => {
      mockTaskService.getTaskCollaborators.mockResolvedValue([]);
      
      const response = await request(app).get('/api/tasks/task1/collaborators');
      
      expect(response.status).toBe(200);
      expect(response.body.collaborators).toHaveLength(0);
    });
  });
  
  describe('POST /api/tasks/:taskId/collaborators - Add Collaborators', () => {
    test('should add collaborators successfully', async () => {
      const mockTask = { id: 'task1', title: 'Task 1', owner: 'user1' };
      
      mockTaskService.addCollaboratorsToTask.mockResolvedValue({});
      mockTaskService.getByIdEnriched.mockResolvedValue(mockTask);
      mockNotificationService.createCollaborationInviteNotification.mockResolvedValue({});
      
      const response = await request(app)
        .post('/api/tasks/task1/collaborators')
        .send({ collaborators: ['user2', 'user3'], inviterId: 'user1' });
      
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.count).toBe(2);
    });
    
    test('should reject adding collaborators with empty array', async () => {
      const response = await request(app)
        .post('/api/tasks/task1/collaborators')
        .send({ collaborators: [] });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    test('should reject adding collaborators without array', async () => {
      const response = await request(app)
        .post('/api/tasks/task1/collaborators')
        .send({ inviterId: 'user1' });
      
      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Collaborators array is required');
    });
  });
  
  describe('DELETE /api/tasks/:taskId/collaborators/:collaboratorId - Remove Collaborator', () => {
    test('should remove collaborator successfully', async () => {
      mockTaskService.removeTaskCollaborator.mockResolvedValue({});
      mockTaskService.removeCollaboratorFromSubtasks.mockResolvedValue({});
      
      const response = await request(app)
        .delete('/api/tasks/task1/collaborators/user2');
      
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(mockTaskService.removeTaskCollaborator).toHaveBeenCalledWith('task1', 'user2');
      expect(mockTaskService.removeCollaboratorFromSubtasks).toHaveBeenCalledWith('task1', 'user2');
    });
    
    test('should handle errors when removing collaborator', async () => {
      mockTaskService.removeTaskCollaborator.mockRejectedValue(
        mockTaskService.createError('Collaborator not found', 404)
      );
      
      const response = await request(app)
        .delete('/api/tasks/task1/collaborators/user999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('POST /api/tasks/assign - Assign Task', () => {
    test('should assign task successfully', async () => {
      const assignedTask = {
        id: 'task1',
        owner: 'user2',
        title: 'Assigned Task'
      };
      
      mockTaskService.assignTask.mockResolvedValue(assignedTask);
      
      const response = await request(app)
        .post('/api/tasks/assign')
        .send({ taskId: 'task1', userId: 'user2' });
      
      expect(response.status).toBe(200);
      expect(response.body.task.owner).toBe('user2');
    });
    
    test('should handle errors when assigning task', async () => {
      mockTaskService.assignTask.mockRejectedValue(
        mockTaskService.createError('Cannot assign task', 400)
      );
      
      const response = await request(app)
        .post('/api/tasks/assign')
        .send({ taskId: 'task1', userId: 'user2' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
});

describe('Subtask Management - Functional Tests', () => {
  
  describe('POST /api/tasks - Create Subtask', () => {
    test('should create subtask successfully', async () => {
      const subtaskData = {
        title: 'Subtask 1',
        parent_task_id: 'task1',
        owner: 'user1',
        createdBy: 'user1',
        deadline: '2025-12-31T00:00:00.000Z'
      };
      
      const createdSubtask = { id: 'subtask1', ...subtaskData };
      mockTaskService.createTask.mockResolvedValue(createdSubtask);
      
      const response = await request(app)
        .post('/api/tasks')
        .send(subtaskData);
      
      expect(response.status).toBe(201);
      expect(response.body.task.parent_task_id).toBe('task1');
    });
    
    test('should reject subtask without title', async () => {
      mockTaskService.createTask.mockRejectedValue(
        mockTaskService.createError('Title is required', 400)
      );
      
      const response = await request(app)
        .post('/api/tasks')
        .send({ parent_task_id: 'task1', owner: 'user1' });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
    
    test('should reject subtask with past deadline', async () => {
      mockTaskService.createTask.mockRejectedValue(
        mockTaskService.createError('Deadline cannot be in the past', 400)
      );
      
      const response = await request(app)
        .post('/api/tasks')
        .send({
          title: 'Past deadline subtask',
          parent_task_id: 'task1',
          owner: 'user1',
          deadline: '2000-01-01T00:00:00.000Z'
        });
      
      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('GET /api/tasks/:taskId/subtasks - Get Subtasks', () => {
    test('should retrieve subtasks for parent task', async () => {
      const mockSubtasks = [
        { id: 'subtask1', title: 'Subtask 1', parent_task_id: 'task1' },
        { id: 'subtask2', title: 'Subtask 2', parent_task_id: 'task1' }
      ];
      
      mockTaskService.getSubtasks.mockResolvedValue(mockSubtasks);
      mockTaskService.getCollaboratorsByTaskId.mockResolvedValue([]);
      
      const response = await request(app).get('/api/tasks/task1/subtasks');
      
      expect(response.status).toBe(200);
      expect(response.body.subtasks).toHaveLength(2);
      expect(response.body.count).toBe(2);
    });
    
    test('should return empty array for task with no subtasks', async () => {
      mockTaskService.getSubtasks.mockResolvedValue([]);
      
      const response = await request(app).get('/api/tasks/task1/subtasks');
      
      expect(response.status).toBe(200);
      expect(response.body.subtasks).toHaveLength(0);
      expect(response.body.count).toBe(0);
    });
  });
  
  describe('PATCH /api/tasks/subtask/:id - Update Subtask', () => {
    test('should update subtask successfully', async () => {
      const updatedSubtask = {
        id: 'subtask1',
        title: 'Updated Subtask Title'
      };
      
      mockTaskService.updateSubtask.mockResolvedValue(updatedSubtask);
      
      const response = await request(app)
        .patch('/api/tasks/subtask/subtask1')
        .send({ title: 'Updated Subtask Title' });
      
      expect(response.status).toBe(200);
      expect(response.body.subtask.title).toBe('Updated Subtask Title');
    });
    
    test('should reject update for non-existent subtask', async () => {
      mockTaskService.updateSubtask.mockRejectedValue(
        mockTaskService.createError('Subtask not found', 404)
      );
      
      const response = await request(app)
        .patch('/api/tasks/subtask/subtask999')
        .send({ title: 'Will not work' });
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
  
  describe('DELETE /api/tasks/:id - Delete Subtask', () => {
    test('should delete subtask successfully', async () => {
      mockTaskService.deleteTask.mockResolvedValue({
        message: 'Task deleted'
      });
      
      const response = await request(app).delete('/api/tasks/subtask1');
      
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');
    });
    
    test('should reject delete for non-existent subtask', async () => {
      mockTaskService.deleteTask.mockRejectedValue(
        mockTaskService.createError('Subtask not found', 404)
      );
      
      const response = await request(app).delete('/api/tasks/subtask999');
      
      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
    });
  });
});

describe('Recurring Tasks - Functional Tests', () => {
  
  test('should create recurring task with valid interval', async () => {
    const recurringTaskData = {
      title: 'Recurring Task',
      owner: 'user1',
      createdBy: 'user1',
      isRecurringTask: true,
      setInterval: 7,
      deadline: '2025-12-31T00:00:00.000Z'
    };
    
    const createdTask = { id: 'task1', ...recurringTaskData };
    mockTaskService.createTask.mockResolvedValue(createdTask);
    
    const response = await request(app)
      .post('/api/tasks')
      .send(recurringTaskData);
    
    expect(response.status).toBe(201);
    expect(response.body.task.isRecurringTask).toBe(true);
    expect(response.body.task.setInterval).toBe(7);
  });
  
  test('should reject recurring task with negative interval', async () => {
    mockTaskService.createTask.mockRejectedValue(
      mockTaskService.createError('Invalid interval', 400)
    );
    
    const response = await request(app)
      .post('/api/tasks')
      .send({
        title: 'Recurring Task',
        owner: 'user1',
        isRecurringTask: true,
        setInterval: -5
      });
    
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });
  
  test('should reject recurring task with non-numeric interval', async () => {
    mockTaskService.createTask.mockRejectedValue(
      mockTaskService.createError('Invalid interval', 400)
    );
    
    const response = await request(app)
      .post('/api/tasks')
      .send({
        title: 'Recurring Task',
        owner: 'user1',
        isRecurringTask: true,
        setInterval: 'weekly'
      });
    
    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('error');
  });
});

describe('GET /api/tasks/user/:userId/projects - Get Tasks by Project Membership', () => {
  
  test('should retrieve tasks from user projects', async () => {
    const mockProjectIds = ['project1', 'project2'];
    const mockTasks = [
      { id: 'task1', title: 'Task 1', project_id: 'project1' },
      { id: 'task2', title: 'Task 2', project_id: 'project2' }
    ];
    
    mockTaskService.getProjectsForUser.mockResolvedValue(mockProjectIds);
    mockTaskService.getTasksByProjectIds.mockResolvedValue(mockTasks);
    mockTaskService.filterProjectTasks.mockResolvedValue(mockTasks);
    
    const response = await request(app).get('/api/tasks/user/user1/projects');
    
    expect(response.status).toBe(200);
    expect(response.body.tasks).toHaveLength(2);
  });
  
  test('should return empty array for user with no projects', async () => {
    mockTaskService.getProjectsForUser.mockResolvedValue([]);
    
    const response = await request(app).get('/api/tasks/user/user1/projects');
    
    expect(response.status).toBe(200);
    expect(response.body.tasks).toHaveLength(0);
  });
  
  test('should handle errors when retrieving project tasks', async () => {
    mockTaskService.getProjectsForUser.mockRejectedValue(
      mockTaskService.createError('Failed to retrieve projects', 500)
    );
    
    const response = await request(app).get('/api/tasks/user/user1/projects');
    
    expect(response.status).toBe(500);
    expect(response.body).toHaveProperty('error');
  });
});

describe('Edge Cases and Performance', () => {
  
  test('should handle rapid task creation', async () => {
    const tasks = Array.from({ length: 10 }, (_, i) => ({
      id: `task${i + 1}`,
      title: `Speed Task ${i + 1}`,
      owner: 'user1'
    }));
    
    mockTaskService.createTask.mockImplementation((data) => {
      const index = parseInt(data.title.match(/\d+/)[0]) - 1;
      return Promise.resolve(tasks[index]);
    });
    
    const promises = tasks.map((_, i) =>
      request(app)
        .post('/api/tasks')
        .send({
          title: `Speed Task ${i + 1}`,
          owner: 'user1',
          deadline: '2099-12-31'
        })
    );
    
    const results = await Promise.all(promises);
    
    results.forEach(res => {
      expect(res.status).toBe(201);
    });
  });
  
  test('should handle very long task titles', async () => {
    const longTitle = 'A'.repeat(500);
    const taskData = {
      title: longTitle,
      owner: 'user1',
      deadline: '2025-12-31T00:00:00.000Z'
    };
    
    mockTaskService.createTask.mockResolvedValue({ id: 'task1', ...taskData });
    
    const response = await request(app)
      .post('/api/tasks')
      .send(taskData);
    
    expect(response.status).toBe(201);
    expect(response.body.task.title).toHaveLength(500);
  });
  
  test('should handle special characters in task title', async () => {
    const taskData = {
      title: 'Task @#$%^&*()',
      owner: 'user1',
      deadline: '2025-12-31T00:00:00.000Z'
    };
    
    mockTaskService.createTask.mockResolvedValue({ id: 'task1', ...taskData });
    
    const response = await request(app)
      .post('/api/tasks')
      .send(taskData);
    
    expect(response.status).toBe(201);
    expect(response.body.task.title).toBe('Task @#$%^&*()');
  });
});
