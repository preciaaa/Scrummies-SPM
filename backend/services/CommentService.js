import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';
import ProfileService from './ProfileService.js';

class CommentService {
  constructor({ supabase = supabaseClient, authService = new AuthService({ supabase }), profileService = new ProfileService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.authService = authService;
    this.profileService = profileService;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async getAll() {
    try {
      console.log('Supabase client:', this.supabase);
      const { data, error } = await this.supabase.from('comment').select('*');
      if (error) {
        console.error('Supabase select error:', error);
        throw this.createError(error.message, error.status || 500);
      }
      console.log('Comments retrieved:', data);
      return data;
    } catch (err) {
      console.error('getAll failed:', err);
      throw err;
    }
  };


  async getCommentByTaskId(taskId) {
    if (!taskId) throw this.createError('taskId parameter is required', 400);
    const numericId = Number(taskId);
    if (isNaN(numericId)) {
      throw this.createError('Invalid taskId format, must be a number', 400);
    }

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
  async updateComment(commentId, content) {
    if (!commentId) throw this.createError('Comment ID is required', 400);
    if (!content || !content.trim()) throw this.createError('Comment cannot be empty', 400);

    const { data, error } = await this.supabase
      .from('comment')
      .update({ content: content.trim() })
      .eq('id', commentId)
      .select(`
        *,
        author:author_id (
          id,
          fullname
        )
      `)
      .single();

    if (error) throw this.createError(error.message, error.status || 500);

    const comment = {
      id: data.id,
      content: data.content,
      created_at: data.created_at,
      author: data.author,
    };

    // Parse mentions from content
    const mentionedUsers = await this.parseMentions(content);

    return {
      ...comment,
      mentionedUsers
    };
  }
  async deleteComment(commentId) {
    if (!commentId) throw this.createError('Comment ID is required', 400);

    const { error } = await this.supabase
      .from('comment')
      .delete()
      .eq('id', commentId);

    if (error) throw this.createError(error.message, error.status || 500);
    return true;
  }

  async addComment(taskId, authorId, content) {
    if (!taskId || !authorId) throw this.createError('Task ID and Author ID are required', 400);
    if (!content || !content.trim()) throw this.createError('Comment cannot be empty', 400);

    const { data: task, error: taskError } = await this.supabase
      .from('task')
      .select('id')
      .eq('id', taskId)
      .single();

    if (taskError || !task) {
      throw this.createError('Task does not exist', 400);
    }
    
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

    const comment = {
      id: data.id,
      content: data.content,
      created_at: data.created_at,
      author: data.author,
    };

    // Parse mentions from content
    const mentionedUsers = await this.parseMentions(content);

    return {
      ...comment,
      mentionedUsers
    };
  }

  async parseMentions(content) {
    // Regex to find @ followed by word characters, dots, or hyphens (for emails/names)
    const mentionRegex = /@([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}|[a-zA-Z0-9._-]+)/g;
    const mentions = [];
    let match;

    while ((match = mentionRegex.exec(content)) !== null) {
      mentions.push(match[1]); // Capture group 1 is the username/email
    }

    // Remove duplicates
    const uniqueMentions = [...new Set(mentions)];

    // Resolve mentions to user IDs
    const resolvedUsers = [];
    for (const mention of uniqueMentions) {
      try {
        // For single character mentions, try to find exact matches
        if (mention.length === 1) {
          // Get all profiles and filter by name starting with the character
          const allProfiles = await this.profileService.getAll();
          const matchingProfiles = allProfiles.filter(p =>
            p.fullname.toLowerCase().startsWith(mention.toLowerCase())
          );
          if (matchingProfiles.length > 0) {
            resolvedUsers.push(matchingProfiles[0]);
            continue;
          }
        }

        // Try to find by email first (exact match)
        const { data: { users: usersByEmail }, error: emailSearchError } = await this.supabase.auth.admin.listUsers();
        if (!emailSearchError && usersByEmail) {
          const exactEmailMatch = usersByEmail.find(user =>
            user.email && user.email.toLowerCase() === mention.toLowerCase()
          );
          if (exactEmailMatch) {
            const { data: profile } = await this.supabase
              .from('profiles')
              .select('id, fullname, role_id, department_id')
              .eq('id', exactEmailMatch.id)
              .single();
            if (profile) {
              resolvedUsers.push(profile);
              continue;
            }
          }
        }

        // Try searchProfiles for names (minimum 2 chars)
        if (mention.length >= 2) {
          let profiles = await this.profileService.searchProfiles(mention, null);
          if (profiles.length > 0) {
            resolvedUsers.push(profiles[0]);
          }
        }
      } catch (error) {
        console.warn(`Could not resolve mention: @${mention}`, error.message);
      }
    }

    return resolvedUsers;
  }
}

export default CommentService;
