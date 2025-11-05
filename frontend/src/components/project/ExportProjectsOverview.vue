<template>
  <div>
    <!-- Export Projects Overview Report button - Only for Directors -->
    <button 
      v-if="isDirector"
      class="btn btn-success"
      @click="showExportModal = true"
    >
      <i class="bi bi-download"></i> Export Overview
    </button>
    

    <!-- Export Projects Overview Report Modal -->
    <div v-if="showExportModal" class="modal-overlay" @click.self="closeExportModal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Export All-Projects Overview Report</h2>
          <button class="close-btn" @click="closeExportModal">&times;</button>
        </div>
        
        <div class="modal-body">
          <p class="modal-description">
            This report includes each project with its total tasks, completed, in-review, and overdue tasks,
            along with a chart showing tasks by status across all projects.
          </p>

          <!-- Summary Statistics Preview with Donut Charts -->
          <div v-if="reportPreview" class="statistics-preview">
            <h3>Summary Statistics</h3>
            <div class="stats-grid">
              <!-- Total Projects -->
              <div class="stat-card">
                <div class="stat-icon">📁</div>
                <div class="stat-value">{{ reportPreview.summary.totalProjects || 0 }}</div>
                <div class="stat-label">Total Projects</div>
              </div>

              <!-- Tasks by Status - Donut Chart -->
              <div class="stat-card chart-card">
                <div class="donut-chart-container">
                  <svg class="donut-chart" viewBox="0 0 200 200" width="160" height="160">
                    <!-- Background circle -->
                    <circle cx="100" cy="100" r="80" fill="none" stroke="#f0f0f0" stroke-width="40"/>
                    
                    <!-- Completed tasks segment (green) -->
                    <circle 
                      cx="100" 
                      cy="100" 
                      r="80" 
                      fill="none" 
                      stroke="#27ae60" 
                      stroke-width="40"
                      :stroke-dasharray="getSegmentDashArray(reportPreview.summary.totalCompleted, reportPreview.summary.totalTasks)"
                      :stroke-dashoffset="0"
                      transform="rotate(-90 100 100)"
                    />
                    
                    <!-- In-Review tasks segment (orange) -->
                    <circle 
                      cx="100" 
                      cy="100" 
                      r="80" 
                      fill="none" 
                      stroke="#f39c12" 
                      stroke-width="40"
                      :stroke-dasharray="getSegmentDashArray(reportPreview.summary.totalInReview, reportPreview.summary.totalTasks)"
                      :stroke-dashoffset="getSegmentOffset(reportPreview.summary.totalCompleted, reportPreview.summary.totalTasks)"
                      transform="rotate(-90 100 100)"
                    />
                    
                    <!-- Overdue tasks segment (red) -->
                    <circle 
                      cx="100" 
                      cy="100" 
                      r="80" 
                      fill="none" 
                      stroke="#e74c3c" 
                      stroke-width="40"
                      :stroke-dasharray="getSegmentDashArray(reportPreview.summary.totalOverdue, reportPreview.summary.totalTasks)"
                      :stroke-dashoffset="getSegmentOffset(reportPreview.summary.totalCompleted + reportPreview.summary.totalInReview, reportPreview.summary.totalTasks)"
                      transform="rotate(-90 100 100)"
                    />
                    
                    <!-- Center text -->
                    <text x="100" y="95" text-anchor="middle" class="chart-center-value">{{ reportPreview.summary.totalTasks || 0 }}</text>
                    <text x="100" y="115" text-anchor="middle" class="chart-center-label">Total Tasks</text>
                  </svg>
                </div>
                
                <!-- Legend -->
                <div class="chart-legend">
                  <div class="legend-item">
                    <span class="legend-color" style="background-color: #27ae60;"></span>
                    <span class="legend-text">Completed: {{ reportPreview.summary.totalCompleted || 0 }}</span>
                  </div>
                  <div class="legend-item">
                    <span class="legend-color" style="background-color: #f39c12;"></span>
                    <span class="legend-text">In-Review: {{ reportPreview.summary.totalInReview || 0 }}</span>
                  </div>
                  <div class="legend-item">
                    <span class="legend-color" style="background-color: #e74c3c;"></span>
                    <span class="legend-text">Overdue: {{ reportPreview.summary.totalOverdue || 0 }}</span>
                  </div>
                </div>
              </div>

              <!-- Completion Rate Donut -->
              <div class="stat-card chart-card">
                <div class="donut-chart-container">
                  <svg class="donut-chart" viewBox="0 0 200 200" width="140" height="140">
                    <!-- Background circle -->
                    <circle cx="100" cy="100" r="80" fill="none" stroke="#f0f0f0" stroke-width="40"/>
                    
                    <!-- Completion rate segment -->
                    <circle 
                      cx="100" 
                      cy="100" 
                      r="80" 
                      fill="none" 
                      stroke="#2980b9" 
                      stroke-width="40"
                      :stroke-dasharray="getCompletionDashArray(reportPreview.summary.completionRate)"
                      stroke-dashoffset="0"
                      transform="rotate(-90 100 100)"
                    />
                    
                    <!-- Center text -->
                    <text x="100" y="105" text-anchor="middle" class="chart-center-percent">{{ reportPreview.summary.completionRate || 0 }}%</text>
                  </svg>
                </div>
                <div class="stat-label">Completion Rate</div>
              </div>
            </div>
          </div>

          <div v-else class="loading-preview">
            <p>Loading statistics preview...</p>
          </div>

          <div class="export-options">
            <h3>Export Format</h3>
            
            <div class="form-group">
              <label for="exportFormat">Format:</label>
              <select 
                id="exportFormat" 
                v-model="exportFormat"
                class="form-input"
              >
                <option value="pdf">PDF</option>
                <option value="xlsx">Excel (XLSX)</option>
              </select>
            </div>

            <div class="form-group" v-if="exportFormat === 'pdf'">
              <label for="pageOrientation">Page Orientation:</label>
              <select 
                id="pageOrientation" 
                v-model="pageOrientation"
                class="form-input"
              >
                <option value="landscape">Landscape (Recommended)</option>
                <option value="portrait">Portrait</option>
              </select>
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button @click="closeExportModal" class="btn-secondary">Cancel</button>
          <button @click="exportProjectsReport" :disabled="exporting" class="btn-primary">
            <span v-if="exporting">Exporting...</span>
            <span v-else>
              <span class="icon">📥</span> Export Report
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- Notification -->
    <div v-if="notification.show" :class="['notification', notification.type]">
      {{ notification.message }}
    </div>
  </div>
