const express = require('express');
const ProjectController = require('../controllers/ProjectController');

const router = express.Router();
const controller = new ProjectController();

router.get('/', controller.listProjects);
router.get('/check-name', controller.checkName);
router.get('/user/:userId', controller.listUserProjects);
router.get('/collaborator/:userId', controller.getCollaboratorProjects);
router.post('/project_collaborators', controller.addCollaborator);
router.get('/:id/collaborators', controller.getCollaborators);
router.get('/:id', controller.getProject);
router.post('/', controller.createProject);
router.patch('/:id', controller.updateProject);
router.delete('/:id', controller.deleteProject);

module.exports = router;
