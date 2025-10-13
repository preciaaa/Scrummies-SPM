import ReportService from '../services/ReportService.js';

class ReportController {
  constructor() {
    this.reportService = new ReportService();
  }

  /**
   * Generate employee performance report data
   * GET /api/reports/employees
   */
  async getEmployeeReport(req, res) {
    try {
      const { startDate, endDate, departmentId } = req.query;

      const filters = {
        startDate: startDate || null,
        endDate: endDate || null,
        departmentId: departmentId ? parseInt(departmentId) : null
      };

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
  }

  /**
   * Get employee tasks summary
   * GET /api/reports/employees/:employeeId/tasks
   */
  async getEmployeeTasksSummary(req, res) {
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
  }
}

export default ReportController;
