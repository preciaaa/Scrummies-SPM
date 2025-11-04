// /services/ActivityService.js

import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';

class ActivityService {
  constructor({ supabase = supabaseClient, authService = new AuthService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.authService = authService;
    this.tableName = 'activity';
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }
  
  async logActivity({ type, description, taskId, userId }) {
    try {
      if (!type || !description || !taskId || !userId) {
        // Ensure inputs are correctly cast if necessary, though Supabase handles simple types well
        const missing = [];
        if (!type) missing.push('type');
        if (!description) missing.push('description');
        if (!taskId) missing.push('taskId');
        if (!userId) missing.push('userId');
        throw this.createError(`Missing required fields for logging activity: ${missing.join(', ')}`, 400);
      }

      const { data, error } = await this.supabase
        .from(this.tableName)
        .insert({
          type,
          description,
          task_id: taskId,
          user_id: userId,
          timestamp: new Date().toISOString() // Set current timestamp
        })
        .select('*')
        .single();

      if (error) {
        console.error('Supabase insert error in logActivity:', error);
        throw this.createError(error.message, error.status || 500);
      }
      
      console.log(`Activity logged: [${type}] for Task #${taskId}`);
      return data;

    } catch (err) {
      console.error('logActivity failed:', err);
      // Log the error but return non-blocking result for main transactions
      return { success: false, message: `Failed to log activity: ${err.message}` }; 
    }
  }
  
  async getActivities(filters = {}) {
    try {
      let query = this.supabase
        .from(this.tableName)
        // Select the activity data and join to get the task title and user fullname
        .select(`
          id, 
          timestamp, 
          type, 
          description, 
          task_id, 
          user_id,
          task:task_id ( title ),
          user:user_id ( fullname ) 
        `)
        .order('timestamp', { ascending: false }); // Default: Newest first

      // Apply Filters
      if (filters.type) {
        query = query.eq('type', filters.type);
      }
      
      // Filter by Task ID (must convert to integer if passed as string from URL/frontend)
      if (filters.taskId && !isNaN(parseInt(filters.taskId))) {
        query = query.eq('task_id', parseInt(filters.taskId));
      }
      
      // Filter by User ID (must convert to integer)
      if (filters.userId && !isNaN(parseInt(filters.userId))) {
        query = query.eq('user_id', parseInt(filters.userId));
      }

      if (filters.startDate) {
        query = query.gte('timestamp', filters.startDate);
      }
      if (filters.endDate) {
        query = query.lte('timestamp', filters.endDate);
      }

      const { data, error } = await query;
      
      if (error) {
        console.error('Supabase select error in getActivities:', error);
        throw this.createError(error.message, error.status || 500);
      }

      // Reformat data for cleaner frontend use
      const formattedData = data.map(activity => ({
        id: activity.id,
        timestamp: activity.timestamp,
        type: activity.type,
        // The description should be ready to display
        description: activity.description, 
        taskId: activity.task_id,
        userId: activity.user_id,
        taskTitle: activity.task?.title || 'Unknown Task',
        userName: activity.user?.fullname || 'System/Unknown User',
        // Note: No metadata field in the new table, so we don't include it.
      }));

      return formattedData;

    } catch (err) {
      console.error('getActivities failed:', err);
      throw err;
    }
  }
}

export default ActivityService;