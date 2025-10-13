/**
 * @file ReportService.test.js
 * Unit tests for ReportService.js
 */

import { jest } from '@jest/globals';
import ReportService from '../../services/ReportService.js';

function createSupabaseMock({ data = null, error = null } = {}) {
  const chain = {
    select: jest.fn(() => chain),
    eq: jest.fn(() => chain),
    in: jest.fn(() => chain),
    insert: jest.fn(() => chain),
    update: jest.fn(() => chain),
    delete: jest.fn(() => chain),
    single: jest.fn(() => ({ data, error })),
    maybeSingle: jest.fn(() => ({ data, error })),
    order: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    ilike: jest.fn(() => chain),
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
      { id: 5, status: 'unknown' }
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
  test('filterTasksByDateRange() filters tasks within range', () => {
    const tasks = [
      { id: 1, due_date: '2024-01-01' },
      { id: 2, due_date: '2024-03-01' },
      { id: 3, due_date: '2024-05-01' }
    ];

    const start = '2024-02-01';
    const end = '2024-04-01';
    const filtered = service.filterTasksByDateRange(tasks, start, end);
    expect(filtered).toEqual([{ id: 2, due_date: '2024-03-01' }]);
  });

  test('filterTasksByDateRange() with only startDate', () => {
    const tasks = [{ due_date: '2024-02-10' }, { due_date: '2024-01-10' }];
    const filtered = service.filterTasksByDateRange(tasks, '2024-02-01', null);
    expect(filtered).toHaveLength(1);
  });

  test('filterTasksByDateRange() with only endDate', () => {
    const tasks = [{ due_date: '2024-01-05' }, { due_date: '2024-02-15' }];
    const filtered = service.filterTasksByDateRange(tasks, null, '2024-02-01');
    expect(filtered).toHaveLength(1);
  });

  // ---------------------------------------------------
  // fetchAllEmployees()
  // ---------------------------------------------------
  test('fetchAllEmployees() returns employee list', async () => {
    const mockData = [{ id: 1, fullname: 'Alice' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data: mockData }));

    const result = await service.fetchAllEmployees();
    expect(result).toEqual(mockData);
  });

  test('fetchAllEmployees() with department filter', async () => {
    const mockData = [{ id: 1, fullname: 'Bob' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data: mockData }));

    const result = await service.fetchAllEmployees(10);
    expect(result).toEqual(mockData);
    expect(supabase.from().eq).toHaveBeenCalledWith('department_id', 10);
  });

  test('fetchAllEmployees() throws on error', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('fail') }));
    await expect(service.fetchAllEmployees()).rejects.toThrow('Failed to fetch employees');
  });

  // ---------------------------------------------------
  // fetchEmployeeTasks()
  // ---------------------------------------------------
  test('fetchEmployeeTasks() returns tasks', async () => {
    const tasks = [{ id: 1, status: 'ongoing' }];
    supabase.from.mockReturnValue(createSupabaseMock({ data: tasks }));

    const result = await service.fetchEmployeeTasks('user1', {});
    expect(result).toEqual(tasks);
  });

  test('fetchEmployeeTasks() filters by date range', async () => {
    const tasks = [
      { id: 1, due_date: '2024-01-01', status: 'ongoing' },
      { id: 2, due_date: '2024-06-01', status: 'completed' }
    ];
    supabase.from.mockReturnValue(createSupabaseMock({ data: tasks }));

    const spy = jest.spyOn(service, 'filterTasksByDateRange');
    await service.fetchEmployeeTasks('user1', { startDate: '2024-03-01' });
    expect(spy).toHaveBeenCalled();
  });

  test('fetchEmployeeTasks() handles API failure gracefully', async () => {
    supabase.from.mockReturnValue(createSupabaseMock({ error: new Error('Bad request') }));
    const result = await service.fetchEmployeeTasks('user1', {});
    expect(result).toEqual([]); // should not throw
  });

  // ---------------------------------------------------
  // getEmployeeTasksSummary()
  // ---------------------------------------------------
  test('getEmployeeTasksSummary() returns categorized summary', async () => {
    const mockTasks = [
      { id: 1, status: 'unassigned' },
      { id: 2, status: 'completed' }
    ];

    jest.spyOn(service, 'fetchEmployeeTasks').mockResolvedValue(mockTasks);
    const result = await service.getEmployeeTasksSummary('u1', {});

    expect(result.summary.totalCount).toBe(2);
    expect(result.summary.completedCount).toBe(1);
  });

  test('getEmployeeTasksSummary() throws on error', async () => {
    jest.spyOn(service, 'fetchEmployeeTasks').mockRejectedValue(new Error('fail'));
    await expect(service.getEmployeeTasksSummary('u1', {}))
      .rejects.toThrow('Failed to get employee tasks summary');
  });

  // ---------------------------------------------------
  // generateEmployeeReport()
  // ---------------------------------------------------
  test('generateEmployeeReport() builds report with summary', async () => {
    const employees = [
      { id: 'u1', fullname: 'Alice', role: { name: 'Dev' }, department: { name: 'IT' } },
      { id: 'u2', fullname: 'Bob', role: { name: 'QA' }, department: { name: 'IT' } }
    ];
    const tasks = [
      { id: 1, status: 'unassigned' },
      { id: 2, status: 'completed' }
    ];

    jest.spyOn(service, 'fetchAllEmployees').mockResolvedValue(employees);
    jest.spyOn(service, 'fetchEmployeeTasks').mockResolvedValue(tasks);

    const filters = { startDate: '2024-01-01', endDate: '2024-12-31', departmentId: 5 };
    const result = await service.generateEmployeeReport(filters);

    expect(result.employees).toHaveLength(2);
    expect(result.summary.totalEmployees).toBe(2);
    expect(result.filters.departmentId).toBe(5);
    expect(result.generatedAt).toMatch(/T/);
  });

  test('generateEmployeeReport() throws on internal error', async () => {
    jest.spyOn(service, 'fetchAllEmployees').mockRejectedValue(new Error('fail'));
    await expect(service.generateEmployeeReport({})).rejects.toThrow('Failed to generate employee report');
  });
});
