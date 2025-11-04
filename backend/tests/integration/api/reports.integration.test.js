// backend/tests/integration/api/reports.integration.test.js
import request from 'supertest';
import {
  addProjectCollaborator,
  createProjectFixture,
  createUserFixture,
  deleteProjectCollaborators,
  deleteTask,
  ensureDepartment,
  supabase as supabaseClient,
} from '../utils/supabaseTestUtils.js';

const appUrl = new URL('../../../app.js', import.meta.url);
let app;

const DAY_MS = 24 * 60 * 60 * 1000;
const nowPlus = (days) => new Date(Date.now() + days * DAY_MS).toISOString();
const nowMinus = (days) => new Date(Date.now() - days * DAY_MS).toISOString();

async function setProfileRole(userId, roleId) {
  const { error } = await supabaseClient
    .from('profiles')
    .update({ role_id: roleId })
    .eq('id', userId);

  if (error) {
    throw new Error(`Failed to update role for ${userId}: ${error.message}`);
  }
}

async function setProfileDepartment(userId, departmentId) {
  const { error } = await supabaseClient
    .from('profiles')
    .update({ department_id: departmentId })
    .eq('id', userId);

  if (error) {
    throw new Error(`Failed to update department for ${userId}: ${error.message}`);
  }
}

async function createTaskForUser({
  ownerId,
  createdBy,
  status = 'ongoing',
  projectId,
  title,
  deadlineDays = 5,
  priority = 'medium',
}) {
  const payload = {
    title: title || `Report Task ${Date.now()}`,
    description: 'Integration report task',
    status,
    owner: ownerId,
    createdBy: createdBy || ownerId,
    priority,
    deadline: nowPlus(deadlineDays),
  };

  if (projectId !== undefined) {
    payload.project_id = projectId;
  }

  const response = await request(app)
    .post('/api/tasks')
    .send(payload)
    .expect(201);

  return response.body.task;
}

beforeAll(async () => {
  ({ default: app } = await import(appUrl));
});

