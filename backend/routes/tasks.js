import express from 'express';
import TaskController from '../controllers/TaskController.js';

const router = express.Router();
const controller = new TaskController();

router.get('/company/:userId', controller.getCompanyTasks);
router.get('/company/:userId/employees', controller.getCompanyEmployees);
// Root routes
router.get('/', controller.getTasksIncludingCollaborator);
router.post('/', controller.createTask);
router.get('/userTasksIncludingCollaborator', controller.getTasksIncludingCollaborator);
router.get('/userTask', controller.getUserTasks);
router.get('/userTaskByProject', controller.getUserTasksByProject);
router.post('/assign', controller.assignTask);
// Other specific user routes
router.get('/user/:userId/department', controller.getDepartmentUsers);
router.get('/user/:userId/projects', controller.getTasksByProjectMembership);

// Task routes
router.get('/:taskId/collaborators', controller.getTaskCollaborators);
router.post('/:taskId/collaborators', controller.addCollaborators);
router.delete('/:taskId/collaborators/:collaboratorId', controller.removeTaskCollaborator);
router.get('/:taskId/subtasks', controller.getSubtasks);

// Subtask route
router.patch('/subtask/:id', controller.updateSubtask);
router.get('/:id', controller.getTask);
router.get('/user/:id', controller.getUserTasks);
router.delete('/:id', controller.deleteTask);
router.patch('/:id', controller.updateTask);

export default router;