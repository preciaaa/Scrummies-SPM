import express from 'express';
import NotificationController from '../controllers/NotificationController.js';

const router = express.Router();
const controller = new NotificationController();

router.get('/:userId', controller.getNotificationByUser.bind(controller));
router.post('/', controller.createNotification.bind(controller));
router.patch('/updateStatus/:id', controller.updateNotificationStatus.bind(controller));

export default router;
