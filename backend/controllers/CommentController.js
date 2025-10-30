import CommentService from '../services/CommentService.js';
import NotificationService from '../services/NotificationService.js';

class CommentController {
  constructor({ commentService = new CommentService(), notificationService = new NotificationService() } = {}) {
    this.commentService = commentService;
    this.notificationService = notificationService;
    
    this.getAllComments = this.getAllComments.bind(this);
    this.getCommentByTaskId = this.getCommentByTaskId.bind(this);
    this.addComment = this.addComment.bind(this);
    this.updateComment = this.updateComment.bind(this);
    this.deleteComment = this.deleteComment.bind(this);
  }

  async getAllComments(req, res) {
    try {

      const comments = await this.commentService.getAll();
      res.json(comments);
    } catch (error) {
      res.status(error.statusCode || 500).json({ message: error.message });
    }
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

      // Create notification for task owner and collaborators
      await this.createCommentNotification(taskId, author_id, comment);

      // Create mention notifications
      if (comment.mentionedUsers && comment.mentionedUsers.length > 0) {
        await this.createMentionNotifications(taskId, author_id, comment);
      }

      res.status(201).json({ comment });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async updateComment(req, res) {
    try {
      const { commentId } = req.params;
      const { content, userId } = req.body;

      if (!commentId || !userId || !content) {
        throw this.commentService.createError('Comment ID, User ID, and content are required', 400);
      }

      // Fetch the comment to verify ownership
      const { data: existingComment, error: commentError } = await this.commentService.supabase
        .from('comment')
        .select('id, author_id, task_id')
        .eq('id', commentId)
        .single();

      if (commentError || !existingComment) {
        throw this.commentService.createError('Comment not found', 404);
      }

      // Only author can edit
      if (existingComment.author_id !== userId) {
        throw this.commentService.createError('You are not authorized to edit this comment', 403);
      }

      const updatedComment = await this.commentService.updateComment(commentId, content);

      // Create mention notifications for new mentions
      if (updatedComment.mentionedUsers && updatedComment.mentionedUsers.length > 0) {
        await this.createMentionNotifications(existingComment.task_id, userId, updatedComment, true);
      }

      res.status(200).json({ comment: updatedComment });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async deleteComment(req, res) {
    try {
      const { commentId } = req.params;
      const { userId } = req.body;

      if (!commentId || !userId) {
        throw this.commentService.createError('Comment ID and User ID are required', 400);
      }

      // Fetch the comment
      const { data: comment, error: commentError } = await this.commentService.supabase
        .from('comment')
        .select('id, author_id')
        .eq('id', commentId)
        .single();

      if (commentError || !comment) {
        throw this.commentService.createError('Comment not found', 404);
      }

      // Only author can delete
      if (comment.author_id !== userId) {
        throw this.commentService.createError('You are not authorized to delete this comment', 403);
      }

      await this.commentService.deleteComment(commentId);

      res.status(200).json({ message: 'Comment deleted successfully' });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async createCommentNotification(taskId, authorId, comment) {
    try {
      // Get task details to find owner and collaborators
      const { data: task, error: taskError } = await this.commentService.supabase
        .from('task')
        .select('owner, title')
        .eq('id', taskId)
        .single();

      if (taskError) {
        console.error('Error fetching task for notification:', taskError);
        return;
      }

      // Get collaborators
      const { data: collaborators, error: collabError } = await this.commentService.supabase
        .from('task_collaborator')
        .select('collaborator_id')
        .eq('task_id', taskId);

      if (collabError) {
        console.error('Error fetching collaborators for notification:', collabError);
        return;
      }

      // Get author name
      const { data: author, error: authorError } = await this.commentService.supabase
        .from('profiles')
        .select('fullname')
        .eq('id', authorId)
        .single();

      if (authorError) {
        console.error('Error fetching author for notification:', authorError);
        return;
      }

      const authorName = author?.fullname || 'Someone';
      const notificationMessage = `${authorName} commented on task "${task.title}": "${comment.content.substring(0, 50)}${comment.content.length > 50 ? '...' : ''}"`;

      // Notify task owner (if not the author)
      if (task.owner !== authorId) {
        await this.notificationService.createNotification({
          notification: notificationMessage,
          type: 'comment',
          received_by: task.owner
        });
      }

      // Notify collaborators (excluding the author)
      const collaboratorIds = (collaborators || []).map(c => c.collaborator_id).filter(id => id !== authorId);
      for (const collabId of collaboratorIds) {
        await this.notificationService.createNotification({
          notification: notificationMessage,
          type: 'comment',
          received_by: collabId
        });
      }
    } catch (error) {
      console.error('Error creating comment notification:', error);
    }
  }

  async createMentionNotifications(taskId, authorId, comment, isEdit = false) {
    try {
      // Get task details
      const { data: task, error: taskError } = await this.commentService.supabase
        .from('task')
        .select('title')
        .eq('id', taskId)
        .single();

      if (taskError) {
        console.error('Error fetching task for mention notification:', taskError);
        return;
      }

      // Get author name
      const { data: author, error: authorError } = await this.commentService.supabase
        .from('profiles')
        .select('fullname')
        .eq('id', authorId)
        .single();

      if (authorError) {
        console.error('Error fetching author for mention notification:', authorError);
        return;
      }

      const authorName = author?.fullname || 'Someone';

      // Create mention notifications
      for (const mentionedUser of comment.mentionedUsers) {
        // Don't notify if mentioning themselves
        if (mentionedUser.id === authorId) continue;

        const notificationMessage = `${authorName} mentioned you in task "${task.title}": "${comment.content.substring(0, 50)}${comment.content.length > 50 ? '...' : ''}"`;

        await this.notificationService.createNotification({
          notification: notificationMessage,
          type: 'mention',
          received_by: mentionedUser.id
        });
      }
    } catch (error) {
      console.error('Error creating mention notifications:', error);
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