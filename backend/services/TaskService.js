import { supabaseClient } from '../lib/supabaseClient.js';

class TaskService {
  constructor({ supabase = supabaseClient } = {}) {
    this.supabase = supabase;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async getTasksIncludingCollaborator(userId) {
    if (!userId) {
      throw this.createError('userId query parameter is required', 400);
    }

    const { data: collaboratorRecords, error: collabError } = await this.supabase
      .from('task_collaborator')
      .select('task_id')
      .eq('collaborator_id', userId);

    if (collabError) {
      throw this.createError(collabError.message, collabError.status || 500);
    }

    const collaboratorTaskIds = (collaboratorRecords || []).map((record) => record.task_id);

    const ownerQuery = this.supabase.from('task').select('*').eq('owner', userId);
    const collaboratorQuery = collaboratorTaskIds.length
      ? this.supabase.from('task').select('*').in('id', collaboratorTaskIds)
      : Promise.resolve({ data: [], error: null });

    const [ownerResult, collaboratorResult] = await Promise.all([ownerQuery, collaboratorQuery]);

    if (ownerResult.error) {
      throw this.createError(ownerResult.error.message, ownerResult.error.status || 500);
    }

    if (collaboratorResult.error) {
      throw this.createError(collaboratorResult.error.message, collaboratorResult.error.status || 500);
    }

    const tasksById = new Map();

    (ownerResult.data || []).forEach((task) => tasksById.set(task.id, task));
    (collaboratorResult.data || []).forEach((task) => tasksById.set(task.id, task));

    return Array.from(tasksById.values());
  }

  async getUserTasks(owner) {
    if (!owner) {
      throw this.createError('owner or userId query parameter is required', 400);
    }

    const { data, error } = await this.supabase
      .from('task')
      .select('*')
      .eq('owner', owner);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }

  async getUserTasksByProject({ owner, projectId, createdBy }) {
    let query = this.supabase.from('task').select('*');

    if (owner) {
      query = query.eq('owner', owner);
    }

    if (createdBy) {
      query = query.eq('createdBy', createdBy);
    }

    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    const { data, error } = await query;

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }
  

  // Get collaborators for a given task
async getCollaboratorsByTaskId(taskId) {
  const { data, error } = await this.supabase
    .from('task_collaborator')
    .select('collaborator_id')
    .eq('task_id', taskId);

  if (error) throw this.createError(error.message, error.status || 500);

  const collaboratorIds = (data || []).map(d => d.collaborator_id);
  if (collaboratorIds.length === 0) return [];
  
  const { data: profiles, error: profErr } = await this.supabase
    .from('profiles')
    .select('*')
    .in('id', collaboratorIds);

  if (profErr) throw this.createError(profErr.message, profErr.status || 500);

  return profiles; 
}

// Get project details
async getProjectDetails(projectId) {
  if (!projectId) return null;
  const { data, error } = await this.supabase
    .from('project')
    .select('*')
    .eq('id', projectId)
    .single();
  if (error) throw this.createError(error.message, error.status || 500);
  return data;
}

async getByIdEnriched(id) {
  // Get the base task first
  const { data: task, error } = await this.supabase
    .from('task')
    .select('*')
    .eq('id', id)
    .single();
  if (error) throw this.createError(error.message, error.status || 404);

  const [collaborators, project, owner] = await Promise.all([
    this.getCollaboratorsByTaskId(task.id),
    this.getProjectDetails(task.project_id),
    this.supabase
      .from('profiles')
      .select('id, fullname')
      .eq('id', task.owner)
      .single()
      .then(({ data, error }) => {
        if (error) throw this.createError('Owner profile not found', 404);
        return data;
      })
  ]);

  // Attach extra fields
  return { ...task, assignTo: owner, collaborators, project };
}

  async getById(id) {
    const { data, error } = await this.supabase
      .from('task')
      .select(`
      *,
      project:project_id ( title ),
      assignTo:owner ( id, fullname ),
      collaborators:task_collaborator (
        collaborator:collaborator_id ( id, fullname )
      )
    `)
      .eq('id', id)
      .single();

    if (error) {
      const status = error.status === 406 ? 404 : error.status || 404;
      throw this.createError(error.message, status);
    }

    // 🔹 Flatten collaborator data for frontend convenience
    const collaborators =
      data.collaborators?.map((c) => c.collaborator) || [];

    return {
      ...data,
      collaborators
    };
  }

  async validateProjectAccess(projectId, userId) {
    if (!projectId) return;

    const { data: project, error: projectError } = await this.supabase
      .from('project')
      .select('id, owner')
      .eq('id', projectId)
      .single();

    if (projectError) {
      throw this.createError('Error fetching project', projectError.status || 500);
    }

    if (project.owner === userId) {
      // User is owner → access allowed
      return;
    }

    const { data: collabData, error: collabError } = await this.supabase
      .from('project_collaborator')
      .select('project_id')
      .eq('project_id', projectId)
      .eq('collaborator_id', userId)
      .maybeSingle();

    if (collabError) {
      throw this.createError('Error verifying project access', collabError.status || 500);
    }

    if (!collabData) {
      throw this.createError('You are not a collaborator or owner of this project', 403);
    }
  }

  async createTask({
    title,
    description,
    priority,
    status,
    deadline,
    createdBy,
    project_id,
    owner,
    collaborators,
    isRecurringTask,
    setInterval,
    parent_task_id  // 🔹 Add this for subtasks
  }) {
    if (!title || !title.trim()) {
      throw this.createError('Task title is required', 400);
    }

    // --- 🔹 Validate project access (only if project_id is given and NOT a subtask)
    if (project_id && !parent_task_id) {
      await this.validateProjectAccess(project_id, createdBy);
    }

    // --- 🔹 Handle recurrence logic (not for subtasks)
    let recurrenceFlag = false;
    let recurrenceInterval = null;

    if (!parent_task_id && isRecurringTask) {
      recurrenceFlag = true;
      const intervalNum = parseFloat(setInterval);
      if (isNaN(intervalNum) || intervalNum <= 0) {
        throw this.createError('Invalid recurrence interval. Must be greater than 0 days.', 400);
      }
      recurrenceInterval = intervalNum;
    }

    // --- 🔹 Validate deadline
    let deadlineValue = null;
    if (deadline) {
      const parsedDeadline = new Date(deadline);
      if (Number.isNaN(parsedDeadline.getTime()) || parsedDeadline <= new Date()) {
        throw this.createError('Deadline must be a valid future date', 400);
      }
      deadlineValue = parsedDeadline.toISOString();
    }

    // --- 🔹 Finalize task fields
    const finalOwner = owner || createdBy;
    const now = new Date().toISOString();

    // --- 🔹 Prepare task data
    const taskData = {
      title: title.trim(),
      description: description || null,
      priority: priority || '5',
      status: status || 'ongoing',
      deadline: deadlineValue,
      project_id,
      createdBy,
      owner: finalOwner,
      created_at: now,
      last_updated: now
    };

    // Add parent_task_id if this is a subtask
    if (parent_task_id) {
      taskData.parent_task_id = parent_task_id;
    } else {
      // Only add recurrence fields for main tasks
      taskData.isRecurringTask = recurrenceFlag;
      taskData.setInterval = recurrenceInterval;
      taskData.last_recurred_at = now;
    }

    // --- 🔹 Insert task into Supabase
    const { data, error } = await this.supabase
      .from('task')
      .insert([taskData])
      .select()
      .single();
    
    if (error) {
      throw this.createError(error.message, error.status || 400);
    }
    
    const isMainTask = !parent_task_id;
    
    // Add collaborators for main and subtasks separately using the new method
    await this.addCollaboratorsToTask(data.id, collaborators, isMainTask, createdBy);
    
    return data;

    // --- 🔹 Handle collaborators (only for main tasks, not subtasks)
    if (!parent_task_id) {
      const allCollaboratorIds = new Set();
      allCollaboratorIds.add(String(createdBy));

      if (Array.isArray(collaborators)) {
        collaborators.forEach((id) => {
          if (id) allCollaboratorIds.add(String(id));
        });
      }

      if (allCollaboratorIds.size > 0) {
        const taskNumericId = Number(data.id);
        const taskId = Number.isNaN(taskNumericId) ? data.id : taskNumericId;

        const collaboratorRows = Array.from(allCollaboratorIds).map((collaboratorId) => ({
          task_id: taskId,
          collaborator_id: collaboratorId,
        }));

        const { error: collabError } = await this.supabase
          .from('task_collaborator')
          .insert(collaboratorRows);

        if (collabError) {
          const detailedError = this.createError('Task created but failed to add collaborators', 500);
          detailedError.details = collabError.message;
          detailedError.task = data;
          throw detailedError;
        }
      }
    }
    return data;
  }

  async updateTask(id, updates) {
    const payload = { ...updates, last_updated: new Date().toISOString() };

    if (payload.status === 'completed') {
      payload.completed_datetime = new Date().toISOString();
    } else if (payload.status && payload.status !== 'completed') {
      payload.completed_datetime = null;
    }

    const { data, error } = await this.supabase
      .from('task')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return data;
  }

  async deleteTask(id) {
    const { error } = await this.supabase
      .from('task')
      .delete()
      .eq('id', id);

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return { message: 'Task deleted' };
  }

  async assignTask({ taskId, newOwnerId, assignerId }) {
    const {
      data: assigner,
      error: assignerError,
    } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', assignerId)
      .single();

    if (assignerError || !assigner) {
      throw this.createError('Assigner not found.', assignerError?.status === 406 ? 404 : assignerError?.status || 404);
    }

    const {
      data: assignee,
      error: assigneeError,
    } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', newOwnerId)
      .single();

    if (assigneeError || !assignee) {
      throw this.createError('Assignee not found.', assigneeError?.status === 406 ? 404 : assigneeError?.status || 404);
    }

    const { data: roleData, error: roleError } = await this.supabase
      .from('role')
      .select('name')
      .eq('role_id', assigner.role_id)
      .single();

    if (roleError || !roleData) {
      throw this.createError('Assigner role not found.', roleError?.status || 500);
    }

    const assignerRole = roleData.name;
    const allowedRoles = ['Admin', 'Director', 'Manager'];

    if (!allowedRoles.includes(assignerRole)) {
      throw this.createError('You do not have permission to assign task.', 403);
    }

    let allowed = false;

    if (['Admin', 'Director'].includes(assignerRole)) {
      allowed = true;
    } else if (assignerRole === 'Manager') {
      allowed = assigner.department_id === assignee.department_id;
    }

    if (!allowed) {
      throw this.createError('You cannot assign this task to this user.', 403);
    }

    const { data: task, error: taskError } = await this.supabase
      .from('task')
      .update({ owner: newOwnerId, last_updated: new Date().toISOString() })
      .eq('id', taskId)
      .select()
      .single();

    if (taskError || !task) {
      throw this.createError('Task not found.', taskError?.status === 406 ? 404 : taskError?.status || 404);
    }

    return task;
  }
  // Get subtasks for a parent task
  async getSubtasks(parentTaskId) {
    const { data, error } = await this.supabase
      .from('task')
      .select(`
      *,
      assignTo:owner ( id, fullname )
    `)
      .eq('parent_task_id', parentTaskId)
      .order('created_at', { ascending: true });

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data || [];
  }

  async updateSubtask(id, updates) {
    if (!id) {
      throw this.createError('Subtask ID is required', 400);
    }

    // Auto update timestamps
    const payload = {
      ...updates,
      last_updated: new Date().toISOString(),
    };

    if (payload.status === 'completed') {
      payload.completed_datetime = new Date().toISOString();
    } else if (payload.status && payload.status !== 'completed') {
      payload.completed_datetime = null;
    }

    const { data, error } = await this.supabase
      .from('task')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return data;
  }

  // Get task collaborators
  async getTaskCollaborators(taskId) {
    const { data, error } = await this.supabase
      .from('task_collaborator')
      .select(`
      collaborator_id,
      profiles:collaborator_id (
        id,
        fullname,
        role_id
      )
    `)
      .eq('task_id', taskId);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    // Transform the data to flat structure
    const collaborators = (data || []).map(item => ({
      id: item.profiles.id,
      fullname: item.profiles.fullname,
      role_id: item.profiles.role_id
    }));

    return collaborators;
  }

  // Add collaborators to task
  async addCollaboratorsToTask(taskId, collaborators = [], isMainTask = false, createdBy = null) {
    if (!Array.isArray(collaborators) || collaborators.length === 0) {
      return;
    }
  
    const allCollaboratorIds = new Set(collaborators.map(String));
    if (isMainTask && createdBy) {
      allCollaboratorIds.add(String(createdBy));
    }
  
    const collaboratorRows = Array.from(allCollaboratorIds).map(collaboratorId => ({
      task_id: parseInt(taskId),
      collaborator_id: collaboratorId
    }));
  
    const { error } = await this.supabase
      .from('task_collaborator')
      .insert(collaboratorRows);
  
    if (error) {
      throw this.createError('Failed adding collaborators', 500);
    }
  }

  // Remove collaborator from task
  async removeTaskCollaborator(taskId, collaboratorId, throwIfNotFound = true) {
    const { error, count } = await this.supabase
      .from('task_collaborator')
      .delete()
      .eq('task_id', parseInt(taskId))
      .eq('collaborator_id', collaboratorId)
      .select('*', { count: 'exact' });

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }
    if (count === 0 && throwIfNotFound) {
      throw this.createError('Collaborator is not part of this task.', 404);
    }
    return { message: 'Collaborator removed successfully' };
    }

