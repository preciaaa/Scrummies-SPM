import ReportService from '../services/ReportService.js';

// --- CHANGED: Updated this entire section ---
// Get configured depts from env var (e.g., "HR and Admin,MD,Finance")
const configuredOrgReportDeptsStr =
  (process.env.REPORT_ORG_ALLOWED_DEPARTMENT || '').trim();

// Define the default list (original case for display)
const defaultAllowedDepts = ['HR and Admin', 'MD'];

// Determine the list to use (original case)
const allowedDeptsList = configuredOrgReportDeptsStr
  ? configuredOrgReportDeptsStr.split(',').map(dept => dept.trim())
  : defaultAllowedDepts;

// Create a lowercase version for logical checks
const ALLOWED_ORG_REPORT_DEPARTMENTS_CHECK = allowedDeptsList.map(dept => dept.toLowerCase());

// Create a string for display in error messages (e.g., "HR and Admin or MD")
const ALLOWED_DEPARTMENTS_DISPLAY_STRING = allowedDeptsList.join(' or ');
// --- END OF CHANGES ---


class ReportController {
  constructor() {
    this.reportService = new ReportService();
  }

  /**
   * Generate employee performance report data
   * GET /api/reports/employees
   */
  getEmployeeReport = async (req, res) => {
    try {
      const { filters, error } = this.validateEmployeeReportFilters(req.query);
      if (error) {
        return res.status(error.status).json({
          success: false,
          message: error.message,
        });
      }

      const reportData = await this.reportService.generateEmployeeReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Employee report generated successfully'
      });
    } catch (error) {
      console.error('Error generating employee report:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to generate employee report'
      });
    }
  };

  validateEmployeeReportFilters(query = {}) {
    const filters = {
      startDate: null,
      endDate: null,
      departmentId: null,
    };

    const rawDepartmentId = query.departmentId;
    if (rawDepartmentId !== undefined) {
      const deptString = String(rawDepartmentId).trim();
      if (!/^\d+$/.test(deptString)) {
        return {
          error: { status: 400, message: 'Invalid departmentId format' },
        };
      }

      const parsedDepartmentId = Number.parseInt(deptString, 10);
      if (Number.isNaN(parsedDepartmentId) || parsedDepartmentId <= 0) {
        return {
          error: { status: 400, message: 'Invalid departmentId value' },
        };
      }
      filters.departmentId = parsedDepartmentId;
    }

    const { startDate, endDate } = query;
    let parsedStart = null;
    let parsedEnd = null;

    if (startDate) {
      parsedStart = new Date(startDate);
      if (Number.isNaN(parsedStart.getTime())) {
        return {
          error: { status: 400, message: 'Invalid startDate format' },
        };
      }
      filters.startDate = startDate;
    }

    if (endDate) {
      parsedEnd = new Date(endDate);
      if (Number.isNaN(parsedEnd.getTime())) {
        return {
          error: { status: 400, message: 'Invalid endDate format' },
        };
      }
      filters.endDate = endDate;
    }

    if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
      return {
        error: { status: 400, message: 'startDate must be before endDate' },
      };
    }

    return { filters };
  }

  /**
   * Get employee tasks summary
   * GET /api/reports/employees/:employeeId/tasks
   */
  getEmployeeTasksSummary = async (req, res) => {
    try {
      const { employeeId } = req.params;
      const { startDate, endDate } = req.query;

      const filters = {
        startDate: startDate || null,
        endDate: endDate || null
      };

      const tasksSummary = await this.reportService.getEmployeeTasksSummary(
        employeeId,
        filters
      );

      res.status(200).json({
        success: true,
        data: tasksSummary,
        message: 'Employee tasks summary retrieved successfully'
      });
    } catch (error) {
      console.error('Error getting employee tasks summary:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to get employee tasks summary'
      });
    }
  };

  /**
   * Generate personal report with detailed tasks and aggregated summary
   * POST /api/reports/personal
   */
  generatePersonalReport = async (req, res) => {
    try {
      const {
        userId,
        fromDate,
        toDate,
        includeProjectTasks,
        includeNonProjectTasks,
        outputFormat = 'pdf',
        requestingUserId // ID of user making the request
      } = req.body;

      // Validate required fields
      if (!userId || !fromDate || !toDate) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: userId, fromDate, toDate'
        });
      }

      // Validate that at least one task source is selected
      if (!includeProjectTasks && !includeNonProjectTasks) {
        return res.status(400).json({
          success: false,
          message: 'At least one task source must be selected'
        });
      }

      const filters = {
        userId,
        fromDate,
        toDate,
        includeProjectTasks: includeProjectTasks !== false,
        includeNonProjectTasks: includeNonProjectTasks !== false,
        requestingUserId,
        outputFormat
      };

      const reportData = await this.reportService.generatePersonalReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Personal report generated successfully'
      });
    } catch (error) {
      console.error('Error generating personal report:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to generate personal report'
      });
    }
  };

  /**
   * Generate all-projects overview report
   * GET /api/reports/projects
   * Access: Directors only (role_id = 1)
   */
  getProjectsOverviewReport = async (req, res) => {
    try {
      const reportData = await this.reportService.generateProjectsOverviewReport();

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Projects overview report generated successfully'
      });
    } catch (error) {
      console.error('Error generating projects overview report:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to generate projects overview report'
      });
    }
  };

  /**
   * Generate department report with non-project tasks and department-level insights
   * POST /api/reports/department
   * Access: Directors only (role_id = 1)
   */
  generateDepartmentReport = async (req, res) => {
    try {
      const {
        fromDate,
        toDate,
        outputFormat = 'pdf',
        requestingUserId // ID of director making the request
      } = req.body;

      // Validate required fields
      if (!fromDate || !toDate) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: fromDate, toDate'
        });
      }

      // Validate requestingUserId
      if (!requestingUserId) {
        return res.status(400).json({
          success: false,
          message: 'Missing requestingUserId - unable to verify director permissions'
        });
      }

      const filters = {
        fromDate,
        toDate,
        outputFormat,
        requestingUserId
      };

      const reportData = await this.reportService.generateDepartmentReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Department report generated successfully'
      });
    } catch (error) {
      console.error('Error generating department report:', error);

      // Handle specific error status codes
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Failed to generate department report'
      });
    }
  };

  /**
   * Get list of projects that the user is a member of
   * GET /api/reports/projects/user/:userId
   * Access: All authenticated users
   */
  getUserProjects = async (req, res) => {
    try {
      const { userId } = req.params;

      if (!userId) {
        return res.status(400).json({
          success: false,
          message: 'Missing required parameter: userId'
        });
      }

      const projects = await this.reportService.getUserProjects(userId);

      res.status(200).json({
        success: true,
        data: projects,
        message: 'User projects retrieved successfully'
      });
    } catch (error) {
      console.error('Error fetching user projects:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch user projects'
      });
    }
  };

  /**
   * Generate project report with project tasks and project-level insights
   * POST /api/reports/project
   * Access: All project members (owner and collaborators)
   */
  generateProjectReport = async (req, res) => {
    try {
      const {
        projectId,
        fromDate,
        toDate,
        outputFormat = 'pdf',
        requestingUserId // ID of user making the request
      } = req.body;

      // Validate required fields
      if (!projectId || !fromDate || !toDate) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: projectId, fromDate, toDate'
        });
      }

      // Validate requestingUserId
      if (!requestingUserId) {
        return res.status(400).json({
          success: false,
          message: 'Missing requestingUserId - unable to verify project member permissions'
        });
      }

      const filters = {
        projectId,
        fromDate,
        toDate,
        outputFormat,
        requestingUserId
      };

      const reportData = await this.reportService.generateProjectReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Project report generated successfully'
      });
    } catch (error) {
      console.error('Error generating project report:', error);

      // Handle specific error status codes
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Failed to generate project report'
      });
    }
  };

  /**
   * Generate team report with employee tasks from the same department
   * POST /api/reports/team
   * Access: Managers only (role_id = 2)
   */
  generateTeamReport = async (req, res) => {
    try {
      const {
        fromDate,
        toDate,
        outputFormat = 'pdf',
        requestingUserId // ID of manager making the request
      } = req.body;

      // Validate required fields
      if (!fromDate || !toDate) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: fromDate, toDate'
        });
      }

      // Validate requestingUserId
      if (!requestingUserId) {
        return res.status(400).json({
          success: false,
          message: 'Missing requestingUserId - unable to verify manager permissions'
        });
      }

      const filters = {
        fromDate,
        toDate,
        outputFormat,
        requestingUserId
      };

      const reportData = await this.reportService.generateTeamReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Team report generated successfully'
      });
    } catch (error) {
      console.error('Error generating team report:', error);

      // Handle specific error status codes
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Failed to generate team report'
      });
    }
  };

  /**
   * Generate organization-wide summary report for HR and Admin
   * POST /api/reports/organization
   * Access: HR and Admin department only (department_id = 3)
   */
  generateOrganizationSummary = async (req, res) => {
    try {
      const {
        fromDate,
        toDate,
        outputFormat = 'pdf',
        requestingUserId
      } = req.body;

      // Validate required fields
      if (!fromDate || !toDate) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: fromDate, toDate'
        });
      }

      if (!requestingUserId) {
        return res.status(400).json({
          success: false,
          message: 'Missing requestingUserId - unable to verify HR/MD access'
        });
      }

      // Verify HR and Admin department access
      const { data: user, error: userError } = await this.reportService.supabase
        .from('profiles')
        .select(`
          department_id,
          fullname,
          email,
          department:department_id (
            dept_id,
            name
          )
        `)
        .eq('id', requestingUserId)
        .single();

      if (userError || !user) {
        return res.status(403).json({
          success: false,
          // --- CHANGED: Updated error message to use new display string ---
          message: `Unable to verify user permissions for ${ALLOWED_DEPARTMENTS_DISPLAY_STRING} access`
        });
      }

      const userDepartmentName = user?.department?.name?.trim();

      // --- CHANGED: This is the main logic fix ---
      // Check if user's department is in the allowed list (case-insensitive)
      if (!userDepartmentName || !ALLOWED_ORG_REPORT_DEPARTMENTS_CHECK.includes(userDepartmentName.toLowerCase())) {
        return res.status(403).json({
          success: false,
          // --- CHANGED: Updated error message to show all allowed departments ---
          message: `Access denied. This report is only available to the ${ALLOWED_DEPARTMENTS_DISPLAY_STRING} department(s).`
        });
      }
      // --- END OF CHANGES ---

      console.log(`📊 Organization report requested by: ${user.fullname} (${user.email})`);

      const filters = {
        fromDate,
        toDate,
        outputFormat,
        requestingUserId,
        requestingUserName: user.fullname,
        requestingUserEmail: user.email
      };

      const reportData = await this.reportService.generateOrganizationSummaryReport(filters);

      res.status(200).json({
        success: true,
        data: reportData,
        message: 'Organization summary report generated successfully'
      });
    } catch (error) {
      console.error('Error generating organization summary report:', error);

      // Handle specific error status codes
      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        message: error.message || 'Failed to generate organization summary report'
      });
    }
  };
}

export default ReportController;