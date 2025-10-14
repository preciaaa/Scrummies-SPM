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
router.get('/employees', (req, res) => {
  reportController.getEmployeeReport(req, res);
});

/**
 * @route   GET /api/reports/employees/:employeeId/tasks
 * @desc    Get employee tasks summary
 * @query   startDate, endDate
 * @access  Manager, Director, HR
 */
router.get('/employees/:employeeId/tasks', (req, res) => {
  reportController.getEmployeeTasksSummary(req, res);
});

/**
 * @route   GET /api/reports/projects
 * @desc    Get all-projects overview report with task statistics
 * @access  Director only (role_id = 1)
 */
router.get('/projects', (req, res) => {
  reportController.getProjectsOverviewReport(req, res);
});

export default router;
