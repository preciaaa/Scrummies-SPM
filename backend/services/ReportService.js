import { supabaseClient } from '../lib/supabaseClient.js';

class ReportService {
  constructor({ supabase = supabaseClient } = {}) {
    this.supabase = supabase;
    const configuredTimeout = Number.parseInt(process.env.REPORT_SERVICE_QUERY_TIMEOUT_MS ?? '', 10);
    this.queryTimeoutMs = Number.isNaN(configuredTimeout) ? 1500 : Math.max(300, configuredTimeout);
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async withTimeout(promise, timeoutMs = this.queryTimeoutMs, fallbackValue = null) {
    let timeoutId;
    const timeoutPromise = new Promise((resolve, reject) => {
      timeoutId = setTimeout(() => {
        if (fallbackValue !== null) {
          resolve(fallbackValue);
        } else {
          reject(this.createError('Supabase request timed out', 504));
        }
      }, timeoutMs);
    });

    try {
      const result = await Promise.race([promise, timeoutPromise]);
      return result;
    } finally {
      clearTimeout(timeoutId);
    }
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

      const { data, error } = await this.withTimeout(
        query,
        this.queryTimeoutMs,
        { data: [], error: null }
      );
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
      const ownerPromise = this.withTimeout(
        this.supabase.from('task').select('*').eq('owner', employeeId),
        this.queryTimeoutMs,
        { data: [], error: null }
      );

      const collabPromise = this.withTimeout(
        this.supabase.from('task_collaborator').select('task_id').eq('collaborator_id', employeeId),
        this.queryTimeoutMs,
        { data: [], error: null }
      );

      const [ownerResult, collabResult] = await Promise.all([ownerPromise, collabPromise]);

      if (ownerResult.error) throw ownerResult.error;
      if (collabResult.error) throw collabResult.error;

      const ownerTasks = ownerResult.data || [];
      const taskIds = (collabResult.data || []).map((r) => r.task_id);
      let collaboratorTasks = [];

      if (taskIds.length > 0) {
        const taskResult = await this.withTimeout(
          this.supabase.from('task').select('*').in('id', taskIds),
          this.queryTimeoutMs,
          { data: [], error: null }
        );

        if (taskResult.error) throw taskResult.error;

        collaboratorTasks = taskResult.data || [];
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

    const normalizeStatus = (status) =>
      status
        ?.toString()
        .toLowerCase()
        .replace(/[_-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() || '';

    tasks.forEach((task) => {
      const normalizedStatus = normalizeStatus(task.status);

      if (['completed', 'done', 'finished', 'closed'].includes(normalizedStatus)) {
        categories.completed.push(task);
        return;
      }

      if (['ongoing', 'in progress', 'in-progress', 'active', 'working'].includes(normalizedStatus)) {
        categories.inProgress.push(task);
        return;
      }

      if (['under review', 'pending review', 'review', 'in review'].includes(normalizedStatus)) {
        categories.underReview.push(task);
        return;
      }

      if (['unassigned', 'projected', 'backlog', 'todo', 'to do', 'not started', 'pending'].includes(normalizedStatus)) {
        categories.projected.push(task);
        return;
      }

      categories.projected.push(task);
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

  async fetchProjectOwnerDetails(ownerId) {
    const defaultProfile = {
      fullname: 'N/A',
      roleName: 'N/A',
      departmentName: 'N/A'
    };

    if (!ownerId) {
      return defaultProfile;
    }

    try {
      const { data: profileData, error: profileError } = await this.supabase
        .from('profiles')
        .select(`
          id,
          fullname,
          role_id,
          department_id
        `)
        .eq('id', ownerId)
        .single();

      if (profileError || !profileData) {
        if (profileError) {
          console.error(`Error fetching profile for owner ${ownerId}:`, profileError);
        }
        return defaultProfile;
      }

      const ownerProfile = {
        fullname: profileData.fullname || 'N/A',
        roleName: 'N/A',
        departmentName: 'N/A'
      };

      if (profileData.role_id) {
        try {
          const { data: roleData, error: roleError } = await this.supabase
            .from('role')
            .select('name')
            .eq('role_id', profileData.role_id)
            .single();

          if (!roleError && roleData) {
            ownerProfile.roleName = roleData.name || 'N/A';
          } else if (roleError) {
            console.error(`Error fetching role ${profileData.role_id}:`, roleError);
          }
        } catch (roleFetchError) {
          console.error(`Exception fetching role ${profileData.role_id}:`, roleFetchError);
        }
      }

      if (profileData.department_id) {
        try {
          const { data: deptData, error: deptError } = await this.supabase
            .from('department')
            .select('name')
            .eq('dept_id', profileData.department_id)
            .single();

          if (!deptError && deptData) {
            ownerProfile.departmentName = deptData.name || 'N/A';
          } else if (deptError) {
            console.error(`Error fetching department ${profileData.department_id}:`, deptError);
          }
        } catch (deptFetchError) {
          console.error(`Exception fetching department ${profileData.department_id}:`, deptFetchError);
        }
      }

      return ownerProfile;
    } catch (profileFetchError) {
      console.error(`Exception fetching owner profile for ${ownerId}:`, profileFetchError);
      return defaultProfile;
    }
  }

  async fetchProjectTasksForOverview(projectId) {
    if (projectId === null || projectId === undefined) {
      return [];
    }

    try {
      const { data: tasks, error: tasksError } = await this.supabase
        .from('task')
        .select('id, status, deadline, project_id')
        .eq('project_id', projectId);

      if (tasksError) {
        console.error(`Error fetching tasks for project ${projectId}:`, tasksError);
        return [];
      }

      return tasks || [];
    } catch (taskFetchError) {
      console.error(`Exception fetching tasks for project ${projectId}:`, taskFetchError);
      return [];
    }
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

      const projectsList = projects || [];

      if (projectsList.length === 0) {
        return {
          projects: [],
          summary: {
            totalProjects: 0,
            totalTasks: 0,
            totalCompleted: 0,
            totalInReview: 0,
            totalOverdue: 0,
            completionRate: 0
          },
          generatedAt: new Date().toISOString()
        };
      }

      const ownerIds = Array.from(new Set(
        projectsList
          .map((project) => project.owner)
          .filter(Boolean)
      ));

      const profilesById = new Map();
      const fallbackProfileCache = new Map();
      let aggregatedProfilesAvailable = false;

      if (ownerIds.length > 0) {
        const { data: ownerProfiles, error: ownerProfilesError } = await this.supabase
          .from('profiles')
          .select(`
            id,
            fullname,
            role:role_id(role_id, name),
            department:department_id(dept_id, name)
          `)
          .in('id', ownerIds);

        if (ownerProfilesError) {
          console.error('Error fetching project owner profiles:', ownerProfilesError);
        } else if (Array.isArray(ownerProfiles)) {
          aggregatedProfilesAvailable = true;
          for (const profile of ownerProfiles || []) {
            profilesById.set(profile.id, {
              fullname: profile.fullname || 'N/A',
              roleName: profile.role?.name || 'N/A',
              departmentName: profile.department?.name || 'N/A'
            });
          }
        }
      }

      const projectIds = projectsList
        .map((project) => project.id)
        .filter((id) => id !== null && id !== undefined);

      const tasksByProjectId = new Map();
      let aggregatedTasksAvailable = false;

      if (projectIds.length > 0) {
        const { data: projectTasks, error: tasksError } = await this.supabase
          .from('task')
          .select('id, status, deadline, project_id')
          .in('project_id', projectIds);

        if (tasksError) {
          console.error('Error fetching project tasks:', tasksError);
        } else if (Array.isArray(projectTasks)) {
          aggregatedTasksAvailable = true;
          for (const task of projectTasks || []) {
            if (!tasksByProjectId.has(task.project_id)) {
              tasksByProjectId.set(task.project_id, []);
            }
            tasksByProjectId.get(task.project_id).push(task);
          }
        }
      }

      const now = new Date();
      const normalizeStatus = (status) => (status || '').toLowerCase();

      const defaultOwnerProfile = {
        fullname: 'N/A',
        roleName: 'N/A',
        departmentName: 'N/A'
      };

      const projectsData = [];

      for (const project of projectsList) {
        let ownerProfile = profilesById.get(project.owner) || defaultOwnerProfile;

        if (!aggregatedProfilesAvailable && project.owner) {
          if (fallbackProfileCache.has(project.owner)) {
            ownerProfile = fallbackProfileCache.get(project.owner);
          } else {
            const fetchedProfile = await this.fetchProjectOwnerDetails(project.owner);
            profilesById.set(project.owner, fetchedProfile);
            fallbackProfileCache.set(project.owner, fetchedProfile);
            ownerProfile = fetchedProfile;
          }
        }

        let tasks = [];

        if (aggregatedTasksAvailable && tasksByProjectId.has(project.id)) {
          tasks = tasksByProjectId.get(project.id) || [];
        } else {
          const fetchedTasks = await this.fetchProjectTasksForOverview(project.id);
          tasksByProjectId.set(project.id, fetchedTasks);
          tasks = fetchedTasks;
        }

        if (!Array.isArray(tasks)) {
          tasks = [];
        }

        const completedCount = tasks.filter((task) => normalizeStatus(task.status) === 'completed').length;
        const inReviewCount = tasks.filter((task) => normalizeStatus(task.status) === 'under review').length;
        const overdueCount = tasks.filter((task) => {
          if (!task.deadline) {
            return false;
          }

          if (normalizeStatus(task.status) === 'completed') {
            return false;
          }

          const deadlineDate = new Date(task.deadline);
          return Number.isFinite(deadlineDate.valueOf()) && deadlineDate < now;
        }).length;

        projectsData.push({
          projectId: project.id,
          projectTitle: project.title,
          projectDescription: project.description || 'N/A',
          projectOwner: ownerProfile.fullname,
          ownerRole: ownerProfile.roleName,
          ownerDepartment: ownerProfile.departmentName,
          totalTasks: tasks.length,
          completedTasks: completedCount,
          inReviewTasks: inReviewCount,
          overdueTasks: overdueCount
        });
      }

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

  /**
   * Generate department report with non-project tasks and department-level insights
   * Access: Directors only (role_id = 1)
   */
  async generateDepartmentReport(filters) {
    try {
      const { 
        requestingUserId, 
        fromDate, 
        toDate, 
        outputFormat = 'pdf'
      } = filters;

      // Validate access and get director's department
      const directorProfile = await this.validateDepartmentReportAccess(requestingUserId);

      // Fetch department tasks
      const tasks = await this.fetchDepartmentTasks({
        departmentId: directorProfile.department_id,
        fromDate,
        toDate
      });

      // Calculate aggregated summary
      const summary = await this.calculateDepartmentReportSummary(tasks, filters);

      // Format tasks for report
      const formattedTasks = await this.formatTasksForDepartmentReport(tasks);

      return {
        department: {
          id: directorProfile.department_id,
          name: directorProfile.department?.name || 'N/A'
        },
        directorProfile: {
          id: directorProfile.id,
          fullname: directorProfile.fullname,
          email: directorProfile.email
        },
        tasks: formattedTasks,
        summary,
        filters: {
          fromDate,
          toDate,
          outputFormat
        },
        generatedAt: new Date().toISOString(),
        totalRecords: formattedTasks.length
      };
    } catch (error) {
      console.error('❌ Error generating department report:', error);
      throw this.createError(error.message || 'Failed to generate department report');
    }
  }

  /**
   * Validate access for department report generation - Directors only
   */
  async validateDepartmentReportAccess(requestingUserId) {
    try {
      const { data: directorProfile, error } = await this.supabase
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
        .eq('id', requestingUserId)
        .single();

      if (error) {
        throw this.createError('Unable to verify user permissions', 403);
      }

      // Only directors (role_id = 1) can access department reports
      if (directorProfile.role_id !== 1) {
        throw this.createError('Insufficient permissions. Only directors can access department reports.', 403);
      }

      if (!directorProfile.department_id) {
        throw this.createError('Director must belong to a department to generate department reports', 400);
      }

      return directorProfile;
    } catch (error) {
      if (error.statusCode) throw error;
      throw this.createError(`Failed to validate access: ${error.message}`, 403);
    }
  }

  /**
   * Fetch department tasks (non-project tasks only)
   */
  async fetchDepartmentTasks(filters) {
    try {
      const { departmentId, fromDate, toDate } = filters;

      const selectFields = `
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
        project:project_id (
          id,
          title
        )
      `;

      // Get users from the same department with role information
      const { data: departmentUsers, error: usersError } = await this.supabase
        .from('profiles')
        .select('id, role_id')
        .eq('department_id', departmentId);

      if (usersError) throw usersError;

      if (!departmentUsers || departmentUsers.length === 0) {
        return []; // No users in department
      }

      const managerEmployeeIds = departmentUsers
        .filter(user => [2, 3].includes(user.role_id))
        .map(user => user.id);

      const departmentMemberIds = departmentUsers.map(user => user.id);

      const tasksMap = new Map();

      // Fetch tasks assigned to department managers and employees (includes project tasks)
      if (managerEmployeeIds.length > 0) {
        const { data: ownedTasks, error: ownedError } = await this.supabase
          .from('task')
          .select(selectFields)
          .in('owner', managerEmployeeIds);

        if (ownedError) throw ownedError;

        for (const task of ownedTasks || []) {
          tasksMap.set(task.id, task);
        }
      }

      // Include unassigned tasks created by department members
      if (departmentMemberIds.length > 0) {
        const { data: unassignedTasks, error: unassignedError } = await this.supabase
          .from('task')
          .select(selectFields)
          .is('owner', null)
          .in('createdBy', departmentMemberIds);

        if (unassignedError) throw unassignedError;

        for (const task of unassignedTasks || []) {
          tasksMap.set(task.id, task);
        }
      }

      let tasks = Array.from(tasksMap.values());

      if (fromDate || toDate) {
        const normalizeBoundary = (value, isEnd = false) => {
          if (!value) return null;
          const date = new Date(value);
          if (Number.isNaN(date.getTime())) return null;
          if (isEnd) {
            date.setHours(23, 59, 59, 999);
          } else {
            date.setHours(0, 0, 0, 0);
          }
          return date;
        };

        const from = normalizeBoundary(fromDate);
        const to = normalizeBoundary(toDate, true);

        const dateMatchesRange = (dateValue) => {
          if (!dateValue) return false;
          const date = new Date(dateValue);
          if (Number.isNaN(date.getTime())) return false;
          if (from && date < from) return false;
          if (to && date > to) return false;
          return true;
        };

        tasks = tasks.filter(task => {
          const hasDateInfo = Boolean(task.created_at) || Boolean(task.deadline);
          const createdInRange = dateMatchesRange(task.created_at);
          const deadlineInRange = dateMatchesRange(task.deadline);

          if (!hasDateInfo) {
            return true;
          }

          // Include task if either created_at or deadline falls within range
          return createdInRange || deadlineInRange;
        });
      }

      // Sort tasks by deadline (ascending, nulls last), then by title
      tasks.sort((a, b) => {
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

      return tasks;
    } catch (error) {
      throw this.createError(`Failed to fetch department tasks: ${error.message}`);
    }
  }

  /**
   * Calculate aggregated summary for department report
   */
  async calculateDepartmentReportSummary(tasks, filters = {}) {
    const summary = {
      totalTasks: tasks.length,
      completedTasks: 0,
      ongoingTasks: 0,
      overdueTasks: 0,
      unassignedTasks: 0,
      underReviewTasks: 0,
      averageCompletionTime: 0,
      completedOnTime: 0,
      completedLate: 0,
      completionRate: 0,
      tasksByStatus: {},
      tasksByPriority: {},
      tasksByRole: {
        manager: 0,
        employee: 0,
        unknown: 0
      },
      tasksCreatedOverTime: {}
    };

    let completionTimes = [];

    // We need to fetch role information for each task owner
    for (const task of tasks) {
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
          // Calculate completion time if available
          if (task.created_at && task.completed_datetime) {
            const createdDate = new Date(task.created_at);
            const completedDate = new Date(task.completed_datetime);
            const diffTime = Math.abs(completedDate - createdDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            completionTimes.push(diffDays);
          }
          break;
        case 'ongoing':
          summary.ongoingTasks++;
          break;
        case 'under review':
          summary.underReviewTasks++;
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
      } else if (deadlineStatus === 'Completed on time') {
        summary.completedOnTime++;
      } else if (deadlineStatus === 'Completed late') {
        summary.completedLate++;
      }

      // Track when tasks were created for trend analysis
      if (task.created_at) {
        const createdDate = new Date(task.created_at);
        const weekKey = this.getWeekKey(createdDate);
        summary.tasksCreatedOverTime[weekKey] = (summary.tasksCreatedOverTime[weekKey] || 0) + 1;
      }

      // Count tasks by role (fetch owner's role)
      if (task.owner) {
        try {
          const { data: ownerData } = await this.supabase
            .from('profiles')
            .select('role_id')
            .eq('id', task.owner)
            .single();

          if (ownerData) {
            // role_id: 1 = Director, 2 = Manager, 3 = Employee
            switch (ownerData.role_id) {
              case 2:
                summary.tasksByRole.manager++;
                break;
              case 3:
                summary.tasksByRole.employee++;
                break;
              default:
                summary.tasksByRole.unknown++;
                break;
            }
          } else {
            summary.tasksByRole.unknown++;
          }
        } catch (error) {
          console.warn(`Could not fetch role for task owner ${task.owner}`);
          summary.tasksByRole.unknown++;
        }
      } else {
        summary.tasksByRole.unknown++;
      }
    }

    // Calculate average completion time
    if (completionTimes.length > 0) {
      summary.averageCompletionTime = Math.round(
        completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length
      );
    }

    summary.completionRate = summary.totalTasks > 0
      ? ((summary.completedTasks / summary.totalTasks) * 100).toFixed(2)
      : '0.00';

    return summary;
  }

  /**
   * Format tasks for department report output with role information
   */
  async formatTasksForDepartmentReport(tasks) {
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
      // Fetch owner profile with role information
      let ownerProfile = { fullname: 'N/A', email: 'N/A', role: { name: 'N/A' } };
      if (task.owner) {
        try {
          const { data } = await this.supabase
            .from('profiles')
            .select(`
              fullname, 
              email,
              role_id,
              role:role_id(name)
            `)
            .eq('id', task.owner)
            .single();
          
          if (data) {
            ownerProfile = {
              fullname: data.fullname || 'N/A',
              email: data.email || 'N/A',
              role: { name: data.role?.name || 'N/A' }
            };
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
            creatorProfile = { fullname: data.fullname || 'N/A' };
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
          email: ownerProfile.email,
          role: {
            name: ownerProfile.role.name
          }
        },
        creator_profile: {
          fullname: creatorProfile.fullname
        },
        project: task.project
          ? {
              id: task.project.id ?? null,
              title: task.project.title || null
            }
          : null
      });
    }

    return formattedTasks;
  }

  /**
   * Helper method to get week key for trend analysis
   */
  getWeekKey(date) {
    const year = date.getFullYear();
    const firstDayOfYear = new Date(year, 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    const weekNumber = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
    return `${year}-W${weekNumber.toString().padStart(2, '0')}`;
  }

  /**
   * Generate project report with project tasks and project-level insights
   * Access: All project members (owner and collaborators)
   */
  async generateProjectReport(filters) {
    try {
      const { 
        requestingUserId, 
        projectId,
        fromDate, 
        toDate, 
        outputFormat = 'pdf'
      } = filters;

      // Validate access and get project details
      const projectDetails = await this.validateProjectReportAccess(requestingUserId, projectId);

      // Fetch project tasks
      const tasks = await this.fetchProjectTasks({
        projectId,
        fromDate,
        toDate
      });

      // Calculate aggregated summary
      const summary = await this.calculateProjectReportSummary(tasks, filters);

      // Format tasks for report
      const formattedTasks = await this.formatTasksForProjectReport(tasks);

      return {
        project: {
          id: projectDetails.id,
          title: projectDetails.title,
          description: projectDetails.description
        },
        projectOwner: {
          id: projectDetails.owner_profile?.id || 'N/A',
          fullname: projectDetails.owner_profile?.fullname || 'N/A',
          email: projectDetails.owner_profile?.email || 'N/A'
        },
        requestingUser: {
          id: projectDetails.requesting_user.id,
          fullname: projectDetails.requesting_user.fullname,
          email: projectDetails.requesting_user.email,
          role: projectDetails.requesting_user.role
        },
        tasks: formattedTasks,
        summary,
        filters: {
          fromDate,
          toDate,
          outputFormat
        },
        generatedAt: new Date().toISOString(),
        totalRecords: formattedTasks.length
      };
    } catch (error) {
      console.error('❌ Error generating project report:', error);
      throw this.createError(error.message || 'Failed to generate project report');
    }
  }

  /**
   * Get list of projects that the user is a member of (owner or collaborator)
   */
  async getUserProjects(userId) {
    try {
      // Get projects where user is the owner
      const { data: ownedProjects, error: ownedError } = await this.supabase
        .from('project')
        .select('id, title, description')
        .eq('owner', userId);

      if (ownedError) throw ownedError;

      // Get projects where user is a collaborator
      const { data: collaborations, error: collabError } = await this.supabase
        .from('project_collaborator')
        .select(`
          project_id,
          project:project_id(id, title, description)
        `)
        .eq('collaborator_id', userId);

      if (collabError) throw collabError;

      // Extract project details from collaborations
      const collaboratedProjects = collaborations
        .filter(collab => collab.project)
        .map(collab => collab.project);

      // Combine and deduplicate projects
      const allProjects = [...ownedProjects, ...collaboratedProjects];
      const uniqueProjects = Array.from(
        new Map(allProjects.map(project => [project.id, project])).values()
      );

      return uniqueProjects.sort((a, b) => a.title.localeCompare(b.title));
    } catch (error) {
      console.error('❌ Error fetching user projects:', error);
      throw this.createError('Failed to fetch user projects');
    }
  }

  /**
   * Validate access for project report generation - All project members
   */
  async validateProjectReportAccess(requestingUserId, projectId) {
    try {
      // Fetch project details
      const { data: project, error: projectError } = await this.supabase
        .from('project')
        .select(`
          id,
          title,
          description,
          owner
        `)
        .eq('id', projectId)
        .single();

      if (projectError || !project) {
        throw this.createError('Project not found', 404);
      }

      // Check if user is the project owner
      const isOwner = project.owner === requestingUserId;

      // Check if user is a collaborator
      let isCollaborator = false;
      if (!isOwner) {
        const { data: collaboration, error: collabError } = await this.supabase
          .from('project_collaborator')
          .select('collaborator_id')
          .eq('project_id', projectId)
          .eq('collaborator_id', requestingUserId)
          .single();

        if (!collabError && collaboration) {
          isCollaborator = true;
        }
      }

      // User must be either owner or collaborator
      if (!isOwner && !isCollaborator) {
        throw this.createError('Insufficient permissions. Only project members can access project reports.', 403);
      }

      // Fetch owner profile
      let ownerProfile = null;
      if (project.owner) {
        try {
          const { data: ownerData } = await this.supabase
            .from('profiles')
            .select('id, fullname, email')
            .eq('id', project.owner)
            .single();
          
          if (ownerData) {
            ownerProfile = ownerData;
          }
        } catch (error) {
          console.warn(`Could not fetch owner profile for project ${projectId}`);
        }
      }

      // Fetch requesting user profile
      const { data: requestingUser, error: userError } = await this.supabase
        .from('profiles')
        .select(`
          id,
          fullname,
          email,
          role:role_id(name)
        `)
        .eq('id', requestingUserId)
        .single();

      if (userError) {
        throw this.createError('Unable to verify user information', 403);
      }

      return {
        ...project,
        owner_profile: ownerProfile,
        requesting_user: {
          id: requestingUser.id,
          fullname: requestingUser.fullname,
          email: requestingUser.email,
          role: requestingUser.role?.name || 'N/A'
        },
        user_role: isOwner ? 'owner' : 'collaborator'
      };
    } catch (error) {
      if (error.statusCode) throw error;
      throw this.createError(`Failed to validate access: ${error.message}`, 403);
    }
  }

  /**
   * Fetch project tasks (project tasks only)
   */
  async fetchProjectTasks(filters) {
    try {
      const { projectId, fromDate, toDate } = filters;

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
          createdBy
        `)
        .eq('project_id', projectId); // Only tasks from this project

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

      const { data, error } = await query
        .order('deadline', { ascending: true, nullsLast: true })
        .order('title', { ascending: true });

      if (error) throw error;

      return data || [];
    } catch (error) {
      throw this.createError(`Failed to fetch project tasks: ${error.message}`);
    }
  }

  /**
   * Calculate aggregated summary for project report
   */
  async calculateProjectReportSummary(tasks, filters = {}) {
    const now = new Date();
    
    const summary = {
      totalTasks: tasks.length,
      completedTasks: 0,
      ongoingTasks: 0,
      overdueTasks: 0,
      unassignedTasks: 0,
      underReviewTasks: 0,
      completedOnTime: 0,
      completedLate: 0,
      completionRate: 0,
      averageCompletionTimePerMember: {},
      tasksByStatus: {},
      tasksByPriority: {},
      tasksByAssignee: {},
      tasksCreatedOverTime: {}
    };

    // Track completion times per member for average calculation
    const memberCompletionTimes = {};

    // We need to fetch assignee information for each task owner
    for (const task of tasks) {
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
          summary.underReviewTasks++;
          break;
        case 'unassigned':
        default:
          summary.unassignedTasks++;
          break;
      }

      // Check deadline status
      const deadlineStatus = this.getDeadlineStatus(task);
      task._deadlineStatus = deadlineStatus;
      
      if (deadlineStatus === 'Overdue') {
        summary.overdueTasks++;
      } else if (deadlineStatus === 'Completed on time') {
        summary.completedOnTime++;
      } else if (deadlineStatus === 'Completed late') {
        summary.completedLate++;
      }

      // Track when tasks were created for trend analysis
      if (task.created_at) {
        const createdDate = new Date(task.created_at);
        const weekKey = this.getWeekKey(createdDate);
        summary.tasksCreatedOverTime[weekKey] = (summary.tasksCreatedOverTime[weekKey] || 0) + 1;
      }

      // Determine the task owner (for counting tasks by project member)
      let taskOwner = null;
      
      if (task.owner) {
        try {
          const { data: ownerData } = await this.supabase
            .from('profiles')
            .select('id, fullname')
            .eq('id', task.owner)
            .single();

          if (ownerData) {
            taskOwner = {
              id: ownerData.id,
              name: ownerData.fullname || 'Unknown'
            };
          }
        } catch (error) {
          console.warn(`Could not fetch owner for task ${task.id}`);
        }
      }
      
      // If task has no owner or owner not found, count towards creator (task owner concept)
      if (!taskOwner && task.createdBy) {
        try {
          const { data: creatorData } = await this.supabase
            .from('profiles')
            .select('id, fullname')
            .eq('id', task.createdBy)
            .single();

          if (creatorData) {
            taskOwner = {
              id: creatorData.id,
              name: creatorData.fullname || 'Unknown'
            };
          }
        } catch (error) {
          console.warn(`Could not fetch creator for task ${task.id}`);
        }
      }

      // Count tasks by project member
      if (taskOwner) {
        const ownerName = taskOwner.name;
        const ownerId = taskOwner.id;
        
        summary.tasksByAssignee[ownerName] = (summary.tasksByAssignee[ownerName] || 0) + 1;

        // Calculate completion time per member for completed tasks
        if (status === 'completed' && task.created_at && task.completed_datetime) {
          const createdDate = new Date(task.created_at);
          const completedDate = new Date(task.completed_datetime);
          const diffTime = Math.abs(completedDate - createdDate);
          const diffDays = diffTime / (1000 * 60 * 60 * 24); // Keep as decimal for accuracy

          if (!memberCompletionTimes[ownerName]) {
            memberCompletionTimes[ownerName] = [];
          }
          memberCompletionTimes[ownerName].push(diffDays);
        }
      } else {
        summary.tasksByAssignee['Unknown'] = (summary.tasksByAssignee['Unknown'] || 0) + 1;
      }
    }

    // Calculate completion rate (completed tasks / total tasks * 100)
    summary.completionRate = summary.totalTasks > 0
      ? ((summary.completedTasks / summary.totalTasks) * 100).toFixed(2)
      : '0.00';

    // Calculate average completion time per project member
    for (const [memberName, completionTimes] of Object.entries(memberCompletionTimes)) {
      if (completionTimes.length > 0) {
        const avgTime = completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length;
        summary.averageCompletionTimePerMember[memberName] = Math.round(avgTime);
      }
    }

    return summary;
  }

  /**
   * Format tasks for project report output with assignee information
   */
  async formatTasksForProjectReport(tasks) {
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
            ownerProfile = {
              fullname: data.fullname || 'N/A',
              email: data.email || 'N/A'
            };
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
            creatorProfile = { fullname: data.fullname || 'N/A' };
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
        deadlineStatus: deadlineStatus,
        owner_profile: {
          fullname: ownerProfile.fullname,
          email: ownerProfile.email
        },
        creator_profile: {
          fullname: creatorProfile.fullname
        },
        project: task.project || null
      });
    }

    return formattedTasks;
  }

  /**
   * Generate team report for managers - shows tasks of employees in the same department
   * Access: Managers only (role_id = 2)
   */
  async generateTeamReport(filters) {
    try {
      const { 
        requestingUserId, 
        fromDate, 
        toDate, 
        outputFormat = 'pdf'
      } = filters;

      // Validate access and get manager's department
      const managerProfile = await this.validateTeamReportAccess(requestingUserId);

      // Fetch team tasks (tasks of employees in the same department)
      const tasks = await this.fetchTeamTasks({
        departmentId: managerProfile.department_id,
        fromDate,
        toDate
      });

      // Calculate aggregated summary
      const summary = await this.calculateTeamReportSummary(tasks, filters);

      // Format tasks for report
      const formattedTasks = await this.formatTasksForTeamReport(tasks);

      return {
        department: {
          id: managerProfile.department_id,
          name: managerProfile.department?.name || 'N/A'
        },
        managerProfile: {
          id: managerProfile.id,
          fullname: managerProfile.fullname,
          email: managerProfile.email
        },
        tasks: formattedTasks,
        summary,
        filters: {
          fromDate,
          toDate,
          outputFormat
        },
        generatedAt: new Date().toISOString(),
        totalRecords: formattedTasks.length
      };
    } catch (error) {
      console.error('❌ Error generating team report:', error);
      throw this.createError(error.message || 'Failed to generate team report');
    }
  }

  /**
   * Validate access for team report generation - Managers only
   */
  async validateTeamReportAccess(requestingUserId) {
    try {
      const { data: managerProfile, error } = await this.supabase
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
        .eq('id', requestingUserId)
        .single();

      if (error) {
        throw this.createError('Unable to verify user permissions', 403);
      }

      // Only managers (role_id = 2) can access team reports
      if (managerProfile.role_id !== 2) {
        throw this.createError('Insufficient permissions. Only managers can access team reports.', 403);
      }

      if (!managerProfile.department_id) {
        throw this.createError('Manager must belong to a department to generate team reports', 400);
      }

      return managerProfile;
    } catch (error) {
      if (error.statusCode) throw error;
      throw this.createError(`Failed to validate access: ${error.message}`, 403);
    }
  }

  /**
   * Fetch team tasks (tasks assigned to employees in the same department)
   */
  async fetchTeamTasks(filters) {
    try {
      const { departmentId, fromDate, toDate } = filters;

      const selectFields = `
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
        project:project_id (
          id,
          title
        )
      `;

      // Get employees from the same department (role_id = 3 for employees)
      const { data: employees, error: employeesError } = await this.supabase
        .from('profiles')
        .select('id')
        .eq('department_id', departmentId)
        .eq('role_id', 3); // Only employees

      if (employeesError) throw employeesError;

      if (!employees || employees.length === 0) {
        return []; // No employees in department
      }

      const employeeIds = employees.map(emp => emp.id);

      // Fetch all tasks assigned to employees
      let query = this.supabase
        .from('task')
        .select(selectFields)
        .in('owner', employeeIds);

      // Apply date filters if provided
      if (fromDate) {
        query = query.gte('created_at', fromDate);
      }

      if (toDate) {
        // Add one day to include the entire toDate
        const adjustedToDate = new Date(toDate);
        adjustedToDate.setDate(adjustedToDate.getDate() + 1);
        query = query.lt('created_at', adjustedToDate.toISOString().split('T')[0]);
      }

      const { data: tasks, error: tasksError } = await query;

      if (tasksError) throw tasksError;

      // Sort tasks by deadline (ascending, nulls last), then by title
      const sortedTasks = (tasks || []).sort((a, b) => {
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

      return sortedTasks;
    } catch (error) {
      throw this.createError(`Failed to fetch team tasks: ${error.message}`);
    }
  }

  /**
   * Calculate aggregated summary for team report
   */
  async calculateTeamReportSummary(tasks, filters = {}) {
    const summary = {
      totalTasks: tasks.length,
      completedTasks: 0,
      ongoingTasks: 0,
      overdueTasks: 0,
      unassignedTasks: 0,
      underReviewTasks: 0,
      averageCompletionTime: 0,
      completedOnTime: 0,
      completedLate: 0,
      completionRate: 0,
      tasksByStatus: {},
      tasksByPriority: {},
      tasksByEmployee: {},
      averageCompletionTimePerEmployee: {},
      tasksCreatedOverTime: {}
    };

    let completionTimes = [];
    const employeeCompletionTimes = {}; // Track per-employee completion times

    for (const task of tasks) {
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
          // Calculate completion time if available
          if (task.created_at && task.completed_datetime) {
            const createdDate = new Date(task.created_at);
            const completedDate = new Date(task.completed_datetime);
            const diffTime = Math.abs(completedDate - createdDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            completionTimes.push(diffDays);

            // Track per-employee completion time
            if (task.owner) {
              const { data: ownerData } = await this.supabase
                .from('profiles')
                .select('fullname')
                .eq('id', task.owner)
                .single();

              const employeeName = ownerData?.fullname || 'Unknown Employee';
              if (!employeeCompletionTimes[employeeName]) {
                employeeCompletionTimes[employeeName] = [];
              }
              employeeCompletionTimes[employeeName].push(diffDays);
            }
          }
          break;
        case 'ongoing':
          summary.ongoingTasks++;
          break;
        case 'under review':
          summary.underReviewTasks++;
          break;
        case 'unassigned':
        default:
          summary.unassignedTasks++;
          break;
      }

      // Get deadline status
      const deadlineStatus = this.getDeadlineStatus(task);
      task._deadlineStatus = deadlineStatus;

      if (deadlineStatus === 'Overdue') {
        summary.overdueTasks++;
      } else if (deadlineStatus === 'Completed on time') {
        summary.completedOnTime++;
      } else if (deadlineStatus === 'Completed late') {
        summary.completedLate++;
      }

      // Track when tasks were created for trend analysis
      if (task.created_at) {
        const createdDate = new Date(task.created_at);
        const weekKey = this.getWeekKey(createdDate);
        summary.tasksCreatedOverTime[weekKey] = (summary.tasksCreatedOverTime[weekKey] || 0) + 1;
      }

      // Count tasks by employee
      if (task.owner) {
        try {
          const { data: ownerData } = await this.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', task.owner)
            .single();

          const employeeName = ownerData?.fullname || 'Unknown Employee';
          summary.tasksByEmployee[employeeName] = (summary.tasksByEmployee[employeeName] || 0) + 1;
        } catch (error) {
          console.warn(`Could not fetch employee name for task owner ${task.owner}`);
          summary.tasksByEmployee['Unknown Employee'] = (summary.tasksByEmployee['Unknown Employee'] || 0) + 1;
        }
      } else {
        summary.tasksByEmployee['Unassigned'] = (summary.tasksByEmployee['Unassigned'] || 0) + 1;
      }
    }

    // Calculate average completion time
    if (completionTimes.length > 0) {
      summary.averageCompletionTime = Math.round(
        completionTimes.reduce((sum, time) => sum + time, 0) / completionTimes.length
      );
    }

    // Calculate average completion time per employee
    for (const [employeeName, times] of Object.entries(employeeCompletionTimes)) {
      if (times.length > 0) {
        const avgTime = Math.round(times.reduce((sum, time) => sum + time, 0) / times.length);
        summary.averageCompletionTimePerEmployee[employeeName] = avgTime;
      }
    }

    // Calculate completion rate
    summary.completionRate = summary.totalTasks > 0
      ? ((summary.completedTasks / summary.totalTasks) * 100).toFixed(2)
      : '0.00';

    return summary;
  }

  /**
   * Format tasks for team report output
   */
  async formatTasksForTeamReport(tasks) {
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
            ownerProfile = { 
              fullname: data.fullname || 'N/A',
              email: data.email || 'N/A'
            };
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
            creatorProfile = { fullname: data.fullname || 'N/A' };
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
        deadlineStatus: deadlineStatus,
        owner_profile: {
          fullname: ownerProfile.fullname,
          email: ownerProfile.email
        },
        creator_profile: {
          fullname: creatorProfile.fullname
        },
        project: task.project || null
      });
    }

    return formattedTasks;
  }

  /**
   * Fetch all unique tasks in the organization within a date range
   * This ensures accurate task counting without duplicates
   */
  async fetchAllUniqueTasks(fromDate, toDate) {
    try {
      let query = this.supabase
        .from('task')
        .select('*');

      // Apply date filtering if provided
      if (fromDate || toDate) {
        if (fromDate && toDate) {
          query = query.gte('created_at', fromDate).lte('created_at', toDate);
        } else if (fromDate) {
          query = query.gte('created_at', fromDate);
        } else if (toDate) {
          query = query.lte('created_at', toDate);
        }
      }

      const result = await this.withTimeout(
        query,
        this.queryTimeoutMs * 2, // Give more time for large datasets
        { data: [], error: null }
      );

      if (result.error) {
        console.error('❌ Error fetching unique tasks:', result.error);
        throw result.error;
      }

      return result.data || [];
    } catch (error) {
      console.error('❌ Error in fetchAllUniqueTasks:', error);
      return [];
    }
  }

  /**
   * Generate organization-wide summary report for HR and Admin / MD
   * Access: HR and Admin department / MD only (department_id = 3, 0)
   */
  async generateOrganizationSummaryReport(filters) {
    try {
      const { fromDate, toDate } = filters;

      console.log('📊 Generating organization summary report...');

      // 1. Fetch all unique tasks (to get accurate total count)
      const uniqueTasks = await this.fetchAllUniqueTasks(fromDate, toDate);

      console.log(`✅ Fetched ${uniqueTasks.length} unique tasks`);

      // 2. Fetch all employees with task statistics (all departments)
      const employeeReport = await this.generateEmployeeReport({
        departmentId: null, // Get all departments
        startDate: fromDate,
        endDate: toDate
      });

      console.log(`✅ Fetched ${employeeReport.summary.totalEmployees} employees`);

      // 3. Fetch all projects overview
      const projectsReport = await this.generateProjectsOverviewReport();

      console.log(`✅ Fetched ${projectsReport.summary.totalProjects} projects`);

      // 4. Calculate organization-wide metrics using unique tasks
      const organizationMetrics = this.calculateOrganizationMetrics(
        employeeReport,
        projectsReport,
        uniqueTasks
      );

      console.log('✅ Calculated organization metrics');

      // 5. Analyze department performance
      const departmentAnalysis = this.analyzeDepartmentPerformance(
        employeeReport.employees
      );

      console.log(`✅ Analyzed ${departmentAnalysis.length} departments`);

      // 6. Analyze employee utilization
      const utilizationAnalysis = this.analyzeEmployeeUtilization(
        employeeReport.employees
      );

      console.log('✅ Analyzed employee utilization');

      // 7. Calculate trends (if date range allows)
      const trends = await this.calculateProductivityTrends(fromDate, toDate);

      if (trends) {
        console.log('✅ Calculated productivity trends');
      }

      return {
        executiveSummary: organizationMetrics,
        departmentBreakdown: departmentAnalysis,
        employeeUtilization: utilizationAnalysis,
        projectPortfolio: {
          summary: projectsReport.summary,
          projectsByDepartment: this.groupProjectsByDepartment(projectsReport.projects)
        },
        trends,
        filters: { fromDate, toDate },
        generatedAt: new Date().toISOString(),
        generatedFor: 'HR and Admin Department or MD'
      };
    } catch (error) {
      console.error('❌ Error generating organization summary:', error);
      throw this.createError('Failed to generate organization summary report');
    }
  }

  /**
   * Calculate organization-wide metrics
   */
  /**
   * Calculate organization-wide metrics from unique tasks
   * Note: We cannot simply sum employeeReport.summary.grandTotal because tasks
   * can be shared between employees (owner + collaborators), causing duplicates.
   * This method should be called with actual unique task data.
  */
  calculateOrganizationMetrics(employeeReport, projectsReport, uniqueTasks) {
    // Use organization-wide categorization to keep totals aligned with status buckets
    const categorizedTasks = this.categorizeTasksByStatus(uniqueTasks);
    const totalTasks = uniqueTasks.length;
    const completedTasks = categorizedTasks.completed.length;
    const inProgressTasks = categorizedTasks.inProgress.length;
    const underReviewTasks = categorizedTasks.underReview.length;
    const unassignedTasks = categorizedTasks.projected.length;

    return {
      totalEmployees: employeeReport.summary.totalEmployees,
      totalProjects: projectsReport.summary.totalProjects,
      totalTasks: totalTasks,
      completedTasks: completedTasks,
      inProgressTasks: inProgressTasks,
      underReviewTasks: underReviewTasks,
      unassignedTasks: unassignedTasks,
      completionRate: totalTasks > 0 
        ? ((completedTasks / totalTasks) * 100).toFixed(2)
        : '0.00',
      overdueTasks: this.calculateTotalOverdueTasks(uniqueTasks),
      averageTasksPerEmployee: totalTasks > 0 && employeeReport.summary.totalEmployees > 0
        ? (totalTasks / employeeReport.summary.totalEmployees).toFixed(1)
        : '0.0'
    };
  }

  /**
   * Calculate total overdue tasks across organization
   * Uses actual task data with deadline information
   */
  calculateTotalOverdueTasks(uniqueTasks) {
    const now = new Date();
    let overdueCount = 0;

    uniqueTasks.forEach(task => {
      // Task is overdue if:
      // 1. Has a deadline
      // 2. Deadline has passed
      // 3. Status is not "Completed"
      if (task.deadline && task.status !== 'Completed') {
        const deadline = new Date(task.deadline);
        if (deadline < now) {
          overdueCount++;
        }
      }
    });

    return overdueCount;
  }

  /**
   * Analyze department performance
   */
  analyzeDepartmentPerformance(employees) {
    const deptMap = new Map();
    
    employees.forEach(emp => {
      const dept = emp.department;
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          name: dept,
          employeeCount: 0,
          totalTasks: 0,
          completedTasks: 0,
          inProgressTasks: 0,
          underReviewTasks: 0,
          unassignedTasks: 0
        });
      }
      
      const deptData = deptMap.get(dept);
      deptData.employeeCount++;
      deptData.totalTasks += emp.totalTasks;
      deptData.completedTasks += emp.completedTasks;
      deptData.inProgressTasks += emp.inProgressTasks;
      deptData.underReviewTasks += emp.underReviewTasks;
      deptData.unassignedTasks += emp.projectedTasks;
    });

    // Convert to array and calculate derived metrics
    return Array.from(deptMap.values()).map(dept => ({
      ...dept,
      completionRate: dept.totalTasks > 0 
        ? ((dept.completedTasks / dept.totalTasks) * 100).toFixed(2)
        : '0.00',
      tasksPerEmployee: dept.employeeCount > 0 
        ? (dept.totalTasks / dept.employeeCount).toFixed(1)
        : '0.0',
      averageCompletedPerEmployee: dept.employeeCount > 0
        ? (dept.completedTasks / dept.employeeCount).toFixed(1)
        : '0.0'
    })).sort((a, b) => b.totalTasks - a.totalTasks); // Sort by total tasks descending
  }

  /**
   * Analyze employee utilization across organization
   */
  analyzeEmployeeUtilization(employees) {
    if (employees.length === 0) {
      return {
        averageTasksPerEmployee: '0.0',
        utilizationThreshold: '0.0',
        underUtilized: [],
        normal: [],
        normalUtilization: [],
        overloaded: [],
        statistics: {
          underUtilizedCount: 0,
          normalCount: 0,
          overloadedCount: 0,
          underUtilizedPercentage: '0.00',
          normalPercentage: '0.00',
          overloadedPercentage: '0.00'
        }
      };
    }

    const totalTasks = employees.reduce((sum, e) => sum + e.totalTasks, 0);
    const avgTasks = totalTasks / employees.length;
    const threshold = avgTasks * 0.3; // 30% deviation from average
    
    const underUtilized = employees.filter(e => e.totalTasks < Math.max(1, avgTasks - threshold));
    const overloaded = employees.filter(e => e.totalTasks > avgTasks + threshold);
    const normal = employees.filter(e => 
      e.totalTasks >= Math.max(1, avgTasks - threshold) && 
      e.totalTasks <= avgTasks + threshold
    );

    const formatEmployee = (e) => ({
      employeeId: e.employeeId,
      employeeName: e.employeeName,
      department: e.department,
      totalTasks: e.totalTasks,
      completedTasks: e.completedTasks,
      utilizationPercentage: avgTasks > 0 ? ((e.totalTasks / avgTasks) * 100).toFixed(1) : '0.0'
    });

    const underUtilizedFormatted = underUtilized.map(formatEmployee);
    const normalFormatted = normal.map(formatEmployee);
    const overloadedFormatted = overloaded.map(formatEmployee);

    return {
      averageTasksPerEmployee: avgTasks.toFixed(1),
      utilizationThreshold: threshold.toFixed(1),
      underUtilized: underUtilizedFormatted,
      normal: normalFormatted,
      // Preserve legacy field name for compatibility
      normalUtilization: normalFormatted,
      overloaded: overloadedFormatted,
      statistics: {
        underUtilizedCount: underUtilized.length,
        normalCount: normal.length,
        overloadedCount: overloaded.length,
        underUtilizedPercentage: ((underUtilized.length / employees.length) * 100).toFixed(2),
        normalPercentage: ((normal.length / employees.length) * 100).toFixed(2),
        overloadedPercentage: ((overloaded.length / employees.length) * 100).toFixed(2)
      }
    };
  }

  /**
   * Group projects by department (based on project owner's department)
   */
  groupProjectsByDepartment(projects) {
    const deptMap = new Map();
    
    projects.forEach(project => {
      const dept = project.ownerDepartment || 'Unknown';
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          departmentName: dept,
          projectCount: 0,
          totalTasks: 0,
          completedTasks: 0,
          overdueTasksCount: 0,
          projects: []
        });
      }
      
      const deptData = deptMap.get(dept);
      deptData.projectCount++;
      deptData.totalTasks += project.totalTasks || 0;
      deptData.completedTasks += project.completedTasks || 0;
      deptData.overdueTasksCount += project.overdueTasks || 0;
      deptData.projects.push({
        projectId: project.projectId,
        projectTitle: project.projectTitle,
        projectOwner: project.projectOwner,
        totalTasks: project.totalTasks,
        completedTasks: project.completedTasks
      });
    });

    return Array.from(deptMap.values()).map(dept => ({
      ...dept,
      completionRate: dept.totalTasks > 0 
        ? ((dept.completedTasks / dept.totalTasks) * 100).toFixed(2)
        : '0.00'
    })).sort((a, b) => b.projectCount - a.projectCount);
  }

  /**
   * Calculate productivity trends over time
   * Only calculated if date range is greater than 30 days
   */
  async calculateProductivityTrends(fromDate, toDate) {
    try {
      const from = new Date(fromDate);
      const to = new Date(toDate);
      const daysDiff = (to - from) / (1000 * 60 * 60 * 24);
      
      // Only calculate trends if we have at least 30 days of data
      if (daysDiff < 30) {
        return null;
      }

      console.log(`📈 Calculating trends for ${daysDiff} days...`);

      // Fetch all tasks within the date range
      const { data: tasks, error } = await this.supabase
        .from('task')
        .select('id, created_at, completed_datetime, status, deadline')
        .gte('created_at', fromDate)
        .lte('created_at', toDate);

      if (error) throw error;

      if (!tasks || tasks.length === 0) {
        return null;
      }

      // Group tasks by week
      const weeklyData = this.groupTasksByWeek(tasks, from, to);
      
      // Calculate peak activity days
      const peakDays = this.calculatePeakActivityDays(tasks);

      const analysisPeriodDays = Math.floor(daysDiff);
      const totalTasksCreated = tasks.length;
      const totalTasksCompleted = tasks.filter(task => {
        if (!task.completed_datetime) {
          return false;
        }
        const completedDate = new Date(task.completed_datetime);
        return completedDate >= from && completedDate <= to;
      }).length;

      const overallCompletionRate =
        totalTasksCreated > 0
          ? ((totalTasksCompleted / totalTasksCreated) * 100).toFixed(2)
          : '0.00';

      return {
        availableTrendData: true,
        dateRangeDays: analysisPeriodDays,
        analysisPeriodDays,
        weeklyTaskCreation: weeklyData.created,
        weeklyTaskCompletion: weeklyData.completed,
        weeklyCompletionRate: weeklyData.completionRate,
        peakActivityDays: peakDays,
        totalTasksInPeriod: totalTasksCreated,
        totalTasksCreated,
        totalTasksCompleted,
        overallCompletionRate
      };
    } catch (error) {
      console.error('Error calculating trends:', error);
      return null;
    }
  }

  /**
   * Group tasks by week for trend analysis
   */
  groupTasksByWeek(tasks, startDate, endDate) {
    const weeks = [];
    const currentDate = new Date(startDate);
    
    // Generate week ranges
    while (currentDate <= endDate) {
      const weekStart = new Date(currentDate);
      const weekEnd = new Date(currentDate);
      weekEnd.setDate(weekEnd.getDate() + 6);
      
      if (weekEnd > endDate) {
        weekEnd.setTime(endDate.getTime());
      }
      
      weeks.push({
        weekStart: weekStart.toISOString().split('T')[0],
        weekEnd: weekEnd.toISOString().split('T')[0],
        created: 0,
        completed: 0
      });
      
      currentDate.setDate(currentDate.getDate() + 7);
    }

    // Count tasks per week
    tasks.forEach(task => {
      const createdDate = new Date(task.created_at);
      const completedDate = task.completed_datetime ? new Date(task.completed_datetime) : null;
      
      weeks.forEach(week => {
        const weekStartDate = new Date(week.weekStart);
        const weekEndDate = new Date(week.weekEnd);
        
        // Count created tasks
        if (createdDate >= weekStartDate && createdDate <= weekEndDate) {
          week.created++;
        }
        
        // Count completed tasks
        if (completedDate && completedDate >= weekStartDate && completedDate <= weekEndDate) {
          week.completed++;
        }
      });
    });

    // Calculate completion rates per week
    const completionRate = weeks.map(week => ({
      week: `${week.weekStart} to ${week.weekEnd}`,
      rate: week.created > 0 ? ((week.completed / week.created) * 100).toFixed(2) : '0.00'
    }));

    return {
      created: weeks.map(w => ({ week: `${w.weekStart}`, count: w.created })),
      completed: weeks.map(w => ({ week: `${w.weekStart}`, count: w.completed })),
      completionRate: completionRate
    };
  }

  /**
   * Calculate peak activity days (day of week with most task creation)
   */
  calculatePeakActivityDays(tasks) {
    const dayOfWeekCount = {
      'Sunday': 0,
      'Monday': 0,
      'Tuesday': 0,
      'Wednesday': 0,
      'Thursday': 0,
      'Friday': 0,
      'Saturday': 0
    };

    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    tasks.forEach(task => {
      const date = new Date(task.created_at);
      const dayName = dayNames[date.getDay()];
      dayOfWeekCount[dayName]++;
    });

    // Sort by count and return
    const sortedDays = Object.entries(dayOfWeekCount)
      .sort((a, b) => b[1] - a[1])
      .map(([day, count]) => ({ day, count }));

    return {
      mostActiveDay: sortedDays[0],
      allDays: sortedDays
    };
  }
}

export default ReportService;
