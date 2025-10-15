import NotificationService from '../services/NotificationService.js';

class NotificationController {
  constructor({ notificationService = new NotificationService() } = {}) {
    this.notificationService = notificationService;

    this.getNotificationByUser = this.getNotificationByUser.bind(this);
    this.updateNotificationStatus = this.updateNotificationStatus.bind(this);
  }

  async getNotificationByUser(req, res) {
    try {
      const { userId } = req.params;
      const notifications = await this.notificationService.getNotificationByUser(userId);
      res.json({ notifications });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async createNotification(req, res) {
  try {
    const { notification, type, received_by } = req.body;
    const data = await this.notificationService.createNotification({ notification, type, received_by });
    res.status(201).json({ notification: data });
  } catch (error) {
    this.handleError(res, error);
  }
}

  async updateNotificationStatus(req, res) {
    try {
      const { id } = req.params;
      const { read_status } = req.body;
      if (typeof read_status !== 'boolean') throw new Error('read_status must be boolean');

      const notification = await this.notificationService.updateNotificationStatus(id, read_status);
      res.status(201).json({ notification });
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

export default NotificationController;
