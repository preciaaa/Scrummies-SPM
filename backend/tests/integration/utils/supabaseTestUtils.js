// backend/tests/integration/utils/supabaseTestUtils.js
import crypto from 'crypto';
import { supabaseClient } from '../../../lib/supabaseClient.js';

export const supabase = supabaseClient;

function uniqueSuffix() {
  return crypto.randomUUID();
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function insertAndSelect({ table, values }) {
  const { data, error } = await supabase
    .from(table)
    .insert(values)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to insert into ${table}: ${error.message}`);
  }

  return data;
}

export async function ensureDepartment(name) {
  const { data, error } = await supabase
    .from('department')
    .select('*')
    .eq('name', name)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Failed to fetch department: ${error.message}`);
  }

  if (data) {
    return { ...data, isNew: false };
  }

  const created = await insertAndSelect({
    table: 'department',
    values: { name },
  });

  return { ...created, isNew: true };
}

export async function ensureRole(name) {
  const { data, error } = await supabase
    .from('role')
    .select('*')
    .eq('name', name)
    .maybeSingle();

  if (error && error.code !== 'PGRST116') {
    throw new Error(`Failed to fetch role: ${error.message}`);
  }

  if (data) {
    return { ...data, isNew: false };
  }

  const created = await insertAndSelect({
    table: 'role',
    values: { name },
  });

  return { ...created, isNew: true };
}

export async function createAuthUser({ email, password }) {
  const maxAttempts = 3;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (!error && data?.user) {
        return data.user;
      }

      lastError = error ?? new Error('Unknown Supabase error');
    } catch (error) {
      lastError = error;
    }

    const retryableStatus = lastError?.status ?? lastError?.statusCode;
    const isRetryable = [408, 409, 425, 429, 500, 502, 503, 504].includes(retryableStatus)
      || !retryableStatus;

    if (attempt < maxAttempts && isRetryable) {
      const backoffMs = 250 * attempt;
      await delay(backoffMs);
      continue;
    }

    break;
  }

  const serializedError = lastError?.message
    || lastError?.error_description
    || lastError?.error
    || JSON.stringify(lastError ?? {});

  throw new Error(`Failed to create auth user: ${serializedError}`);
}

export async function deleteAuthUser(userId) {
  const { error } = await supabase.auth.admin.deleteUser(userId);
  if (error) {
    console.warn(`Unable to delete auth user ${userId}: ${error.message}`);
  }
}

