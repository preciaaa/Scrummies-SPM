<template>
  <div class="employees-container">
    <div class="header-section">
      <h1>Employees Overview</h1>
      
      <!-- Temporary Debug Info - Remove this after testing -->
      <div style="font-size: 11px; color: #666; margin: 10px 0; padding: 10px; background: #f0f0f0; border-radius: 4px;">
        <strong>Debug Info:</strong><br>
        Profile Loading: {{ profileLoading }}<br>
        User ID: {{ userIdFromStorage }}<br>
        Full Profile Loaded: {{ fullUserProfile ? 'Yes' : 'No' }}<br>
        Role ID: {{ fullUserProfile?.role_id || 'Not loaded' }}<br>
        Role Name: {{ fullUserProfile?.role?.name || 'Not loaded' }}<br>
        Can Export: {{ canExportReports }}
      </div>
      
      <!-- Export button - only visible to managers -->
      <button 
        v-if="canExportReports" 
        @click="showExportModal = true"
        class="export-btn"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        Export Employee Reports
      </button>
    </div>

    <!-- Employee list/grid would go here -->
    <div class="employees-content">
      <p v-if="loading">Loading employees...</p>
      <p v-else-if="employees.length === 0">No employees found.</p>
      <div v-else class="employees-grid">
        <div v-for="employee in employees" :key="employee.id" class="employee-card">
          <h3>{{ employee.fullname }}</h3>
          <p>{{ employee.role?.name || 'N/A' }}</p>
          <p>{{ employee.department?.name || 'N/A' }}</p>
        </div>
      </div>
    </div>

    <!-- Export Modal -->
    <div v-if="showExportModal" class="modal-overlay" @click.self="closeExportModal">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Export Employee Reports</h2>
          <button class="close-btn" @click="closeExportModal">&times;</button>
        </div>
        
        <div class="modal-body">
          <div class="filter-section">
            <h3>Filters</h3>
            
            <div class="form-group">
              <label for="dateRangeStart">Start Date:</label>
              <input 
                type="date" 
                id="dateRangeStart" 
                v-model="exportFilters.dateRangeStart"
                class="form-input"
              />
            </div>

            <div class="form-group">
              <label for="dateRangeEnd">End Date:</label>
              <input 
                type="date" 
                id="dateRangeEnd" 
                v-model="exportFilters.dateRangeEnd"
                class="form-input"
              />
            </div>

            <div class="form-group">
              <label for="department">Department (Optional):</label>
              <select 
                id="department" 
                v-model="exportFilters.departmentId"
                class="form-input"
              >
                <option value="">All Departments</option>
                <option v-for="dept in departments" :key="dept.dept_id" :value="dept.dept_id">
                  {{ dept.name }}
                </option>
              </select>
            </div>
          </div>

          <div class="export-options">
            <h3>Export Options</h3>
            
            <div class="form-group">
              <label for="exportFormat">Format:</label>
              <select 
                id="exportFormat" 
                v-model="exportOptions.format"
                class="form-input"
              >
                <option value="pdf">PDF</option>
                <option value="xlsx">XLSX (Excel)</option>
              </select>
            </div>

            <div class="form-group" v-if="exportOptions.format === 'pdf'">
              <label for="pageOrientation">Page Orientation:</label>
              <select 
                id="pageOrientation" 
                v-model="exportOptions.pageOrientation"
                class="form-input"
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div class="form-group">
              <label for="fileName">Custom File Name (Optional):</label>
              <input 
                type="text" 
                id="fileName" 
                v-model="exportOptions.customFileName"
                placeholder="e.g., Team_Performance_Report"
                class="form-input"
              />
            </div>
          </div>
        </div>

        <div class="modal-footer">
          <button @click="closeExportModal" class="btn-secondary">Cancel</button>
          <button @click="exportReport" :disabled="exporting" class="btn-primary">
            {{ exporting ? 'Exporting...' : 'Export Report' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Notifications -->
    <div v-if="notification.show" :class="['notification', notification.type]">
      {{ notification.message }}
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../services/authStore.js'
import { hasPermission, PERMISSIONS, ROLES } from '../utils/rbac.js'
import axios from 'axios'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

// Get user ID from sessionStorage
const storedProfile = sessionStorage.getItem('profile')
const userIdFromStorage = storedProfile ? JSON.parse(storedProfile)?.id : null

// State for full user profile
const fullUserProfile = ref(null)
const profileLoading = ref(false)

// Fetch full user profile from API using the user ID
async function fetchCurrentUserProfile() {
  if (!userIdFromStorage) {
    console.log('No user ID found in session storage')
    return
  }
  
  try {
    profileLoading.value = true
    const res = await axios.get(`http://localhost:5000/api/profiles/${userIdFromStorage}`)
    fullUserProfile.value = res.data.profile
    console.log('Loaded full user profile:', fullUserProfile.value)
  } catch (error) {
    console.error('Error fetching user profile:', error)
  } finally {
    profileLoading.value = false
  }
}

// Auth store (fallback)
const authStore = useAuthStore()
const currentUser = computed(() => fullUserProfile.value || authStore.userProfile.value)

// Permission check - only managers and above can export
const canExportReports = computed(() => {
  if (!currentUser.value) {
    return false
  }
  
  // Try to get role from different possible locations
  let userRole = ''
  
  if (currentUser.value.role?.name) {
    userRole = currentUser.value.role.name.toLowerCase()
  } else if (currentUser.value.role_id) {
    // Map role_id to role name (matching backend ProfileService.js)
    const roleMap = {
      1: 'director',
      2: 'manager',
      3: 'employee',
      4: 'intern'
    }
    userRole = roleMap[currentUser.value.role_id] || ''
  }
  
  return hasPermission(userRole, PERMISSIONS.VIEW_REPORTS)
})

// Data
const employees = ref([])
const departments = ref([])
const loading = ref(false)
const showExportModal = ref(false)
const exporting = ref(false)

// Export filters
const exportFilters = ref({
  dateRangeStart: '',
  dateRangeEnd: '',
  departmentId: ''
})

// Export options
const exportOptions = ref({
  format: 'pdf',
  pageOrientation: 'landscape',
  customFileName: ''
})

// Notification
const notification = ref({
  show: false,
  message: '',
  type: 'success'
})

// Fetch employees
async function fetchEmployees() {
  loading.value = true
  try {
    const res = await axios.get('http://localhost:5000/api/profiles')
    employees.value = res.data.profiles || []
    console.log('Fetched employees:', employees.value)
  } catch (error) {
    console.error('Error fetching employees:', error)
    showNotification('Failed to load employees', 'error')
  } finally {
    loading.value = false
  }
}

// Fetch departments
async function fetchDepartments() {
  try {
    const res = await axios.get('http://localhost:5000/api/profiles')
    const allProfiles = res.data.profiles || []
    const uniqueDepts = new Map()
    
    allProfiles.forEach(profile => {
      if (profile.department) {
        uniqueDepts.set(profile.department.dept_id, profile.department)
      }
    })
    
    departments.value = Array.from(uniqueDepts.values())
  } catch (error) {
    console.error('Error fetching departments:', error)
  }
}

// Generate report data using backend API
async function generateReportData() {
  try {
    // Build query params
    const params = new URLSearchParams()
    
    if (exportFilters.value.dateRangeStart) {
      params.append('startDate', exportFilters.value.dateRangeStart)
    }
    
    if (exportFilters.value.dateRangeEnd) {
      params.append('endDate', exportFilters.value.dateRangeEnd)
    }
    
    if (exportFilters.value.departmentId) {
      params.append('departmentId', exportFilters.value.departmentId)
    }
    
    // Call backend API
    const res = await axios.get(`http://localhost:5000/api/reports/employees?${params.toString()}`)
    
    if (res.data.success) {
      return res.data.data
    } else {
      throw new Error(res.data.message || 'Failed to generate report')
    }
  } catch (error) {
    console.error('Error generating report data:', error)
    throw error
  }
}

// Generate default filename
function generateFileName() {
  if (exportOptions.value.customFileName) {
    return exportOptions.value.customFileName
  }
  
  const today = new Date().toISOString().split('T')[0]
  return `Employee_Performance_Report_${today}`
}

// Export as PDF
async function exportAsPDF(reportResponse) {
  const doc = new jsPDF({
    orientation: exportOptions.value.pageOrientation,
    unit: 'mm',
    format: 'a4'
  })
  
  const reportData = reportResponse.employees || []
  const summary = reportResponse.summary || {}
  
  // Add title
  doc.setFontSize(18)
  doc.setFont(undefined, 'bold')
  doc.text('Employee Performance Report', 14, 20)
  
  // Add date range if applied
  doc.setFontSize(10)
  doc.setFont(undefined, 'normal')
  let yPosition = 28
  
  if (exportFilters.value.dateRangeStart || exportFilters.value.dateRangeEnd) {
    const startDate = exportFilters.value.dateRangeStart || 'N/A'
    const endDate = exportFilters.value.dateRangeEnd || 'N/A'
    doc.text(`Date Range: ${startDate} to ${endDate}`, 14, yPosition)
    yPosition += 6
  }
  
  if (exportFilters.value.departmentId) {
    const dept = departments.value.find(d => d.dept_id === parseInt(exportFilters.value.departmentId))
    doc.text(`Department: ${dept?.name || 'N/A'}`, 14, yPosition)
    yPosition += 6
  }
  
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, yPosition)
  yPosition += 10
  
  // Check if report is empty
  if (reportData.length === 0) {
    doc.setFontSize(12)
    doc.text('No data available for the selected filters.', 14, yPosition + 10)
  } else {
    // Create table
    const tableData = reportData.map(row => [
      row.employeeName,
      row.role,
      row.department,
      row.projectedTasks,
      row.inProgressTasks,
      row.underReviewTasks,
      row.completedTasks,
      row.totalTasks
    ])
    
    autoTable(doc, {
      startY: yPosition,
      head: [[
        'Employee Name',
        'Role',
        'Department',
        'Projected',
        'In Progress',
        'Under Review',
        'Completed',
        'Total'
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
        1: { cellWidth: 'auto' },
        2: { cellWidth: 'auto' },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 20, halign: 'center' },
        5: { cellWidth: 20, halign: 'center' },
        6: { cellWidth: 20, halign: 'center' },
        7: { cellWidth: 20, halign: 'center' }
      }
    })
    
    // Add summary statistics
    const finalY = doc.lastAutoTable.finalY + 10
    doc.setFontSize(12)
    doc.setFont(undefined, 'bold')
    doc.text('Summary Statistics:', 14, finalY)
    doc.setFont(undefined, 'normal')
    doc.setFontSize(10)
    doc.text(`Total Employees: ${summary.totalEmployees || 0}`, 14, finalY + 7)
    doc.text(`Total Projected Tasks: ${summary.totalProjected || 0}`, 14, finalY + 14)
    doc.text(`Total In Progress Tasks: ${summary.totalInProgress || 0}`, 14, finalY + 21)
    doc.text(`Total Under Review Tasks: ${summary.totalUnderReview || 0}`, 14, finalY + 28)
    doc.text(`Total Completed Tasks: ${summary.totalCompleted || 0}`, 14, finalY + 35)
    doc.text(`Grand Total Tasks: ${summary.grandTotal || 0}`, 14, finalY + 42)
  }
  
  // Save the PDF
  const fileName = generateFileName() + '.pdf'
  doc.save(fileName)
}

// Export as XLSX
async function exportAsXLSX(reportResponse) {
  // Create workbook
  const wb = XLSX.utils.book_new()
  
  const reportData = reportResponse.employees || []
  const summary = reportResponse.summary || {}
  
  // Check if report is empty
  if (reportData.length === 0) {
    const emptyData = [
      ['Employee Performance Report'],
      [''],
      ['No data available for the selected filters.'],
      [''],
      ['Generated on:', new Date().toLocaleString()]
    ]
    
    const ws = XLSX.utils.aoa_to_sheet(emptyData)
    XLSX.utils.book_append_sheet(wb, ws, 'Report')
  } else {
    // Prepare data for Excel
    const excelData = [
      ['Employee Performance Report'],
      [''],
      []
    ]
    
    // Add filters info
    if (exportFilters.value.dateRangeStart || exportFilters.value.dateRangeEnd) {
      const startDate = exportFilters.value.dateRangeStart || 'N/A'
      const endDate = exportFilters.value.dateRangeEnd || 'N/A'
      excelData.push(['Date Range:', `${startDate} to ${endDate}`])
    }
    
    if (exportFilters.value.departmentId) {
      const dept = departments.value.find(d => d.dept_id === parseInt(exportFilters.value.departmentId))
      excelData.push(['Department:', dept?.name || 'N/A'])
    }
    
    excelData.push(['Generated on:', new Date().toLocaleString()])
    excelData.push([''])
    
    // Add headers
    excelData.push([
      'Employee Name',
      'Role',
      'Department',
      'Projected Tasks',
      'In Progress Tasks',
      'Under Review Tasks',
      'Completed Tasks',
      'Total Tasks'
    ])
    
    // Add data rows
    reportData.forEach(row => {
      excelData.push([
        row.employeeName,
        row.role,
        row.department,
        row.projectedTasks,
        row.inProgressTasks,
        row.underReviewTasks,
        row.completedTasks,
        row.totalTasks
      ])
    })
    
    // Add summary
    excelData.push([''])
    excelData.push(['Summary Statistics'])
    excelData.push(['Total Employees:', summary.totalEmployees || 0])
    excelData.push(['Total Projected Tasks:', summary.totalProjected || 0])
    excelData.push(['Total In Progress Tasks:', summary.totalInProgress || 0])
    excelData.push(['Total Under Review Tasks:', summary.totalUnderReview || 0])
    excelData.push(['Total Completed Tasks:', summary.totalCompleted || 0])
    excelData.push(['Grand Total Tasks:', summary.grandTotal || 0])
    
    // Create worksheet
    const ws = XLSX.utils.aoa_to_sheet(excelData)
    
    // Set column widths
    ws['!cols'] = [
      { wch: 20 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 15 },
      { wch: 12 }
    ]
    
    XLSX.utils.book_append_sheet(wb, ws, 'Employee Report')
  }
  
  // Save the file
  const fileName = generateFileName() + '.xlsx'
  XLSX.writeFile(wb, fileName)
}

// Main export function
async function exportReport() {
  try {
    exporting.value = true
    
    // Generate report data from backend
    const reportData = await generateReportData()
    
    // Export based on format
    if (exportOptions.value.format === 'pdf') {
      await exportAsPDF(reportData)
    } else if (exportOptions.value.format === 'xlsx') {
      await exportAsXLSX(reportData)
    }
    
    // Show success message
    const message = reportData.employees && reportData.employees.length === 0 
      ? 'Export completed successfully. No data available for the selected filters.'
      : 'Report exported successfully!'
    showNotification(message, 'success')
    
    // Close modal
    closeExportModal()
  } catch (error) {
    console.error('Export error:', error)
    showNotification('Export failed. Please try again.', 'error')
  } finally {
    exporting.value = false
  }
}

// Close export modal
function closeExportModal() {
  showExportModal.value = false
  // Reset filters and options
  exportFilters.value = {
    dateRangeStart: '',
    dateRangeEnd: '',
    departmentId: ''
  }
  exportOptions.value = {
    format: 'pdf',
    pageOrientation: 'landscape',
    customFileName: ''
  }
}

// Show notification
function showNotification(message, type = 'success') {
  notification.value = {
    show: true,
    message,
    type
  }
  
  setTimeout(() => {
    notification.value.show = false
  }, 5000)
}

// Initialize
onMounted(async () => {
  await authStore.initializeAuth()
  await fetchCurrentUserProfile() // Fetch current user's full profile first
  await fetchEmployees()
  await fetchDepartments()
})
</script>

<style scoped>
.employees-container {
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
}

.header-section h1 {
  font-size: 28px;
  font-weight: 600;
  color: #2c3e50;
}

.export-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  background: #2980b9;
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.3s ease;
}

