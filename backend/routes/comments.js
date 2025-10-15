import express from 'express';
import CommentController from '../controllers/CommentController.js';

const router = express.Router();
const controller = new CommentController();

router.get('/:taskId', controller.getCommentByTaskId);
router.post('/:taskId', controller.addComment);
export default router;
