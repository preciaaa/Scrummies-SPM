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

export default router;
