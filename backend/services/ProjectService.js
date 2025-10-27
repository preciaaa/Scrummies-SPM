import { supabaseClient } from '../lib/supabaseClient.js';
import NotificationService from './NotificationService.js';
class ProjectService {
  constructor({ supabase = supabaseClient, notificationService = new NotificationService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.notificationService = notificationService;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async getAll() {
    const { data, error } = await this.supabase.from('project').select('*');
    if (error) throw this.createError(error.message, error.status || 500);
    return data;
  }

  async getUserProjects(userId) {
    try {
      if (!userId) throw this.createError('userId parameter is required', 400);

      // Fetch projects owned by the user
      const { data: ownedProjects, error: ownedError } = await this.supabase
        .from('project')
        .select('id, title, description, owner')
        .eq('owner', userId);

      if (ownedError) {
        throw this.createError(ownedError.message, 400);
      }

      // Fetch projects where the user is a collaborator
      const { data: collaboratorRecords, error: collabError } = await this.supabase
        .from('project_collaborator')
        .select('project:project_id (id, title, description, owner)')
        .eq('collaborator_id', userId);

      if (collabError) {
        throw this.createError(collabError.message, 400);
      }

      const collaboratorProjects = collaboratorRecords.map(r => r.project).filter(Boolean);

      const uniqueCollaboratorProjects = collaboratorProjects.filter(
        project => project.owner !== userId
      );

      const allProjects = [
        ...ownedProjects,
        ...uniqueCollaboratorProjects
      ];

      return allProjects;

    } catch (error) {
      throw this.createError(error.message, 500);
    }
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

  async create({ title, description, owner } = {}) {
    const trimmedTitle = (title || '').trim();
    const trimmedDescription = (description || '').trim() || null;

    // Validate title after trimming
    if (!trimmedTitle) {
      throw this.createError('Project title is required', 400);
    }

    // Validate owner is provided
    if (!owner) {
      throw this.createError('Project owner is required', 400);
    }

    const { data: existing, error: checkError } = await this.supabase
      .from('project')
      .select('id')
      .eq('title', trimmedTitle)
      .maybeSingle(); // because 0 or 1 row expected

    if (checkError) {
      throw this.createError(checkError.message, checkError.status || 500);
    }

    if (existing) {
      throw this.createError('Project title already exists', 409);
    }

    const payload = {
      title: trimmedTitle,
      description: trimmedDescription,
      owner: owner,
    };

    const { data, error } = await this.supabase
      .from('project')
      .insert([payload])
      .select()
      .single();

    if (error) throw this.createError(error.message, error.status || 400);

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

    // Fetch all project_collaborator records
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .select('collaborator_id')
      .eq('project_id', projectId);

    if (error) {
      console.error('❌ Error fetching collaborator records:', error);
      throw this.createError(error.message, error.status || 500);
    }

    if (!data || data.length === 0) {
      console.log('ℹ️ No collaborators found');
      return [];
    }

    const collaboratorIds = data.map(item => item.collaborator_id);

    // Fetch profiles for the collaborators
    const { data: profiles, error: profileError } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id')
      .in('id', collaboratorIds);

    if (profileError) {
      console.error('❌ Error fetching profiles:', profileError);
      throw this.createError(profileError.message, profileError.status || 500);
    }

    return (profiles || []).map(profile => ({
      id: profile.id,
      fullname: profile.fullname || 'Unknown',
      role_id: profile.role_id || null,
      status: 'active',
    }));
  }

  async getCollaboratorProjects(userId) {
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
    if (!project_id || !collaborator_id) {
      throw { status: 400, message: 'project_id and collaborator_id are required' };
    }
    
    // Prevent owner from being added as a collaborator
    const { data: project } = await this.supabase
      .from('project')
      .select('owner')
      .eq('id', project_id)
      .single();

    if (project.owner === collaborator_id) {
      throw this.createError('Owner cannot be a collaborator', 400);
    }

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
    if (!project_id || !collaborator_id) {
      throw this.createError('project_id and collaborator_id are required', 400);
    }

    // Prevent owner from being added as a collaborator
    const { data: project, error: projectError } = await this.supabase
      .from('project')
      .select('owner')
      .eq('id', project_id)
      .single();

    if (projectError || !project) {
      throw this.createError(projectError?.message || 'Project not found', projectError?.status || 404);
    }

    if (project.owner === collaborator_id) {
      throw this.createError('Owner cannot be a collaborator', 400);
    }

    // Check if collaborator already exists
    const { data: existing } = await this.supabase
      .from('project_collaborator')
      .select('*')
      .eq('project_id', project_id)
      .eq('collaborator_id', collaborator_id)
      .maybeSingle();

    if (existing) {
      throw this.createError('User is already a collaborator on this project', 409);
    }

    // Add collaborator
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

    // Create notification for the invited user
    try {
      await this.notificationService.createNotification({
        notification: 'You have been invited to collaborate on a project',
        type: 'project_invitation',
        received_by: collaborator_id
      });
      console.log('✅ Invitation notification created');
      
      const { error: notifError } = await this.supabase
        .from('notification')
        .insert([{
          received_by: collaborator_id,
          type: 'project_invitation',
          notification: `You have been invited to collaborate on a project`,
          project_id: project_id,
          created_at: new Date().toISOString(),
          read_status: false
        }]);

      if (notifError) {
        console.warn('⚠️ Could not create notification (table may not exist):', notifError.message);
      } else {
        console.log('✅ Notification created');
      }
    } catch (notifError) {
      console.warn('⚠️ Could not create invitation notification:', notifError?.message || notifError);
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
    // Delete the collaborator from project_collaborator
    const { error: deleteError } = await this.supabase
      .from('project_collaborator')
      .delete()
      .eq('project_id', projectId)
      .eq('collaborator_id', userId);

    if (deleteError) {
      throw this.createError(deleteError.message, deleteError.status || 500);
    }

    // Remove task assignments for this user in this project
    const { data: tasks, error: tasksError } = await this.supabase
      .from('task')
      .select('id')
      .eq('project_id', projectId);

    if (tasksError) {
      console.error('Error fetching tasks for cleanup:', tasksError);
    } else if (tasks && tasks.length > 0) {
      const taskIds = tasks.map(t => t.id);

      const { error: assignmentError } = await this.supabase
        .from('task_collaborator')
        .delete()
        .eq('collaborator_id', userId)
        .in('task_id', taskIds);

      if (assignmentError) {
        console.error('Error removing task assignments:', assignmentError);
      }
    }

    return {
      success: true,
      message: 'Collaborator removed successfully'
    };
  }

  /**
   * Transfer project ownership to an existing collaborator.
   * - New owner must be an existing collaborator
   * - Previous owner becomes a collaborator (if not already)
   */
  async transferOwnership({ projectId, currentOwnerId, newOwnerId }) {
    if (!projectId || !currentOwnerId || !newOwnerId) {
      throw this.createError('projectId, currentOwnerId and newOwnerId are required', 400);
    }

    // Get project and validate current owner
    const { data: project, error: projectError } = await this.supabase
      .from('project')
      .select('id, owner, title')
      .eq('id', projectId)
      .single();

    if (projectError || !project) {
      throw this.createError(projectError?.message || 'Project not found', projectError?.status || 404);
    }

    if (project.owner !== currentOwnerId) {
      throw this.createError('Only the current project owner can transfer ownership', 403);
    }

    if (newOwnerId === currentOwnerId) {
      throw this.createError('New owner must be different from current owner', 400);
    }

    // Ensure new owner is an existing collaborator
    const { data: collabRecord, error: collabError } = await this.supabase
      .from('project_collaborator')
      .select('project_id, collaborator_id')
      .eq('project_id', projectId)
      .eq('collaborator_id', newOwnerId)
      .maybeSingle();

    if (collabError) {
      throw this.createError(collabError.message, collabError.status || 500);
    }

    if (!collabRecord) {
      throw this.createError('New owner must be an existing project collaborator', 400);
    }

    // Perform transfer: update project owner
    const { data: updatedProject, error: updateError } = await this.supabase
      .from('project')
      .update({ owner: newOwnerId })
      .eq('id', projectId)
      .select()
      .single();

    if (updateError) {
      throw this.createError(updateError.message, updateError.status || 500);
    }

    // Ensure previous owner becomes a collaborator (if not already)
    const { data: prevOwnerCollab, error: prevOwnerCheckError } = await this.supabase
      .from('project_collaborator')
      .select('project_id, collaborator_id')
      .eq('project_id', projectId)
      .eq('collaborator_id', currentOwnerId)
      .maybeSingle();

    if (prevOwnerCheckError) {
      console.warn('⚠️ Error checking previous owner collaborator record:', prevOwnerCheckError);
    }

    if (!prevOwnerCollab) {
      const { error: addPrevOwnerError } = await this.supabase
        .from('project_collaborator')
        .insert([{ project_id: projectId, collaborator_id: currentOwnerId }]);
      if (addPrevOwnerError) {
        console.warn('⚠️ Could not add previous owner as collaborator:', addPrevOwnerError);
      }
    }

    // Remove new owner from collaborators to avoid duplication
    try {
      await this.supabase
        .from('project_collaborator')
        .delete()
        .eq('project_id', projectId)
        .eq('collaborator_id', newOwnerId);
    } catch (cleanupError) {
      console.warn('⚠️ Could not remove new owner from collaborators (non-fatal):', cleanupError);
    }

    // Notify all members about the ownership change
    try {
      await this.notificationService.createProjectOwnershipChangeNotifications({ 
        projectId, 
        currentOwnerId, 
        newOwnerId 
      });
    } catch (notifyError) {
      console.warn('⚠️ Ownership change notifications failed (non-fatal):', notifyError);
    }

    return {
      success: true,
      project: updatedProject,
      message: 'Ownership transferred successfully'
    };
  }
}

export default ProjectService;