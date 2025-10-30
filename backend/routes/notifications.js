import express from 'express';
import NotificationController from '../controllers/NotificationController.js';

const router = express.Router();
const controller = new NotificationController();

// GET routes
router.get('/:userId', controller.getNotificationByUser.bind(controller));
router.get('/user/:userId', controller.getNotificationByUser.bind(controller));

// POST routes
router.post('/', controller.createNotification.bind(controller));
router.post('/task-assignment', controller.createTaskAssignmentNotification.bind(controller));
router.post('/task-collaborator', controller.createTaskCollaboratorNotification.bind(controller));
router.post('/project-ownership-change', controller.createProjectOwnershipChangeNotifications.bind(controller));
router.post('/collaboration-invite', controller.createCollaborationInviteNotification.bind(controller));

// UPDATE routes - support both PUT and PATCH
router.put('/:id', controller.updateNotificationStatus.bind(controller));
router.patch('/:id', controller.updateNotificationStatus.bind(controller));
router.patch('/updateStatus/:id', controller.updateNotificationStatus.bind(controller));

// DELETE routes
router.delete('/:id', controller.deleteNotification.bind(controller));

export default router;
