import express from 'express';
import ProjectController from '../controllers/ProjectController.js';

const router = express.Router();
const controller = new ProjectController();

// GET routes
router.get('/', controller.listProjects);
router.get('/check-name', controller.checkName);
router.get('/user/:userId', controller.listUserProjects);
router.get('/collaborator/:userId', controller.getCollaboratorProjects);
router.get('/:id', controller.getProject);
router.get('/projects/user/:userId/all', controller.listAllUserProjects);
router.get('/:id/collaborators', controller.getCollaborators);
router.get('/:id/members', controller.getProjectMembers);

// POST routes
router.post('/', controller.createProject);
router.post('/project_collaborators', controller.addCollaborator);
router.post('/:projectId/invite', controller.inviteCollaborator);

// PATCH routes
router.patch('/:id', controller.updateProject);

// DELETE routes
router.delete('/:id', controller.deleteProject);
router.delete('/:projectId/collaborators/:userId', controller.removeCollaborator);

export default router;
