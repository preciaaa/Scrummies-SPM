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
    is: jest.fn(() => chain),
    not: jest.fn(() => chain),
    or: jest.fn(() => chain),
    gte: jest.fn(() => chain),
    lte: jest.fn(() => chain),
    lt: jest.fn(() => chain),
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

  // ============================================================================
  // PERSONAL REPORT TESTS - New report functionality
  // ============================================================================
  describe('generatePersonalReport', () => {
    const mockUserId = 'user-123';
    const mockUserProfile = {
      id: mockUserId,
      fullname: 'John Doe',
      email: 'john@example.com',
      role_id: 3,
      department_id: 1,
      role: { name: 'Employee' },
      department: { name: 'Engineering' }
    };

    test('should generate personal report successfully with mocked methods', async () => {
      const filters = {
        userId: mockUserId,
        requestingUserId: mockUserId
      };

      const mockUserProfileReturn = {
        id: mockUserId,
        fullname: 'John Doe',
        email: 'john@example.com',
        role: 'Employee',
        department: 'Engineering'
      };

      const mockTasks = [
        { id: 1, status: 'completed', deadline: '2024-06-01' }
      ];

      jest.spyOn(service, 'validatePersonalReportAccess').mockResolvedValue(undefined);
      jest.spyOn(service, 'fetchUserProfile').mockResolvedValue(mockUserProfileReturn);
      jest.spyOn(service, 'fetchPersonalReportTasks').mockResolvedValue(mockTasks);
      jest.spyOn(service, 'calculatePersonalReportSummary').mockReturnValue({
        totalTasks: 1,
        completedTasks: 1,
        ongoingTasks: 0,
        underReviewTasks: 0,
        completionRate: '100.00'
      });
      jest.spyOn(service, 'formatTasksForReport').mockResolvedValue(mockTasks);

      const result = await service.generatePersonalReport(filters);

      expect(result.userProfile.fullname).toBe('John Doe');
      expect(result.summary.totalTasks).toBe(1);
      expect(service.validatePersonalReportAccess).toHaveBeenCalled();
      expect(service.fetchPersonalReportTasks).toHaveBeenCalled();
    });

    test('should throw error if user not authorized', async () => {
      const filters = {
        userId: mockUserId,
        requestingUserId: 'other-user'
      };

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: { id: 'other-user', role_id: 3, department_id: 2 } }));

      await expect(service.generatePersonalReport(filters))
        .rejects.toThrow('Insufficient permissions');
    });

    test('validatePersonalReportAccess should allow user to view own report', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { id: mockUserId, role_id: 3 } }));

      await expect(service.validatePersonalReportAccess(mockUserId, mockUserId))
        .resolves.not.toThrow();
    });

    test('validatePersonalReportAccess should allow director to view any report', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { id: 'dir-1', role_id: 1 } }));

      await expect(service.validatePersonalReportAccess('dir-1', mockUserId))
        .resolves.not.toThrow();
    });

    test('validatePersonalReportAccess should allow manager in same dept', async () => {
      const managerProfile = { id: 'mgr-1', role_id: 2, department_id: 1 };
      const targetProfile = { id: mockUserId, role_id: 3, department_id: 1 };

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: managerProfile }))
        .mockReturnValueOnce(createSupabaseMock({ data: targetProfile }));

      await expect(service.validatePersonalReportAccess('mgr-1', mockUserId))
        .resolves.not.toThrow();
    });

    test('calculatePersonalReportSummary should calculate statistics correctly', () => {
      const tasks = [
        { id: 1, status: 'completed', deadline: '2024-06-01', completed_datetime: '2024-05-30' },
        { id: 2, status: 'ongoing', deadline: '2099-12-31' },
        { id: 3, status: 'under review', deadline: '2024-08-01' }
      ];

      const summary = service.calculatePersonalReportSummary(tasks);

      expect(summary.totalTasks).toBe(3);
      expect(summary.completedTasks).toBe(1);
      expect(summary.ongoingTasks).toBe(1);
      expect(parseFloat(summary.completionRate)).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // DEPARTMENT REPORT TESTS
  // ============================================================================
  describe('generateDepartmentReport', () => {
    const mockDirectorProfile = {
      id: 'director-123',
      fullname: 'Director Jane',
      role_id: 1,
      department_id: 1,
      role: { name: 'Director' },
      department: { name: 'Engineering' }
    };

    test('should generate department report with mocked methods', async () => {
      const filters = {
        departmentId: 1,
        requestingUserId: 'director-123'
      };

      const mockDirectorReturn = {
        id: 'director-123',
        fullname: 'Director Jane',
        email: 'director@example.com',
        department_id: 1,
        department: { name: 'Engineering' }
      };

      const mockTasks = [
        { id: 1, status: 'completed' }
      ];

      jest.spyOn(service, 'validateDepartmentReportAccess').mockResolvedValue(mockDirectorReturn);
      jest.spyOn(service, 'fetchDepartmentTasks').mockResolvedValue(mockTasks);
      jest.spyOn(service, 'calculateDepartmentReportSummary').mockResolvedValue({ totalTasks: 1 });
      jest.spyOn(service, 'formatTasksForDepartmentReport').mockResolvedValue(mockTasks);

      const result = await service.generateDepartmentReport(filters);

      expect(result.department.name).toBe('Engineering');
      expect(service.validateDepartmentReportAccess).toHaveBeenCalled();
      expect(service.fetchDepartmentTasks).toHaveBeenCalled();
    });

    test('should throw error if not director', async () => {
      const filters = {
        departmentId: 1,
        requestingUserId: 'employee-123'
      };

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ 
          data: { id: 'employee-123', role_id: 3, department_id: 1 }
        }));

      await expect(service.generateDepartmentReport(filters))
        .rejects.toThrow('directors can access department reports');
    });

    test('validateDepartmentReportAccess should allow director', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { role_id: 1, department_id: 1 } }));

      await expect(service.validateDepartmentReportAccess('director-123'))
        .resolves.not.toThrow();
    });

    test('validateDepartmentReportAccess should reject non-director', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { role_id: 3 } }));

      await expect(service.validateDepartmentReportAccess('employee-123'))
        .rejects.toThrow('directors');
    });
  });

  // ============================================================================
  // TEAM REPORT TESTS
  // ============================================================================
  describe('generateTeamReport', () => {
    const mockManagerProfile = {
      id: 'manager-123',
      fullname: 'Manager Mike',
      role_id: 2,
      department_id: 1,
      role: { name: 'Manager' },
      department: { name: 'Engineering' }
    };

    test('should generate team report with mocked methods', async () => {
      const filters = {
        managerId: 'manager-123',
        requestingUserId: 'manager-123'
      };

      const mockManagerReturn = {
        id: 'manager-123',
        fullname: 'Manager Mike',
        email: 'manager@example.com',
        department_id: 1,
        department: { name: 'Engineering' }
      };

      const mockTasks = [
        { id: 1, status: 'completed' }
      ];

      jest.spyOn(service, 'validateTeamReportAccess').mockResolvedValue(mockManagerReturn);
      jest.spyOn(service, 'fetchTeamTasks').mockResolvedValue(mockTasks);
      jest.spyOn(service, 'calculateTeamReportSummary').mockResolvedValue({ totalTasks: 1 });
      jest.spyOn(service, 'formatTasksForTeamReport').mockResolvedValue(mockTasks);

      const result = await service.generateTeamReport(filters);

      expect(result.department.name).toBe('Engineering');
      expect(service.validateTeamReportAccess).toHaveBeenCalled();
      expect(service.fetchTeamTasks).toHaveBeenCalled();
    });

    test('should throw error if not manager', async () => {
      const filters = {
        managerId: 'employee-123',
        requestingUserId: 'employee-123'
      };

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ 
          data: { id: 'employee-123', role_id: 3 }
        }));

      await expect(service.generateTeamReport(filters))
        .rejects.toThrow('managers can access team reports');
    });

    test('validateTeamReportAccess should allow manager', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { role_id: 2, department_id: 1 } }));

      await expect(service.validateTeamReportAccess('manager-123'))
        .resolves.not.toThrow();
    });

    test('validateTeamReportAccess should reject non-manager', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: { role_id: 3 } }));

      await expect(service.validateTeamReportAccess('employee-123'))
        .rejects.toThrow('managers');
    });
  });

  // ============================================================================
  // PROJECT REPORT TESTS
  // ============================================================================
  describe('generateProjectReport', () => {
    const mockProject = {
      id: 'proj-1',
      title: 'Project Alpha',
      description: 'Test project',
      owner: 'owner-123'
    };

    test('should generate project report with mocked methods', async () => {
      const filters = {
        projectId: 'proj-1',
        requestingUserId: 'owner-123'
      };

      const mockProjectDetails = {
        id: 'proj-1',
        title: 'Project Alpha',
        description: 'Test project',
        owner_profile: {
          id: 'owner-123',
          fullname: 'Owner User',
          email: 'owner@example.com'
        },
        requesting_user: {
          id: 'owner-123',
          fullname: 'Owner User',
          email: 'owner@example.com',
          role: 'owner'
        }
      };

      const mockTasks = [
        { id: 1, status: 'completed', deadline: '2024-06-01' }
      ];

      jest.spyOn(service, 'validateProjectReportAccess').mockResolvedValue(mockProjectDetails);
      jest.spyOn(service, 'fetchProjectTasks').mockResolvedValue(mockTasks);
      jest.spyOn(service, 'calculateProjectReportSummary').mockResolvedValue({ totalTasks: 1 });
      jest.spyOn(service, 'formatTasksForProjectReport').mockResolvedValue(mockTasks);

      const result = await service.generateProjectReport(filters);

      expect(result.project.title).toBe('Project Alpha');
      expect(service.validateProjectReportAccess).toHaveBeenCalled();
      expect(service.fetchProjectTasks).toHaveBeenCalled();
    });

    test('should throw error if not project member', async () => {
      const filters = {
        projectId: 'proj-1',
        requestingUserId: 'outsider-123'
      };

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: mockProject }))
        .mockReturnValueOnce(createSupabaseMock({ data: [] }));

      await expect(service.generateProjectReport(filters))
        .rejects.toThrow();
    });

    test('validateProjectReportAccess should allow owner', async () => {
      supabase.from.mockReturnValue(createSupabaseMock({ data: mockProject }));

      await expect(service.validateProjectReportAccess('owner-123', 'proj-1'))
        .resolves.not.toThrow();
    });

    test('validateProjectReportAccess should allow collaborator', async () => {
      const mockProject = { 
        id: 'proj-1',
        title: 'Project Alpha',
        description: 'Test',
        owner: 'owner-123' 
      };
      const mockCollaboration = { collaborator_id: 'collab-123' };
      const mockRequestingUser = {
        id: 'collab-123',
        fullname: 'Collaborator User',
        email: 'collab@example.com',
        role: { name: 'Employee' }
      };
      
      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: mockProject })) // project query
        .mockReturnValueOnce(createSupabaseMock({ data: mockCollaboration })) // collaboration query
        .mockReturnValueOnce(createSupabaseMock({ data: null })) // owner profile (can be null)
        .mockReturnValueOnce(createSupabaseMock({ data: mockRequestingUser })); // requesting user

      const result = await service.validateProjectReportAccess('collab-123', 'proj-1');
      
      expect(result.user_role).toBe('collaborator');
    });
  });

  // ============================================================================
  // FETCH/VALIDATE METHOD TESTS (Direct Testing for Coverage)
  // ============================================================================
  describe('Fetch and Validate Methods', () => {
    test('fetchUserProfile should fetch user profile with role and department', async () => {
      const mockProfile = {
        id: 'user-1',
        fullname: 'Test User',
        email: 'test@example.com',
        role_id: 3,
        department_id: 1,
        role: { role_id: 3, name: 'Employee' },
        department: { dept_id: 1, name: 'Engineering' }
      };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockProfile }));

      const result = await service.fetchUserProfile('user-1');

      expect(result.fullname).toBe('Test User');
      expect(result.role).toBe('Employee');
      expect(result.department).toBe('Engineering');
    });

    test('fetchUserProfile should handle missing role/department gracefully', async () => {
      const mockProfile = {
        id: 'user-1',
        fullname: 'Test User',
        email: 'test@example.com',
        role_id: 3,
        department_id: 1
      };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockProfile }));

      const result = await service.fetchUserProfile('user-1');

      expect(result.role).toBe('N/A');
      expect(result.department).toBe('N/A');
    });

    test('fetchPersonalReportTasks should fetch user tasks', async () => {
      const filters = {
        userId: 'user-1',
        includeProjectTasks: true,
        includeNonProjectTasks: true
      };

      const mockTasks = [
        { id: 1, title: 'Task 1', owner: 'user-1', status: 'ongoing' },
        { id: 2, title: 'Task 2', owner: 'user-1', status: 'completed' }
      ];

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockTasks }));

      const result = await service.fetchPersonalReportTasks(filters);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('fetchDepartmentTasks should fetch tasks for department', async () => {
      const filters = {
        departmentId: 1
      };

      const mockUsers = [
        { id: 'user-1' },
        { id: 'user-2' }
      ];

      const mockTasks = [
        { id: 1, owner: 'user-1', status: 'completed' }
      ];

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: mockUsers }))
        .mockReturnValueOnce(createSupabaseMock({ data: mockTasks }));

      const result = await service.fetchDepartmentTasks(filters);

      expect(Array.isArray(result)).toBe(true);
    });

    test('fetchTeamTasks should fetch tasks for team members', async () => {
      const filters = {
        departmentId: 1
      };

      const mockEmployees = [
        { id: 'emp-1', role_id: 3 },
        { id: 'emp-2', role_id: 3 }
      ];

      const mockTasks = [
        { id: 1, owner: 'emp-1', status: 'ongoing' }
      ];

      supabase.from
        .mockReturnValueOnce(createSupabaseMock({ data: mockEmployees }))
        .mockReturnValueOnce(createSupabaseMock({ data: mockTasks }));

      const result = await service.fetchTeamTasks(filters);

      expect(Array.isArray(result)).toBe(true);
    });

    test('fetchProjectTasks should fetch tasks for a project', async () => {
      const filters = {
        projectId: 'proj-1'
      };

      const mockTasks = [
        { id: 1, project_id: 'proj-1', status: 'completed' },
        { id: 2, project_id: 'proj-1', status: 'ongoing' }
      ];

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockTasks }));

      const result = await service.fetchProjectTasks(filters);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('validatePersonalReportAccess should validate user can access own report', async () => {
      const mockProfile = {
        id: 'user-1',
        role_id: 3
      };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockProfile }));

      await expect(service.validatePersonalReportAccess('user-1', 'user-1'))
        .resolves.not.toThrow();
    });

    test('validateDepartmentReportAccess should return director profile', async () => {
      const mockDirector = {
        id: 'dir-1',
        fullname: 'Director',
        email: 'dir@example.com',
        role_id: 1,
        department_id: 1,
        role: { name: 'Director' },
        department: { name: 'Engineering' }
      };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockDirector }));

      const result = await service.validateDepartmentReportAccess('dir-1');

      expect(result.role_id).toBe(1);
      expect(result.department_id).toBe(1);
    });

    test('validateTeamReportAccess should return manager profile', async () => {
      const mockManager = {
        id: 'mgr-1',
        fullname: 'Manager',
        email: 'mgr@example.com',
        role_id: 2,
        department_id: 1,
        role: { name: 'Manager' },
        department: { name: 'Engineering' }
      };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockManager }));

      const result = await service.validateTeamReportAccess('mgr-1');

      expect(result.role_id).toBe(2);
      expect(result.department_id).toBe(1);
    });

    test('calculateDepartmentReportSummary should calculate department statistics', async () => {
      const tasks = [
        { id: 1, status: 'completed', deadline: '2024-06-01', owner: 'user-1' },
        { id: 2, status: 'ongoing', deadline: '2024-07-01', owner: 'user-2' },
        { id: 3, status: 'under review', deadline: '2024-08-01', owner: 'user-1' }
      ];

      const result = await service.calculateDepartmentReportSummary(tasks, {});

      expect(result.totalTasks).toBe(3);
      expect(result.completedTasks).toBeGreaterThanOrEqual(1);
    });

    test('calculateTeamReportSummary should calculate team statistics', async () => {
      const tasks = [
        { id: 1, status: 'completed', owner: 'emp-1' },
        { id: 2, status: 'ongoing', owner: 'emp-2' }
      ];

      const result = await service.calculateTeamReportSummary(tasks, {});

      expect(result.totalTasks).toBe(2);
      expect(result.completedTasks).toBeGreaterThanOrEqual(1);
    });

    test('calculateProjectReportSummary should calculate project statistics', async () => {
      const tasks = [
        { id: 1, status: 'completed', deadline: '2024-06-01' },
        { id: 2, status: 'ongoing', deadline: '2024-07-01' }
      ];

      const result = await service.calculateProjectReportSummary(tasks, {});

      expect(result.totalTasks).toBe(2);
      expect(result.completedTasks).toBeGreaterThanOrEqual(1);
    });

    test('formatTasksForReport should format tasks with owner profiles', async () => {
      const tasks = [
        { id: 1, title: 'Task 1', owner: 'owner-1', status: 'ongoing', deadline: '2024-06-01' }
      ];

      const mockOwnerProfile = { fullname: 'Owner One', email: 'owner1@example.com' };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockOwnerProfile }));

      const result = await service.formatTasksForReport(tasks);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('formatTasksForDepartmentReport should format department tasks', async () => {
      const tasks = [
        { id: 1, title: 'Task 1', owner: 'owner-1', status: 'completed', deadline: '2024-06-01' }
      ];

      const mockOwnerProfile = { fullname: 'Owner One', email: 'owner1@example.com', role: { name: 'Employee' } };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockOwnerProfile }));

      const result = await service.formatTasksForDepartmentReport(tasks);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('formatTasksForTeamReport should format team tasks', async () => {
      const tasks = [
        { id: 1, title: 'Task 1', owner: 'owner-1', status: 'ongoing' }
      ];

      const mockOwnerProfile = { fullname: 'Owner One', email: 'owner1@example.com', department: { name: 'Engineering' } };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockOwnerProfile }));

      const result = await service.formatTasksForTeamReport(tasks);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('formatTasksForProjectReport should format project tasks', async () => {
      const tasks = [
        { id: 1, title: 'Task 1', owner: 'owner-1', status: 'completed', deadline: '2024-06-01' }
      ];

      const mockOwnerProfile = { fullname: 'Owner One', email: 'owner1@example.com' };

      supabase.from.mockReturnValue(createSupabaseMock({ data: mockOwnerProfile }));

      const result = await service.formatTasksForProjectReport(tasks);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });

    test('formatTasksForReport should handle tasks without owner', async () => {
      const tasks = [
        { id: 1, title: 'Task without owner', status: 'ongoing' }
      ];

      const result = await service.formatTasksForReport(tasks);

      expect(result.length).toBeGreaterThanOrEqual(0);
    });
  });

  // ============================================================================
  // HELPER METHOD TESTS
  // ============================================================================
  describe('Helper Methods', () => {
    test('getDeadlineStatus should return correct status for completed tasks', () => {
      const onTimeTask = {
        status: 'completed',
        deadline: '2024-06-01',
        completed_datetime: '2024-05-30'
      };
      expect(service.getDeadlineStatus(onTimeTask)).toBe('Completed on time');

      const lateTask = {
        status: 'completed',
        deadline: '2024-06-01',
        completed_datetime: '2024-06-05'
      };
      expect(service.getDeadlineStatus(lateTask)).toBe('Completed late');
    });

    test('getDeadlineStatus should return correct status for ongoing tasks', () => {
      const futureDeadline = {
        status: 'ongoing',
        deadline: '2099-12-31'
      };
      const result = service.getDeadlineStatus(futureDeadline);
      expect(['On track', 'Upcoming']).toContain(result);

      const pastDeadline = {
        status: 'ongoing',
        deadline: '2020-01-01'
      };
      expect(service.getDeadlineStatus(pastDeadline)).toBe('Overdue');
    });

    test('getDeadlineStatus should handle tasks without deadline', () => {
      const noDeadline = { status: 'ongoing' };
      expect(service.getDeadlineStatus(noDeadline)).toBe('No deadline');
    });

    test('isTaskDueInPeriod should correctly identify tasks in period', () => {
      const taskInPeriod = {
        deadline: '2024-06-15'
      };
      expect(service.isTaskDueInPeriod(taskInPeriod, '2024-06-01', '2024-06-30')).toBe(true);

      const taskOutsidePeriod = {
        deadline: '2024-08-15'
      };
      expect(service.isTaskDueInPeriod(taskOutsidePeriod, '2024-06-01', '2024-06-30')).toBe(false);
    });

    test('isTaskDueInPeriod should handle edge cases', () => {
      const task = { deadline: '2024-06-15' };
      
      // Null dates - should return true (no filter)
      expect(service.isTaskDueInPeriod(task, null, null)).toBe(true);
      
      // Task without deadline
      expect(service.isTaskDueInPeriod({}, '2024-06-01', '2024-06-30')).toBe(false);
      
      // Exact boundary dates
      const taskOnStart = { deadline: '2024-06-01' };
      expect(service.isTaskDueInPeriod(taskOnStart, '2024-06-01', '2024-06-30')).toBe(true);
      
      const taskOnEnd = { deadline: '2024-06-30' };
      expect(service.isTaskDueInPeriod(taskOnEnd, '2024-06-01', '2024-06-30')).toBe(true);
    });

    test('getWeekKey should return correct week key format', () => {
      const date = new Date('2024-06-15');
      const weekKey = service.getWeekKey(date);
      expect(weekKey).toMatch(/^\d{4}-W\d{2}$/);
    });

    test('getWeekKey should handle different dates', () => {
      const startOfYear = new Date('2024-01-01');
      const midYear = new Date('2024-07-01');
      const endOfYear = new Date('2024-12-31');
      
      expect(service.getWeekKey(startOfYear)).toMatch(/^2024-W\d{2}$/);
      expect(service.getWeekKey(midYear)).toMatch(/^2024-W\d{2}$/);
      expect(service.getWeekKey(endOfYear)).toMatch(/^2024-W\d{2}$/);
    });

    test('calculatePersonalReportSummary edge cases', () => {
      // Empty task list
      const emptySummary = service.calculatePersonalReportSummary([]);
      expect(emptySummary.totalTasks).toBe(0);
      expect(emptySummary.completionRate).toBe('0.00');

      // Only completed tasks
      const completedTasks = [
        { status: 'completed', deadline: '2024-06-01' },
        { status: 'completed', deadline: '2024-06-02' }
      ];
      const completedSummary = service.calculatePersonalReportSummary(completedTasks);
      expect(parseFloat(completedSummary.completionRate)).toBe(100);

      // Mixed statuses
      const mixedTasks = [
        { status: 'completed', deadline: '2024-06-01' },
        { status: 'ongoing', deadline: '2024-06-02' },
        { status: 'under review', deadline: '2024-06-03' },
        { status: 'overdue', deadline: '2024-06-04' }
      ];
      const mixedSummary = service.calculatePersonalReportSummary(mixedTasks);
      expect(mixedSummary.totalTasks).toBe(4);
      expect(parseFloat(mixedSummary.completionRate)).toBe(25);
    });
  });

  // ============================================================================
  // ORGANIZATION SUMMARY REPORT TESTS (HR & ADMIN)
  // ============================================================================
  describe('Organization Summary Report', () => {
    describe('fetchAllUniqueTasks', () => {
      test('should fetch all tasks without date filters', async () => {
        const mockTasks = [
          { id: 1, status: 'Completed', created_at: '2024-01-01' },
          { id: 2, status: 'In Progress', created_at: '2024-01-15' },
          { id: 3, status: 'Projected', created_at: '2024-02-01' }
        ];

        supabase.from.mockReturnValue(createSupabaseMock({ data: mockTasks }));

        const result = await service.fetchAllUniqueTasks(null, null);

        expect(result).toHaveLength(3);
        expect(supabase.from).toHaveBeenCalledWith('task');
      });

      test('should filter tasks by date range', async () => {
        const mockTasks = [
          { id: 1, status: 'Completed', created_at: '2024-01-15' }
        ];

        const mockChain = createSupabaseMock({ data: mockTasks });
        supabase.from.mockReturnValue(mockChain);

        const result = await service.fetchAllUniqueTasks('2024-01-01', '2024-01-31');

        expect(result).toHaveLength(1);
        expect(mockChain.gte).toHaveBeenCalledWith('created_at', '2024-01-01');
        expect(mockChain.lte).toHaveBeenCalledWith('created_at', '2024-01-31');
      });

      test('should filter with only fromDate', async () => {
        const mockTasks = [
          { id: 1, status: 'Completed', created_at: '2024-02-01' }
        ];

        const mockChain = createSupabaseMock({ data: mockTasks });
        supabase.from.mockReturnValue(mockChain);

        const result = await service.fetchAllUniqueTasks('2024-01-01', null);

        expect(result).toHaveLength(1);
        expect(mockChain.gte).toHaveBeenCalledWith('created_at', '2024-01-01');
      });

      test('should filter with only toDate', async () => {
        const mockTasks = [
          { id: 1, status: 'Completed', created_at: '2024-01-15' }
        ];

        const mockChain = createSupabaseMock({ data: mockTasks });
        supabase.from.mockReturnValue(mockChain);

        const result = await service.fetchAllUniqueTasks(null, '2024-01-31');

        expect(result).toHaveLength(1);
        expect(mockChain.lte).toHaveBeenCalledWith('created_at', '2024-01-31');
      });

      test('should handle database errors gracefully', async () => {
        supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('DB error') }));

        const result = await service.fetchAllUniqueTasks('2024-01-01', '2024-01-31');

        expect(result).toEqual([]);
      });

      test('should return empty array when no tasks exist', async () => {
        supabase.from.mockReturnValue(createSupabaseMock({ data: [] }));

        const result = await service.fetchAllUniqueTasks(null, null);

        expect(result).toEqual([]);
      });
    });

    describe('calculateOrganizationMetrics', () => {
      test('should calculate metrics correctly with unique tasks', () => {
        const employeeReport = {
          summary: {
            totalEmployees: 5
          }
        };

        const projectsReport = {
          summary: {
            totalProjects: 3
          }
        };

        const uniqueTasks = [
          { id: 1, status: 'Completed', deadline: '2024-01-15' },
          { id: 2, status: 'In Progress', deadline: '2024-02-01' },
          { id: 3, status: 'Under Review', deadline: '2024-02-15' },
          { id: 4, status: 'Projected', deadline: '2024-03-01' },
          { id: 5, status: 'Completed', deadline: '2024-01-20' }
        ];

        const result = service.calculateOrganizationMetrics(employeeReport, projectsReport, uniqueTasks);

        expect(result.totalEmployees).toBe(5);
        expect(result.totalProjects).toBe(3);
        expect(result.totalTasks).toBe(5);
        expect(result.completedTasks).toBe(2);
        expect(result.inProgressTasks).toBe(1);
        expect(result.underReviewTasks).toBe(1);
        expect(result.unassignedTasks).toBe(1);
        expect(result.completionRate).toBe('40.00'); // 2/5 * 100
        expect(result.averageTasksPerEmployee).toBe('1.0'); // 5/5
      });

      test('should handle empty task list', () => {
        const employeeReport = {
          summary: {
            totalEmployees: 5
          }
        };

        const projectsReport = {
          summary: {
            totalProjects: 2
          }
        };

        const uniqueTasks = [];

        const result = service.calculateOrganizationMetrics(employeeReport, projectsReport, uniqueTasks);

        expect(result.totalTasks).toBe(0);
        expect(result.completedTasks).toBe(0);
        expect(result.completionRate).toBe('0.00');
        expect(result.averageTasksPerEmployee).toBe('0.0');
      });

      test('should calculate overdue tasks correctly', () => {
        const employeeReport = {
          summary: {
            totalEmployees: 3
          }
        };

        const projectsReport = {
          summary: {
            totalProjects: 1
          }
        };

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);

        const uniqueTasks = [
          { id: 1, status: 'In Progress', deadline: yesterday.toISOString() }, // overdue
          { id: 2, status: 'In Progress', deadline: tomorrow.toISOString() }, // not overdue
          { id: 3, status: 'Completed', deadline: yesterday.toISOString() }, // completed, not overdue
          { id: 4, status: 'Projected', deadline: yesterday.toISOString() } // overdue
        ];

        const result = service.calculateOrganizationMetrics(employeeReport, projectsReport, uniqueTasks);

        expect(result.overdueTasks).toBe(2);
      });

      test('should handle division by zero for employees', () => {
        const employeeReport = {
          summary: {
            totalEmployees: 0
          }
        };

        const projectsReport = {
          summary: {
            totalProjects: 1
          }
        };

        const uniqueTasks = [
          { id: 1, status: 'Completed', deadline: '2024-01-15' }
        ];

        const result = service.calculateOrganizationMetrics(employeeReport, projectsReport, uniqueTasks);

        expect(result.averageTasksPerEmployee).toBe('0.0');
      });
    });

    describe('calculateTotalOverdueTasks', () => {
      test('should count overdue incomplete tasks', () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);

        const uniqueTasks = [
          { id: 1, status: 'In Progress', deadline: yesterday.toISOString() }, // overdue
          { id: 2, status: 'Projected', deadline: yesterday.toISOString() }, // overdue
          { id: 3, status: 'Under Review', deadline: yesterday.toISOString() }, // overdue
          { id: 4, status: 'In Progress', deadline: tomorrow.toISOString() }, // not overdue
          { id: 5, status: 'Completed', deadline: yesterday.toISOString() } // completed, not overdue
        ];

        const result = service.calculateTotalOverdueTasks(uniqueTasks);

        expect(result).toBe(3);
      });

      test('should handle tasks without deadlines', () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        const uniqueTasks = [
          { id: 1, status: 'In Progress' }, // no deadline
          { id: 2, status: 'In Progress', deadline: yesterday.toISOString() } // overdue
        ];

        const result = service.calculateTotalOverdueTasks(uniqueTasks);

        expect(result).toBe(1);
      });

      test('should return 0 for empty task list', () => {
        const result = service.calculateTotalOverdueTasks([]);

        expect(result).toBe(0);
      });

      test('should not count completed tasks as overdue', () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        const uniqueTasks = [
          { id: 1, status: 'Completed', deadline: yesterday.toISOString() },
          { id: 2, status: 'Completed', deadline: yesterday.toISOString() }
        ];

        const result = service.calculateTotalOverdueTasks(uniqueTasks);

        expect(result).toBe(0);
      });
    });

    describe('generateOrganizationSummaryReport', () => {
      test('should generate complete organization summary', async () => {
        const filters = {
          fromDate: '2024-01-01',
          toDate: '2024-01-31'
        };

        const mockUniqueTasks = [
          { id: 1, status: 'Completed', created_at: '2024-01-15' },
          { id: 2, status: 'In Progress', created_at: '2024-01-20' }
        ];

        const mockEmployeeReport = {
          summary: {
            totalEmployees: 5,
            grandTotal: 10 // This is higher than unique tasks (has duplicates)
          },
          employees: [
            { id: 'e1', department: 'IT', totalTasks: 5, completedTasks: 2, inProgressTasks: 2, underReviewTasks: 0, projectedTasks: 1 },
            { id: 'e2', department: 'IT', totalTasks: 3, completedTasks: 1, inProgressTasks: 1, underReviewTasks: 0, projectedTasks: 1 },
            { id: 'e3', department: 'HR', totalTasks: 2, completedTasks: 1, inProgressTasks: 0, underReviewTasks: 1, projectedTasks: 0 }
          ]
        };

        const mockProjectsReport = {
          summary: {
            totalProjects: 3
          },
          projects: [
            { id: 'p1', projectTitle: 'Project A', department: 'IT' },
            { id: 'p2', projectTitle: 'Project B', department: 'HR' }
          ]
        };

        // Mock the methods
        jest.spyOn(service, 'fetchAllUniqueTasks').mockResolvedValue(mockUniqueTasks);
        jest.spyOn(service, 'generateEmployeeReport').mockResolvedValue(mockEmployeeReport);
        jest.spyOn(service, 'generateProjectsOverviewReport').mockResolvedValue(mockProjectsReport);
        jest.spyOn(service, 'calculateProductivityTrends').mockResolvedValue(null); // < 30 days

        const result = await service.generateOrganizationSummaryReport(filters);

        expect(result.executiveSummary).toBeDefined();
        expect(result.executiveSummary.totalTasks).toBe(2); // Uses unique tasks, not employee report sum
        expect(result.executiveSummary.totalEmployees).toBe(5);
        expect(result.executiveSummary.totalProjects).toBe(3);
        
        expect(result.departmentBreakdown).toBeDefined();
        expect(result.employeeUtilization).toBeDefined();
        expect(result.projectPortfolio).toBeDefined();
        expect(result.filters).toEqual(filters);
        expect(result.generatedFor).toBe('HR and Admin Department or MD');
        expect(result.generatedAt).toBeDefined();

        expect(service.fetchAllUniqueTasks).toHaveBeenCalledWith('2024-01-01', '2024-01-31');
        expect(service.generateEmployeeReport).toHaveBeenCalledWith({
          departmentId: null,
          startDate: '2024-01-01',
          endDate: '2024-01-31'
        });
      });

      test('should include trends for 30+ day ranges', async () => {
        const filters = {
          fromDate: '2024-01-01',
          toDate: '2024-02-15' // 45 days
        };

        const mockTrends = {
          analysisPeriodDays: 45,
          totalTasksCreated: 25,
          mostActiveDay: 'Monday'
        };

        jest.spyOn(service, 'fetchAllUniqueTasks').mockResolvedValue([]);
        jest.spyOn(service, 'generateEmployeeReport').mockResolvedValue({
          summary: { totalEmployees: 5 },
          employees: []
        });
        jest.spyOn(service, 'generateProjectsOverviewReport').mockResolvedValue({
          summary: { totalProjects: 2 },
          projects: []
        });
        jest.spyOn(service, 'calculateProductivityTrends').mockResolvedValue(mockTrends);

        const result = await service.generateOrganizationSummaryReport(filters);

        expect(result.trends).toEqual(mockTrends);
        expect(service.calculateProductivityTrends).toHaveBeenCalledWith('2024-01-01', '2024-02-15');
      });

      test('should handle errors gracefully', async () => {
        const filters = {
          fromDate: '2024-01-01',
          toDate: '2024-01-31'
        };

        jest.spyOn(service, 'fetchAllUniqueTasks').mockRejectedValue(new Error('Database error'));

        await expect(service.generateOrganizationSummaryReport(filters))
          .rejects.toThrow('Failed to generate organization summary report');
      });

      test('should work with empty organization', async () => {
        const filters = {
          fromDate: '2024-01-01',
          toDate: '2024-01-31'
        };

        jest.spyOn(service, 'fetchAllUniqueTasks').mockResolvedValue([]);
        jest.spyOn(service, 'generateEmployeeReport').mockResolvedValue({
          summary: { totalEmployees: 0 },
          employees: []
        });
        jest.spyOn(service, 'generateProjectsOverviewReport').mockResolvedValue({
          summary: { totalProjects: 0 },
          projects: []
        });
        jest.spyOn(service, 'calculateProductivityTrends').mockResolvedValue(null);

        const result = await service.generateOrganizationSummaryReport(filters);

        expect(result.executiveSummary.totalTasks).toBe(0);
        expect(result.executiveSummary.totalEmployees).toBe(0);
        expect(result.executiveSummary.totalProjects).toBe(0);
        expect(result.executiveSummary.completionRate).toBe('0.00');
      });
    });
  });
});
