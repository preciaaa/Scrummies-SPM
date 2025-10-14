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

  /**
   * Generate all-projects overview report (for directors only)
   * Returns statistics for each project including total tasks, completed, in-review, and overdue
   */
  async generateProjectsOverviewReport() {
    try {
      // Fetch all projects with owner information
      // Note: project table only has: id, title, description, owner
      const { data: projects, error: projectsError } = await this.supabase
        .from('project')
        .select(`
          id,
          title,
          description,
          owner
        `)
        .order('id', { ascending: true }); // Order by id since created_at doesn't exist

      if (projectsError) {
        console.error('❌ Error fetching projects:', projectsError);
        throw projectsError;
      }

      const projectsData = [];

      // For each project, fetch owner details and tasks
      for (const project of projects || []) {
        // Initialize owner profile with defaults
        let ownerProfile = { 
          fullname: 'N/A', 
          role: { name: 'N/A' }, 
          department: { name: 'N/A' } 
        };
        
        if (project.owner) {
          try {
            const { data: profileData, error: profileError } = await this.supabase
              .from('profiles')
              .select(`
                id,
                fullname,
                role_id,
                department_id
              `)
              .eq('id', project.owner)
              .single();

            if (profileError) {
              console.error(`⚠️ Error fetching profile for owner ${project.owner}:`, profileError);
            } else if (profileData) {
              ownerProfile.fullname = profileData.fullname || 'N/A';

              // Fetch role name
              if (profileData.role_id) {
                const { data: roleData, error: roleError } = await this.supabase
                  .from('role')
                  .select('name')
                  .eq('role_id', profileData.role_id)
                  .single();
                
                if (!roleError && roleData) {
                  ownerProfile.role = { name: roleData.name };
                } else {
                  console.error(`⚠️ Error fetching role ${profileData.role_id}:`, roleError);
                }
              }

              // Fetch department name
              if (profileData.department_id) {
                const { data: deptData, error: deptError } = await this.supabase
                  .from('department')
                  .select('name')
                  .eq('dept_id', profileData.department_id)
                  .single();
                
                if (!deptError && deptData) {
                  ownerProfile.department = { name: deptData.name };
                } else {
                  console.error(`⚠️ Error fetching department ${profileData.department_id}:`, deptError);
                }
              }
            }
          } catch (profileFetchError) {
            console.error(`⚠️ Exception fetching owner profile for ${project.owner}:`, profileFetchError);
          }
        }

        // Fetch all tasks for this project
        let allTasks = [];
        try {
          const { data: tasks, error: tasksError } = await this.supabase
            .from('task')
            .select('*')
            .eq('project_id', project.id);  // Fixed: task table uses 'project_id' not 'project'

          if (tasksError) {
            console.error(`⚠️ Error fetching tasks for project ${project.id}:`, tasksError);
          } else {
            allTasks = tasks || [];
          }
        } catch (taskFetchError) {
          console.error(`⚠️ Exception fetching tasks for project ${project.id}:`, taskFetchError);
        }
        
        // Categorize tasks by status
        const completed = allTasks.filter(t => t.status?.toLowerCase() === 'completed');
        const inReview = allTasks.filter(t => t.status?.toLowerCase() === 'under review');
        const overdue = allTasks.filter(t => {
          if (!t.deadline || t.status?.toLowerCase() === 'completed') return false;
          return new Date(t.deadline) < new Date();
        });

        projectsData.push({
          projectId: project.id,
          projectTitle: project.title,
          projectDescription: project.description || 'N/A',
          projectOwner: ownerProfile.fullname,
          ownerRole: ownerProfile.role.name,
          ownerDepartment: ownerProfile.department.name,
          totalTasks: allTasks.length,
          completedTasks: completed.length,
          inReviewTasks: inReview.length,
          overdueTasks: overdue.length
        });
      }

      // Generate summary statistics
      const summary = {
        totalProjects: projectsData.length,
        totalTasks: projectsData.reduce((sum, p) => sum + p.totalTasks, 0),
        totalCompleted: projectsData.reduce((sum, p) => sum + p.completedTasks, 0),
        totalInReview: projectsData.reduce((sum, p) => sum + p.inReviewTasks, 0),
        totalOverdue: projectsData.reduce((sum, p) => sum + p.overdueTasks, 0),
      };

      // Calculate completion rate
      summary.completionRate = summary.totalTasks > 0 
        ? ((summary.totalCompleted / summary.totalTasks) * 100).toFixed(2)
        : 0;

      return {
        projects: projectsData,
        summary,
        generatedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('❌ Error generating projects overview report:', error);
      throw this.createError('Failed to generate projects overview report');
    }
  }
}

export default ReportService;
