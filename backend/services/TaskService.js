const { supabaseClient } = require('../lib/supabaseClient');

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

  const [collaborators, project] = await Promise.all([
    this.getCollaboratorsByTaskId(task.id),
    this.getProjectDetails(task.project_id)
  ]);

  // Attach extra fields
  return { ...task, collaborators, project };
}

  async getById(id) {
    const { data, error } = await this.supabase
      .from('task')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      const status = error.status === 406 ? 404 : error.status || 404;
      throw this.createError(error.message, status);
    }

    return data;
  }

  async validateProjectAccess(projectId, userId) {
    if (!projectId) {
      return;
    }

    const { data, error } = await this.supabase
      .from('project_collaborator')
      .select('project_id')
      .eq('project_id', projectId)
      .eq('collaborator_id', userId)
      .maybeSingle();

    if (error) {
      throw this.createError('Error verifying project access', error.status || 500);
    }

    if (!data) {
      throw this.createError('You are not a collaborator of this project', 403);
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
    setInterval
  }) {
    if (!title || !title.trim()) {
      throw this.createError('Task title is required', 400);
    }

    // --- 🔹 Validate project access (only if project_id is given)
    await this.validateProjectAccess(project_id, createdBy);

    // --- 🔹 Handle recurrence logic
    let recurrenceFlag = false;
    let recurrenceInterval = null;

    if (isRecurringTask && parseFloat(setInterval) > 0) {
      recurrenceFlag = true;
      const intervalNum = parseFloat(setInterval);
      if (isNaN(intervalNum) || intervalNum <= 0) {
        throw this.createError('Invalid recurrence interval. Must be greater than 0 days.', 400);
      }
      recurrenceInterval = intervalNum;
    } else {
      recurrenceFlag = false;
      recurrenceInterval = null;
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

    // --- 🔹 Insert task into Supabase
    const { data, error } = await this.supabase
      .from('task')
      .insert([
        {
          title: title.trim(),
          description: description || null,
          priority: priority || '5',
          status: status || 'ongoing',
          deadline: deadlineValue,
          project_id,
          createdBy,
          owner: finalOwner,
          isRecurringTask: recurrenceFlag,
          setInterval: recurrenceInterval,
          created_at: now,
          last_updated: now,
          last_recurred_at: now // initialize recurrence tracker
        },
      ])
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    // --- 🔹 Handle collaborators (ensure all unique)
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
}

module.exports = TaskService;