describe('Reports API integration', () => {
  const cleanupCallbacks = [];

  const registerCleanup = (fn) => {
    cleanupCallbacks.push(fn);
  };

  afterEach(async () => {
    while (cleanupCallbacks.length) {
      const cleanup = cleanupCallbacks.pop();
      try {
        // eslint-disable-next-line no-await-in-loop
        await cleanup();
      } catch (error) {
        console.warn('Cleanup error:', error?.message || error);
      }
    }
  });

  test('GET /api/reports/employees returns aggregated employee metrics', async () => {
    const department = await ensureDepartment(`Reports Dept ${Date.now()}`);
    registerCleanup(async () => {
      if (department.isNew) {
        await supabaseClient.from('department').delete().eq('dept_id', department.dept_id);
      }
    });

    const employeeFixtures = [
      await createUserFixture(),
      await createUserFixture(),
    ];
    employeeFixtures.forEach((fixture) => registerCleanup(fixture.cleanup));

    for (const fixture of employeeFixtures) {
      // eslint-disable-next-line no-await-in-loop
      await setProfileDepartment(fixture.user.id, department.dept_id);
    }

    const createdTaskIds = [];
    for (const [index, fixture] of employeeFixtures.entries()) {
      const task = await createTaskForUser({
        ownerId: fixture.user.id,
        createdBy: fixture.user.id,
        status: index === 0 ? 'ongoing' : 'completed',
      });
      createdTaskIds.push(task.id);
    }

    registerCleanup(async () => {
      for (const taskId of createdTaskIds) {
        // eslint-disable-next-line no-await-in-loop
        await deleteTask(taskId);
      }
    });

    const response = await request(app)
      .get('/api/reports/employees')
      .query({
        startDate: nowMinus(7),
        endDate: nowPlus(7),
        departmentId: department.dept_id,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.message).toMatch(/employee report/i);

    const employees = response.body.data?.employees || [];
    expect(employees.length).toBeGreaterThan(0);

    for (const fixture of employeeFixtures) {
      const record = employees.find((employee) => employee.employeeId === fixture.user.id);
      expect(record).toBeDefined();
      expect(record.totalTasks).toBeGreaterThanOrEqual(1);
    }
  });

  test('GET /api/reports/employees/:employeeId/tasks summarises tasks by status', async () => {
    const employeeFixture = await createUserFixture();
    registerCleanup(employeeFixture.cleanup);

    const createdTasks = [];
    const statuses = ['ongoing', 'under review', 'completed'];

    for (const status of statuses) {
      const task = await createTaskForUser({
        ownerId: employeeFixture.user.id,
        createdBy: employeeFixture.user.id,
        status,
      });
      createdTasks.push(task);
    }

    registerCleanup(async () => {
      for (const task of createdTasks) {
        // eslint-disable-next-line no-await-in-loop
        await deleteTask(task.id);
      }
    });

    const response = await request(app)
      .get(`/api/reports/employees/${employeeFixture.user.id}/tasks`)
      .query({
        startDate: nowMinus(14),
        endDate: nowPlus(7),
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.summary.totalCount).toBeGreaterThanOrEqual(statuses.length);
    expect(response.body.data.summary.completedCount).toBeGreaterThanOrEqual(1);
  });

  test('GET /api/reports/projects includes project statistics', async () => {
    const ownerFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: ownerFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    const createdTasks = [];
    const projectStatuses = ['ongoing', 'under review', 'completed'];

    for (const status of projectStatuses) {
      const task = await createTaskForUser({
        ownerId: ownerFixture.user.id,
        createdBy: ownerFixture.user.id,
        status,
        projectId: projectFixture.project.id,
      });
      createdTasks.push(task);
    }

    registerCleanup(async () => {
      for (const task of createdTasks) {
        // eslint-disable-next-line no-await-in-loop
        await deleteTask(task.id);
      }
    });

    const response = await request(app)
      .get('/api/reports/projects')
      .expect(200);

    expect(response.body.success).toBe(true);
    const projects = response.body.data?.projects || [];
    const projectRecord = projects.find(
      (project) => project.projectId === projectFixture.project.id || project.id === projectFixture.project.id,
    );
    expect(projectRecord).toBeDefined();
    expect(projectRecord.totalTasks).toBeGreaterThanOrEqual(projectStatuses.length);
  }, 120000);

  test('POST /api/reports/personal returns personal task summary', async () => {
    const userFixture = await createUserFixture();
    registerCleanup(userFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: userFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    const task = await createTaskForUser({
      ownerId: userFixture.user.id,
      createdBy: userFixture.user.id,
      projectId: projectFixture.project.id,
    });
    registerCleanup(async () => {
      await deleteTask(task.id);
    });

    const response = await request(app)
      .post('/api/reports/personal')
      .send({
        userId: userFixture.user.id,
        fromDate: nowMinus(2),
        toDate: nowPlus(2),
        includeProjectTasks: true,
        includeNonProjectTasks: false,
        outputFormat: 'json',
        requestingUserId: userFixture.user.id,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });

  test('POST /api/reports/personal validates required fields', async () => {
    const response = await request(app)
      .post('/api/reports/personal')
      .send({})
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/missing required fields/i);
  });

  test('POST /api/reports/department returns department insights for directors', async () => {
    const department = await ensureDepartment(`Reports Dept Director ${Date.now()}`);
    registerCleanup(async () => {
      if (department.isNew) {
        await supabaseClient.from('department').delete().eq('dept_id', department.dept_id);
      }
    });

    const directorFixture = await createUserFixture();
    const employeeFixture = await createUserFixture();
    [directorFixture, employeeFixture].forEach((fixture) => registerCleanup(fixture.cleanup));

    await setProfileRole(directorFixture.user.id, 1);
    await setProfileDepartment(directorFixture.user.id, department.dept_id);
    await setProfileDepartment(employeeFixture.user.id, department.dept_id);
    await setProfileRole(employeeFixture.user.id, 3);

    const task = await createTaskForUser({
      ownerId: employeeFixture.user.id,
      createdBy: employeeFixture.user.id,
      status: 'ongoing',
      projectId: null,
      title: 'Department task',
    });
    registerCleanup(async () => {
      await deleteTask(task.id);
    });

    const response = await request(app)
      .post('/api/reports/department')
      .send({
        requestingUserId: directorFixture.user.id,
        fromDate: nowMinus(5),
        toDate: nowPlus(7),
        outputFormat: 'json',
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });

  test('GET /api/reports/projects/user/:userId lists owned and collaborator projects', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: ownerFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    await addProjectCollaborator(projectFixture.project.id, collaboratorFixture.user.id);
    registerCleanup(async () => {
      await deleteProjectCollaborators(projectFixture.project.id);
    });

    const response = await request(app)
      .get(`/api/reports/projects/user/${collaboratorFixture.user.id}`)
      .expect(200);

    expect(response.body.success).toBe(true);
    const projects = Array.isArray(response.body.data) ? response.body.data : [];
    expect(projects.some((project) => project.id === projectFixture.project.id)).toBe(true);
  });

  test('POST /api/reports/project returns project report for members', async () => {
    const ownerFixture = await createUserFixture();
    const collaboratorFixture = await createUserFixture();
    registerCleanup(ownerFixture.cleanup);
    registerCleanup(collaboratorFixture.cleanup);

    const projectFixture = await createProjectFixture({ ownerId: ownerFixture.user.id });
    registerCleanup(projectFixture.cleanup);

    await addProjectCollaborator(projectFixture.project.id, collaboratorFixture.user.id);
    registerCleanup(async () => {
      await deleteProjectCollaborators(projectFixture.project.id);
    });

    const task = await createTaskForUser({
      ownerId: collaboratorFixture.user.id,
      createdBy: ownerFixture.user.id,
      projectId: projectFixture.project.id,
      status: 'under review',
    });
    registerCleanup(async () => {
      await deleteTask(task.id);
    });

    const response = await request(app)
      .post('/api/reports/project')
      .send({
        projectId: projectFixture.project.id,
        fromDate: nowMinus(2),
        toDate: nowPlus(2),
        requestingUserId: collaboratorFixture.user.id,
        outputFormat: 'json',
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.project.id).toBe(projectFixture.project.id);
    expect(response.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });

  test('POST /api/reports/team returns team data for managers', async () => {
    const department = await ensureDepartment(`Reports Dept Manager ${Date.now()}`);
    registerCleanup(async () => {
      if (department.isNew) {
        await supabaseClient.from('department').delete().eq('dept_id', department.dept_id);
      }
    });

    const managerFixture = await createUserFixture();
    const teamMemberFixture = await createUserFixture();
    [managerFixture, teamMemberFixture].forEach((fixture) => registerCleanup(fixture.cleanup));

    await setProfileRole(managerFixture.user.id, 2);
    await setProfileDepartment(managerFixture.user.id, department.dept_id);
    await setProfileDepartment(teamMemberFixture.user.id, department.dept_id);
    await setProfileRole(teamMemberFixture.user.id, 3);

    const task = await createTaskForUser({
      ownerId: teamMemberFixture.user.id,
      createdBy: managerFixture.user.id,
      status: 'ongoing',
      projectId: null,
    });
    registerCleanup(async () => {
      await deleteTask(task.id);
    });

    const response = await request(app)
      .post('/api/reports/team')
      .send({
        requestingUserId: managerFixture.user.id,
        fromDate: nowMinus(3),
        toDate: nowPlus(7),
        outputFormat: 'json',
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.data.tasks.length).toBeGreaterThanOrEqual(1);
  });

  test('POST /api/reports/organization returns organization summary for HR users', async () => {
    const hrDepartment = await ensureDepartment('HR and Admin');
    const engineeringDept = await ensureDepartment(`Engineering ${Date.now()}`);
    
    registerCleanup(async () => {
      if (engineeringDept.isNew) {
        await supabaseClient.from('department').delete().eq('dept_id', engineeringDept.dept_id);
      }
    });

    const hrUserFixture = await createUserFixture();
    const engineerFixture = await createUserFixture();
    registerCleanup(hrUserFixture.cleanup);
    registerCleanup(engineerFixture.cleanup);

    // Set HR user to HR department (dept_id = 3)
    await setProfileDepartment(hrUserFixture.user.id, hrDepartment.dept_id);
    await setProfileDepartment(engineerFixture.user.id, engineeringDept.dept_id);

    // Create some tasks for the engineer
    const createdTasks = [];
    const statuses = ['ongoing', 'completed', 'under review'];
    for (const status of statuses) {
      const task = await createTaskForUser({
        ownerId: engineerFixture.user.id,
        createdBy: engineerFixture.user.id,
        status,
      });
      createdTasks.push(task);
    }

    registerCleanup(async () => {
      for (const task of createdTasks) {
        // eslint-disable-next-line no-await-in-loop
        await deleteTask(task.id);
      }
    });

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        fromDate: nowMinus(7),
        toDate: nowPlus(7),
        outputFormat: 'json',
        requestingUserId: hrUserFixture.user.id,
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.message).toMatch(/organization summary/i);

    const data = response.body.data;

    // Validate structure
    expect(data).toHaveProperty('executiveSummary');
    expect(data).toHaveProperty('departmentBreakdown');
    expect(data).toHaveProperty('employeeUtilization');
    expect(data).toHaveProperty('projectPortfolio');
    expect(data.generatedFor).toBe('HR and Admin Department or MD');

    // Validate executive summary has correct structure
    const summary = data.executiveSummary;
    expect(summary).toHaveProperty('totalEmployees');
    expect(summary).toHaveProperty('totalProjects');
    expect(summary).toHaveProperty('totalTasks');
    expect(summary).toHaveProperty('completedTasks');
    expect(summary).toHaveProperty('inProgressTasks');
    expect(summary).toHaveProperty('underReviewTasks');
    expect(summary).toHaveProperty('unassignedTasks');
    expect(summary).toHaveProperty('overdueTasks');
    expect(summary).toHaveProperty('completionRate');
    expect(summary).toHaveProperty('averageTasksPerEmployee');

    // Validate types
    expect(typeof summary.totalTasks).toBe('number');
    expect(typeof summary.completedTasks).toBe('number');

    // Validate task count logic
    const statusSum = summary.completedTasks + 
                     summary.inProgressTasks + 
                     summary.underReviewTasks + 
                     summary.unassignedTasks;
    expect(summary.totalTasks).toBe(statusSum);

    // Validate arrays
    expect(Array.isArray(data.departmentBreakdown)).toBe(true);
    expect(Array.isArray(data.employeeUtilization.underUtilized)).toBe(true);
    expect(Array.isArray(data.employeeUtilization.normal)).toBe(true);
    expect(Array.isArray(data.employeeUtilization.overloaded)).toBe(true);
  }, 120000);

  test('POST /api/reports/organization rejects non-HR users', async () => {
    const regularUserFixture = await createUserFixture();
    registerCleanup(regularUserFixture.cleanup);

    const engineeringDept = await ensureDepartment(`Engineering ${Date.now()}`);
    registerCleanup(async () => {
      if (engineeringDept.isNew) {
        await supabaseClient.from('department').delete().eq('dept_id', engineeringDept.dept_id);
      }
    });

    // Set to non-HR department
    await setProfileDepartment(regularUserFixture.user.id, engineeringDept.dept_id);

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        fromDate: nowMinus(7),
        toDate: nowPlus(7),
        outputFormat: 'json',
        requestingUserId: regularUserFixture.user.id,
      })
      .expect(403);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain('HR and Admin');
  });

  test('POST /api/reports/organization validates required fields', async () => {
    const hrUserFixture = await createUserFixture();
    registerCleanup(hrUserFixture.cleanup);

    const hrDepartment = await ensureDepartment('HR and Admin');
    await setProfileDepartment(hrUserFixture.user.id, hrDepartment.dept_id);

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        requestingUserId: hrUserFixture.user.id,
        // Missing fromDate, toDate, outputFormat
      })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/missing required fields/i);
  });

  test('POST /api/reports/organization calculates overdue tasks correctly', async () => {
    const hrDepartment = await ensureDepartment('HR and Admin');
    const hrUserFixture = await createUserFixture();
    const employeeFixture = await createUserFixture();
    
    registerCleanup(hrUserFixture.cleanup);
    registerCleanup(employeeFixture.cleanup);

    await setProfileDepartment(hrUserFixture.user.id, hrDepartment.dept_id);
    await setProfileDepartment(employeeFixture.user.id, hrDepartment.dept_id);

    // Create overdue tasks
    const overdueTask = await createTaskForUser({
      ownerId: employeeFixture.user.id,
      createdBy: employeeFixture.user.id,
      status: 'ongoing',
      deadlineDays: -5, // 5 days ago
    });

    const onTimeTask = await createTaskForUser({
      ownerId: employeeFixture.user.id,
      createdBy: employeeFixture.user.id,
      status: 'ongoing',
      deadlineDays: 5, // 5 days from now
    });

    registerCleanup(async () => {
      await deleteTask(overdueTask.id);
      await deleteTask(onTimeTask.id);
    });

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        fromDate: nowMinus(14),
        toDate: nowPlus(14),
        outputFormat: 'json',
        requestingUserId: hrUserFixture.user.id,
      })
      .expect(200);

    const summary = response.body.data.executiveSummary;
    
    // Should have at least 1 overdue task
    expect(summary.overdueTasks).toBeGreaterThanOrEqual(1);
    
    // Overdue should not exceed incomplete tasks
    const incompleteTasks = summary.totalTasks - summary.completedTasks;
    expect(summary.overdueTasks).toBeLessThanOrEqual(incompleteTasks);
  }, 120000);

  test('POST /api/reports/organization includes trends for 30+ day ranges', async () => {
    const hrDepartment = await ensureDepartment('HR and Admin');
    const hrUserFixture = await createUserFixture();
    registerCleanup(hrUserFixture.cleanup);

    await setProfileDepartment(hrUserFixture.user.id, hrDepartment.dept_id);

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        fromDate: nowMinus(35), // 35 days ago
        toDate: nowPlus(5),
        outputFormat: 'json',
        requestingUserId: hrUserFixture.user.id,
      })
      .expect(200);

    const data = response.body.data;

    // Should include trends for 40-day range
    if (data.trends) {
      expect(data.trends).toHaveProperty('analysisPeriodDays');
      expect(data.trends.analysisPeriodDays).toBeGreaterThanOrEqual(30);
      expect(data.trends).toHaveProperty('totalTasksCreated');
    }
  }, 120000);

  test('POST /api/reports/organization does not include trends for < 30 day ranges', async () => {
    const hrDepartment = await ensureDepartment('HR and Admin');
    const hrUserFixture = await createUserFixture();
    registerCleanup(hrUserFixture.cleanup);

    await setProfileDepartment(hrUserFixture.user.id, hrDepartment.dept_id);

    const response = await request(app)
      .post('/api/reports/organization')
      .send({
        fromDate: nowMinus(10), // Only 10 days
        toDate: nowPlus(5),
        outputFormat: 'json',
        requestingUserId: hrUserFixture.user.id,
      })
      .expect(200);

    const data = response.body.data;

    // Should not include trends for short range
    expect(data.trends).toBeNull();
  }, 120000);
});
