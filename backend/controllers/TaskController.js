import TaskService from '../services/TaskService.js';
import NotificationService from '../services/NotificationService.js';
import ActivityService from '../services/ActivityService.js';

class TaskController {
  constructor({ taskService = new TaskService(), notificationService = new NotificationService(), activityService = new ActivityService() } = {}) {
    this.taskService = taskService;
    this.notificationService = notificationService;
    this.activityService = activityService;

    this.getTasksIncludingCollaborator = this.getTasksIncludingCollaborator.bind(this);
    this.getUserTasks = this.getUserTasks.bind(this);
    this.getUserTasksByProject = this.getUserTasksByProject.bind(this);
    this.getTask = this.getTask.bind(this);
    this.createTask = this.createTask.bind(this);
    this.updateTask = this.updateTask.bind(this);
    this.getSubtasks = this.getSubtasks.bind(this);
    this.updateSubtask = this.updateSubtask.bind(this);
    this.deleteTask = this.deleteTask.bind(this);
    this.assignTask = this.assignTask.bind(this);
    this.getTaskCollaborators = this.getTaskCollaborators.bind(this);
    this.addCollaborators = this.addCollaborators.bind(this);
    this.removeTaskCollaborator = this.removeTaskCollaborator.bind(this);
    this.handleError = this.handleError.bind(this);
    this.getTasksByProjectMembership = this.getTasksByProjectMembership.bind(this);
    this.getDepartmentUsers = this.getDepartmentUsers.bind(this);
    this.getCompanyTasks = this.getCompanyTasks.bind(this);
    this.getCompanyEmployees = this.getCompanyEmployees.bind(this);



  }
  async getCompanyTasks(req, res) {
    try {
      const { userId } = req.params;

      // Verify user is in HR or MD department
      const isHR = await this.taskService.isHRUser(userId);

      if (!isHR) {
        return res.status(403).json({
          error: 'Access denied. Only HR or MD can view company-wide tasks.'
        });
      }

      const tasks = await this.taskService.getAllCompanyTasks();
      res.json({ tasks });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }
  async getCompanyEmployees(req, res) {
    try {
      const { userId } = req.params;

      // Check if user is HR or MD (allowed to view all employees)
      const isHR = await this.taskService.isHRUser(userId);
      const isMD = await this.taskService.isMDUser(userId);

      if (!isHR && !isMD) {

        return res.status(403).json({ error: 'Access denied. Only HR or MD can view all employees.' });
      }

      const employees = await this.taskService.getAllCompanyEmployees();
      res.json({ employees });
    } catch (error) {

      console.error('Error fetching company employees:', error);
      res.status(error.statusCode || 500).json({ error: error.message || 'Failed to fetch company employees' });
    }
  }
  async getTasksIncludingCollaborator(req, res) {
    try {
      const tasks = await this.taskService.getTasksIncludingCollaborator(req.query.userId);
      const mainTasks = tasks.filter(task => !task.parent_task_id); // ✅ only top-level
      res.json({ task: mainTasks });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getUserTasks(req, res) {
    try {
      const { id } = req.params; // userId from the URL

      const tasks = await this.taskService.getUserTasks(id);
      const mainTasks = tasks.filter(task => !task.parent_task_id);
      res.json({ mainTasks });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getUserTasksByProject(req, res) {
    try {
      const tasks = await this.taskService.getUserTasksByProject({
        owner: req.query.owner,
        createdBy: req.query.createdBy,
        projectId: req.query.projectId,
      });
      const mainTasks = tasks.filter(task => !task.parent_task_id);
      res.json({ task: mainTasks });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }
  async getTasksByProjectMembership(req, res) {
    try {
      const { userId } = req.params;

      // Get all projects the user is part of
      const projectIds = await this.taskService.getProjectsForUser(userId);

      if (!projectIds.length) {
        return res.json({ tasks: [] });
      }

      // Get all tasks from those projects
      const tasks = await this.taskService.getTasksByProjectIds(projectIds);

      // Filter out tasks where the user is already owner/collaborator
      const filteredTasks = await this.taskService.filterProjectTasks(tasks, userId);

      res.json({ tasks: filteredTasks });
    } catch (error) {
      console.error('Error in getTasksByProjectMembership:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
  async getTask(req, res) {
    try {
      const task = await this.taskService.getByIdEnriched(req.params.id);


      if (task.parent_task_id) {
        return res.status(400).json({
          error: 'This item is a subtask. Please use the subtask endpoint instead.'
        });
      }

      res.json({ task });
    } catch (error) {
      this.handleError(res, error, 404);
    }
  }

  async createTask(req, res) {
    try {
      if (!req.body.title) {
        return res.status(400).json({ error: 'Task title is required' });
      }

      if (!req.body.createdBy) {
        return res.status(400).json({ error: 'createdBy is required' });
      }

      const task = await this.taskService.createTask(req.body);
      
      // Log activity - differentiate between task and subtask creation
      try {
        const isSubtask = req.body.parent_task_id !== null && req.body.parent_task_id !== undefined;
        const activityType = isSubtask ? 'subtask_action' : 'task_creation';
        const actionDescription = isSubtask 
          ? `Created subtask "${task.title}"` 
          : `Created task "${task.title}"`;
        
        await this.activityService.logActivity({
          type: activityType,
          description: actionDescription,
          taskId: task.id,
          userId: req.body.createdBy
        });
      } catch (activityError) {
        console.error('Failed to log activity:', activityError);
      }

      // ✅ 2. Log assignment if task has an owner or assignee
      if (task.owner && task.owner !== req.body.createdBy) {
        try {
          // Get assignee’s name
          let assigneeName = 'a user';
          const { data: assigneeData } = await this.taskService.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', task.owner)
            .single();

          if (assigneeData?.fullname) {
            assigneeName = assigneeData.fullname;
          }

          await this.activityService.logActivity({
            type: 'task_assignment',
            description: `Assigned task "${task.title}" to ${assigneeName}`,
            taskId: task.id,
            userId: req.body.createdBy
          });
        } catch (assignmentError) {
          console.error('Failed to log task assignment activity:', assignmentError);
        }
      }

      // ✅ 3. Notify collaborators (unchanged)
      const { collaborators, createdBy } = req.body;

      if (collaborators && Array.isArray(collaborators) && collaborators.length > 0) {
        let creatorName = 'A user';
        try {
          const creator = await this.taskService.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', createdBy)
            .single();
          if (creator.data) creatorName = creator.data.fullname;
        } catch (err) {
          console.warn('Could not fetch creator name:', err);
        }

        const notificationPromises = collaborators.map(async (collaboratorId) => {
          if (String(collaboratorId) === String(createdBy)) return;

          try {
            await this.notificationService.createCollaborationInviteNotification({
              taskTitle: task.title,
              inviterName: creatorName,
              deadline: task.deadline,
              receivedBy: collaboratorId
            });
          } catch (notifError) {
            console.error(`Failed to send notification to ${collaboratorId}:`, notifError);
          }
        });

        await Promise.all(notificationPromises);
      }

      console.log('✅ Task creation complete, sending response');
      res.status(201).json({ task });
    } catch (error) {
      console.error('❌ Error in createTask:', error);
      this.handleError(res, error, 400);
    }
  }
  async updateTask(req, res) {
    try {
      const taskId = req.params.id;
      const updates = req.body;

      // Get updatedBy from query params (sent by frontend to avoid DB schema issues)
      const updatedBy = req.query.updatedBy || updates.updatedBy;

      // Get the task before update
      const oldTask = await this.taskService.getByIdEnriched(taskId);

      // Update the task
      const task = await this.taskService.updateTask(taskId, updates);

      // Check if this is actually a subtask (has parent_task_id)
      const isSubtask = oldTask.parent_task_id !== null && oldTask.parent_task_id !== undefined;

      // Determine the user who made the update
      let userId = updatedBy;
      if (!userId) {
        console.warn(`⚠️ Missing updatedBy in task update for task ${taskId}. Falling back to owner ${oldTask.owner}`);
        userId = oldTask.owner;
      }

      // ✅ Check if status changed (only log for main tasks, not subtasks)
      if (updates.status && updates.status !== oldTask.status && !isSubtask) {
        try {
          await this.activityService.logActivity({
            type: 'status_change',
            description: `Changed status from "${oldTask.status}" to "${updates.status}" for task "${task.title}"`,
            taskId: task.id,
            userId: userId
          });
        } catch (activityError) {
          console.error('Failed to log status change activity:', activityError);
        }
      }

      // Log general task update if other fields changed (only for main tasks, not subtasks)
      const otherChanges = Object.keys(updates).filter(key => key !== 'status' && key !== 'updatedBy');
      if (otherChanges.length > 0 && !isSubtask) {
        try {
          const changes = [];

          if (updates.title && updates.title !== oldTask.title) {
            changes.push(`title to "${updates.title}"`);
          }
          if (updates.description && updates.description !== oldTask.description) {
            changes.push('description');
          }
          if (updates.priority && updates.priority !== oldTask.priority) {
            changes.push(`priority to ${updates.priority}`);
          }
          if (updates.deadline && updates.deadline !== oldTask.deadline) {
            changes.push('deadline');
          }

          if (changes.length > 0) {
            const description = `Updated ${changes.join(', ')} for task "${task.title}"`;
            
            await this.activityService.logActivity({
              type: 'task_update',
              description: description,
              taskId: task.id,
              userId: userId
            });
          }
        } catch (activityError) {
          console.error('Failed to log task update activity:', activityError);
        }
      }

      res.json({ task });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getSubtasks(req, res) {
    try {
      const parentTaskId = req.params.taskId || req.params.id;
      const subtasks = await this.taskService.getSubtasks(parentTaskId);

      // Enrich each subtask with collaborators
      const enrichedSubtasks = await Promise.all(
        subtasks.map(async (subtask) => {
          const collaborators = await this.taskService.getCollaboratorsByTaskId(subtask.id);
          return { ...subtask, collaborators };
        })
      );

      res.json({ subtasks: enrichedSubtasks, count: enrichedSubtasks.length });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }
  // In your createSubtask method (if you have one)
  async createSubtask(req, res) {
    try {
      const subtask = await this.taskService.createSubtask(req.body);

      try {
        await this.activityService.logActivity({
          type: 'subtask_action',
          description: `Created subtask "${subtask.title}"`,
          taskId: subtask.parent_task_id,
          userId: req.body.createdBy
        });
      } catch (activityError) {
        console.error('Failed to log subtask creation activity:', activityError);
      }

      res.status(201).json({ subtask });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async updateSubtask(req, res) {
    try {
      const subtaskId = req.params.id;
      const updates = req.body;

      // Get updatedBy from query params (sent by frontend to avoid DB schema issues)
      const updatedBy = req.query.updatedBy || updates.updatedBy;

      // Get the subtask before update
      const oldSubtask = await this.taskService.getByIdEnriched(subtaskId);

      // Update the subtask
      const subtask = await this.taskService.updateSubtask(subtaskId, updates);
      
      // Determine the user who made the update
      // Priority: 1) updatedBy from query/request, 2) fallback to owner with warning
      let userId = updatedBy;
      
      if (!userId) {
        console.warn(`⚠️ Missing updatedBy in subtask update for subtask ${subtaskId}. Falling back to owner ${oldSubtask.owner}`);
        userId = oldSubtask.owner;
      }
      
      // ✅ Check if status changed
      if (updates.status && updates.status !== oldSubtask.status) {
        try {
          await this.activityService.logActivity({
            type: 'subtask_action',
            description: `Changed subtask "${subtask.title}" status from "${oldSubtask.status}" to "${updates.status}"`,
            taskId: subtaskId,
            userId: userId
          });
        } catch (activityError) {
          console.error('Failed to log subtask status change activity:', activityError);
        }
      }

      // Log general subtask update if other fields changed
      const otherChanges = Object.keys(updates).filter(key => 
        key !== 'status' && key !== 'updatedBy' && key !== 'assignerId'
      );
      
      if (otherChanges.length > 0) {
        try {
          const changes = [];

          if (updates.title && updates.title !== oldSubtask.title) {
            changes.push(`title to "${updates.title}"`);
          }
          if (updates.description && updates.description !== oldSubtask.description) {
            changes.push('description');
          }
          if (updates.priority && updates.priority !== oldSubtask.priority) {
            changes.push(`priority to ${updates.priority}`);
          }
          if (updates.deadline && updates.deadline !== oldSubtask.deadline) {
            changes.push('deadline');
          }
          if (updates.owner && updates.owner !== oldSubtask.owner) {
            changes.push('owner');
          }

          if (changes.length > 0) {
            const description = `Updated ${changes.join(', ')} for subtask "${subtask.title}"`;
            
            await this.activityService.logActivity({
              type: 'subtask_action',
              description: description,
              taskId: subtaskId,
              userId: userId
            });
          }
        } catch (activityError) {
          console.error('Failed to log subtask update activity:', activityError);
        }
      }
      
      res.json({ subtask });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async deleteTask(req, res) {
    try {
      const result = await this.taskService.deleteTask(req.params.id);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async assignTask(req, res) {
    try {
      const { taskId, assigneeId, assignedBy } = req.body;

      // Assign the task
      const task = await this.taskService.assignTask(req.body);
      try {
        // Get assignee's name
        let assigneeName = `User #${assigneeId}`;
        try {
          const assignee = await this.taskService.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', assigneeId)
            .single();

          if (assignee.data) {
            assigneeName = assignee.data.fullname;
          }
        } catch (err) {
          console.warn('Could not fetch assignee name:', err);
        }

        await this.activityService.logActivity({
          type: 'task_assignment',
          description: `Assigned task "${task.title}" to ${assigneeName}`,
          taskId: task.id,
          userId: assignedBy || task.owner
        });
      } catch (activityError) {
        console.error('Failed to log task assignment activity:', activityError);
      }

      res.json({ task });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getTaskCollaborators(req, res) {
    try {
      const collaborators = await this.taskService.getTaskCollaborators(req.params.taskId);
      res.json({ collaborators });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async addCollaborators(req, res) {
    try {
      const { taskId } = req.params;
      const { collaborators, inviterId } = req.body;

      if (!Array.isArray(collaborators) || collaborators.length === 0) {
        return res.status(400).json({
          error: 'Collaborators array is required and must not be empty'
        });
      }

      // Add collaborators to the task
      await this.taskService.addCollaboratorsToTask(taskId, collaborators, false, null);

      // Get task details and inviter info for notifications
      const task = await this.taskService.getByIdEnriched(taskId);

      // Get inviter profile (default to task owner if not provided)
      const inviterIdToUse = inviterId || task.owner;
      let inviterName = 'A user';

      try {
        const inviter = await this.taskService.supabase
          .from('profiles')
          .select('fullname')
          .eq('id', inviterIdToUse)
          .single();

        if (inviter.data) {
          inviterName = inviter.data.fullname;
        }
      } catch (err) {
        console.warn('Could not fetch inviter name:', err);
      }

      // Send notifications to newly invited collaborators
      const notificationPromises = collaborators.map(async (collaboratorId) => {
        try {
          // Don't send notification to the inviter themselves
          if (String(collaboratorId) === String(inviterIdToUse)) {
            return;
          }

          await this.notificationService.createCollaborationInviteNotification({
            taskTitle: task.title,
            inviterName: inviterName,
            deadline: task.deadline,
            receivedBy: collaboratorId,
            isSubtask: !!task.parent_task_id  // Pass whether this is a subtask
          });

          console.log(`✅ Sent invite notification to collaborator ${collaboratorId}`);
        } catch (notifError) {
          console.error(`Failed to send notification to ${collaboratorId}:`, notifError);
          // Don't fail the whole request if notification fails
        }
      });

      await Promise.all(notificationPromises);

      res.json({
        message: 'Collaborators added successfully',
        success: true,
        count: collaborators.length
      });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }
  async getDepartmentUsers(req, res) {
    try {
      const { userId } = req.params;

      // Get the user's department_id
      const { data: userData, error: userError } = await this.taskService.supabase
        .from('profiles')
        .select('department_id')
        .eq('id', userId)
        .single();

      if (userError) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Get all users in the same department (excluding the requesting user)
      const { data: users, error: usersError } = await this.taskService.supabase
        .from('profiles')
        .select('id, fullname, email, role_id')
        .eq('department_id', userData.department_id)
        .neq('id', userId);

      if (usersError) {
        return res.status(500).json({ error: usersError.message });
      }

      res.json({ users: users || [] });
    } catch (error) {
      console.error('Error fetching department users:', error);
      res.status(500).json({ error: 'Failed to fetch department users' });
    }
  }
  async removeTaskCollaborator(req, res) {
    try {
      const { taskId, collaboratorId } = req.params;

      // Remove collaborator from main task
      await this.taskService.removeTaskCollaborator(taskId, collaboratorId);

      // Remove collaborator from subtasks if any
      await this.taskService.removeCollaboratorFromSubtasks(taskId, collaboratorId);

      res.json({
        message: `Removed collaborator ${collaboratorId} from task ${taskId} and its subtasks`,
        success: true
      });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }


  handleError(res, error, defaultStatus = 500) {
    const status = error?.statusCode || error?.status || defaultStatus;
    const payload = { error: error?.message || 'Unexpected error occurred' };

    if (error?.details) {
      payload.details = error.details;
    }

    if (error?.task) {
      payload.task = error.task;
    }

    res.status(status).json(payload);
  }
}

export default TaskController;