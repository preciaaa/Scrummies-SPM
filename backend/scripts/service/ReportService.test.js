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
});
