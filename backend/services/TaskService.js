import { supabaseClient } from '../lib/supabaseClient.js';
import NotificationService from './NotificationService.js';

class TaskService {
  constructor({ supabase = supabaseClient, notificationService = new NotificationService() } = {}) {
    this.supabase = supabase;
    this.notificationService = notificationService;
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

    // Keep response shape minimal for compatibility with existing tests/consumers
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

  async getUserTasks(userId) {
    // Fetch tasks owned by the user
    const { data: owned, error: ownedError } = await this.supabase
      .from('task')
      .select('*')
      .eq('owner', userId);

    if (ownedError) throw this.createError(ownedError.message, ownedError.status || 500);

    // Fetch tasks where the user is a collaborator
    const { data: collab, error: collabError } = await this.supabase
      .from('task_collaborator')
      .select('task_id, task(*)')
      .eq('collaborator_id', userId);

    if (collabError) throw this.createError(collabError.message, collabError.status || 500);

    // Extract tasks from collaborator records and filter out null/undefined
    const collaboratorTasks = (collab || [])
      .map(c => c.task)
      .filter(task => task != null);

    // Merge and remove duplicates, ensuring all tasks have an id
    const combined = [...(owned || []), ...collaboratorTasks].filter(t => t != null && t.id != null);
    const uniqueTasks = combined.filter(
      (t, i, arr) => arr.findIndex(tt => tt.id === t.id) === i
    );

    return uniqueTasks;
  }

  async getUserTasksByProject({ owner, projectId }) {
    if (!owner) throw this.createError('Owner is required', 400);
    if (!projectId) throw this.createError('Project ID is required', 400);

    const { data, error } = await this.supabase.from('task').select('*')
      .eq('owner', owner)
      .eq('project_id', projectId);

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
  async getProjectCollaborators(req, res) {
    try {
      const { projectId } = req.params;

      // Get project details to fetch owner
      const { data: project, error: projectError } = await this.supabase
        .from('project')
        .select('owner')
        .eq('id', projectId)
        .single();

      if (projectError) {
        return res.status(404).json({ error: 'Project not found' });
      }

      // Get project collaborators
      const { data: collabData, error: collabError } = await this.supabase
        .from('project_collaborator')
        .select(`
        collaborator_id,
        profiles:collaborator_id (
          id,
          fullname,
          email,
          role_id
        )
      `)
        .eq('project_id', projectId);

      if (collabError) {
        return res.status(500).json({ error: collabError.message });
      }

      // Map collaborators
      let collaborators = (collabData || []).map(item => ({
        id: item.profiles.id,
        fullname: item.profiles.fullname,
        email: item.profiles.email,
        role_id: item.profiles.role_id
      }));

      // Check if owner is already in collaborators
      const ownerInCollabs = collaborators.some(c => c.id === project.owner);

      // If owner is not in collaborators, fetch and add them
      if (!ownerInCollabs) {
        const { data: ownerData, error: ownerError } = await this.supabase
          .from('profiles')
          .select('id, fullname, email, role_id')
          .eq('id', project.owner)
          .single();

        if (!ownerError && ownerData) {
          // Add owner at the beginning of the array
          collaborators = [ownerData, ...collaborators];
        }
      }

      res.json({ collaborators });
    } catch (error) {
      console.error('Error fetching project collaborators:', error);
      res.status(500).json({ error: 'Failed to fetch project collaborators' });
    }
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
    parent_task_id
  }) {
    if (!title || !title.trim()) {
      throw this.createError('Task title is required', 400);
    }

    // Validate project access (only for main tasks)
    if (project_id && !parent_task_id) {
      await this.validateProjectAccess(project_id, createdBy);
    }

    let recurrenceFlag = false;
    let recurrenceInterval = null;
    let lastRecurredAt = null;

    // If creating a subtask, inherit recurrence from parent
    if (parent_task_id) {
      const { data: parentTask, error: parentError } = await this.supabase
        .from('task')
        .select('isRecurringTask, setInterval, last_recurred_at')
        .eq('id', parent_task_id)
        .single();

      if (parentError) {
        throw this.createError('Parent task not found', 404);
      }

      recurrenceFlag = parentTask?.isRecurringTask || false;
      recurrenceInterval = parentTask?.setInterval || null;
      lastRecurredAt = parentTask?.last_recurred_at || null;
    } else if (isRecurringTask) {
      // Main task recurrence
      recurrenceFlag = true;
      const intervalNum = parseFloat(setInterval);
      if (isNaN(intervalNum) || intervalNum <= 0) {
        throw this.createError('Invalid recurrence interval. Must be greater than 0 days.', 400);
      }
      recurrenceInterval = intervalNum;
      lastRecurredAt = new Date().toISOString();
    }

    // Validate deadline
    let deadlineValue = null;
    if (deadline) {
      const parsedDeadline = new Date(deadline);
      if (Number.isNaN(parsedDeadline.getTime())) {
        throw this.createError('Deadline must be a valid date', 400);
      }
      deadlineValue = parsedDeadline.toISOString();
    }

    const now = new Date().toISOString();
    const finalOwner = owner || createdBy;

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
      last_updated: now,
      parent_task_id: parent_task_id || null,
      isRecurringTask: recurrenceFlag,
      setInterval: recurrenceInterval,
      last_recurred_at: lastRecurredAt
    };

    const { data, error } = await this.supabase
      .from('task')
      .insert([taskData])
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    // Add collaborators only for main tasks or if explicitly passed
    const isMainTask = !parent_task_id;
    if (collaborators?.length > 0 || isMainTask) {
      try {
        await this.addCollaboratorsToTask(data.id, collaborators, isMainTask, createdBy);
      } catch (collabError) {
        console.error('Failed to add collaborators:', collabError);
      }
    }

    // Send notification if task is assigned to someone else
    if (finalOwner && createdBy && finalOwner !== createdBy) {
      await this.notificationService.createTaskAssignmentNotification(data.id, createdBy, finalOwner);
    }

    return data;
  }


