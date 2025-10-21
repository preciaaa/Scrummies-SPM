import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';

class NotificationService {
  constructor({ supabase = supabaseClient, authService = new AuthService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.authService = authService;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async getNotificationByUser(userId) {
    if (!userId) throw this.createError('userId parameter is required', 400);

    const { data, error } = await this.supabase
      .from('notification')
      .select('*')
      .eq('received_by', userId)
      .order('created_at', { ascending: true });

    if (error) throw this.createError(error.message, error.status || 500);
    return data || [];
  }

  async getExistingOverdueNotification(taskId, userId) {
    if (!taskId || !userId)
      throw this.createError("taskId and userId are required", 400);

    const { data, error } = await this.supabase
      .from("notification")
      .select("id, notification, created_at")
      .eq("type", "overdue_task")
      .eq("task_id", taskId)
      .eq("received_by", userId)
      .maybeSingle();

    if (error) throw this.createError(error.message, error.status || 500);
    return data || null;
  }

  async createNotification({ notification, type, received_by, task_id = null }) {
    const { data, error } = await this.supabase
      .from('notification')
      .insert({ notification, type, received_by, task_id, read_status: false })
      .select();

    if (error) throw this.createError(error.message);
    return data;
  }

  async createOrUpdateOverdueNotification({ task, userId, isSubtask = false, assigneeName = null }) {
    if (!task?.id || !userId)
      throw this.createError("task and userId are required", 400);
    
    // No task deadline
    if (!task.deadline) {
      console.warn(`⚠️ Task ${task.id} ("${task.title}") has no deadline, skipping overdue notification.`);
      return null;
    }

    const now = new Date();
    const deadline = new Date(task.deadline);
    const daysOverdue = Math.floor((now - deadline) / (1000 * 60 * 60 * 24));

    // Build the message
    const overdueMessage = `${isSubtask ? "Subtask" : "Task"} "${task.title}"${assigneeName ? ` assigned to ${assigneeName}` : ""} is ${daysOverdue} day${daysOverdue !== 1 ? "s" : ""} overdue!`;

    // Check for existing record
    const existing = await this.getExistingOverdueNotification(task.id, userId);

    if (existing) {
      // Update the message if changed
      if (existing.notification !== overdueMessage) {
        const { error: updateError } = await this.supabase
          .from("notification")
          .update({ notification: overdueMessage })
          .eq("id", existing.id);

        if (updateError) throw this.createError(updateError.message);
        console.log(`🔁 Updated existing overdue notification for user ${userId} and task ${task.id}`);
      } else {
        console.log(`ℹ️ Overdue notification already up-to-date for user ${userId}, task ${task.id}`);
      }
      return existing;
    }

    // Insert new one
    const { data, error } = await this.supabase
      .from("notification")
      .insert({
        task_id: task.id,
        type: "overdue_task",
        received_by: userId,
        notification: overdueMessage,
        read_status: false,
      })
      .select();

    if (error) throw this.createError(error.message);

    console.log(`✅ Created new overdue notification for user ${userId} and task ${task.id}`);
    return data?.[0] || null;
  }

  async updateNotificationStatus(id, readStatus) {
    if (!id) throw this.createError('Notification ID is required', 400);
    if (typeof readStatus !== 'boolean') throw this.createError('readStatus must be boolean', 400);

    const { data, error } = await this.supabase
      .from('notification')
      .update({ read_status: readStatus })
      .eq('id', id)
      .select(); 

    if (error) throw this.createError(error.message, error.status || 500);
    return data[0];
  }

  async deleteNotification(id) {
    if (!id) throw this.createError('Notification ID is required', 400);

    const { error } = await this.supabase
      .from('notification')
      .delete()
      .eq('id', id);

    if (error) throw this.createError(error.message, error.status || 500);

    return true;
  }

  async createTaskAssignmentNotification(taskId, assignerId, newOwnerId) {
    try {
      // Get task details
      const { data: task, error: taskError } = await this.supabase
        .from('task')
        .select('title, deadline')
        .eq('id', taskId)
        .single();

      if (taskError) {
        console.error('Error fetching task for notification:', taskError);
        return;
      }

      // Get assigner's name
      const { data: assignerProfile, error: assignerError } = await this.supabase
        .from('profiles')
        .select('fullname')
        .eq('id', assignerId)
        .single();

      if (assignerError) {
        console.error('Error fetching assigner profile:', assignerError);
        return;
      }

      const dueDateStr = task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No due date';
      const notificationMessage = `Task '${task.title}' has been assigned to you by ${assignerProfile.fullname}. Due date: ${dueDateStr}`;

      await this.createNotification({
        notification: notificationMessage,
        type: 'task_assignment',
        received_by: newOwnerId
      });

      return true;
    } catch (error) {
      console.error('Error creating task assignment notification:', error);
      return false;
    }
  }

  async createTaskCollaboratorNotification(taskId, collaboratorId, action, actionBy) {
    try {
      // Get task details
      const { data: task, error: taskError } = await this.supabase
        .from('task')
        .select('title')
        .eq('id', taskId)
        .single();

      if (taskError) {
        console.error('Error fetching task for collaborator notification:', taskError);
        return;
      }

      // Get action performer's name
      const { data: actionByProfile, error: profileError } = await this.supabase
        .from('profiles')
        .select('fullname')
        .eq('id', actionBy)
        .single();

      if (profileError) {
        console.error('Error fetching profile for notification:', profileError);
        return;
      }

      const actionMessage = action === 'add' ? 'added you as a collaborator to' : 'removed you as a collaborator from';
      const notificationMessage = `${actionByProfile.fullname} has ${actionMessage} task "${task.title}"`;

      await this.createNotification({
        notification: notificationMessage,
        type: action === 'add' ? 'collaborator_added' : 'collaborator_removed',
        received_by: collaboratorId
      });

      return true;
    } catch (error) {
      console.error('Error creating collaborator notification:', error);
      return false;
    }
  }

  // Create notification for task collaboration invite
  async createCollaborationInviteNotification({ taskTitle, inviterName, deadline, receivedBy, isSubtask = false }) {
    if (!taskTitle || !inviterName || !receivedBy) {
      throw this.createError('taskTitle, inviterName, and receivedBy are required', 400);
    }

    // Format deadline for display
    let deadlineText = 'No deadline';
    if (deadline) {
      const deadlineDate = new Date(deadline);
      deadlineText = deadlineDate.toLocaleDateString('en-US', { 
        month: '2-digit', 
        day: '2-digit', 
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    // Create notification message matching the acceptance criteria
    // Differentiate between task and subtask
    const entityType = isSubtask ? 'subtask' : 'task';
    const notificationType = isSubtask ? 'subtask notification' : 'task notification';
    
    // Debug logging
    console.log('🔍 Notification details:', { isSubtask, entityType, notificationType, taskTitle });
    
    const notification = `${inviterName} invited you to collaborate on ${entityType} "${taskTitle}". Due: ${deadlineText}`;

    const { data, error } = await this.supabase
      .from('notification')
      .insert({ 
        notification, 
        type: notificationType,
        received_by: receivedBy, 
        read_status: false 
      })
      .select();

    if (error) throw this.createError(error.message);
    return data?.[0] || null;
  }

  // Notify all project members about ownership change
  async createProjectOwnershipChangeNotifications({ projectId, currentOwnerId, newOwnerId }) {
    if (!projectId || !currentOwnerId || !newOwnerId) return false;

    try {
      // Get project title
      const { data: project, error: projectError } = await this.supabase
        .from('project')
        .select('title')
        .eq('id', projectId)
        .single();
      if (projectError) {
        console.warn('⚠️ Failed to fetch project for notifications:', projectError);
      }

      // Get new owner name
      let newOwnerName = null;
      try {
        const { data: newOwnerProfile } = await this.supabase
          .from('profiles')
          .select('fullname')
          .eq('id', newOwnerId)
          .maybeSingle();
        newOwnerName = newOwnerProfile?.fullname || null;
      } catch (_) {}

      // Get all project collaborators
      const { data: collabList, error: collabError } = await this.supabase
        .from('project_collaborator')
        .select('collaborator_id')
        .eq('project_id', projectId);
      if (collabError) {
        console.warn('⚠️ Failed to fetch collaborators for notifications:', collabError);
      }

      const recipients = new Set();
      (collabList || []).forEach(c => c?.collaborator_id && recipients.add(c.collaborator_id));
      // Include both owners (new and previous)
      recipients.add(newOwnerId);
      recipients.add(currentOwnerId);

      const message = `Project ownership for "${project?.title || 'a project'}" has been transferred to ${newOwnerName || 'a new owner'}.`;

      // Insert into 'notification' table so frontend can fetch
      const rows = Array.from(recipients).map(userId => ({
        notification: message,
        type: 'project_ownership_changed',
        received_by: userId,
        read_status: false
      }));

      if (rows.length === 0) return true;

      const { error: insertError } = await this.supabase
        .from('notification')
        .insert(rows);
      if (insertError) {
        console.warn('⚠️ Failed to insert ownership change notifications:', insertError);
        return false;
      }
      return true;
    } catch (e) {
      console.warn('⚠️ Unexpected error while creating ownership change notifications:', e);
      return false;
    }
  }

  // Create notification for task collaboration invite
  async createCollaborationInviteNotification({ taskTitle, inviterName, deadline, receivedBy, isSubtask = false }) {
    if (!taskTitle || !inviterName || !receivedBy) {
      throw this.createError('taskTitle, inviterName, and receivedBy are required', 400);
    }

    // Format deadline for display
    let deadlineText = 'No deadline';
    if (deadline) {
      const deadlineDate = new Date(deadline);
      deadlineText = deadlineDate.toLocaleDateString('en-US', { 
        month: '2-digit', 
        day: '2-digit', 
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    // Create notification message matching the acceptance criteria
    // Differentiate between task and subtask
    const entityType = isSubtask ? 'subtask' : 'task';
    const notificationType = isSubtask ? 'subtask notification' : 'task notification';
    
    // Debug logging
    console.log('🔍 Notification details:', { isSubtask, entityType, notificationType, taskTitle });
    
    const notification = `${inviterName} invited you to collaborate on ${entityType} "${taskTitle}". Due: ${deadlineText}`;

    const { data, error } = await this.supabase
      .from('notification')
      .insert({ 
        notification, 
        type: notificationType,
        received_by: receivedBy, 
        read_status: false 
      })
      .select();

    if (error) throw this.createError(error.message);
    return data?.[0] || null;
  }
}

export default NotificationService;
