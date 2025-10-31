import express from 'express';
import ReportController from '../controllers/ReportController.js';

const router = express.Router();
const reportController = new ReportController();

/**
 * @route   GET /api/reports/employees
 * @desc    Get employee performance report data
 * @query   startDate, endDate, departmentId
 * @access  Manager, Director, HR
 */
router.get('/employees', reportController.getEmployeeReport);

/**
 * @route   GET /api/reports/employees/:employeeId/tasks
 * @desc    Get employee tasks summary
 * @query   startDate, endDate
 * @access  Manager, Director, HR
 */
router.get('/employees/:employeeId/tasks', reportController.getEmployeeTasksSummary);

/**
 * @route   GET /api/reports/projects
 * @desc    Get all-projects overview report with task statistics
 * @access  Director only (role_id = 1)
 */
router.get('/projects', reportController.getProjectsOverviewReport);

/**
 * @route   POST /api/reports/personal
 * @desc    Generate detailed personal report with tasks and summary
 * @body    { userId, fromDate, toDate, includeProjectTasks, includeNonProjectTasks, outputFormat, requestingUserId }
 * @access  Authenticated users (with role-based data filtering)
 */
router.post('/personal', reportController.generatePersonalReport);

/**
 * @route   POST /api/reports/department
 * @desc    Generate department report with non-project tasks and department-level insights
 * @body    { fromDate, toDate, outputFormat, requestingUserId }
 * @access  Director only (role_id = 1) - can only access their own department
 */
router.post('/department', reportController.generateDepartmentReport);

/**
 * @route   GET /api/reports/projects/user/:userId
 * @desc    Get list of projects that the user is a member of (owner or collaborator)
 * @params  userId
 * @access  All authenticated users
 */
router.get('/projects/user/:userId', reportController.getUserProjects);

/**
 * @route   POST /api/reports/project
 * @desc    Generate project report with project tasks and project-level insights
 * @body    { projectId, fromDate, toDate, outputFormat, requestingUserId }
 * @access  All project members (owner and collaborators)
 */
router.post('/project', reportController.generateProjectReport);

/**
 * @route   POST /api/reports/team
 * @desc    Generate team report with employee tasks from the same department
 * @body    { fromDate, toDate, outputFormat, requestingUserId }
 * @access  Manager only (role_id = 2) - can only access their own department's employees
 */
router.post('/team', reportController.generateTeamReport);

/**
 * @route   POST /api/reports/organization
 * @desc    Generate organization-wide summary report for HR and Admin
 * @body    { fromDate, toDate, outputFormat, requestingUserId }
 * @access  HR and Admin department only (department_id = 3)
 */
router.post('/organization', reportController.generateOrganizationSummary);

export default router;
