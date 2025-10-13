import { supabaseClient } from '../lib/supabaseClient.js';

class ReportService {
  constructor({ supabase = supabaseClient } = {}) {
    this.supabase = supabase;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  /** 
   * Generate employee performance report
   */
  async generateEmployeeReport(filters) {
    try {
      const employees = await this.fetchAllEmployees(filters.departmentId);
      const reportData = [];

      for (const employee of employees) {
        const tasks = await this.fetchEmployeeTasks(employee.id, filters);
        const categorized = this.categorizeTasksByStatus(tasks);

        reportData.push({
          employeeId: employee.id,
          employeeName: employee.fullname || 'N/A',
          role: employee.role?.name || 'N/A',
          department: employee.department?.name || 'N/A',
          projectedTasks: categorized.projected.length,
          inProgressTasks: categorized.inProgress.length,
          underReviewTasks: categorized.underReview.length,
          completedTasks: categorized.completed.length,
          totalTasks: tasks.length,
        });
      }

      const summary = {
        totalEmployees: reportData.length,
        totalProjected: reportData.reduce((sum, r) => sum + r.projectedTasks, 0),
        totalInProgress: reportData.reduce((sum, r) => sum + r.inProgressTasks, 0),
        totalUnderReview: reportData.reduce((sum, r) => sum + r.underReviewTasks, 0),
        totalCompleted: reportData.reduce((sum, r) => sum + r.completedTasks, 0),
        grandTotal: reportData.reduce((sum, r) => sum + r.totalTasks, 0),
      };

      return {
        employees: reportData,
        summary,
        filters,
        generatedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('❌ Error generating employee report:', error);
      throw this.createError('Failed to generate employee report');
    }
  }

  /**
   * Get employee task summary
   */
  async getEmployeeTasksSummary(employeeId, filters) {
    try {
      const tasks = await this.fetchEmployeeTasks(employeeId, filters);
      const categorized = this.categorizeTasksByStatus(tasks);

      return {
        employeeId,
        projected: categorized.projected,
        inProgress: categorized.inProgress,
        underReview: categorized.underReview,
        completed: categorized.completed,
        summary: {
          projectedCount: categorized.projected.length,
          inProgressCount: categorized.inProgress.length,
          underReviewCount: categorized.underReview.length,
          completedCount: categorized.completed.length,
          totalCount: tasks.length,
        },
      };
    } catch (error) {
      console.error('❌ Error getting employee task summary:', error);
      throw this.createError('Failed to get employee task summary');
    }
  }

  /**
   * Fetch all employees (optionally filtered by department)
   */
  async fetchAllEmployees(departmentId = null) {
    try {
      let query = this.supabase
        .from('profiles')
        .select(
          `
          id,
          fullname,
          role_id,
          department_id,
          role:role_id(role_id,name),
          department:department_id(dept_id,name)
        `
        );

      if (departmentId) {
        query = query.eq('department_id', departmentId);
      }

      const { data, error } = await query;
      if (error) throw error;

      return data || [];
    } catch (error) {
      console.error('❌ Error fetching employees:', error);
      throw this.createError('Failed to fetch employees');
    }
  }

  /**
   * Fetch all tasks where employee is owner or collaborator
   */
  async fetchEmployeeTasks(employeeId, filters) {
    try {
      // Tasks where employee is the owner
      const { data: ownerTasks, error: ownerError } = await this.supabase
        .from('task')
        .select('*')
        .eq('owner', employeeId);

      if (ownerError) throw ownerError;

      // Tasks where employee is collaborator
      const { data: collabRecords, error: collabError } = await this.supabase
        .from('task_collaborator')
        .select('task_id')
        .eq('collaborator_id', employeeId);

      if (collabError) throw collabError;

      const taskIds = (collabRecords || []).map((r) => r.task_id);
      let collaboratorTasks = [];

      if (taskIds.length > 0) {
        const { data: tasks, error: taskError } = await this.supabase
          .from('task')
          .select('*')
          .in('id', taskIds);

        if (taskError) throw taskError;

        collaboratorTasks = tasks || [];
      }

      // Combine and deduplicate
      const allTasks = [...ownerTasks, ...collaboratorTasks];
      const uniqueTasks = Array.from(new Map(allTasks.map((t) => [t.id, t])).values());

      // Filter by date range if applicable
      if (filters.startDate || filters.endDate) {
        return this.filterTasksByDateRange(uniqueTasks, filters.startDate, filters.endDate);
      }

      return uniqueTasks;
    } catch (error) {
      console.error(`❌ Error fetching tasks for employee ${employeeId}:`, error);
      return [];
    }
  }

  /**
   * Filter tasks by date range
   */
  filterTasksByDateRange(tasks, startDate, endDate) {
    if (!startDate && !endDate) return tasks;

    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;

    return tasks.filter((task) => {
      const taskDate = new Date(task.deadline || task.created_at);
      if (start && end) return taskDate >= start && taskDate <= end;
      if (start) return taskDate >= start;
      if (end) return taskDate <= end;
      return true;
    });
  }

  /**
   * Categorize tasks by status
   */
  categorizeTasksByStatus(tasks) {
    const categories = {
      projected: [],
      inProgress: [],
      underReview: [],
      completed: [],
    };

    tasks.forEach((task) => {
      const status = task.status?.toLowerCase() || '';
      if (status === 'unassigned') categories.projected.push(task);
      else if (status === 'ongoing') categories.inProgress.push(task);
      else if (status === 'under review') categories.underReview.push(task);
      else if (status === 'completed') categories.completed.push(task);
      else categories.projected.push(task);
    });

    return categories;
  }
}

export default ReportService;
