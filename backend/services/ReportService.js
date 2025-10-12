import axios from 'axios';

class ReportService {
  constructor() {
    this.supabaseUrl = process.env.SUPABASE_URL;
    this.supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  /**
   * Generate employee performance report
   */
  async generateEmployeeReport(filters) {
    try {
      // Fetch all employees
      const employees = await this.fetchAllEmployees(filters.departmentId);

      // Fetch tasks for all employees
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
          totalTasks: tasks.length
        });
      }

      // Calculate summary statistics
      const summary = {
        totalEmployees: reportData.length,
        totalProjected: reportData.reduce((sum, row) => sum + row.projectedTasks, 0),
        totalInProgress: reportData.reduce((sum, row) => sum + row.inProgressTasks, 0),
        totalUnderReview: reportData.reduce((sum, row) => sum + row.underReviewTasks, 0),
        totalCompleted: reportData.reduce((sum, row) => sum + row.completedTasks, 0),
        grandTotal: reportData.reduce((sum, row) => sum + row.totalTasks, 0)
      };

      return {
        employees: reportData,
        summary,
        filters: {
          startDate: filters.startDate,
          endDate: filters.endDate,
          departmentId: filters.departmentId
        },
        generatedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error generating employee report:', error);
      throw new Error('Failed to generate employee report');
    }
  }

  /**
   * Get employee tasks summary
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
          totalCount: tasks.length
        }
      };
    } catch (error) {
      console.error('Error getting employee tasks summary:', error);
      throw new Error('Failed to get employee tasks summary');
    }
  }

  /**
   * Fetch all employees from Supabase
   */
  async fetchAllEmployees(departmentId = null) {
    try {
      let url = `${this.supabaseUrl}/rest/v1/profiles?select=id,fullname,role_id,department_id,role:role_id(role_id,name),department:department_id(dept_id,name)`;

      if (departmentId) {
        url += `&department_id=eq.${departmentId}`;
      }

      const response = await axios.get(url, {
        headers: {
          'apikey': this.supabaseKey,
          'Authorization': `Bearer ${this.supabaseKey}`
        }
      });

      return response.data || [];
    } catch (error) {
      console.error('Error fetching employees:', error);
      throw new Error('Failed to fetch employees');
    }
  }

  /**
   * Fetch tasks for a specific employee
   */
  async fetchEmployeeTasks(employeeId, filters) {
    try {
      // Fetch tasks where employee is the owner
      let ownerUrl = `${this.supabaseUrl}/rest/v1/task?owner=eq.${employeeId}&select=*`;

      const ownerResponse = await axios.get(ownerUrl, {
        headers: {
          'apikey': this.supabaseKey,
          'Authorization': `Bearer ${this.supabaseKey}`
        }
      });

      let ownerTasks = ownerResponse.data || [];

      // Fetch tasks where employee is a collaborator
      const collaboratorUrl = `${this.supabaseUrl}/rest/v1/task_collaborator?collaborator_id=eq.${employeeId}&select=task_id`;

      const collaboratorResponse = await axios.get(collaboratorUrl, {
        headers: {
          'apikey': this.supabaseKey,
          'Authorization': `Bearer ${this.supabaseKey}`
        }
      });

      const collaboratorRecords = collaboratorResponse.data || [];
      const taskIds = collaboratorRecords.map(record => record.task_id);

      let collaboratorTasks = [];
      if (taskIds.length > 0) {
        // Fetch the actual tasks for these IDs
        const tasksUrl = `${this.supabaseUrl}/rest/v1/task?id=in.(${taskIds.join(',')})&select=*`;
        
        const tasksResponse = await axios.get(tasksUrl, {
          headers: {
            'apikey': this.supabaseKey,
            'Authorization': `Bearer ${this.supabaseKey}`
          }
        });

        collaboratorTasks = tasksResponse.data || [];
      }

      // Combine and deduplicate tasks
      const tasksById = new Map();
      [...ownerTasks, ...collaboratorTasks].forEach(task => {
        tasksById.set(task.id, task);
      });

      let tasks = Array.from(tasksById.values());

      // Apply date filters
      if (filters.startDate || filters.endDate) {
        tasks = this.filterTasksByDateRange(tasks, filters.startDate, filters.endDate);
      }

      return tasks;
    } catch (error) {
      console.error(`Error fetching tasks for employee ${employeeId}:`, error);
      return [];
    }
  }

  /**
   * Filter tasks by date range
   */
  filterTasksByDateRange(tasks, startDate, endDate) {
    if (!startDate && !endDate) return tasks;

    return tasks.filter(task => {
      const taskDate = new Date(task.due_date || task.created_at);
      const start = startDate ? new Date(startDate) : null;
      const end = endDate ? new Date(endDate) : null;

      if (start && end) {
        return taskDate >= start && taskDate <= end;
      } else if (start) {
        return taskDate >= start;
      } else if (end) {
        return taskDate <= end;
      }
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
      completed: []
    };

    tasks.forEach(task => {
      const status = task.status?.toLowerCase() || '';

      // Match the actual status values used in the application
      if (status === 'unassigned') {
        categories.projected.push(task);
      } else if (status === 'ongoing') {
        categories.inProgress.push(task);
      } else if (status === 'under review') {
        categories.underReview.push(task);
      } else if (status === 'completed') {
        categories.completed.push(task);
      } else {
        // Default to projected for unknown status
        categories.projected.push(task);
      }
    });

    return categories;
  }
}

export default ReportService;
