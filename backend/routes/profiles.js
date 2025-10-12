import express from 'express';
import ProfileController from '../controllers/ProfileController.js';

const router = express.Router();
const controller = new ProfileController();

router.post('/auth', controller.authenticate);
router.post('/signup', controller.signUp);
router.get('/roles', controller.listRoles);
router.get('/departments', controller.listDepartments);
router.get('/auth/currentUser', controller.getCurrentUser);
router.get('/department/:departmentId', controller.getDepartmentMembers);
router.post('/project_collaborator', controller.addProjectCollaborator);
router.get('/search', controller.searchProfiles);
router.get('/', controller.listProfiles);
router.get('/:id', controller.getProfile);
router.post('/', controller.createProfile);
router.put('/:id', controller.updateProfile);
router.delete('/:id', controller.deleteProfile);

export default router;
