import CommentService from '../services/CommentService.js';

class CommentController {
  constructor({ commentService = new CommentService() } = {}) {
    this.commentService = commentService;

    this.getCommentByTaskId = this.getCommentByTaskId.bind(this);
    this.addComment = this.addComment.bind(this);
  }

  async getCommentByTaskId(req, res) {
    try {
      const { taskId } = req.params;
      const comments = await this.commentService.getCommentByTaskId(taskId);
      res.json({ comments });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async addComment(req, res) {
    try {
      const { content, author_id } = req.body;
      const { taskId } = req.params;

      const comment = await this.commentService.addComment(taskId, author_id, content);
      res.status(201).json({ comment });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  handleError(res, error, defaultStatus = 500) {
    const status = error?.statusCode || error?.status || defaultStatus;
    const payload = { error: error?.message || 'Unexpected error occurred' };
    if (error?.details) payload.details = error.details;
    if (error?.task) payload.task = error.task;
    res.status(status).json(payload);
  }
}

export default CommentController;
