<template>
  <div class="projects-container">
    <!-- Debug Info - Always show for testing -->
    <div style="background: #fff3cd; padding: 15px; margin-bottom: 20px; border-radius: 4px; font-size: 13px; border: 2px solid #ffc107;">
      <strong>🔍 Debug Info:</strong><br>
      Current User ID: {{ currentUser?.id || 'Not loaded' }}<br>
      User Profile Loaded: {{ userProfile ? 'Yes ✅' : 'No ❌' }}<br>
      User Profile Role ID: {{ userProfile?.role_id || 'Not available' }}<br>
      Is Director Check: {{ isDirector ? 'Yes ✅' : 'No ❌' }}<br>
      Button Should Show: {{ isDirector ? 'YES ✅' : 'NO ❌' }}<br>
      <button @click="manualFetchProfile" style="margin-top: 10px; padding: 5px 10px; background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer;">
        🔄 Refresh Profile
      </button>
    </div>

    <div class="header">
      <div>
        <h1 class="title">Your Projects</h1>
        <p class="subtitle">Projects you own or manage in the IT department</p>
      </div>
      <div class="header-actions">
        <!-- Export Projects Overview Report button - Only for Directors -->
        <button 
          v-if="isDirector" 
          class="export-report-btn" 
          @click="showExportModal = true"
          title="Export All-Projects Overview Report"
        >
          <span class="icon">📊</span>
          Export Projects Overview Report
        </button>
        
        <button class="create-project-btn" @click="modalOpen = true">
          <span class="plus-icon">+</span>
          Create Project
        </button>
      </div>
    </div>

    <div class="projects-grid">
      <div 
        v-for="project in projects" 
        :key="project.id" 
        class="project-card"
      >
        <h2 class="project-title">{{ project.title }}</h2>
        <p class="project-description">{{ project.description }}</p>

        <div class="card-footer">
          <div class="team-members">
            <span v-if="project.team_member_name" class="member-tag">
              {{ project.team_member_name }}
            </span>
          </div>
          <div class="actions">
            <button class="btn-action" @click="openCollaboratorsModal(project.id)">
              <span class="icon">👥</span> View Collaborators
            </button>
            <button class="btn-action" @click="viewDetails(project.id)">
              <span class="icon">💬</span> View Details
            </button>
          </div>
        </div>
      </div>
    </div>

    <CreateProjectModal
      :visible="modalOpen"
      :currentUser="currentUser"
      @close="modalOpen = false"
      @create="handleCreate"
    />

    <CollaboratorListModal
      :visible="collaboratorModalOpen"
      :projectId="selectedProjectId"
      @close="collaboratorModalOpen = false"
      :currentUserId="currentUser ? currentUser.id : null"
      :currentUserDepartment="currentUser ? currentUser.department_id : null"
      :isOwner="isCurrentUserOwner"
    />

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
import CreateProjectModal from './project/createProjectModal.vue'
import CollaboratorListModal from './project/collaboratorListModal.vue'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