  async updateTask(taskId, updates) {
    const payload = { ...updates, last_updated: new Date().toISOString() }

    // Update completed_datetime if needed
    if (payload.status === 'completed') {
      payload.completed_datetime = new Date().toISOString()
    } else if (payload.status && payload.status !== 'completed') {
      payload.completed_datetime = null
    }

    // Update main task
    const { data, error } = await this.supabase
      .from('task') // the same table as main tasks
      .update(payload)
      .eq('id', taskId)
      .select()
      .single()

    if (error) throw this.createError(error.message, error.status || 400)

    // ✅ Update all subtasks if parent task completed
    if (payload.status === 'completed') {
      const { error: subtaskError } = await this.supabase
        .from('task') // same table
        .update({
          status: 'completed',
          completed_datetime: new Date().toISOString(),
          last_updated: new Date().toISOString()
        })
        .eq('parent_task_id', taskId)

      if (subtaskError) {
        console.error('Failed to complete subtasks:', subtaskError)
        // optional: do not fail main task update if subtasks fail
      }
    }

    return data
  }
  async completeAllSubtasks(parentTaskId) {
    try {
      const subtasks = await this.getSubtasks(parentTaskId);

      if (subtasks.length === 0) {
        return { message: 'No subtasks to complete', count: 0 };
      }

      const now = new Date().toISOString();
      const subtaskIds = subtasks.map(st => st.id);

      const { error } = await this.supabase
        .from('task')
        .update({
          status: 'completed',
          completed_datetime: now,
          last_updated: now
        })
        .in('id', subtaskIds);

      if (error) {
        console.error('Failed to complete subtasks:', error);
        throw this.createError('Failed to complete subtasks', 500);
      }

      console.log(`✅ Completed ${subtasks.length} subtask(s) for parent task ${parentTaskId}`);
      return { message: `Completed ${subtasks.length} subtask(s)`, count: subtasks.length };
    } catch (err) {
      console.error('Error completing subtasks:', err);
      // Don't throw - we don't want to fail parent task update if subtask completion fails
      return { message: 'Error completing subtasks', count: 0, error: err.message };
    }
  }

  async deleteTask(id) {
    const { data, error } = await this.supabase
      .from('task')
      .delete()
      .eq('id', id)
      .select('*'); // no need for count

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    if (!data || data.length === 0) {
      throw this.createError('Task not found', 404);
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

    // Send notification if task is reassigned to someone else
    if (newOwnerId !== assignerId) {
      await this.notificationService.createTaskAssignmentNotification(taskId, assignerId, newOwnerId);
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

    // Get current subtask data to check if owner is changing
    const { data: currentSubtask, error: fetchError } = await this.supabase
      .from('task')
      .select('owner, parent_task_id')
      .eq('id', id)
      .single();

    if (fetchError) {
      throw this.createError(fetchError.message, fetchError.status || 404);
    }

    // If owner is being changed, perform hierarchy check (only if assignerId is provided)
    if (updates.owner && updates.owner !== currentSubtask.owner) {
      const newOwnerId = updates.owner;
      const assignerId = updates.assignerId; // Should be passed in updates when changing owner

      // Only perform hierarchy check and send notification if assignerId is provided
      if (assignerId) {
        // Fetch assigner profile
        const { data: assigner, error: assignerError } = await this.supabase
          .from('profiles')
          .select('id, fullname, role_id, department_id')
          .eq('id', assignerId)
          .single();

        if (assignerError || !assigner) {
          throw this.createError('Assigner not found.', assignerError?.status === 406 ? 404 : assignerError?.status || 404);
        }

        // Fetch assignee profile
        const { data: assignee, error: assigneeError } = await this.supabase
          .from('profiles')
          .select('id, fullname, role_id, department_id')
          .eq('id', newOwnerId)
          .single();

        if (assigneeError || !assignee) {
          throw this.createError('Assignee not found.', assigneeError?.status === 406 ? 404 : assigneeError?.status || 404);
        }

        // Fetch assigner role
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
          throw this.createError('You do not have permission to assign subtask.', 403);
        }

        // Check hierarchy: Directors/Admins can assign to anyone, Managers only within same department
        let allowed = false;
        if (['Admin', 'Director'].includes(assignerRole)) {
          allowed = true;
        } else if (assignerRole === 'Manager') {
          allowed = assigner.department_id === assignee.department_id;
        }

        if (!allowed) {
          throw this.createError('You cannot assign this subtask to this user.', 403);
        }

        // Send notification if subtask is reassigned to someone else
        if (newOwnerId !== assignerId) {
          await this.notificationService.createTaskAssignmentNotification(id, assignerId, newOwnerId);
        }

        // Remove assignerId from payload as it's not a database field
        delete updates.assignerId;
      }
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
      task_id: parseInt(taskId),  // Now this will work properly
      collaborator_id: collaboratorId
    }));

