import express from 'express';
import ProfileController from '../controllers/ProfileController.js';

const router = express.Router();
const controller = new ProfileController();

// Authentication routes
router.post('/auth', controller.authenticate);
router.post('/signup', controller.signUp);
router.get('/auth/currentUser', controller.getCurrentUser);

// Reference data routes
router.get('/roles', controller.listRoles);
router.get('/departments', controller.listDepartments);

// Department-specific routes
router.get('/department/:departmentId', controller.getDepartmentMembers);

// Project collaborator routes
router.post('/project_collaborator', controller.addProjectCollaborator);

// Profile CRUD routes
router.get('/search', controller.searchProfiles);
router.get('/', controller.listProfiles);
router.get('/:id', controller.getProfile);
router.post('/', controller.createProfile);
router.put('/:id', controller.updateProfile);
router.delete('/:id', controller.deleteProfile);

export default router;