export default {
  components: { 
    CreateProjectModal,
    CollaboratorListModal 
  },
  data() {
    return {
      modalOpen: false,
      collaboratorModalOpen: false,
      selectedProjectId: null,
      selectedProject: null,
      currentUser: null,
      userProfile: null, // Full user profile with role_id
      projects: [],
      showExportModal: false,
      exportFormat: 'pdf',
      pageOrientation: 'landscape',
      exporting: false,
      notification: {
        show: false,
        message: '',
        type: 'success'
      }
    }
  },
  computed: {
    isCurrentUserOwner() {
      if (!this.selectedProject || !this.currentUser) {
        return false;
      }
      return this.selectedProject.owner === this.currentUser.id;
    },
    // Check if current user is a Director (role_id = 1)
    isDirector() {
      if (!this.userProfile) return false;
      console.log('🔍 Checking director status:', {
        userProfile: this.userProfile,
        role_id: this.userProfile.role_id
      });
      return this.userProfile.role_id === 1;
    }
  },
  watch: {
    userProfile: {
      handler(newVal) {
        console.log('👀 userProfile changed:', newVal);
        if (newVal && newVal.role_id) {
          console.log('🎯 Role ID detected:', newVal.role_id);
          console.log('🎯 Is Director:', newVal.role_id === 1);
          // Force component update to ensure button shows
          this.$forceUpdate();
        }
      },
      deep: true,
      immediate: true
    }
  },
  mounted() {
    this.loadCurrentUser();
    this.fetchUserProfile(); // Fetch full profile with role_id
    this.fetchProjects();
  },
  methods: {
    async loadCurrentUser() {
      try {
        console.log('🔍 Loading current user...');
        
        const userStr = sessionStorage.getItem('profile');
        if (userStr) {
          this.currentUser = JSON.parse(userStr);
          console.log('✅ User loaded from sessionStorage:', this.currentUser);
          return;
        }

        const token = sessionStorage.getItem('profile');
        if (!token) {
          console.warn('⚠️ No token found. User may not be logged in.');
          return;
        }

        const response = await fetch('/api/profiles/auth/currentUser', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
        });

        if (response.ok) {
          const data = await response.json();
          this.currentUser = data.profile;
          console.log('✅ User loaded from API:', this.currentUser);
          
          sessionStorage.setItem('user', JSON.stringify(this.currentUser));
        } else {
          console.warn('⚠️ Failed to load user from API');
        }
      } catch (error) {
        console.error('❌ Error loading current user:', error);
      }
    },

    async fetchUserProfile() {
      try {
        // Get user ID from sessionStorage
        const userStr = sessionStorage.getItem('profile');
        if (!userStr) {
          console.warn('⚠️ No user profile in sessionStorage');
          return;
        }

        const user = JSON.parse(userStr);
        const userId = user.id;

        if (!userId) {
          console.warn('⚠️ No user ID found in sessionStorage');
          return;
        }

        console.log('🔍 Fetching full profile for user ID:', userId);

        // Fetch full profile from backend API (using localhost:5000)
        const response = await fetch(`http://localhost:5000/api/profiles/${userId}`);
        if (!response.ok) {
          throw new Error('Failed to fetch user profile');
        }

        const data = await response.json();
        console.log('📦 Full API response:', data);

        if (data.profile) {
          // Use Vue.set to ensure reactivity (for Vue 2)
          // For Vue 3, direct assignment should work
          this.userProfile = { ...data.profile };
          
          console.log('✅ User profile loaded:', {
            id: this.userProfile.id,
            fullname: this.userProfile.fullname,
            role_id: this.userProfile.role_id,
            isDirector: this.userProfile.role_id === 1
          });
          
          // Force a re-render to ensure UI updates
          this.$nextTick(() => {
            console.log('🔄 Next tick - isDirector computed:', this.isDirector);
          });
        } else {
          console.warn('⚠️ Failed to load profile data - no profile in response:', data);
        }
      } catch (error) {
        console.error('❌ Error fetching user profile:', error);
      }
    },

    // Manual refresh for debugging
    async manualFetchProfile() {
      console.log('🔄 Manual profile refresh triggered');
      await this.fetchUserProfile();
    },

    async fetchProjects() {
      try {
        const response = await fetch('/api/projects');
        if (response.ok) {
          const data = await response.json();
          this.projects = data.projects;
          console.log('✅ Projects loaded:', this.projects);
        }
      } catch (error) {
        console.error('❌ Error fetching projects:', error);
      }
    },

    async handleCreate(project) {
      console.log('Project created:', project);
      await this.fetchProjects();
      this.modalOpen = false;
    },

    async openCollaboratorsModal(projectId) {
      this.selectedProjectId = projectId;
      this.selectedProject = this.projects.find(p => p.id === projectId);
      console.log('🔍 Selected project:', this.selectedProject);
      console.log('👤 Current user:', this.currentUser);
      console.log('🔑 Is owner:', this.isCurrentUserOwner);
      this.collaboratorModalOpen = true;
    },

    viewDetails(projectId) {
      this.$router.push(`/projects/${projectId}`);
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

        // Add summary statistics
        const finalY = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');
        doc.text('Summary Statistics:', 14, finalY);
        
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        doc.text(`Total Projects: ${summary.totalProjects || 0}`, 14, finalY + 8);
        doc.text(`Total Tasks Across All Projects: ${summary.totalTasks || 0}`, 14, finalY + 15);
        doc.text(`Total Completed Tasks: ${summary.totalCompleted || 0}`, 14, finalY + 22);
        doc.text(`Total In-Review Tasks: ${summary.totalInReview || 0}`, 14, finalY + 29);
        doc.text(`Total Overdue Tasks: ${summary.totalOverdue || 0}`, 14, finalY + 36);
        doc.text(`Overall Completion Rate: ${summary.completionRate || 0}%`, 14, finalY + 43);

        // Add chart section note
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text('Note: Tasks by status chart can be viewed in the online dashboard.', 14, finalY + 55);
      }

      // Save the PDF
      const fileName = `All_Projects_Overview_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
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

        // Add summary
        excelData.push(['']);
        excelData.push(['Summary Statistics']);
        excelData.push(['Total Projects:', summary.totalProjects || 0]);
        excelData.push(['Total Tasks Across All Projects:', summary.totalTasks || 0]);
        excelData.push(['Total Completed Tasks:', summary.totalCompleted || 0]);
        excelData.push(['Total In-Review Tasks:', summary.totalInReview || 0]);
        excelData.push(['Total Overdue Tasks:', summary.totalOverdue || 0]);
        excelData.push(['Overall Completion Rate:', `${summary.completionRate || 0}%`]);

        // Create worksheet
        const ws = XLSX.utils.aoa_to_sheet(excelData);

        // Set column widths
        ws['!cols'] = [
          { wch: 30 }, // Project Title
          { wch: 12 }, // Status
          { wch: 20 }, // Owner
          { wch: 15 }, // Owner Role
          { wch: 18 }, // Owner Department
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

<style scoped>
.projects-container {
  padding: 2rem;
  max-width: 1400px;
  margin: 0 auto;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 2rem;
}

.header-actions {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.title {
  font-size: 1.875rem;
  font-weight: 700;
  margin: 0 0 0.5rem 0;
  color: #18181b;
}

.subtitle {
  font-size: 1rem;
  color: #71717a;
  margin: 0;
}

.export-report-btn {
  display: flex;
  align-items: center;
  background-color: #2980b9;
  color: #fff;
  font-weight: 600;
  padding: 0.625rem 1.25rem;
  border-radius: 9999px;
  border: none;
  cursor: pointer;
  transition: all 0.2s;
  gap: 0.5rem;
}

.export-report-btn:hover {
  background-color: #1f6391;
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
}

.create-project-btn {
  display: flex;
  align-items: center;
  background-color: #18181b;
  color: #fff;
  font-weight: 600;
  padding: 0.625rem 1.25rem;
  border-radius: 9999px;
  border: none;
  cursor: pointer;
  transition: background-color 0.2s;
}

.create-project-btn:hover {
  background-color: #27272a;
}

.plus-icon {
  font-size: 1.2em;
  margin-right: 0.5em;
}

/* UPDATED: 3 columns per line */
.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 1.5rem;
}

/* For exactly 3 columns on larger screens, use media query: */
@media (min-width: 1200px) {
  .projects-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

.project-card {
  background: white;
  border: 1px solid #e4e4e7;
  border-radius: 0.75rem;
  padding: 1.5rem;
  transition: box-shadow 0.2s;
}

.project-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 1rem;
}

.project-title {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0;
  color: #18181b;
}

.badges {
  display: flex;
  gap: 0.5rem;
}

.badge {
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: lowercase;
}

.badge-status.active {
  background-color: #18181b;
  color: white;
}

.badge-status.planning {
  background-color: #e0e7ff;
  color: #3730a3;
}

.badge-priority.high {
  background-color: #fee2e2;
  color: #991b1b;
}

.badge-priority.medium {
  background-color: #fef3c7;
  color: #92400e;
}

.project-description {
  color: #52525b;
  font-size: 0.875rem;
  line-height: 1.5;
  margin-bottom: 1rem;
}

.project-meta {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  padding: 1rem;
  background-color: #fafafa;
  border-radius: 0.5rem;
}

.meta-item {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.meta-label {
  font-size: 0.75rem;
  color: #71717a;
  font-weight: 500;
}

.meta-value {
  font-size: 0.875rem;
  color: #18181b;
  font-weight: 500;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 1rem;
  border-top: 1px solid #e4e4e7;
}

.team-members {
  display: flex;
  gap: 0.5rem;
}

.member-tag {
  background-color: #f4f4f5;
  padding: 0.25rem 0.75rem;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  color: #18181b;
}

.actions {
  display: flex;
  gap: 0.75rem;
  align-items: center;
}

.btn-action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: 1px solid #e4e4e7;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font-size: 0.875rem;
  transition: background-color 0.2s;
}

.btn-action:hover {
  background-color: #f4f4f5;
}

.status-select {
  padding: 0.5rem 1rem;
  border: 1px solid #e4e4e7;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  cursor: pointer;
  background-color: white;
}

.btn-transfer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: transparent;
  border: 1px solid #e4e4e7;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  cursor: pointer;
  font-size: 0.875rem;
}

.btn-transfer:hover {
  background-color: #f4f4f5;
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
  .header {
    flex-direction: column;
    gap: 1rem;
  }

  .header-actions {
    flex-direction: column;
    width: 100%;
  }

  .export-report-btn,
  .create-project-btn {
    width: 100%;
    justify-content: center;
  }
}
</style>
