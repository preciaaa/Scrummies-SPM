import express from 'express';
import TaskController from '../controllers/TaskController.js';

const router = express.Router();
const controller = new TaskController();

router.get('/userTasksIncludingCollaborator', controller.getTasksIncludingCollaborator);
router.get('/userTask', controller.getUserTasks);
router.get('/userTaskByProject', controller.getUserTasksByProject);
router.post('/assign', controller.assignTask);
router.get('/:taskId/collaborators', controller.getTaskCollaborators);
router.delete('/:taskId/collaborators/:collaboratorId', controller.removeTaskCollaborator);
router.get('/:taskId/subtasks', controller.getSubtasks);
router.get('/:taskId/comments', controller.getComments);
router.post('/:taskId/comments', controller.addComment);
router.get('/:id', controller.getTask);
router.post('/', controller.createTask);
router.patch('/:id', controller.updateTask);
router.patch('/subtask/:id', controller.updateSubtask);
router.delete('/:id', controller.deleteTask);

export default router;