  // Remove collaborator from all subtasks of a parent task
  async removeCollaboratorFromSubtasks(parentTaskId, collaboratorId) {
    if (!parentTaskId) {
      throw this.createError('Parent task ID required for removing subtask collaborators', 400);
    }

    const subtasks = await this.getSubtasks(parentTaskId);

    for (const subtask of subtasks) {
      await this.removeTaskCollaborator(subtask.id, collaboratorId, false);
    }

    return { message: `Collaborator removed from ${subtasks.length} subtasks` };
  }

  async getComments(taskId) {
    const { data, error } = await this.supabase
      .from('comment')
      .select(`
        id,
        content,
        created_at,
        author_id,
        profiles:author_id (
          id,
          fullname
        )
      `)
      .eq('task_id', taskId)
      .order('created_at', { ascending: true });

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    // Flatten author data
    const comments = (data || []).map(comment => ({
      id: comment.id,
      content: comment.content,
      created_at: comment.created_at,
      author: {
        id: comment.profiles.id,
        fullname: comment.profiles.fullname
      }
    }));

    return comments;
  }

  async addComment(taskId, authorId, content) {
    const { data, error } = await this.supabase
      .from('comment')
      .insert([{
        task_id: taskId,
        author_id: authorId,
        content: content
      }])
      .select(`
        id,
        content,
        created_at,
        author_id,
        profiles:author_id (
          id,
          fullname
        )
      `)
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    // Flatten author data
    return {
      id: data.id,
      content: data.content,
      created_at: data.created_at,
      author: {
        id: data.profiles.id,
        fullname: data.profiles.fullname
      }
    };
  }
}

export default TaskService;
