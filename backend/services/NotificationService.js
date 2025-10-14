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

  async updateNotificationStatus(id, status) {
    if (!id) throw this.createError('Notification ID is required', 400);
    if (typeof status !== 'string') throw this.createError('Status must be a string', 400);

    const { data, error } = await this.supabase
      .from('notification')
      .update({ status })
      .eq('id', id)
      .select(); 

    if (error) throw this.createError(error.message, error.status || 500);

    return data?.[0] || null;
  }
}

export default NotificationService;