async function upsertProfile({ userId, fullname, email, roleId, departmentId }) {
  const existing = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (existing.error && existing.error.code !== 'PGRST116') {
    throw new Error(`Failed to fetch profile: ${existing.error.message}`);
  }

  const payload = {
    fullname,
    email,
    role_id: roleId,
    department_id: departmentId,
  };

  if (existing.data) {
    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update profile: ${error.message}`);
    }

    return data;
  }

  return insertAndSelect({
    table: 'profiles',
    values: {
      id: userId,
      ...payload,
    },
  });
}

export async function deleteProfile(userId) {
  const { error } = await supabase.from('profiles').delete().eq('id', userId);
  if (error) {
    console.warn(`Unable to delete profile ${userId}: ${error.message}`);
  }
}

export async function deleteDepartment(deptId) {
  const { error } = await supabase.from('department').delete().eq('dept_id', deptId);
  if (error) {
    console.warn(`Unable to delete department ${deptId}: ${error.message}`);
  }
}

export async function deleteRole(roleId) {
  const { error } = await supabase.from('role').delete().eq('role_id', roleId);
  if (error) {
    console.warn(`Unable to delete role ${roleId}: ${error.message}`);
  }
}

export async function deleteProjectCollaborators(projectId) {
  const { error } = await supabase.from('project_collaborator').delete().eq('project_id', projectId);
  if (error) {
    console.warn(`Unable to delete project collaborators for ${projectId}: ${error.message}`);
  }
}

export async function deleteTaskCollaborators(taskId) {
  const { error } = await supabase.from('task_collaborator').delete().eq('task_id', taskId);
  if (error) {
    console.warn(`Unable to delete task collaborators for ${taskId}: ${error.message}`);
  }
}

export async function deleteNotificationsForUser(userId) {
  const { error } = await supabase.from('notification').delete().eq('received_by', userId);
  if (error) {
    console.warn(`Unable to delete notifications for ${userId}: ${error.message}`);
  }
}

export async function deleteNotificationsByMessage({ userId, messageContains }) {
  let query = supabase.from('notification').delete().eq('received_by', userId);
  if (messageContains) {
    query = query.ilike('notification', `%${messageContains}%`);
  }

  const { error } = await query;
  if (error) {
    console.warn(`Unable to delete notifications for ${userId}: ${error.message}`);
  }
}

async function createProjectRecord({ title, description, ownerId }) {
  return insertAndSelect({
    table: 'project',
    values: {
      title,
      description,
      owner: ownerId,
    },
  });
}

export async function deleteProject(projectId) {
  await deleteProjectCollaborators(projectId);
  const { error } = await supabase.from('project').delete().eq('id', projectId);
  if (error) {
    console.warn(`Unable to delete project ${projectId}: ${error.message}`);
  }
}

async function createTaskRecord({
  title,
  description,
  ownerId,
  createdBy,
  projectId,
  status = 'ongoing',
  parentTaskId = null,
  deadline = null,
  priority = 'medium',
  additionalFields = {},
}) {
  return insertAndSelect({
    table: 'task',
    values: {
      title,
      description,
      status,
      owner: ownerId,
      createdBy,
      project_id: projectId,
      priority,
      parent_task_id: parentTaskId,
      deadline,
      ...additionalFields,
    },
  });
}

export async function deleteTask(taskId) {
  await deleteTaskCollaborators(taskId);
  const { error } = await supabase.from('task').delete().eq('id', taskId);
  if (error) {
    console.warn(`Unable to delete task ${taskId}: ${error.message}`);
  }
}

export async function deleteComment(commentId) {
  const { error } = await supabase.from('comment').delete().eq('id', commentId);
  if (error) {
    console.warn(`Unable to delete comment ${commentId}: ${error.message}`);
  }
}

export async function fetchTaskCollaborators(taskId) {
  const { data, error } = await supabase
    .from('task_collaborator')
    .select('collaborator_id')
    .eq('task_id', taskId);

  if (error) {
    throw new Error(`Failed to fetch task collaborators: ${error.message}`);
  }

  return (data || []).map((row) => row.collaborator_id);
}

export async function fetchNotificationsForUser({ userId, messageContains }) {
  let query = supabase
    .from('notification')
    .select('*')
    .eq('received_by', userId)
    .order('created_at', { ascending: false });

  if (messageContains) {
    query = query.ilike('notification', `%${messageContains}%`);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch notifications: ${error.message}`);
  }

  return data || [];
}

export async function createUserFixture({
  roleName,
  departmentName,
  email,
  password,
  fullname,
  preserveRoleDepartment = false,
} = {}) {
  const suffix = uniqueSuffix();
  const resolvedEmail = email || `integration-user-${suffix}@example.com`;
  const resolvedPassword = password || `Passw0rd!${suffix.substring(0, 6)}`;
  const resolvedRoleName = roleName || `Integration Role ${suffix}`;
  const resolvedDepartmentName = departmentName || `Integration Department ${suffix}`;
  const resolvedFullname = fullname || `Integration User ${suffix.substring(0, 8)}`;

  const user = await createAuthUser({ email: resolvedEmail, password: resolvedPassword });
  const department = await ensureDepartment(resolvedDepartmentName);
  const role = await ensureRole(resolvedRoleName);

  const profile = await upsertProfile({
    userId: user.id,
    fullname: resolvedFullname,
    email: resolvedEmail,
    roleId: role.role_id,
    departmentId: department.dept_id,
  });

  async function cleanup() {
    await deleteNotificationsForUser(user.id);
    await deleteProfile(user.id);

    if (!preserveRoleDepartment) {
      if (role.isNew) {
        await deleteRole(role.role_id);
      }
      if (department.isNew) {
        await deleteDepartment(department.dept_id);
      }
    }

    await deleteAuthUser(user.id);
  }

  return {
    user,
    profile,
    email: resolvedEmail,
    password: resolvedPassword,
    role,
    department,
    cleanup,
  };
}

