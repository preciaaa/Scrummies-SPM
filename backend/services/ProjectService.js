const { supabaseClient } = require('../lib/supabaseClient');
const AuthService = require('./AuthService');

class ProjectService {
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
    const { data, error } = await this.supabase.from('project').select('*');

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }

  async getUserProjects(userId) {
    if (!userId) {
      throw this.createError('userId parameter is required', 400);
    }

    const { data, error } = await this.supabase.from('project').select('*');

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    const projects = data || [];
    const hasOwnerColumn = projects.some((project) => Object.prototype.hasOwnProperty.call(project, 'owner'));
    const hasTeamMembersColumn = projects.some((project) => Array.isArray(project.teamMembers));

    if (!hasOwnerColumn && !hasTeamMembersColumn) {
      return projects;
    }

    return projects.filter(
      (project) =>
        (hasOwnerColumn && project.owner === userId) ||
        (hasTeamMembersColumn && Array.isArray(project.teamMembers) && project.teamMembers.includes(userId)),
    );
  }

  async checkNameExists(title) {
    const trimmed = (title || '').trim();

    if (!trimmed) {
      throw this.createError('Project name is required', 400);
    }

    const { data, error } = await this.supabase
      .from('project')
      .select('id')
      .ilike('title', trimmed)
      .limit(1);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return Boolean(data && data.length > 0);
  }

  async create({ title, description, owner } = {}, token = null) {
    console.log('Creating project with owner:', token);
    // Validate authentication if token provided
    if (token) {
      const { user } = await this.authService.getUser(token.id);
      if (!user) {
        throw this.createError('Unauthorized', 401);
      }
    }

    const trimmedTitle = (title || '').trim();
    const trimmedDescription = description === undefined || description === null
      ? null
      : String(description).trim();

    if (!trimmedTitle) {
      throw this.createError('Project title is required', 400);
    }

    const exists = await this.checkNameExists(trimmedTitle);
    if (exists) {
      throw this.createError('A project with this name already exists', 409);
    }

    const payload = {
      title: trimmedTitle,
      description: trimmedDescription || null,
      owner: owner,
    };

    // Use service role to insert (should bypass RLS)
    const { data, error } = await this.supabase
      .from('project')
      .insert([payload])
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return data;
  }

  async getById(id) {
    const { data, error } = await this.supabase
      .from('project')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      const status = error.status === 406 ? 404 : error.status || 404;
      throw this.createError(error.message, status);
    }

    return data;
  }

  async update(id, input = {}) {
    const payload = {};

    if (Object.prototype.hasOwnProperty.call(input, 'title')) {
      const trimmed = (input.title || '').trim();
      payload.title = trimmed || null;
    }

    if (Object.prototype.hasOwnProperty.call(input, 'description')) {
      const trimmed = (input.description || '').trim();
      payload.description = trimmed || null;
    }

    if (!Object.keys(payload).length) {
      return this.getById(id);
    }

    const { data, error } = await this.supabase
      .from('project')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return data;
  }

  async delete(id) {
    const { error } = await this.supabase.from('project').delete().eq('id', id);

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return { message: 'Project deleted' };
  }

  async getCollaborators(projectId) {
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .select('project_id, collaborator_id, profiles!collaborator_id ( id, fullname, role_id )')
      .eq('project_id', projectId);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return (data || []).map((item) => ({
      id: item.collaborator_id,
      fullname: item.profiles?.fullname || 'Unknown',
      role_id: item.profiles?.role_id || null,
    }));
  }

  async getCollaboratorProjects(userId) {
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .select('project_id, project:project_id ( id, title, description )')
      .eq('collaborator_id', userId);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return (data || []).map((entry) => entry.project);
  }

  async addCollaborator({ project_id, collaborator_id }) {
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .insert([{ project_id, collaborator_id }])
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }

  async removeCollaborator(projectId, userId) {
    // Delete the collaborator from project_collaborators
    const { error: deleteError } = await this.supabase
      .from('project_collaborator')
      .delete()
      .eq('project_id', projectId)
      .eq('collaborator_id', userId);

    if (deleteError) {
      throw this.createError(deleteError.message, deleteError.status || 500);
    }

    // Remove task assignments for this user in this project
    // First get all tasks in this project
    const { data: tasks, error: tasksError } = await this.supabase
      .from('task')
      .select('id')
      .eq('project_id', projectId);

    if (tasksError) {
      // Log but don't fail - collaborator is already removed
      console.error('Error fetching tasks for cleanup:', tasksError);
    } else if (tasks && tasks.length > 0) {
      const taskIds = tasks.map(t => t.id);
      
      const { error: assignmentError } = await this.supabase
        .from('task_assignment')
        .delete()
        .eq('user_id', userId)
        .in('task_id', taskIds);

      if (assignmentError) {
        // Log but don't fail - collaborator is already removed
        console.error('Error removing task assignments:', assignmentError);
      }
    }

    return { 
      success: true, 
      message: 'Collaborator removed successfully' 
    };
  }
}

module.exports = ProjectService;
