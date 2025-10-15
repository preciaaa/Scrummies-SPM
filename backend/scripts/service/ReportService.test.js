/**
 * @file ReportService.test.js
 * Unit tests for ReportService.js
 */

import { jest } from '@jest/globals';
import ReportService from '../../services/ReportService.js';

// Helper: create a Supabase mock chain
function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    in: jest.fn(() => chain),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    ilike: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    single: jest.fn(() => ({ data, error })),
    maybeSingle: jest.fn(() => ({ data, error })),
  };
  chain.then = jest.fn((cb) => cb({ data, error }));
  return chain;
}

describe('ReportService', () => {
  let supabase;
  let service;

  beforeEach(() => {
    supabase = { from: jest.fn() };
    service = new ReportService({ supabase });
    jest.clearAllMocks();
  });

  // ---------------------------------------------------
  // categorizeTasksByStatus()
  // ---------------------------------------------------
  test('categorizeTasksByStatus() correctly categorizes tasks', () => {
    const tasks = [
      { id: 1, status: 'unassigned' },
      { id: 2, status: 'ongoing' },
      { id: 3, status: 'under review' },
      { id: 4, status: 'completed' },
      { id: 5, status: 'something else' },
    ];

    const result = service.categorizeTasksByStatus(tasks);

    expect(result.projected).toHaveLength(2); // includes unknown
    expect(result.inProgress).toHaveLength(1);
    expect(result.underReview).toHaveLength(1);
    expect(result.completed).toHaveLength(1);
  });

  // ---------------------------------------------------
  // filterTasksByDateRange()
  // ---------------------------------------------------
  test('filterTasksByDateRange() filters correctly by start and end dates', () => {
    const tasks = [
      { id: 1, created_at: '2024-01-01' },
      { id: 2, created_at: '2024-03-01' },
      { id: 3, created_at: '2024-05-01' },
    ];
    const result = service.filterTasksByDateRange(tasks, '2024-02-01', '2024-04-01');
    expect(result).toEqual([{ id: 2, created_at: '2024-03-01' }]);
  });

  test('filterTasksByDateRange() works with only startDate', () => {
    const tasks = [
      { created_at: '2024-01-01' },
      { created_at: '2024-05-01' },
    ];
    const result = service.filterTasksByDateRange(tasks, '2024-03-01', null);
    expect(result).toHaveLength(1);
  });

  test('filterTasksByDateRange() works with only endDate', () => {
    const tasks = [
      { created_at: '2024-01-01' },
      { created_at: '2024-05-01' },
    ];
    const result = service.filterTasksByDateRange(tasks, null, '2024-03-01');
    expect(result).toHaveLength(1);
  });

  // ---------------------------------------------------
  // fetchAllEmployees()
  // ---------------------------------------------------
  test('fetchAllEmployees() returns list of employees', async () => {
    const mockData = [{ id: 1, fullname: 'Alice' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data: mockData }));

    const result = await service.fetchAllEmployees();
    expect(result).toEqual(mockData);
    expect(supabase.from).toHaveBeenCalledWith('profiles');
  });

  test('fetchAllEmployees() applies department filter', async () => {
    const mockData = [{ id: 1, fullname: 'Bob' }];
    const mockChain = createSupabaseMock({ data: mockData });
    supabase.from.mockReturnValue(mockChain);

    const result = await service.fetchAllEmployees(5);
    expect(result).toEqual(mockData);
    expect(mockChain.eq).toHaveBeenCalledWith('department_id', 5);
  });

  test('fetchAllEmployees() throws error on failure', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('DB error') }));
    await expect(service.fetchAllEmployees()).rejects.toThrow('Failed to fetch employees');
  });

  // ---------------------------------------------------
  // fetchEmployeeTasks()
  // ---------------------------------------------------
  test('fetchEmployeeTasks() returns combined unique tasks', async () => {
    // Simulate owner and collaborator tasks
    const mockOwnerTasks = [{ id: 1, status: 'ongoing' }];
    const mockCollabRecords = [{ task_id: 2 }];
    const mockCollaboratorTasks = [{ id: 2, status: 'completed' }];

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockOwnerTasks })) // owner
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollabRecords })) // collab records
      .mockReturnValueOnce(createSupabaseMock({ data: mockCollaboratorTasks })); // collab tasks

    const result = await service.fetchEmployeeTasks('u1', {});
    expect(result).toHaveLength(2);
  });

  test('fetchEmployeeTasks() filters by date if provided', async () => {
    const mockTasks = [{ id: 1, created_at: '2024-05-01' }];
    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasks })) // owner
      .mockReturnValueOnce(createSupabaseMock({ data: [] })); // collab

    const spy = jest.spyOn(service, 'filterTasksByDateRange');
    await service.fetchEmployeeTasks('u1', { startDate: '2024-01-01', endDate: '2024-12-31' });
    expect(spy).toHaveBeenCalled();
  });

  test('fetchEmployeeTasks() handles errors gracefully', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('Bad request') }));
    const result = await service.fetchEmployeeTasks('u1', {});
    expect(result).toEqual([]); // should not throw
  });

  // ---------------------------------------------------
  // getEmployeeTasksSummary()
  // ---------------------------------------------------
  test('getEmployeeTasksSummary() returns categorized summary', async () => {
    const mockTasks = [
      { id: 1, status: 'unassigned' },
      { id: 2, status: 'completed' },
    ];
    jest.spyOn(service, 'fetchEmployeeTasks').mockResolvedValue(mockTasks);

    const result = await service.getEmployeeTasksSummary('u1', {});
    expect(result.summary.totalCount).toBe(2);
    expect(result.summary.completedCount).toBe(1);
  });

  test('getEmployeeTasksSummary() throws error on failure', async () => {
    jest.spyOn(service, 'fetchEmployeeTasks').mockRejectedValue(new Error('fail'));
    await expect(service.getEmployeeTasksSummary('u1', {}))
      .rejects.toThrow('Failed to get employee task summary');
  });

  // ---------------------------------------------------
  // generateEmployeeReport()
  // ---------------------------------------------------
  test('generateEmployeeReport() builds report with correct summary', async () => {
    const employees = [
      { id: 'u1', fullname: 'Alice', role: { name: 'Dev' }, department: { name: 'IT' } },
      { id: 'u2', fullname: 'Bob', role: { name: 'QA' }, department: { name: 'IT' } },
    ];
    const tasks = [
      { id: 1, status: 'unassigned' },
      { id: 2, status: 'completed' },
    ];

    jest.spyOn(service, 'fetchAllEmployees').mockResolvedValue(employees);
    jest.spyOn(service, 'fetchEmployeeTasks').mockResolvedValue(tasks);

    const filters = { startDate: '2024-01-01', endDate: '2024-12-31', departmentId: 10 };
    const result = await service.generateEmployeeReport(filters);

    expect(result.employees).toHaveLength(2);
    expect(result.summary.totalEmployees).toBe(2);
    expect(result.filters.departmentId).toBe(10);
    expect(result.generatedAt).toMatch(/T/);
  });

  test('generateEmployeeReport() throws when fetchAllEmployees fails', async () => {
    jest.spyOn(service, 'fetchAllEmployees').mockRejectedValue(new Error('fail'));
    await expect(service.generateEmployeeReport({}))
      .rejects.toThrow('Failed to generate employee report');
  });

  // ---------------------------------------------------
  // generateProjectsOverviewReport()
  // ---------------------------------------------------
  test('generateProjectsOverviewReport() returns projects with task statistics', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Project Alpha',
        description: 'First project',
        owner: 'u1'
      },
      {
        id: 'p2',
        title: 'Project Beta',
        description: 'Second project',
        owner: 'u2'
      }
    ];

    const mockProfile1 = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockProfile2 = { id: 'u2', fullname: 'Bob', role_id: 1, department_id: 1 };
    const mockRole1 = { name: 'Manager' };
    const mockRole2 = { name: 'Director' };
    const mockDept = { name: 'IT' };

    const mockTasksP1 = [
      { id: 't1', status: 'completed', deadline: '2024-03-01' },
      { id: 't2', status: 'under review', deadline: '2024-04-01' },
      { id: 't3', status: 'ongoing', deadline: '2024-05-01' }
    ];

    const mockTasksP2 = [
      { id: 't4', status: 'completed', deadline: '2023-12-01' },
      { id: 't5', status: 'ongoing', deadline: '2023-11-01' } // overdue
    ];

    // Mock the supabase calls - sequential queries for profiles, roles, departments, and tasks
    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects })) // projects query
      // For project 1:
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile1 })) // profile
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole1 })) // role
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept })) // department
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasksP1 })) // tasks for p1
      // For project 2:
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile2 })) // profile
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole2 })) // role
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept })) // department
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasksP2 })); // tasks for p2

    const result = await service.generateProjectsOverviewReport();

    expect(result.projects).toHaveLength(2);
    expect(result.projects[0].projectTitle).toBe('Project Alpha');
    expect(result.projects[0].totalTasks).toBe(3);
    expect(result.projects[0].completedTasks).toBe(1);
    expect(result.projects[0].inReviewTasks).toBe(1);
    
    expect(result.projects[1].projectTitle).toBe('Project Beta');
    expect(result.projects[1].totalTasks).toBe(2);
    expect(result.projects[1].overdueTasks).toBe(1); // one task is overdue

    expect(result.summary.totalProjects).toBe(2);
    expect(result.summary.totalTasks).toBe(5);
    expect(result.summary.totalCompleted).toBe(2);
    expect(result.summary.completionRate).toBe('40.00'); // 2/5 * 100
    expect(result.generatedAt).toMatch(/T/);
  });

  test('generateProjectsOverviewReport() handles empty projects list', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ data: [] }));

    const result = await service.generateProjectsOverviewReport();

    expect(result.projects).toHaveLength(0);
    expect(result.summary.totalProjects).toBe(0);
    expect(result.summary.totalTasks).toBe(0);
    expect(result.summary.completionRate).toBe(0);
  });

  test('generateProjectsOverviewReport() identifies overdue tasks correctly', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Test Project',
        owner: 'u1'
      }
    ];

    const mockProfile = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockRole = { name: 'Manager' };
    const mockDept = { name: 'IT' };

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const mockTasks = [
      { id: 't1', status: 'ongoing', deadline: yesterday.toISOString() }, // overdue
      { id: 't2', status: 'ongoing', deadline: tomorrow.toISOString() }, // not overdue
      { id: 't3', status: 'completed', deadline: yesterday.toISOString() } // completed, not overdue
    ];

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasks }));

    const result = await service.generateProjectsOverviewReport();

    expect(result.projects[0].overdueTasks).toBe(1);
    expect(result.projects[0].totalTasks).toBe(3);
  });

  test('generateProjectsOverviewReport() handles projects with no tasks', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Empty Project',
        owner: 'u1'
      }
    ];

    const mockProfile = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockRole = { name: 'Manager' };
    const mockDept = { name: 'IT' };

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ data: [] })); // no tasks

    const result = await service.generateProjectsOverviewReport();

    expect(result.projects[0].totalTasks).toBe(0);
    expect(result.projects[0].completedTasks).toBe(0);
    expect(result.projects[0].inReviewTasks).toBe(0);
    expect(result.projects[0].overdueTasks).toBe(0);
  });

  test('generateProjectsOverviewReport() continues on task fetch error for individual project', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Project 1',
        owner: 'u1'
      },
      {
        id: 'p2',
        title: 'Project 2',
        owner: 'u2'
      }
    ];

    const mockProfile1 = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockProfile2 = { id: 'u2', fullname: 'Bob', role_id: 1, department_id: 1 };
    const mockRole1 = { name: 'Manager' };
    const mockRole2 = { name: 'Director' };
    const mockDept = { name: 'IT' };
    const mockTasks = [{ id: 't1', status: 'completed' }];

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects }))
      // For project 1:
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile1 }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole1 }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ error: new Error('DB error') })) // error for p1 tasks
      // For project 2:
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile2 }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole2 }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasks })); // success for p2 tasks

    const result = await service.generateProjectsOverviewReport();

    // Should have both projects, but p1 will have 0 tasks due to error
    expect(result.projects).toHaveLength(2);
    expect(result.projects[0].projectTitle).toBe('Project 1');
    expect(result.projects[0].totalTasks).toBe(0); // Error, so 0 tasks
    expect(result.projects[1].projectTitle).toBe('Project 2');
    expect(result.projects[1].totalTasks).toBe(1); // Success
  });

  test('generateProjectsOverviewReport() throws error when project fetch fails', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('DB connection failed') }));

    await expect(service.generateProjectsOverviewReport())
      .rejects.toThrow('Failed to generate projects overview report');
  });

  test('generateProjectsOverviewReport() calculates completion rate correctly', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Project',
        owner: 'u1'
      }
    ];

    const mockProfile = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockRole = { name: 'Manager' };
    const mockDept = { name: 'IT' };

    const mockTasks = [
      { id: 't1', status: 'completed' },
      { id: 't2', status: 'completed' },
      { id: 't3', status: 'completed' },
      { id: 't4', status: 'ongoing' }
    ];

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasks }));

    const result = await service.generateProjectsOverviewReport();

    // 3 completed out of 4 = 75%
    expect(result.summary.completionRate).toBe('75.00');
  });

  test('generateProjectsOverviewReport() includes chart data in summary', async () => {
    const mockProjects = [
      {
        id: 'p1',
        title: 'Project',
        owner: 'u1'
      }
    ];

    const mockProfile = { id: 'u1', fullname: 'Alice', role_id: 2, department_id: 1 };
    const mockRole = { name: 'Manager' };
    const mockDept = { name: 'IT' };

    const mockTasks = [
      { id: 't1', status: 'completed' },
      { id: 't2', status: 'under review' },
      { id: 't3', status: 'ongoing' }
    ];

    supabase.from
      .mockReturnValueOnce(createSupabaseMock({ data: mockProjects }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockProfile }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockRole }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockDept }))
      .mockReturnValueOnce(createSupabaseMock({ data: mockTasks }));

    const result = await service.generateProjectsOverviewReport();

    // Verify summary includes data for chart
    expect(result.summary.totalCompleted).toBe(1);
    expect(result.summary.totalInReview).toBe(1);
    expect(result.summary.totalOverdue).toBe(0);
  });
});