export async function createProjectFixture({ ownerId, title, description } = {}) {
  if (!ownerId) {
    throw new Error('ownerId is required to create a project fixture');
  }

  const projectTitle = title || `Integration Project ${uniqueSuffix().substring(0, 8)}`;
  const projectDescription = description || 'Project created for integration testing.';
  const project = await createProjectRecord({
    title: projectTitle,
    description: projectDescription,
    ownerId,
  });

  async function cleanup() {
    await deleteProject(project.id);
  }

  return { project, cleanup };
}

export async function createTaskFixture({
  ownerFixture,
  ownerOptions,
  projectFixture,
  projectOptions,
  taskOverrides = {},
} = {}) {
  const resolvedOwnerFixture = ownerFixture || await createUserFixture(ownerOptions);
  const shouldCleanupOwner = !ownerFixture;

  const resolvedProjectFixture =
    projectFixture || await createProjectFixture({ ownerId: resolvedOwnerFixture.user.id, ...(projectOptions || {}) });
  const shouldCleanupProject = !projectFixture;

  const task = await createTaskRecord({
    title: taskOverrides.title || `Integration Task ${uniqueSuffix().substring(0, 8)}`,
    description: taskOverrides.description || 'Task created for integration testing.',
    ownerId: taskOverrides.ownerId || resolvedOwnerFixture.user.id,
    createdBy: taskOverrides.createdBy || resolvedOwnerFixture.user.id,
    projectId: taskOverrides.projectId || resolvedProjectFixture.project.id,
    status: taskOverrides.status || 'ongoing',
  });

  async function cleanup() {
    await deleteTask(task.id);
    if (shouldCleanupProject) {
      await resolvedProjectFixture.cleanup();
    }
    if (shouldCleanupOwner) {
      await resolvedOwnerFixture.cleanup();
    }
  }

  return {
    user: resolvedOwnerFixture.user,
    profile: resolvedOwnerFixture.profile,
    project: resolvedProjectFixture.project,
    task,
    cleanup,
    ownerFixture: resolvedOwnerFixture,
    projectFixture: resolvedProjectFixture,
  };
}

export async function createSubtaskRecord({
  parentTaskId,
  ownerId,
  createdBy,
  projectId,
  overrides = {},
}) {
  if (!parentTaskId) {
    throw new Error('parentTaskId is required to create a subtask');
  }

  return createTaskRecord({
    title: overrides.title || `Subtask ${uniqueSuffix().substring(0, 8)}`,
    description: overrides.description || 'Subtask created for integration testing.',
    ownerId: overrides.ownerId || ownerId,
    createdBy: overrides.createdBy || createdBy,
    projectId: overrides.projectId || projectId,
    status: overrides.status || 'ongoing',
    parentTaskId,
    deadline: overrides.deadline || null,
    priority: overrides.priority || 'medium',
    additionalFields: overrides.additionalFields || {},
  });
}

export async function addCollaboratorsToTask(taskId, collaboratorIds = []) {
  if (!Array.isArray(collaboratorIds) || collaboratorIds.length === 0) {
    return [];
  }

  const rows = collaboratorIds.map((collaboratorId) => ({
    task_id: Number(taskId),
    collaborator_id: collaboratorId,
  }));

  const { data, error } = await supabase
    .from('task_collaborator')
    .insert(rows)
    .select();

  if (error) {
    throw new Error(`Failed to add collaborators: ${error.message}`);
  }

  return data;
}

export async function addProjectCollaborator(projectId, collaboratorId) {
  const { data, error } = await supabase
    .from('project_collaborator')
    .insert([{ project_id: projectId, collaborator_id: collaboratorId }])
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to add project collaborator: ${error.message}`);
  }

  return data;
}

export {
  supabase as defaultSupabaseClient,
};
