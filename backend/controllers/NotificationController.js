import NotificationService from '../services/NotificationService.js';

class NotificationController {
  constructor({ notificationService = new NotificationService() } = {}) {
    this.notificationService = notificationService;

    this.getNotificationByUser = this.getNotificationByUser.bind(this);
    this.createNotification = this.createNotification.bind(this);
    this.deleteNotification = this.deleteNotification.bind(this);
    this.updateNotificationStatus = this.updateNotificationStatus.bind(this);
    this.createTaskAssignmentNotification = this.createTaskAssignmentNotification.bind(this);
    this.createTaskCollaboratorNotification = this.createTaskCollaboratorNotification.bind(this);
    this.createProjectOwnershipChangeNotifications = this.createProjectOwnershipChangeNotifications.bind(this);
    this.createCollaborationInviteNotification = this.createCollaborationInviteNotification.bind(this);
  }

  async getNotificationByUser(req, res) {
    try {
      const { userId } = req.params;
      const notifications = await this.notificationService.getNotificationByUser(userId);
      res.status(200).json({ notifications });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async createNotification(req, res) {
    try {
      const { notification, type, received_by, task_id = null, project_id = null } = req.body;
      const data = await this.notificationService.createNotification({ notification, type, received_by, task_id, project_id });
      // Maintain backward-compatible response shape: notification as an array
      const payload = Array.isArray(data) ? data : [data];
      res.status(201).json({ notification: payload });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async deleteNotification(req, res) {
    try {
      const { id } = req.params;
      const success = await this.notificationService.deleteNotification(id);
      if (success) {
        res.status(200).json({ success: true });
      } else {
        res.status(404).json({ error: 'Notification not found' });
      }
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async updateNotificationStatus(req, res) {
    try {
      const { id } = req.params;
      const { read_status } = req.body;
      if (typeof read_status !== 'boolean') {
        return res.status(400).json({ error: 'read_status must be boolean' });
      }

      const notification = await this.notificationService.updateNotificationStatus(id, read_status);
      res.status(201).json({ notification });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }


  async createTaskAssignmentNotification(req, res) {
    try {
      const { taskId, assignerId, newOwnerId } = req.body;
      const success = await this.notificationService.createTaskAssignmentNotification(taskId, assignerId, newOwnerId);
      if (success) {
        res.status(201).json({ message: 'Task assignment notification created successfully' });
      } else {
        res.status(400).json({ error: 'Failed to create task assignment notification' });
      }
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async createTaskCollaboratorNotification(req, res) {
    try {
      const { taskId, collaboratorId, action, actionBy } = req.body;
      const success = await this.notificationService.createTaskCollaboratorNotification(taskId, collaboratorId, action, actionBy);
      if (success) {
        res.status(201).json({ message: 'Task collaborator notification created successfully' });
      } else {
        res.status(400).json({ error: 'Failed to create task collaborator notification' });
      }
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async createProjectOwnershipChangeNotifications(req, res) {
    try {
      const { projectId, currentOwnerId, newOwnerId } = req.body;
      const success = await this.notificationService.createProjectOwnershipChangeNotifications({
        projectId,
        currentOwnerId,
        newOwnerId
      });
      if (success) {
        res.status(201).json({ message: 'Project ownership change notifications created' });
      } else {
        res.status(400).json({ error: 'Failed to create notifications' });
      }
    } catch (error) {
      this.handleError(res, error);
    }
  }
  
  async createCollaborationInviteNotification(req, res) {
    try {
      const { taskTitle, inviterName, deadline, receivedBy, isSubtask = false } = req.body;
      const notification = await this.notificationService.createCollaborationInviteNotification({
        taskTitle,
        inviterName,
        deadline,
        receivedBy,
        isSubtask
      });
      if (notification) {
        res.status(201).json({ message: 'Collaboration invite notification created', notification });
      } else {
        res.status(400).json({ error: 'Failed to create notification' });
      }
    } catch (error) {
      this.handleError(res, error);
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

export default NotificationController;