</template>

<script>
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

export default {
  name: 'ExportProjectsOverview',
  props: {
    isDirector: {
      type: Boolean,
      required: true,
      default: false
    }
  },
  data() {
    return {
      showExportModal: false,
      exportFormat: 'pdf',
      pageOrientation: 'landscape',
      exporting: false,
      reportPreview: null, // Store fetched report data for preview
      notification: {
        show: false,
        message: '',
        type: 'success'
      }
    }
  },
  mounted() {
    // Fetch report data when component is mounted to show preview
    this.fetchReportPreview();
  },
  methods: {
    // Fetch report preview data
    async fetchReportPreview() {
      try {
        const response = await fetch('http://localhost:5000/api/reports/projects');
        
        if (!response.ok) {
          console.error('Failed to fetch report preview');
          return;
        }

        const result = await response.json();
        
        if (result.success) {
          this.reportPreview = result.data;
        }
      } catch (error) {
        console.error('Error fetching report preview:', error);
      }
    },

    // Calculate SVG stroke-dasharray for donut chart segments
    getSegmentDashArray(value, total) {
      if (!total || total === 0) return '0 502.65';
      const circumference = 2 * Math.PI * 80; // r=80
      const percentage = (value / total) * 100;
      const filledLength = (percentage / 100) * circumference;
      const emptyLength = circumference - filledLength;
      return `${filledLength} ${emptyLength}`;
    },

    // Calculate SVG stroke-dashoffset for positioning segments
    getSegmentOffset(previousValues, total) {
      if (!total || total === 0) return 0;
      const circumference = 2 * Math.PI * 80; // r=80
      const percentage = (previousValues / total) * 100;
      const offset = -(percentage / 100) * circumference;
      return offset;
    },

    // Calculate completion rate donut chart
    getCompletionDashArray(completionRate) {
      const circumference = 2 * Math.PI * 80; // r=80
      const filledLength = (completionRate / 100) * circumference;
      const emptyLength = circumference - filledLength;
      return `${filledLength} ${emptyLength}`;
    },

    // Export projects overview report
    async exportProjectsReport() {
      try {
        this.exporting = true;

        console.log('🔍 Starting export - fetching report data...');

        // Fetch report data from backend
        const response = await fetch('http://localhost:5000/api/reports/projects');
        
        console.log('📡 Response status:', response.status);
        console.log('📡 Response ok:', response.ok);
        
        if (!response.ok) {
          const errorText = await response.text();
          console.error('❌ Server error response:', errorText);
          throw new Error(`Server error: ${response.status} - ${errorText}`);
        }

        const result = await response.json();
        console.log('📦 Report data received:', result);
        
        if (!result.success) {
          throw new Error(result.message || 'Failed to generate report');
        }

        const reportData = result.data;

        // Export based on selected format
        if (this.exportFormat === 'pdf') {
          console.log('📄 Generating PDF...');
          this.exportAsPDF(reportData);
        } else if (this.exportFormat === 'xlsx') {
          console.log('📊 Generating Excel...');
          this.exportAsXLSX(reportData);
        }

        this.showNotification('Projects overview report exported successfully!', 'success');
        this.closeExportModal();
      } catch (error) {
        console.error('❌ Export error:', error);
        this.showNotification(`Failed to export report: ${error.message}`, 'error');
      } finally {
        this.exporting = false;
      }
    },

    // Export report as PDF
    exportAsPDF(reportData) {
      const doc = new jsPDF({
        orientation: this.pageOrientation,
        unit: 'mm',
        format: 'a4'
      });

      const projects = reportData.projects || [];
      const summary = reportData.summary || {};

      // Add title
      doc.setFontSize(18);
      doc.setFont(undefined, 'bold');
      doc.text('All-Projects Overview Report', 14, 20);

      // Add generation date
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);

      let yPosition = 38;

      if (projects.length === 0) {
        doc.setFontSize(12);
        doc.text('No projects found.', 14, yPosition);
      } else {
        // Create table with project data
        const tableData = projects.map(project => [
          project.projectTitle,
          project.projectOwner,
          project.totalTasks,
          project.completedTasks,
          project.inReviewTasks,
          project.overdueTasks
        ]);

        autoTable(doc, {
          startY: yPosition,
          head: [[
            'Project',
            'Owner',
            'Total Tasks',
            'Completed',
            'In-Review',
            'Overdue'
          ]],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 9,
            cellPadding: 3
          },
          columnStyles: {
            0: { cellWidth: 'auto' },
            1: { cellWidth: 25, halign: 'center' },
            2: { cellWidth: 'auto' },
            3: { cellWidth: 22, halign: 'center' },
            4: { cellWidth: 22, halign: 'center' },
            5: { cellWidth: 22, halign: 'center' },
            6: { cellWidth: 22, halign: 'center' }
          }
        });

        // Add summary statistics with donut charts
        const finalY = doc.lastAutoTable.finalY + 10;
        
        // Check if we need a new page
        const pageHeight = this.pageOrientation === 'landscape' ? 210 : 297;
        const availableSpace = pageHeight - finalY - 20;
        
        if (availableSpace < 90) {
          doc.addPage();
          const newPageY = 20;
          doc.setFontSize(14);
          doc.setFont(undefined, 'bold');
          doc.text('Summary Statistics', 14, newPageY);
          this.drawChartsOnPDF(doc, newPageY + 10, summary);
        } else {
          doc.setFontSize(14);
          doc.setFont(undefined, 'bold');
          doc.text('Summary Statistics', 14, finalY);
          this.drawChartsOnPDF(doc, finalY + 10, summary);
        }
      }

      // Save the PDF
      const fileName = `All_Projects_Overview_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
    },

    // Helper method to draw charts on PDF
    drawChartsOnPDF(doc, startY, summary) {
      const totalTasks = summary.totalTasks || 0;
      const completed = summary.totalCompleted || 0;
      const inReview = summary.totalInReview || 0;
      const overdue = summary.totalOverdue || 0;
      const completionRate = summary.completionRate || 0;
      
      // Create canvas for donut charts
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 220;
      const ctx = canvas.getContext('2d');
      
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Chart dimensions
      const radius = 75;
      const lineWidth = 28;
      const chart1X = 110;
      const chart1Y = 110;
      const chart2X = 390;
      const chart2Y = 110;
      
      // Draw Chart 1: Tasks by Status Donut
      if (totalTasks > 0) {
        // Background circle
        ctx.beginPath();
        ctx.arc(chart1X, chart1Y, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = '#f0f0f0';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
        
        let currentAngle = -Math.PI / 2; // Start at top
        
        // Completed segment (green)
        if (completed > 0) {
          const completedAngle = (completed / totalTasks) * 2 * Math.PI;
          ctx.beginPath();
          ctx.arc(chart1X, chart1Y, radius, currentAngle, currentAngle + completedAngle);
          ctx.strokeStyle = '#27ae60';
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.stroke();
          currentAngle += completedAngle;
        }
        
        // In-Review segment (orange)
        if (inReview > 0) {
          const inReviewAngle = (inReview / totalTasks) * 2 * Math.PI;
          ctx.beginPath();
          ctx.arc(chart1X, chart1Y, radius, currentAngle, currentAngle + inReviewAngle);
          ctx.strokeStyle = '#f39c12';
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.stroke();
          currentAngle += inReviewAngle;
        }
        
        // Overdue segment (red)
        if (overdue > 0) {
          const overdueAngle = (overdue / totalTasks) * 2 * Math.PI;
          ctx.beginPath();
          ctx.arc(chart1X, chart1Y, radius, currentAngle, currentAngle + overdueAngle);
          ctx.strokeStyle = '#e74c3c';
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else {
        // Empty state - gray circle
        ctx.beginPath();
        ctx.arc(chart1X, chart1Y, radius, 0, 2 * Math.PI);
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
      
      // Center text for chart 1
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 36px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(totalTasks.toString(), chart1X, chart1Y - 8);
      ctx.font = '14px Arial';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Total Tasks', chart1X, chart1Y + 18);
      
      // Draw Chart 2: Completion Rate Donut
      // Background circle
      ctx.beginPath();
      ctx.arc(chart2X, chart2Y, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = '#f0f0f0';
      ctx.lineWidth = lineWidth;
      ctx.stroke();
      
      // Completion segment (blue)
      if (completionRate > 0) {
        const completionAngle = (completionRate / 100) * 2 * Math.PI;
        ctx.beginPath();
        ctx.arc(chart2X, chart2Y, radius, -Math.PI / 2, -Math.PI / 2 + completionAngle);
        ctx.strokeStyle = '#2980b9';
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      
      // Center text for chart 2
      ctx.fillStyle = '#2980b9';
      ctx.font = 'bold 40px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${completionRate}%`, chart2X, chart2Y);
      ctx.font = '12px Arial';
      ctx.fillStyle = '#64748b';
      ctx.fillText('Completed', chart2X, chart2Y + 25);
      
      // Convert canvas to image and add to PDF
      const chartImage = canvas.toDataURL('image/png');
      
      // Calculate image dimensions to fit properly
      const imageWidth = 200;
      const imageHeight = (canvas.height / canvas.width) * imageWidth;
      
      doc.addImage(chartImage, 'PNG', 14, startY, imageWidth, imageHeight);
      
      // Add legend below charts
      const legendY = startY + imageHeight + 5;
      doc.setFontSize(10);
      doc.setFont(undefined, 'bold');
      doc.text('Tasks by Status:', 14, legendY);
      
      doc.setFont(undefined, 'normal');
      doc.setFillColor(39, 174, 96);
      doc.circle(14, legendY + 5, 2, 'F');
      doc.setTextColor(0, 0, 0);
      doc.text(`Completed: ${completed}`, 20, legendY + 7);
      
      doc.setFillColor(243, 156, 18);
      doc.circle(14, legendY + 11, 2, 'F');
      doc.text(`In-Review: ${inReview}`, 20, legendY + 13);
      
      doc.setFillColor(231, 76, 60);
      doc.circle(14, legendY + 17, 2, 'F');
      doc.text(`Overdue: ${overdue}`, 20, legendY + 19);
      
      doc.setFont(undefined, 'bold');
      doc.text('Completion Rate:', 110, legendY);
      doc.setFont(undefined, 'normal');
      doc.text(`${completionRate}% of all tasks completed`, 110, legendY + 7);
      
      // Additional summary text
      doc.setFont(undefined, 'normal');
      doc.setFontSize(9);
      doc.text(`Total Projects: ${summary.totalProjects || 0}`, 14, legendY + 28);
      doc.text(`Total Tasks Across All Projects: ${totalTasks}`, 14, legendY + 34);
    },

    // Export report as XLSX
    exportAsXLSX(reportData) {
      const wb = XLSX.utils.book_new();
      const projects = reportData.projects || [];
      const summary = reportData.summary || {};

      if (projects.length === 0) {
        const emptyData = [
          ['All-Projects Overview Report'],
          [''],
          ['No projects found.'],
          [''],
          ['Generated on:', new Date().toLocaleString()]
        ];
        const ws = XLSX.utils.aoa_to_sheet(emptyData);
        XLSX.utils.book_append_sheet(wb, ws, 'Projects Report');
      } else {
        // Prepare data for Excel
        const excelData = [
          ['All-Projects Overview Report'],
          [''],
          ['Generated on:', new Date().toLocaleString()],
          [''],
          [''],
          // Headers
          [
            'Project Title',
            'Owner',
            'Owner Role',
            'Owner Department',
            'Total Tasks',
            'Completed',
            'In-Review',
            'Overdue'
          ]
        ];

        // Add project data rows
        projects.forEach(project => {
          excelData.push([
            project.projectTitle,
            project.projectOwner,
            project.ownerRole,
            project.ownerDepartment,
            project.totalTasks,
            project.completedTasks,
            project.inReviewTasks,
            project.overdueTasks
          ]);
        });

        // Add summary with visual chart representation
        const totalTasks = summary.totalTasks || 0;
        const completed = summary.totalCompleted || 0;
        const inReview = summary.totalInReview || 0;
        const overdue = summary.totalOverdue || 0;
        const completionRate = summary.completionRate || 0;
        
        excelData.push(['']);
        excelData.push(['Summary Statistics']);
        excelData.push(['']);
        excelData.push(['Total Projects:', summary.totalProjects || 0]);
        excelData.push(['Total Tasks Across All Projects:', totalTasks]);
        excelData.push(['']);
        
        // Visual representation of tasks by status
        excelData.push(['Tasks by Status Breakdown:']);
        excelData.push(['']);
        
        // Create visual bars using block characters
        const createBar = (value, total, maxBarLength = 30) => {
          if (total === 0) return '';
          const barLength = Math.round((value / total) * maxBarLength);
          return '█'.repeat(barLength);
        };
        
        excelData.push(['Completed Tasks:', completed, createBar(completed, totalTasks), `${totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0}%`]);
        excelData.push(['In-Review Tasks:', inReview, createBar(inReview, totalTasks), `${totalTasks > 0 ? Math.round((inReview / totalTasks) * 100) : 0}%`]);
        excelData.push(['Overdue Tasks:', overdue, createBar(overdue, totalTasks), `${totalTasks > 0 ? Math.round((overdue / totalTasks) * 100) : 0}%`]);
        excelData.push(['']);
        
        // Completion rate visualization
        excelData.push(['Overall Completion Rate:']);
        excelData.push(['Completed:', `${completionRate}%`, createBar(completionRate, 100)]);
        excelData.push(['Remaining:', `${100 - completionRate}%`, createBar(100 - completionRate, 100)]);
        excelData.push(['']);
        
        // Summary table
        excelData.push(['━'.repeat(60)]);
        excelData.push(['SUMMARY TABLE']);
        excelData.push(['━'.repeat(60)]);
        excelData.push(['Metric', 'Count', 'Percentage']);
        excelData.push(['Total Tasks', totalTasks, '100%']);
        excelData.push(['✓ Completed', completed, `${totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0}%`]);
        excelData.push(['⏳ In-Review', inReview, `${totalTasks > 0 ? Math.round((inReview / totalTasks) * 100) : 0}%`]);
        excelData.push(['⚠ Overdue', overdue, `${totalTasks > 0 ? Math.round((overdue / totalTasks) * 100) : 0}%`]);
        excelData.push(['━'.repeat(60)]);

        // Create worksheet
        const ws = XLSX.utils.aoa_to_sheet(excelData);

        // Set column widths
        ws['!cols'] = [
          { wch: 30 }, // Project Title / Labels
          { wch: 15 }, // Owner / Values
          { wch: 35 }, // Owner Role / Visual bars
          { wch: 15 }, // Owner Department / Percentages
          { wch: 12 }, // Total Tasks
          { wch: 12 }, // Completed
          { wch: 12 }, // In-Review
          { wch: 12 }  // Overdue
        ];

        XLSX.utils.book_append_sheet(wb, ws, 'Projects Overview');
      }

      // Save the file
      const fileName = `All_Projects_Overview_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);
    },

    // Close export modal
    closeExportModal() {
      this.showExportModal = false;
      this.exportFormat = 'pdf';
      this.pageOrientation = 'landscape';
    },

    // Show notification
    showNotification(message, type = 'success') {
      this.notification = {
        show: true,
        message,
        type
      };

      setTimeout(() => {
        this.notification.show = false;
      }, 5000);
    }
  }
}
</script>

<style>

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  white-space: nowrap;
  padding: 0.625rem 1.25rem;
  font-size: 0.875rem;
  font-weight: 500;
  border: 1px solid;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn i {
  font-size: 1rem;
}

.btn-success {
  background-color: #10b981;
  border-color: #10b981;
  color: white;
}

.btn-success:hover {
  background-color: #059669;
  border-color: #059669;
}
.export-report-btn:hover {
  background-color: #1f6391;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
}

.icon {
  font-size: 1rem;
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  padding: 20px;
}

.modal-content {
  background: white;
  border-radius: 12px;
  width: 100%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #e4e4e7;
}

.modal-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #18181b;
}

.close-btn {
  background: none;
  border: none;
  font-size: 28px;
  color: #71717a;
  cursor: pointer;
  padding: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: all 0.2s ease;
}

.close-btn:hover {
  background: #f4f4f5;
  color: #18181b;
}

.modal-body {
  padding: 24px;
}

.modal-description {
  font-size: 14px;
  color: #52525b;
  line-height: 1.6;
  margin-bottom: 20px;
}

/* Statistics Preview with Donut Charts */
.statistics-preview {
  margin-bottom: 24px;
  padding: 20px;
  background: #f8fafc;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
}

.statistics-preview h3 {
  margin: 0 0 20px 0;
  font-size: 16px;
  font-weight: 600;
  color: #18181b;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.stat-card {
  background: white;
  border-radius: 8px;
  padding: 16px;
  text-align: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.15);
}

.stat-icon {
  font-size: 32px;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #2980b9;
  margin-bottom: 4px;
}

.stat-label {
  font-size: 13px;
  color: #64748b;
  font-weight: 500;
  margin-top: 8px;
}

.chart-card {
  padding: 20px 16px;
}

.donut-chart-container {
  display: flex;
  justify-content: center;
  align-items: center;
  margin-bottom: 12px;
}

.donut-chart {
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
}

.chart-center-value {
  font-size: 32px;
  font-weight: 700;
  fill: #1e293b;
}

.chart-center-label {
  font-size: 12px;
  fill: #64748b;
  font-weight: 500;
}

.chart-center-percent {
  font-size: 36px;
  font-weight: 700;
  fill: #2980b9;
}

.chart-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  flex-shrink: 0;
}

.legend-text {
  color: #475569;
  font-weight: 500;
}

.loading-preview {
  text-align: center;
  padding: 40px 20px;
  color: #64748b;
  font-style: italic;
}

.export-options h3 {
  margin: 0 0 16px 0;
  font-size: 16px;
  font-weight: 600;
  color: #18181b;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #3f3f46;
}

.form-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #e4e4e7;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s ease;
  box-sizing: border-box;
  background: white;
}

.form-input:focus {
  outline: none;
  border-color: #2980b9;
  box-shadow: 0 0 0 3px rgba(41, 128, 185, 0.1);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding: 20px 24px;
  border-top: 1px solid #e4e4e7;
}

.btn-secondary,
.btn-primary {
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-secondary {
  background: #71717a;
  color: white;
}

.btn-secondary:hover {
  background: #52525b;
}

.btn-primary {
  background: #2980b9;
  color: white;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.btn-primary:hover {
  background: #1f6391;
}

.btn-primary:disabled {
  background: #a1a1aa;
  cursor: not-allowed;
  opacity: 0.6;
}

/* Notification Styles */
.notification {
  position: fixed;
  top: 20px;
  right: 20px;
  padding: 16px 24px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 2000;
  font-size: 14px;
  font-weight: 500;
  animation: slideIn 0.3s ease;
}

@keyframes slideIn {
  from {
    transform: translateX(400px);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

.notification.success {
  background: #27ae60;
  color: white;
}

.notification.error {
  background: #e74c3c;
  color: white;
}

/* Responsive Design */
@media (max-width: 768px) {
  .export-report-btn {
    width: 100%;
    justify-content: center;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }

  .modal-content {
    max-width: 95%;
  }

  .donut-chart {
    width: 140px;
    height: 140px;
  }
}

@media (max-width: 480px) {
  .stat-value {
    font-size: 24px;
  }

  .chart-center-value {
    font-size: 24px;
  }

  .chart-center-percent {
    font-size: 28px;
  }
}
</style>
