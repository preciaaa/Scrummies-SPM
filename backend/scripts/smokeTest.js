#!/usr/bin/env node
const path = require('path');
const crypto = require('crypto');

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const baseURL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  console.error('Ensure backend/.env is configured before running the smoke test.');
  process.exit(1);
}

const base = `${baseURL}/`;

function buildUrl(endpoint, params) {
  const normalized = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
  const url = new URL(normalized, base);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, value);
      }
    });
  }
  return url;
}

async function call(method, endpoint, { params, body, headers } = {}) {
  const url = buildUrl(endpoint, params);
  const finalHeaders = Object.assign({}, headers || {});
  const hasBody = body !== undefined && body !== null;

  if (hasBody && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers: finalHeaders,
    body: hasBody ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (err) {
      data = text;
    }
  }

  if (!response.ok) {
    const error = new Error(`${method} ${endpoint} failed with status ${response.status}`);
    error.status = response.status;
    error.url = url.toString();
    error.data = data;
    throw error;
  }

  return { status: response.status, data, headers: response.headers, url: url.toString() };
}

async function supabaseAdminRequest(pathname, options) {
  const adminUrl = `${supabaseUrl.replace(/\/$/, '')}${pathname}`;
  const response = await fetch(adminUrl, {
    ...options,
    headers: Object.assign(
      {
        apikey: supabaseServiceKey,
        Authorization: `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
      },
      options.headers || {}
    ),
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch (err) {
      data = text;
    }
  }

  if (!response.ok) {
    const error = new Error(`Supabase admin request to ${pathname} failed with status ${response.status}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return { status: response.status, data };
}

async function createSupabaseUser(email, password, metadata = {}) {
  const payload = {
    email,
    password,
    email_confirm: true,
    user_metadata: metadata,
  };
  const { data } = await supabaseAdminRequest('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data;
}

async function deleteSupabaseUser(userId) {
  if (!userId) return;
  await supabaseAdminRequest(`/auth/v1/admin/users/${userId}`, {
    method: 'DELETE',
  });
}

async function logStep(label, action, formatter) {
  try {
    const result = await action();
    const suffix = formatter ? formatter(result) : '';
    console.log(`[OK] ${label}${suffix ? ` -> ${suffix}` : ''}`);
    return result;
  } catch (error) {
    console.error(`[FAIL] ${label}`);
    if (error.data) {
      console.error(JSON.stringify(error.data, null, 2));
    } else {
      console.error(error.message);
    }
    throw error;
  }
}

(async () => {
  const context = {
    profiles: [],
    authUsers: [],
    directProfileId: null,
    projectId: null,
    taskId: null,
    accessToken: null,
  };

  const nonce = crypto.randomUUID().slice(0, 8);
  const manager = {
    email: `manager_${nonce}@example.com`,
    password: `Mgr!${nonce}Aa`,
    fullname: 'Smoke Manager',
    role_id: 2,
    department_id: 5,
  };
  const employee = {
    email: `employee_${nonce}@example.com`,
    password: `Emp!${nonce}Aa`,
    fullname: 'Smoke Employee',
    role_id: 3,
    department_id: 5,
  };

  const directProfile = {
    email: `direct_${nonce}@example.com`,
    password: `Dir!${nonce}Aa`,
    fullname: 'Direct Profile',
    role_id: 4,
    department_id: 6,
  };

  try {
    await logStep('GET /health', () => call('GET', 'health'));

    await logStep('GET /profiles/roles', () => call('GET', 'profiles/roles'),
      res => `${Array.isArray(res.data) ? res.data.length : 0} roles`);

    await logStep('GET /profiles/departments', () => call('GET', 'profiles/departments'),
      res => `${Array.isArray(res.data) ? res.data.length : 0} departments`);

    const managerSignup = await logStep('POST /profiles/signup (manager)', () => call('POST', 'profiles/signup', {
      body: manager,
    }));
    const managerProfile = managerSignup.data?.profile;
    const managerUser = managerSignup.data?.user;
    context.profiles.push(managerProfile);
    context.authUsers.push(managerUser?.id);

    const employeeSignup = await logStep('POST /profiles/signup (employee)', () => call('POST', 'profiles/signup', {
      body: employee,
    }));
    const employeeProfile = employeeSignup.data?.profile;
    const employeeUser = employeeSignup.data?.user;
    context.profiles.push(employeeProfile);
    context.authUsers.push(employeeUser?.id);

    const authResponse = await logStep('POST /profiles/auth (manager login)', () => call('POST', 'profiles/auth', {
      body: { email: manager.email, password: manager.password },
    }), res => res.data?.session ? 'session issued' : 'no session');
    context.accessToken = authResponse.data?.session?.access_token;

    if (context.accessToken) {
      await logStep('GET /profiles/auth/currentUser', () => call('GET', 'profiles/auth/currentUser', {
        headers: { Authorization: context.accessToken },
      }), res => res.data?.profile?.fullname || 'no profile');
    } else {
      console.warn('Skipping GET /profiles/auth/currentUser (no access token returned)');
    }

    await logStep(`GET /profiles/department/${managerProfile.department_id}`, () => call('GET', `profiles/department/${managerProfile.department_id}`));

    await logStep('GET /profiles', () => call('GET', 'profiles'), res => `${Array.isArray(res.data?.profiles) ? res.data.profiles.length : 0} profiles`);

    await logStep(`GET /profiles/${managerProfile.id}`, () => call('GET', `profiles/${managerProfile.id}`));

    const directUser = await logStep('Supabase admin create user (direct profile)', () => createSupabaseUser(
      directProfile.email,
      directProfile.password,
      {
        fullname: directProfile.fullname,
        role_id: directProfile.role_id,
        department_id: directProfile.department_id,
      }
    ));
    context.authUsers.push(directUser?.id);

    try {
      await call('DELETE', `profiles/${directUser.id}`);
    } catch (err) {
      if (!err.status || err.status !== 404) {
        throw err;
      }
    }

    const directInsert = await logStep('POST /profiles (direct insert)', () => call('POST', 'profiles', {
      body: {
        id: directUser.id,
        email: directProfile.email,
        fullname: directProfile.fullname,
        role_id: directProfile.role_id,
        department_id: directProfile.department_id,
        created_at: new Date().toISOString(),
      },
    }));
    context.directProfileId = directInsert.data?.profile?.id || directUser.id;

    await logStep(`PUT /profiles/${context.directProfileId}`, () => call('PUT', `profiles/${context.directProfileId}`, {
      body: {
        fullname: `${directProfile.fullname} Updated`,
      },
    }));

    const projectTitle = `Smoke Project ${nonce}`;
    const projectCreate = await logStep('POST /projects', () => call('POST', 'projects', {
      headers: { Authorization: context.accessToken },
      body: {
        title: projectTitle,
        description: 'Created by smoke test',
      },
    }));
    context.projectId = projectCreate.data?.project?.id;

    if (!context.projectId) {
      throw new Error('Project creation did not return an id');
    }

    await logStep('POST /profiles/project_collaborator (manager)', () => call('POST', 'profiles/project_collaborator', {
      body: {
        project_id: context.projectId,
        collaborator_id: managerProfile.id,
      },
    }));

    await logStep('POST /projects/project_collaborators (employee)', () => call('POST', 'projects/project_collaborators', {
      body: {
        project_id: context.projectId,
        collaborator_id: employeeProfile.id,
      },
    }));

    await logStep(`GET /projects/${context.projectId}/collaborators`, () => call('GET', `projects/${context.projectId}/collaborators`),
      res => `${Array.isArray(res.data?.collaborators) ? res.data.collaborators.length : 0} collaborators`);

    await logStep(`GET /projects/user/${managerProfile.id}`, () => call('GET', `projects/user/${managerProfile.id}`));

    await logStep(`GET /projects/collaborator/${employeeProfile.id}`, () => call('GET', `projects/collaborator/${employeeProfile.id}`));

    await logStep(`GET /projects/${context.projectId}`, () => call('GET', `projects/${context.projectId}`));

    await logStep('GET /projects', () => call('GET', 'projects'));

    await logStep('GET /projects/check-name', () => call('GET', 'projects/check-name', {
      params: { title: projectTitle },
    }), res => `exists=${res.data?.exists}`);

    await logStep(`PATCH /projects/${context.projectId}`, () => call('PATCH', `projects/${context.projectId}`, {
      body: {
        description: 'Updated by smoke test',
      },
    }));

    const taskCreate = await logStep('POST /tasks', () => call('POST', 'tasks', {
      body: {
        title: `Smoke Task ${nonce}`,
        description: 'Created by smoke test',
        priority: 'medium',
        status: 'pending',
        deadline: new Date(Date.now() + 86400000).toISOString(),
        project_id: context.projectId,
        createdBy: managerProfile.id,
        collaborators: [employeeProfile.id],
      },
    }));
    context.taskId = taskCreate.data?.task?.id;

    await logStep(`GET /tasks/${context.taskId}`, () => call('GET', `tasks/${context.taskId}`));

    await logStep('GET /tasks/userTask (manager)', () => call('GET', 'tasks/userTask', {
      params: { owner: managerProfile.id },
    }));

    await logStep('GET /tasks/userTaskByProject', () => call('GET', 'tasks/userTaskByProject', {
      params: { owner: managerProfile.id, projectId: context.projectId },
    }));

    await logStep('GET /tasks/userTasksIncludingCollaborator (employee)', () => call('GET', 'tasks/userTasksIncludingCollaborator', {
      params: { userId: employeeProfile.id },
    }));

    await logStep(`PATCH /tasks/${context.taskId}`, () => call('PATCH', `tasks/${context.taskId}`, {
      body: {
        status: 'in_progress',
        priority: 'high',
      },
    }));

    await logStep('POST /tasks/assign', () => call('POST', 'tasks/assign', {
      body: {
        taskId: context.taskId,
        newOwnerId: employeeProfile.id,
        assignerId: managerProfile.id,
      },
    }));

    await logStep('GET /tasks/userTask (employee)', () => call('GET', 'tasks/userTask', {
      params: { owner: employeeProfile.id },
    }));

    await logStep('GET /tasks/userTasksIncludingCollaborator (manager)', () => call('GET', 'tasks/userTasksIncludingCollaborator', {
      params: { userId: managerProfile.id },
    }));

    await logStep(`DELETE /tasks/${context.taskId}`, () => call('DELETE', `tasks/${context.taskId}`));
    context.taskId = null;

    await logStep(`DELETE /projects/${context.projectId}`, () => call('DELETE', `projects/${context.projectId}`));
    context.projectId = null;

    if (context.directProfileId) {
      await logStep(`DELETE /profiles/${context.directProfileId}`, () => call('DELETE', `profiles/${context.directProfileId}`));
      context.directProfileId = null;
    }

    await logStep(`DELETE /profiles/${employeeProfile.id}`, () => call('DELETE', `profiles/${employeeProfile.id}`));
    await logStep(`DELETE /profiles/${managerProfile.id}`, () => call('DELETE', `profiles/${managerProfile.id}`));

    console.log('\nSmoke test completed successfully.');
  } catch (error) {
    console.error('\nSmoke test aborted due to error.');
    process.exitCode = 1;
  } finally {
    if (context.taskId) {
      try {
        await call('DELETE', `tasks/${context.taskId}`);
      } catch { /* ignore */ }
    }
    if (context.projectId) {
      try {
        await call('DELETE', `projects/${context.projectId}`);
      } catch { /* ignore */ }
    }
    if (context.directProfileId) {
      try {
        await call('DELETE', `profiles/${context.directProfileId}`);
      } catch { /* ignore */ }
    }
    for (const userId of context.authUsers) {
      try {
        await deleteSupabaseUser(userId);
      } catch (err) {
        console.warn(`Warning: failed to delete Supabase user ${userId}: ${err.message}`);
      }
    }
  }
})();



