import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';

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
  async getAllUserProjects(userId) {
    if (!userId) {
      throw this.createError('userId parameter is required', 400);
    }

    // Fetch owned projects
    const { data: owned, error: ownedError } = await this.supabase
      .from('project')
      .select('*')
      .eq('owner', userId);

    if (ownedError) {
      throw this.createError(ownedError.message, ownedError.status || 500);
    }

    // Fetch collaborator projects
    const { data: collab, error: collabError } = await this.supabase
      .from('project_collaborator')
      .select('project_id, project:project_id ( id, title, description, owner )')
      .eq('collaborator_id', userId);

    if (collabError) {
      throw this.createError(collabError.message, collabError.status || 500);
    }

    const collaboratorProjects = (collab || []).map((entry) => entry.project);

    // Merge and deduplicate
    const allProjects = [...(owned || []), ...collaboratorProjects];
    const uniqueProjects = Array.from(new Map(allProjects.map(p => [p.id, p])).values());

    return uniqueProjects;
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
    console.log('🔍 Fetching collaborators for project:', projectId);
    
    // First, get all project_collaborator records (without status field for now)
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .select('collaborator_id')
      .eq('project_id', projectId);

    if (error) {
      console.error('❌ Error fetching collaborator records:', error);
      throw this.createError(error.message, error.status || 500);
    }

    console.log('📦 Raw collaborator records:', data);

    if (!data || data.length === 0) {
      console.log('ℹ️ No collaborators found');
      return [];
    }

    // Get the collaborator IDs
    const collaboratorIds = data.map(item => item.collaborator_id);
    console.log('👥 Fetching profiles for IDs:', collaboratorIds);

    // Now fetch the profile details
    const { data: profiles, error: profileError } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id')
      .in('id', collaboratorIds);

    if (profileError) {
      console.error('❌ Error fetching profiles:', profileError);
      throw this.createError(profileError.message, profileError.status || 500);
    }

    console.log('📦 Fetched profiles:', profiles);

    // Combine the data (all collaborators are 'active' until status field is added to DB)
    const collaborators = (profiles || []).map((profile) => ({
      id: profile.id,
      fullname: profile.fullname || 'Unknown',
      role_id: profile.role_id || null,
      status: 'active', // Default to active since status column doesn't exist yet
    }));

    console.log('✅ Formatted collaborators:', collaborators);

    return collaborators;
  }

  async getCollaboratorProjects(userId) {
    // Get collaborator projects
    const { data: collabData, error: collabError } = await this.supabase
      .from('project_collaborator')
      .select('project_id, project:project_id ( id, title, description, owner )')
      .eq('collaborator_id', userId)

    if (collabError) {
      throw this.createError(collabError.message, collabError.status || 500)
    }

    // Get owned projects
    const { data: ownedData, error: ownedError } = await this.supabase
      .from('project')
      .select('id, title, description, owner')
      .eq('owner', userId)

    if (ownedError) {
      throw this.createError(ownedError.message, ownedError.status || 500)
    }

    // Merge + remove duplicates
    const combined = [...(ownedData || []), ...(collabData?.map(c => c.project) || [])]
    const unique = combined.filter(
      (p, i, arr) => arr.findIndex(x => x.id === p.id) === i
    )

    return unique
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

  async inviteCollaborator({ project_id, collaborator_id, invited_by }) {
    console.log('📨 Inviting collaborator:', { project_id, collaborator_id, invited_by });
    
    // Check if collaborator already exists
    const { data: existing } = await this.supabase
      .from('project_collaborator')
      .select('*')
      .eq('project_id', project_id)
      .eq('collaborator_id', collaborator_id)
      .single();

    if (existing) {
      throw this.createError('User is already a collaborator on this project', 409);
    }

    // Add collaborator (without status/invited_at fields since they don't exist in DB yet)
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .insert([{ 
        project_id, 
        collaborator_id
      }])
      .select()
      .single();

    if (error) {
      console.error('❌ Error adding collaborator:', error);
      throw this.createError(error.message, error.status || 500);
    }

    console.log('✅ Collaborator added:', data);

    // TODO: Create notification for the invited user
    // This would go to a notifications table
    try {
      const { error: notifError } = await this.supabase
        .from('notifications')
        .insert([{
          user_id: collaborator_id,
          type: 'project_invitation',
          message: `You have been invited to collaborate on a project`,
          project_id: project_id,
          created_at: new Date().toISOString(),
          read: false
        }]);
      
      if (notifError) {
        console.warn('⚠️ Could not create notification (table may not exist):', notifError.message);
      } else {
        console.log('✅ Notification created');
      }
    } catch (notifError) {
      // Log but don't fail if notifications table doesn't exist
      console.warn('⚠️ Could not create notification:', notifError);
    }

    return data;
  }

  async getProjectMembers(projectId) {
    console.log('🔍 Fetching project members for project:', projectId);

    // Get project owner
    const { data: project, error: projectError } = await this.supabase
      .from('project')
      .select('owner')
      .eq('id', projectId)
      .single();

    if (projectError) {
      console.error('❌ Error fetching project:', projectError);
      throw this.createError(projectError.message, projectError.status || 500);
    }

    if (!project) {
      throw this.createError('Project not found', 404);
    }

    // Get collaborators
    const collaborators = await this.getCollaborators(projectId);

    // Get owner profile
    const { data: ownerProfile, error: ownerError } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id')
      .eq('id', project.owner)
      .single();

    if (ownerError) {
      console.error('❌ Error fetching owner profile:', ownerError);
      throw this.createError(ownerError.message, ownerError.status || 500);
    }

    // Combine owner and collaborators
    const members = [
      {
        id: ownerProfile.id,
        fullname: ownerProfile.fullname || 'Unknown',
        role_id: ownerProfile.role_id || null,
        role: 'owner'
      },
      ...collaborators.map(c => ({ ...c, role: 'collaborator' }))
    ];

    console.log('✅ Project members:', members);
    return members;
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

export default ProjectService;