.export-btn:hover {
  background: #1f6391;
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
}

.export-btn svg {
  flex-shrink: 0;
}

.employees-content {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.employees-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 20px;
}

.employee-card {
  padding: 20px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e9ecef;
  transition: all 0.2s ease;
}

.employee-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.employee-card h3 {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.employee-card p {
  margin: 4px 0;
  font-size: 14px;
  color: #6c757d;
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
  max-width: 600px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #e9ecef;
}

.modal-header h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: #2c3e50;
}

.close-btn {
  background: none;
  border: none;
  font-size: 28px;
  color: #6c757d;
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
  background: #f8f9fa;
  color: #2c3e50;
}

.modal-body {
  padding: 24px;
}

.filter-section,
.export-options {
  margin-bottom: 24px;
}

.filter-section h3,
.export-options h3 {
  margin: 0 0 16px 0;
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
  font-weight: 500;
  color: #495057;
}

.form-input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #ced4da;
  border-radius: 6px;
  font-size: 14px;
  transition: border-color 0.2s ease;
  box-sizing: border-box;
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
  border-top: 1px solid #e9ecef;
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
  background: #6c757d;
  color: white;
}

.btn-secondary:hover {
  background: #5a6268;
}

.btn-primary {
  background: #2980b9;
  color: white;
}

.btn-primary:hover {
  background: #1f6391;
}

.btn-primary:disabled {
  background: #95a5a6;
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
  .header-section {
    flex-direction: column;
    gap: 16px;
    align-items: flex-start;
  }
  
  .export-btn {
    width: 100%;
    justify-content: center;
  }
  
  .modal-content {
    max-height: 100vh;
    border-radius: 0;
  }
  
  .employees-grid {
    grid-template-columns: 1fr;
  }
}
</style>
