import express from 'express';
import ActivityController from '../controllers/ActivityController.js';

const router = express.Router();
const controller = new ActivityController();

// Authentication routes
router.get('/', controller.getActivities);
router.post('/log', controller.logActivity);

export default router;