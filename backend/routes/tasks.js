const express = require('express');
const TaskController = require('../controllers/TaskController');

const router = express.Router();
const controller = new TaskController();

router.get('/userTasksIncludingCollaborator', controller.getTasksIncludingCollaborator);
router.get('/userTask', controller.getUserTasks);
router.get('/userTaskByProject', controller.getUserTasksByProject);
router.post('/assign', controller.assignTask);
router.get('/:id', controller.getTask);
router.post('/', controller.createTask);
router.patch('/:id', controller.updateTask);
router.delete('/:id', controller.deleteTask);

module.exports = router;
