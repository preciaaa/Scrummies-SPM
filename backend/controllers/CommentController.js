import CommentService from '../services/CommentService.js';
import NotificationService from '../services/NotificationService.js';

class CommentController {
  constructor({ commentService = new CommentService(), notificationService = new NotificationService() } = {}) {
    this.commentService = commentService;
    this.notificationService = notificationService;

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

  async createMentionNotifications(taskId, authorId, comment) {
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
