// /controllers/ActivityController.js

import ProjectController from '../controllers/ProjectController.js';
import ProjectService from '../services/ProjectService.js';
import ActivityService from '../services/ActivityService.js';

class ActivityController {
  constructor({ ActivityService: service = new ActivityService() } = {}) {
    this.ActivityService = service;
    this.logActivity = this.logActivity.bind(this);
    this.getActivities = this.getActivities.bind(this);
  }

  handleError(res, error, defaultStatus = 500) {
    const status = error.statusCode || defaultStatus;
    console.error(`Error in ActivityController: Status ${status}`, error.message);
    res.status(status).json({
      success: false,
      error: error.message,
    });
  }

  async logActivity(req, res) {
    try {
      const { type, description, taskId, userId } = req.body;

      // ✅ Updated validation - taskId is optional for project activities
      if (!type || !description || !userId) {
        return this.handleError(
          res,
          new Error('Missing required fields: type, description, and userId.'),
          400
        );
      }

      // Call the service method
      const newLog = await this.ActivityService.logActivity({
        type,
        description,
        taskId: taskId ? parseInt(taskId) : null, // ✅ Allow null for projects
        userId: parseInt(userId)
      });

      if (newLog.success === false) {
        return this.handleError(
          res,
          new Error(newLog.message || 'Activity log insertion failed.'),
          500
        );
      }

      return res.status(201).json({
        success: true,
        message: 'Activity successfully logged.',
        activity: newLog
      });

    } catch (error) {
      this.handleError(res, error, 500);
    }
  }

  async getActivities(req, res) {
    try {
      // 1. Extract and sanitize filters from the request query
      const filters = {
        type: req.query.type,
        taskId: req.query.taskId,
        userId: req.query.userId,
        startDate: req.query.startDate,
        endDate: req.query.endDate
        // Note: The frontend sends the filter names defined in the ViewActivity.vue script
      };

      // 2. Await the service call
      const activities = await this.ActivityService.getActivities(filters);

      // 3. Send the successful JSON response
      return res.json({
        success: true,
        activities: activities,
        count: activities.length
      });

    } catch (error) {
      this.handleError(res, error, 500);
    }
  }
}

export default ActivityController;