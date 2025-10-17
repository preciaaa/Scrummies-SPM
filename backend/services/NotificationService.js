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

  async createNotification({ notification, type, received_by }) {
  const { data, error } = await this.supabase
    .from('notification')
    .insert({ notification, type, received_by, read_status: false })
    .select();

  if (error) throw this.createError(error.message);
  return data;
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

    return data?.[0] || null;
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