    const { error } = await this.supabase
      .from('task_collaborator')
      .insert(collaboratorRows);

    if (error) {
      console.error('Collaborator insert error:', error); // Add logging
      throw this.createError('Failed adding collaborators: ' + error.message, 500);
    }
  }
  // Remove collaborator from task
  async removeTaskCollaborator(taskId, collaboratorId, throwIfNotFound = true) {
    const { data, error, count } = await this.supabase
      .from('task_collaborator')
      .delete()
      .eq('task_id', parseInt(taskId))
      .eq('collaborator_id', collaboratorId)
      .select('*', { count: 'exact' });

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }
    const removedCount = typeof count === 'number'
      ? count
      : Array.isArray(data)
        ? data.length
        : 0;

    if (removedCount === 0 && throwIfNotFound) {
      throw this.createError('Collaborator is not part of this task.', 404);
    }
    return { message: 'Collaborator removed successfully' };
  }
  // Check if user is in HR department
  async isHRUser(userId) {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('department_id')
      .eq('id', userId)
      .single();

    if (error) {
      throw this.createError('User not found', 404);
    }

    // Allow both HR (dept 3) and MD (dept 0)
    return data.department_id === 3 || data.department_id === 0;
  }

  // Get all tasks across the company (for HR)
  async getAllCompanyTasks() {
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
      .order('created_at', { ascending: false });

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    // Flatten collaborator data
    return (data || []).map(task => ({
      ...task,
      collaborators: task.collaborators?.map(c => c.collaborator) || []
    }));
  }

  // Get all employees across the company (for HR)
  async getAllCompanyEmployees() {
    const { data, error } = await this.supabase
      .from('profiles')
      .select(`
      id,
      fullname,
      email,
      role_id,
      department_id,
      department (
        dept_id,
        name
      )
    `);

    if (error) {
      console.error('Error fetching company employees:', error);
      throw error;
    }

    // Flatten department data for easier frontend use
    return data.map(emp => ({
      ...emp,
      department_name: emp.department?.name || 'N/A',
      dept_id: emp.department?.dept_id || emp.department_id,
    }));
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

  async isMDUser(userId) {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('role_id')
      .eq('id', userId)
      .single();

    if (error || !data) return false;
    return data.role_id === 'MD'; // Or whatever value you store for MD in your database
  }
  // Get all project IDs that a user owns or collaborates in
  async getProjectsForUser(userId) {
    console.log("🔍 [getProjectsForUser] userId =", userId);

    const { data: ownedProjects, error: ownedError } = await this.supabase
      .from('project')
      .select('id')
      .eq('owner', userId);

    if (ownedError) {
      throw this.createError(ownedError.message, ownedError.status || 500);
    }

    const { data: collabProjects, error: collabError } = await this.supabase
      .from('project_collaborator')
      .select('project_id')
      .eq('collaborator_id', userId);

    if (collabError) {
      throw this.createError(collabError.message, collabError.status || 500);
    }

    const allProjectIds = new Set([
      ...(ownedProjects || []).map(p => p.id),
      ...(collabProjects || []).map(p => p.project_id)
    ]);

    const projectIdsArray = Array.from(allProjectIds);
    console.log("✅ [getProjectsForUser] Found project IDs:", projectIdsArray);
    return projectIdsArray;
  }





  // Get all tasks that belong to an array of project IDs
  async getTasksByProjectIds(projectIds) {

    if (!projectIds || projectIds.length === 0) {
      console.warn("⚠️ No project IDs provided");
      return [];
    }

    const { data, error } = await this.supabase
      .from('task')
      .select('*')
      .in('project_id', projectIds);

    if (error) {

      throw this.createError(error.message, error.status || 500);
    }


    return data;
  }

  // Filter out tasks where user is already owner/collaborator (to avoid duplicates)
  async filterProjectTasks(tasks, userId) {
    if (!tasks || tasks.length === 0) return [];

    const filteredTasks = [];

    for (const task of tasks) {
      // Skip if user is the owner
      if (task.owner === userId) continue;

      // Check if user is a collaborator
      const { data: collaboratorData, error } = await this.supabase
        .from('task_collaborator')
        .select('collaborator_id')
        .eq('task_id', task.id)
        .eq('collaborator_id', userId)
        .maybeSingle();

      if (error) {
        console.error(`Error checking collaborator for task ${task.id}:`, error);
        continue;
      }

      // Only include if not a collaborator
      if (!collaboratorData) {
        filteredTasks.push(task);
      }
    }

    return filteredTasks;
  }
}


export default TaskService;
