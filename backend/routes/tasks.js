const express = require('express');
const TaskController = require('../controllers/TaskController');

const router = express.Router();
const controller = new TaskController();

router.get('/userTasksIncludingCollaborator', controller.getTasksIncludingCollaborator);
router.get('/userTask', controller.getUserTasks);
router.get('/userTaskByProject', controller.getUserTasksByProject);
router.post('/assign', controller.assignTask);
router.get('/:taskId/collaborators', controller.getTaskCollaborators);
router.delete('/:taskId/collaborators/:collaboratorId', controller.removeTaskCollaborator);
router.get('/:taskId/subtasks', controller.getSubtasks);
router.get('/:id', controller.getTask);
router.post('/', controller.createTask);
router.patch('/:id', controller.updateTask);
router.patch('/subtask/:id', controller.updateSubtask);
router.delete('/:id', controller.deleteTask);

module.exports = router;
