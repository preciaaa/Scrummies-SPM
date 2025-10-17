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
   * Generate detailed personal report with tasks and summary
   */
  async generatePersonalReport(filters) {
    try {
      const { 
        userId, 
        fromDate, 
        toDate, 
        includeProjectTasks, 
        includeNonProjectTasks,
        requestingUserId
      } = filters;

      // Security check: Users can only access their own data unless they're managers/directors
      await this.validatePersonalReportAccess(requestingUserId, userId);

      // Fetch user profile
      const userProfile = await this.fetchUserProfile(userId);

      // Build task query with filters
      const tasks = await this.fetchPersonalReportTasks(filters);

      // Calculate aggregated summary with filters for completion rate calculation
      const summary = this.calculatePersonalReportSummary(tasks, filters);

      // Format tasks for report
      const formattedTasks = await this.formatTasksForReport(tasks);

      return {
        userProfile,
        tasks: formattedTasks,
        summary,
        filters: {
          fromDate,
          toDate,
          includeProjectTasks,
          includeNonProjectTasks
        },
        generatedAt: new Date().toISOString(),
        totalRecords: formattedTasks.length
      };
    } catch (error) {
      console.error('❌ Error generating personal report:', error);
      throw this.createError(error.message || 'Failed to generate personal report');
    }
  }

  /**
   * Validate access for personal report generation
   */
  async validatePersonalReportAccess(requestingUserId, targetUserId) {
    if (requestingUserId === targetUserId) {
      return true; // Users can always access their own reports
    }

    // Check if requesting user is manager or director
    const { data: requestingUser, error } = await this.supabase
      .from('profiles')
      .select('role_id')
      .eq('id', requestingUserId)
      .single();

    if (error) {
      throw this.createError('Unable to verify user permissions', 403);
    }

    // role_id 1 = director, 2 = manager
    if (requestingUser.role_id === 1 || requestingUser.role_id === 2) {
      return true;
    }

    throw this.createError('Insufficient permissions to access other user reports', 403);
  }

  /**
   * Fetch user profile with role and department information
   */
  async fetchUserProfile(userId) {
    try {
      const { data, error } = await this.supabase
        .from('profiles')
        .select(`
          id,
          fullname,
          email,
          role_id,
          department_id,
          role:role_id(role_id, name),
          department:department_id(dept_id, name)
        `)
        .eq('id', userId)
        .single();

      if (error) throw error;

      return {
        id: data.id,
        fullname: data.fullname,
        email: data.email,
        role: data.role?.name || 'N/A',
        department: data.department?.name || 'N/A'
      };
    } catch (error) {
      throw this.createError(`Failed to fetch user profile: ${error.message}`);
    }
  }

  /**
   * Fetch tasks for personal report with all filters applied
   */
  async fetchPersonalReportTasks(filters) {
    try {
      const { userId, fromDate, toDate, includeProjectTasks, includeNonProjectTasks } = filters;

      let query = this.supabase
        .from('task')
        .select(`
          id,
          title,
          description,
          status,
          priority,
          deadline,
          created_at,
          completed_datetime,
          project_id,
          owner,
          createdBy,
          project:project_id(title)
        `)
        .eq('owner', userId);

      // Date range filter - check both created_at and deadline
      if (fromDate && toDate) {
        query = query.or(
          `created_at.gte.${fromDate},created_at.lte.${toDate},deadline.gte.${fromDate},deadline.lte.${toDate}`
        );
      } else if (fromDate) {
        query = query.or(`created_at.gte.${fromDate},deadline.gte.${fromDate}`);
      } else if (toDate) {
        query = query.or(`created_at.lte.${toDate},deadline.lte.${toDate}`);
      }

      // Task source filters
      if (includeProjectTasks && !includeNonProjectTasks) {
        query = query.not('project_id', 'is', null);
      } else if (!includeProjectTasks && includeNonProjectTasks) {
        query = query.is('project_id', null);
      }
      // If both are true or both are false, no additional filter needed

      const { data, error } = await query
        .order('deadline', { ascending: true, nullsLast: true })
        .order('title', { ascending: true });

      if (error) throw error;

      return data || [];
    } catch (error) {
      throw this.createError(`Failed to fetch tasks: ${error.message}`);
    }
  }

  /**
   * Determine deadline status for a task (completed on time, overdue, etc.)
   */
  getDeadlineStatus(task) {
    const status = task?.status?.toLowerCase() || '';

    if (!task?.deadline) {
      return 'No deadline';
    }

    const deadline = new Date(task.deadline);
    if (Number.isNaN(deadline.getTime())) {
      return 'No deadline';
    }

    const completionDate = task?.completed_datetime
      ? new Date(task.completed_datetime)
      : null;

    if (status === 'completed') {
      if (completionDate && !Number.isNaN(completionDate.getTime())) {
        return completionDate <= deadline ? 'Completed on time' : 'Completed late';
      }
      return 'Completed (date unknown)';
    }

    const now = new Date();
    return deadline < now ? 'Overdue' : 'Upcoming';
  }

  /**
   * Determine if a task was supposed to be completed within a date range
   */
  isTaskDueInPeriod(task, fromDate, toDate) {
    if (!task?.deadline) {
      return false;
    }

    const deadline = new Date(task.deadline);
    if (Number.isNaN(deadline.getTime())) {
      return false;
    }

    const start = fromDate ? new Date(fromDate) : null;
    const end = toDate ? new Date(toDate) : null;

    if (start && end) {
      return deadline >= start && deadline <= end;
    } else if (start) {
      return deadline >= start;
    } else if (end) {
      return deadline <= end;
    }

    return true; // No date filter means all tasks
  }

  /**
   * Calculate aggregated summary for personal report
   */
  calculatePersonalReportSummary(tasks, filters = {}) {
    const summary = {
      totalTasks: tasks.length,
      completedTasks: 0,
      ongoingTasks: 0,
      overdueTasks: 0,
      unassignedTasks: 0,
      completionRate: 0,
      tasksByStatus: {},
      tasksByPriority: {}
    };

    // Count tasks that were due within the selected period for completion rate calculation
    let tasksDueInPeriod = 0;
    let completedTasksDueInPeriod = 0;

    tasks.forEach(task => {
      const status = task.status?.toLowerCase() || 'unassigned';
      const priority = task.priority?.toLowerCase() || 'medium';

      // Count by status
      summary.tasksByStatus[status] = (summary.tasksByStatus[status] || 0) + 1;
      
      // Count by priority
      summary.tasksByPriority[priority] = (summary.tasksByPriority[priority] || 0) + 1;

      // Status categorization
      switch (status) {
        case 'completed':
          summary.completedTasks++;
          break;
        case 'ongoing':
          summary.ongoingTasks++;
          break;
        case 'under review':
          break;
        case 'unassigned':
        default:
          summary.unassignedTasks++;
          break;
      }

      const deadlineStatus = this.getDeadlineStatus(task);
      task._deadlineStatus = deadlineStatus;
      if (deadlineStatus === 'Overdue') {
        summary.overdueTasks++;
      }

      // For completion rate: check if task was due in the selected period
      const isDueInPeriod = this.isTaskDueInPeriod(task, filters.fromDate, filters.toDate);
      if (isDueInPeriod) {
        tasksDueInPeriod++;
        if (status === 'completed') {
          completedTasksDueInPeriod++;
        }
      }
    });

    // Calculate completion rate based on tasks due in the period
    summary.completionRate = tasksDueInPeriod > 0
      ? ((completedTasksDueInPeriod / tasksDueInPeriod) * 100).toFixed(2)
      : '0.00';

    return summary;
  }

  /**
   * Format tasks for report output
   */
  async formatTasksForReport(tasks) {
    const formattedTasks = [];
    const sortedTasks = [...tasks].sort((a, b) => {
      const deadlineA = a.deadline ? new Date(a.deadline) : null;
      const deadlineB = b.deadline ? new Date(b.deadline) : null;

      const isValidA = deadlineA instanceof Date && !Number.isNaN(deadlineA?.getTime());
      const isValidB = deadlineB instanceof Date && !Number.isNaN(deadlineB?.getTime());

      if (isValidA && isValidB) {
        const diff = deadlineA - deadlineB;
        if (diff !== 0) return diff;
      } else if (isValidA && !isValidB) {
        return -1;
      } else if (!isValidA && isValidB) {
        return 1;
      }

      const titleA = (a.title || '').toLowerCase();
      const titleB = (b.title || '').toLowerCase();
      return titleA.localeCompare(titleB);
    });

    for (const task of sortedTasks) {
      // Fetch owner profile
      let ownerProfile = { fullname: 'N/A', email: 'N/A' };
      if (task.owner) {
        try {
          const { data } = await this.supabase
            .from('profiles')
            .select('fullname, email')
            .eq('id', task.owner)
            .single();
          
          if (data) {
            ownerProfile = data;
          }
        } catch (error) {
          console.warn(`Could not fetch owner profile for task ${task.id}`);
        }
      }

      // Fetch creator profile
      let creatorProfile = { fullname: 'N/A' };
      if (task.createdBy) {
        try {
          const { data } = await this.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', task.createdBy)
            .single();
          
          if (data) {
            creatorProfile = data;
          }
        } catch (error) {
          console.warn(`Could not fetch creator profile for task ${task.id}`);
        }
      }

      const deadlineStatus = task._deadlineStatus ?? this.getDeadlineStatus(task);

      formattedTasks.push({
        id: task.id,
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        deadline: task.deadline,
        created_at: task.created_at,
        completed_datetime: task.completed_datetime,
        deadlineStatus,
        owner_profile: {
          fullname: ownerProfile.fullname,
          email: ownerProfile.email
        },
        creator_profile: {
          fullname: creatorProfile.fullname
        },
        project: {
          title: task.project?.title || null
        }
      });
    }

    return formattedTasks;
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
