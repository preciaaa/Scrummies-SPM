import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';

class CommentService {
  constructor({ supabase = supabaseClient, authService = new AuthService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.authService = authService;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async getAll() {
    const { data, error } = await this.supabase.from('comment').select('*');
    if (error) throw this.createError(error.message, error.status || 500);
    return data;
  }

  async getCommentByTaskId(taskId) {
    if (!taskId) throw this.createError('taskId parameter is required', 400);

    const { data, error } = await this.supabase
      .from('comment')
      .select(`
        *,
        author:author_id (
          id,
          fullname
        )
      `)
      .eq('task_id', taskId)
      .order('created_at', { ascending: true });

    if (error) throw this.createError(error.message, error.status || 500);
    return data || [];
  }

  async addComment(taskId, authorId, content) {
    if (!taskId || !authorId) throw this.createError('Task ID and Author ID are required', 400);
    if (!content || !content.trim()) throw this.createError('Comment cannot be empty', 400);

    const { data, error } = await this.supabase
      .from('comment')
      .insert([{ task_id: taskId, author_id: authorId, content: content.trim() }])
      .select(`
        *,
        author:author_id (
          id,
          fullname
        )
      `)
      .single();

    if (error) throw this.createError(error.message, error.status || 500);

    return {
      id: data.id,
      content: data.content,
      created_at: data.created_at,
      author: data.author,
    };
  }
}

export default CommentService;
