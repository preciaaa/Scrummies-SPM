<template>
  <div class="reports-container">
    <!-- Debug Info -->
    <div v-if="showDebugInfo" style="background: #fff3cd; padding: 15px; margin-bottom: 20px; border-radius: 4px; font-size: 13px; border: 2px solid #ffc107;">
      <strong>🔍 Debug Info:</strong><br>
      Current User: {{ currentUser?.fullname || 'Not loaded' }}<br>
      User Role ID: {{ currentUser?.role_id || 'Not available' }}<br>
      Resolved Role: {{ resolvedRole || 'Not available' }}<br>
      Department ID: {{ currentUser?.department_id || 'Not available' }}<br>
      Is HR or MD: {{ isHR || isMD ? 'Yes ✅' : 'No ❌' }}<br>
      Available Projects: {{ availableProjects.length }}<br>
      Can Select Others: {{ canSelectOtherUsers ? 'Yes ✅' : 'No ❌' }}<br>
    </div>

    <div class="header">
      <div>
        <h1 class="title">Generate Report</h1>
        <p class="subtitle">Create comprehensive reports based on tasks and performance data</p>
      </div>
    </div>

    <!-- Loading State -->
    <div v-if="loading" class="loading-container">
      <div class="spinner"></div>
      <p>Loading report configuration...</p>
    </div>

    <!-- Report Generation Form -->
    <div v-else class="report-form-card">
      <form @submit.prevent="validateAndGenerate" class="report-form">
        
        <!-- Report Type Selection -->
        <div class="form-section">
          <h3 class="section-title">Report Configuration</h3>
          
          <div class="form-row">
            <div class="form-group">
              <label for="reportType" class="required">Report Type</label>
              <select 
                id="reportType" 
                v-model="formData.reportType"
                class="form-input"
                @change="onReportTypeChange"
                required
              >
                <option value="">Select Report Type</option>
                <option value="personal">Personal Report</option>
                <option v-if="isDirector" value="department">Department Report</option>
                <option v-if="isManager" value="team">Team Report</option>
                <option v-if="isManager || isDirector || isEmployee" value="project">Project Report</option>
                <option v-if="isHR || isMD" value="organization">Organization Summary (HR/MD)</option>
              </select>
            </div>

            <div class="form-group">
              <label for="outputFormat">Output Format</label>
              <select 
                id="outputFormat" 
                v-model="formData.outputFormat"
                class="form-input"
              >
                <option value="pdf">PDF</option>
                <option value="xlsx">Excel (XLSX)</option>
              </select>
            </div>
          </div>
        </div>

        <!-- Date Range Selection -->
        <div class="form-section">
          <h3 class="section-title">Date Range</h3>
          
          <div class="date-presets">
            <button
              v-for="preset in datePresets"
              :key="preset.key"
              type="button"
              class="preset-btn"
              :class="{ active: selectedPreset === preset.key }"
              @click="applyDatePreset(preset.key)"
            >
              {{ preset.label }}
            </button>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label for="fromDate" class="required">From Date</label>
              <input
                id="fromDate"
                type="date"
                v-model="formData.fromDate"
                class="form-input"
                :max="formData.toDate || getCurrentDate()"
                required
              />
            </div>

            <div class="form-group">
              <label for="toDate" class="required">To Date</label>
              <input
                id="toDate"
                type="date"
                v-model="formData.toDate"
                class="form-input"
                :min="formData.fromDate"
                :max="getCurrentDate()"
                required
              />
            </div>
          </div>
        </div>

        <!-- User Selection (Personal Reports) -->
        <div v-if="formData.reportType === 'personal' && canSelectOtherUsers" class="form-section">
          <h3 class="section-title">User Selection</h3>
          
          <div class="form-group">
            <label for="selectedUser">Select User</label>
            <select 
              id="selectedUser" 
              v-model="formData.selectedUserId"
              class="form-input"
            >
              <option :value="currentUser?.id">{{ currentUser?.fullname || 'Current User' }} (You)</option>
              <option 
                v-for="user in availableUsers"
                :key="user.id"
                :value="user.id"
              >
                {{ user.fullname }} ({{ getDepartmentName(user) }}) - {{ formatUserRole(user) }}
              </option>
            </select>
            <p class="helper-text">{{ personalUserSelectionMessage }}</p>
          </div>
        </div>

        <!-- Project Selection (Project Reports) -->
        <div v-if="formData.reportType === 'project'" class="form-section">
          <h3 class="section-title">Project Selection</h3>
          
          <div class="form-group">
            <label for="selectedProject" class="required">Select Project</label>
            <select 
              id="selectedProject" 
              v-model="formData.selectedProjectId"
              class="form-input"
              required
            >
              <option value="">Select a project</option>
              <option 
                v-for="project in availableProjects"
                :key="project.id"
                :value="project.id"
              >
                {{ project.title }}
              </option>
            </select>
            <p class="helper-text">Select a project you own or collaborate on</p>
          </div>
        </div>

        <!-- Task Source Filter (only for Personal reports) -->
        <div v-if="formData.reportType === 'personal'" class="form-section">
          <h3 class="section-title">Task Source Filter</h3>
          
          <div class="checkbox-group">
            <label class="checkbox-item">
              <input
                type="checkbox"
                v-model="formData.includeProjectTasks"
              />
              <span class="checkmark"></span>
              <span class="checkbox-label">Project Tasks</span>
            </label>
            
            <label class="checkbox-item">
              <input
                type="checkbox"
                v-model="formData.includeNonProjectTasks"
              />
              <span class="checkmark"></span>
              <span class="checkbox-label">Non-Project Tasks</span>
            </label>
          </div>
          <p class="helper-text">Select which types of tasks to include in the report</p>
        </div>

        <!-- Generate Button -->
        <div class="form-section">
          <div class="form-actions">
            <button
              type="submit"
              class="generate-btn"
              :disabled="!isFormValid || generating"
            >
              <span v-if="generating" class="spinner"></span>
              <span v-else class="icon">📊</span>
              <span v-if="generating">Generating Report...</span>
              <span v-else>Generate Report</span>
            </button>
          </div>
        </div>

      </form>
    </div>

    <!-- Notification -->
    <div v-if="notification.show" :class="['notification', notification.type]">
      {{ notification.message }}
    </div>
  </div>
</template>

<script>
export default {
  name: 'Reports',
  data() {
    return {
      showDebugInfo: false, // Set to true for debugging
      currentUser: null,
      availableUsers: [],
      availableDepartments: [],
      availableProjects: [],
      selectedPreset: 'custom',
      generating: false,
      loading: false,
      
      formData: {
        reportType: '',
        selectedUserId: null,
        selectedProjectId: '',
        fromDate: '',
        toDate: '',
        outputFormat: 'pdf',
        includeProjectTasks: true,
        includeNonProjectTasks: true
      },

      datePresets: [
        { key: 'last-7-days', label: 'Last 7 days' },
        { key: 'last-30-days', label: 'Last 30 days' },
        { key: 'custom', label: 'Custom' }
      ],

      notification: {
        show: false,
        message: '',
        type: 'success'
      }
    }
  },

  computed: {
    resolvedRole() {
      if (!this.currentUser) return null
      
      // Check for role object first
      if (this.currentUser.role?.name) {
        return this.currentUser.role.name.toLowerCase()
      }
      
      // Fallback to role_id mapping
      const roleMapping = {
        1: 'director',
        2: 'manager', 
        3: 'employee'
      }
      
      return roleMapping[this.currentUser.role_id] || null
    },

    isDirector() {
      return this.resolvedRole === 'director'
    },

    isManager() {
      return this.resolvedRole === 'manager'
    },

    isEmployee() {
      return this.resolvedRole === 'employee'
    },

    isHR() {
      // HR and Admin department has department_id = 3
      return this.currentUser?.department_id === 3
    },
    isMD() {
      // MD department has department_id = 0
      return this.currentUser?.department_id === 0
    },

    canSelectOtherUsers() {
      return this.isDirector || this.isManager
    },

    personalUserSelectionMessage() {
      if (this.isDirector) {
        return 'You can select managers and employees from your department'
      }
      if (this.isManager) {
        return 'You can select employees from your department'
      }
      return 'Only your personal report is available'
    },

    isFormValid() {
      const hasRequiredFields = this.formData.reportType && 
                               this.formData.fromDate && 
                               this.formData.toDate

      // Project reports don't need task source filters (only project tasks are shown)
      // but require a project to be selected
      if (this.formData.reportType === 'project') {
        return hasRequiredFields && this.formData.selectedProjectId
      }

      // Department, Team, and Organization reports don't need task source filters
      if (this.formData.reportType === 'department' || 
          this.formData.reportType === 'team' ||
          this.formData.reportType === 'organization') {
        return hasRequiredFields
      }

      // Personal reports need task source filters
      const hasTaskSource = this.formData.includeProjectTasks || 
                           this.formData.includeNonProjectTasks

      return hasRequiredFields && hasTaskSource
    }
  },

  async mounted() {
    this.loading = true
    try {
      await this.loadCurrentUser()
      await this.loadAvailableData()
      this.setDefaultDates()
      this.setDefaultUser()
    } catch (error) {
      console.error('Error initializing Reports component:', error)
      this.showNotification('Failed to load report configuration', 'error')
    } finally {
      this.loading = false
    }
  },

  methods: {
    async loadCurrentUser() {
      try {
        // Load from session storage first
        const userStr = sessionStorage.getItem('profile')
        if (userStr) {
          this.currentUser = JSON.parse(userStr)
        }

        // Fetch full profile data for role information
        if (this.currentUser?.id) {
          const response = await fetch(`http://localhost:5000/api/profiles/${this.currentUser.id}`)
          if (response.ok) {
            const data = await response.json()
            if (data.profile) {
              this.currentUser = { ...this.currentUser, ...data.profile }
            }
          }
        }
      } catch (error) {
        console.error('Error loading current user:', error)
        this.showNotification('Failed to load user profile', 'error')
      }
    },

    async loadAvailableData() {
      await Promise.all([
        this.loadAvailableUsers(),
        this.loadAvailableDepartments(),
        this.loadAvailableProjects()
      ])
    },

    async loadAvailableUsers() {
      if (!this.canSelectOtherUsers) return

      try {
        const response = await fetch('http://localhost:5000/api/profiles')
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`)
        }

        const payload = await response.json()
        const users = Array.isArray(payload) ? payload : payload?.profiles

        if (!Array.isArray(users)) {
          this.availableUsers = []
          return
        }

        const currentDepartmentId = this.currentUser?.department_id ?? this.currentUser?.department?.dept_id ?? null

        let filteredUsers = users
          .filter(user => user.id !== this.currentUser?.id)
          .map(user => {
            const department_id = user.department_id ?? user.department?.dept_id ?? null
            const userRole = this.getUserRole(user)
            return {
              ...user,
              department_id,
              userRole
            }
          })

        if (currentDepartmentId) {
          filteredUsers = filteredUsers.filter(user => user.department_id === currentDepartmentId)
        }

        filteredUsers = filteredUsers.filter(user => {
          if (!user.userRole) return false
          if (this.isDirector) {
            return ['manager', 'employee'].includes(user.userRole)
          }
          if (this.isManager) {
            return user.userRole === 'employee'
          }
          return false
        })

        this.availableUsers = filteredUsers
      } catch (error) {
        console.error('Error loading users:', error)
        this.availableUsers = []
      }
    },

    async loadAvailableDepartments() {
      try {
        const response = await fetch('http://localhost:5000/api/profiles/departments')
        if (response.ok) {
          const data = await response.json()
          this.availableDepartments = data || []
        }
      } catch (error) {
        console.error('Error loading departments:', error)
      }
    },

    async loadAvailableProjects() {
      try {
        // Load projects that the user is a member of (owner or collaborator)
        if (this.currentUser?.id) {
          const response = await fetch(`http://localhost:5000/api/reports/projects/user/${this.currentUser.id}`)
          if (response.ok) {
            const result = await response.json()
            this.availableProjects = result.data || []
          }
        }
      } catch (error) {
        console.error('Error loading projects:', error)
      }
    },

    getUserRole(user) {
      if (!user) return null

      if (user.role?.name) {
        return user.role.name.toLowerCase()
      }

      const roleMapping = {
        1: 'director',
        2: 'manager',
        3: 'employee'
      }

      return roleMapping[user.role_id] || null
    },

    getDepartmentName(user) {
      if (!user) return 'No Department'

      const departmentId = user.department_id ?? user.department?.dept_id ?? null
      if (!departmentId) {
        return user?.department?.name || 'No Department'
      }

      const department = this.availableDepartments?.find(dept => dept.dept_id === departmentId)
      return department?.name || user?.department?.name || 'No Department'
    },

    formatUserRole(user) {
      const role = this.getUserRole(user)
      if (!role) return 'Unknown Role'
      return role.charAt(0).toUpperCase() + role.slice(1)
    },

    setDefaultDates() {
      this.selectedPreset = 'custom'
      this.formData.fromDate = ''
      this.formData.toDate = ''
    },

    setDefaultUser() {
      if (this.currentUser?.id) {
        this.formData.selectedUserId = this.currentUser.id
      }
    },

    onReportTypeChange() {
      // Reset selections when report type changes
      if (this.formData.reportType === 'personal') {
        this.formData.selectedUserId = this.currentUser?.id
        this.selectedPreset = 'custom'
        this.formData.fromDate = ''
        this.formData.toDate = ''
      } else if (this.formData.reportType === 'project') {
        this.formData.selectedProjectId = ''
        this.selectedPreset = 'custom'
        this.formData.fromDate = ''
        this.formData.toDate = ''
      }
    },

    applyDatePreset(presetKey) {
      this.selectedPreset = presetKey
      const today = new Date()
      let fromDate, toDate

      switch (presetKey) {
        case 'last-7-days':
          fromDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)
          toDate = today
          break

        case 'last-30-days':
          fromDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000)
          toDate = today
          break

        default:
          this.formData.fromDate = ''
          this.formData.toDate = ''
          return
      }

      this.formData.fromDate = this.formatDate(fromDate)
      this.formData.toDate = this.formatDate(toDate)
    },

    formatDate(date) {
      return date.toISOString().split('T')[0]
    },

    getCurrentDate() {
      return this.formatDate(new Date())
    },

    sortTasksByDeadline(tasks = []) {
      return [...tasks].sort((a, b) => {
        const parseDate = (value) => {
          if (!value) return null
          const date = new Date(value)
          return Number.isNaN(date.getTime()) ? null : date
        }

        const deadlineA = parseDate(a?.deadline)
        const deadlineB = parseDate(b?.deadline)

        if (deadlineA && deadlineB) {
          const diff = deadlineA - deadlineB
          if (diff !== 0) return diff
        } else if (deadlineA && !deadlineB) {
          return -1
        } else if (!deadlineA && deadlineB) {
          return 1
        }

        const titleA = (a?.title || '').toLowerCase()
        const titleB = (b?.title || '').toLowerCase()
        return titleA.localeCompare(titleB)
      })
    },

    async validateAndGenerate() {
      // Enhanced validation
      const validationErrors = this.validateForm()
      if (validationErrors.length > 0) {
        this.showNotification(`Validation errors: ${validationErrors.join(', ')}`, 'error')
        return
      }

      try {
        this.generating = true
        
        const reportParams = {
          reportType: this.formData.reportType,
          fromDate: this.formData.fromDate,
          toDate: this.formData.toDate,
          outputFormat: this.formData.outputFormat,
          includeProjectTasks: this.formData.includeProjectTasks,
          includeNonProjectTasks: this.formData.includeNonProjectTasks
        }

        // Add specific parameters based on report type
        if (this.formData.reportType === 'personal') {
          reportParams.userId = this.formData.selectedUserId
          
          // Additional validation for personal reports
          if (!reportParams.userId) {
            this.showNotification('Please select a user for personal report', 'error')
            return
          }
        } else if (this.formData.reportType === 'project') {
          if (this.formData.selectedProjectId !== 'all') {
            reportParams.projectId = this.formData.selectedProjectId
          }
        }

        console.log('Generating report with parameters:', reportParams)
        await this.generateReport(reportParams)
        
      } catch (error) {
        console.error('Report generation error:', error)
        this.showNotification(error.message || 'Failed to generate report', 'error')
      } finally {
        this.generating = false
      }
    },

    validateForm() {
      const errors = []

      // Check required fields
      if (!this.formData.reportType) {
        errors.push('Report type is required')
      }

      if (!this.formData.fromDate) {
        errors.push('From date is required')
      }

      if (!this.formData.toDate) {
        errors.push('To date is required')
      }

      // Validate date range
      if (this.formData.fromDate && this.formData.toDate) {
        const fromDate = new Date(this.formData.fromDate)
        const toDate = new Date(this.formData.toDate)
        
        if (fromDate > toDate) {
          errors.push('From date cannot be after To date')
        }

        // Check if dates are too far in the future
        const today = new Date()
        if (toDate > today) {
          errors.push('To date cannot be in the future')
        }
      }

      // Check task sources (only for personal reports)
      if (this.formData.reportType === 'personal') {
        if (!this.formData.includeProjectTasks && !this.formData.includeNonProjectTasks) {
          errors.push('At least one task source must be selected')
        }
      }

      // Report type specific validation
      if (this.formData.reportType === 'personal' && !this.formData.selectedUserId) {
        errors.push('User selection is required for personal reports')
      }

      if (this.formData.reportType === 'project' && !this.formData.selectedProjectId) {
        errors.push('Project selection is required for project reports')
      }

      return errors
    },

    async generateReport(params) {
      if (params.reportType === 'personal') {
        await this.generatePersonalReport(params)
      } else if (params.reportType === 'department') {
        await this.generateDepartmentReport(params)
      } else if (params.reportType === 'team') {
        await this.generateTeamReport(params)
      } else if (params.reportType === 'organization') {
        await this.generateOrganizationReport(params)
      } else {
        await this.generateProjectReport(params)
      }
    },

    async generatePersonalReport(params) {
      try {
        const requestBody = {
          userId: params.userId,
          fromDate: params.fromDate,
          toDate: params.toDate,
          includeProjectTasks: params.includeProjectTasks,
          includeNonProjectTasks: params.includeNonProjectTasks,
          outputFormat: params.outputFormat,
          requestingUserId: this.currentUser?.id
        }

        console.log('Generating personal report with data:', requestBody)

        const response = await fetch('http://localhost:5000/api/reports/personal', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Server error: ${response.status} - ${errorText}`)
        }

        const result = await response.json()

        if (!result.success) {
          throw new Error(result.message || 'Failed to generate personal report')
        }

        console.log('Personal report data received:', result.data)

        // Handle different output formats
        if (params.outputFormat === 'xlsx') {
          this.downloadPersonalReportExcel(result.data, params)
        } else {
          this.downloadPersonalReportPDF(result.data, params)
        }

        this.showNotification('Personal report generated successfully!', 'success')
      } catch (error) {
        console.error('Personal report generation error:', error)
        throw error
      }
    },

    async generateDepartmentReport(params) {
      try {
        const requestBody = {
          fromDate: params.fromDate,
          toDate: params.toDate,
          outputFormat: params.outputFormat,
          requestingUserId: this.currentUser?.id
        }

        console.log('Generating department report with data:', requestBody)

        const response = await fetch('http://localhost:5000/api/reports/department', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Server error: ${response.status} - ${errorText}`)
        }

        const result = await response.json()

        if (!result.success) {
          throw new Error(result.message || 'Failed to generate department report')
        }

        console.log('Department report data received:', result.data)

        if (params.outputFormat === 'xlsx') {
          this.downloadDepartmentReportExcel(result.data, params)
        } else {
          this.downloadDepartmentReportPDF(result.data, params)
        }

        this.showNotification('Department report generated successfully!', 'success')
      } catch (error) {
        console.error('Department report generation error:', error)
        throw error
      }
    },

    async generateTeamReport(params) {
      try {
        const requestBody = {
          fromDate: params.fromDate,
          toDate: params.toDate,
          outputFormat: params.outputFormat,
          requestingUserId: this.currentUser?.id
        }

        console.log('Generating team report with data:', requestBody)

        const response = await fetch('http://localhost:5000/api/reports/team', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Server error: ${response.status} - ${errorText}`)
        }

        const result = await response.json()

        if (!result.success) {
          throw new Error(result.message || 'Failed to generate team report')
        }

        console.log('Team report data received:', result.data)

        if (params.outputFormat === 'xlsx') {
          this.downloadTeamReportExcel(result.data, params)
        } else {
          this.downloadTeamReportPDF(result.data, params)
        }

        this.showNotification('Team report generated successfully!', 'success')
      } catch (error) {
        console.error('Team report generation error:', error)
        throw error
      }
    },

    async generateOrganizationReport(params) {
      try {
        const requestBody = {
          fromDate: params.fromDate,
          toDate: params.toDate,
          outputFormat: params.outputFormat,
          requestingUserId: this.currentUser?.id
        }

        console.log('Generating organization summary report with data:', requestBody)

        const response = await fetch('http://localhost:5000/api/reports/organization', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Server error: ${response.status} - ${errorText}`)
        }

        const result = await response.json()

        if (!result.success) {
          throw new Error(result.message || 'Failed to generate organization summary report')
        }

        console.log('Organization summary report data received:', result.data)

        if (params.outputFormat === 'xlsx') {
          this.downloadOrganizationReportExcel(result.data, params)
        } else {
          this.downloadOrganizationReportPDF(result.data, params)
        }

        this.showNotification('Organization summary report generated successfully!', 'success')
      } catch (error) {
        console.error('Organization report generation error:', error)
        throw error
      }
    },

    async generateProjectReport(params) {
      try {
        const requestBody = {
          projectId: params.projectId && params.projectId !== 'all' ? params.projectId : null,
          fromDate: params.fromDate,
          toDate: params.toDate,
          outputFormat: params.outputFormat,
          requestingUserId: this.currentUser?.id
        }

        console.log('Generating project report with data:', requestBody)

        const response = await fetch('http://localhost:5000/api/reports/project', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(requestBody)
        })

        if (!response.ok) {
          const errorText = await response.text()
          throw new Error(`Server error: ${response.status} - ${errorText}`)
        }

        const result = await response.json()

        if (!result.success) {
          throw new Error(result.message || 'Failed to generate project report')
        }

        console.log('Project report data received:', result.data)

        if (params.outputFormat === 'xlsx') {
          this.downloadExcel(result.data, params)
        } else {
          this.downloadPDF(result.data, params)
        }

        this.showNotification('Project report generated successfully!', 'success')
      } catch (error) {
        console.error('Project report generation error:', error)
        throw error
      }
    },

    // Personal Report Download Methods
    downloadPersonalReportPDF(data, params) {
      try {
        // Import jsPDF if not already imported
        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTable) => {
            this.generatePersonalReportPDF(data, params, jsPDF, autoTable.default)
          })
        })
      } catch (error) {
        console.error('Error loading PDF libraries:', error)
        this.showNotification('PDF generation library not available', 'error')
      }
    },

    generatePersonalReportPDF(data, params, jsPDF, autoTable) {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      const { userProfile, summary, tasks } = data

      // Header
      doc.setFontSize(18)
      doc.setFont(undefined, 'bold')
      doc.text('Personal Task Report', 14, 20)

      // User Information
      doc.setFontSize(12)
      doc.setFont(undefined, 'normal')
      doc.text(`Employee: ${userProfile.fullname}`, 14, 30)
      doc.text(`Role: ${userProfile.role}`, 14, 36)
      doc.text(`Department: ${userProfile.department}`, 14, 42)
      doc.text(`Report Period: ${params.fromDate} to ${params.toDate}`, 14, 48)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 54)

      let yPosition = 65

      // Summary Section
      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('Summary', 14, yPosition)
      yPosition += 8

      doc.setFontSize(10)
      doc.setFont(undefined, 'normal')
      doc.text(`Total Tasks: ${summary.totalTasks}`, 14, yPosition)
      doc.text(`Completed: ${summary.completedTasks}`, 70, yPosition)
      doc.text(`Ongoing: ${summary.ongoingTasks}`, 120, yPosition)
      doc.text(`Overdue: ${summary.overdueTasks}`, 160, yPosition)
      yPosition += 6

      const completionRate = summary?.completionRate ?? '0.00'
      doc.text(`Unassigned: ${summary.unassignedTasks}`, 14, yPosition)
      doc.text(`Completion Rate: ${completionRate}%`, 70, yPosition)
      yPosition += 10

      // Tasks Table
      if (tasks.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('Task Details', 14, yPosition)
        yPosition += 5

        const sortedTasks = this.sortTasksByDeadline(tasks)
        const tableData = sortedTasks.map(task => {
          const title = task.title || 'Untitled Task'
          const displayTitle = title.length > 30 ? `${title.substring(0, 30)}...` : title

          return [
            displayTitle,
            task.status || 'N/A',
            task.priority || 'N/A',
            task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline',
            task.deadlineStatus || 'Unknown',
            task.project?.title || 'Non-Project'
          ]
        })

        autoTable(doc, {
          startY: yPosition,
          head: [['Tasks Name', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Project']],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 50 },
            1: { cellWidth: 25 },
            2: { cellWidth: 20 },
            3: { cellWidth: 20 },
            4: { cellWidth: 30 },
            5: { cellWidth: 35 }
          }
        })
      }

      // Save the PDF
      const fileName = this.getReportFileName(params, 'pdf')
      doc.save(fileName)
    },

    downloadPersonalReportExcel(data, params) {
      try {
        import('xlsx').then((XLSX) => {
          this.generatePersonalReportExcel(data, params, XLSX)
        })
      } catch (error) {
        console.error('Error loading Excel library:', error)
        this.showNotification('Excel generation library not available', 'error')
      }
    },

    generatePersonalReportExcel(data, params, XLSX) {
      const { userProfile, summary, tasks } = data
      const wb = XLSX.utils.book_new()

      // Summary Sheet
      const completionRateValue = summary?.completionRate ?? '0.00'
      const summaryData = [
        ['Personal Task Report'],
        [''],
        ['Employee', userProfile.fullname],
        ['Role', userProfile.role],
        ['Department', userProfile.department],
        ['Report Period', `${params.fromDate} to ${params.toDate}`],
        ['Generated', new Date().toLocaleString()],
        [''],
        ['Summary Statistics'],
        ['Total Tasks', summary.totalTasks],
        ['Completed Tasks', summary.completedTasks],
        ['Ongoing Tasks', summary.ongoingTasks],
        ['Overdue Tasks', summary.overdueTasks],
        ['Unassigned Tasks', summary.unassignedTasks],
        ['Completion Rate (%)', completionRateValue]
      ]

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
      summaryWs['!cols'] = [{ wch: 25 }, { wch: 20 }]
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

      // Tasks Sheet
      if (tasks.length > 0) {
        const taskData = [
          ['Tasks Name', 'Description', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Created At', 'Completed At', 'Owner', 'Creator', 'Project']
        ]

        const sortedTasks = this.sortTasksByDeadline(tasks)

        sortedTasks.forEach(task => {
          const title = task.title || 'Untitled Task'

          taskData.push([
            title,
            task.description,
            task.status,
            task.priority,
            task.deadline,
            task.deadlineStatus || 'Unknown',
            task.created_at,
            task.completed_datetime,
            task.owner_profile.fullname,
            task.creator_profile.fullname,
            task.project?.title || 'Non-Project'
          ])
        })

        const tasksWs = XLSX.utils.aoa_to_sheet(taskData)
        tasksWs['!cols'] = [
          { wch: 30 }, // Tasks Name
          { wch: 40 }, // Description
          { wch: 15 }, // Status
          { wch: 10 }, // Priority
          { wch: 12 }, // Deadline
          { wch: 18 }, // Deadline Status
          { wch: 12 }, // Created At
          { wch: 12 }, // Completed At
          { wch: 20 }, // Owner
          { wch: 20 }, // Creator
          { wch: 20 }  // Project
        ]
        XLSX.utils.book_append_sheet(wb, tasksWs, 'Tasks')
      }

      // Save file
      const fileName = this.getReportFileName(params, 'xlsx')
      XLSX.writeFile(wb, fileName)
    },

    // Department Report Download Methods
    downloadDepartmentReportPDF(data, params) {
      try {
        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTable) => {
            this.generateDepartmentReportPDF(data, params, jsPDF, autoTable.default)
          })
        })
      } catch (error) {
        console.error('Error loading PDF libraries for department report:', error)
        this.showNotification('PDF generation library not available', 'error')
      }
    },

    generateDepartmentReportPDF(data, params, jsPDF, autoTable) {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      const { department, directorProfile, summary, tasks } = data

      doc.setFontSize(18)
      doc.setFont(undefined, 'bold')
      doc.text('Department Task Report', 14, 20)

      doc.setFontSize(12)
      doc.setFont(undefined, 'normal')
      doc.text(`Department: ${department?.name || 'N/A'}`, 14, 30)
      doc.text(`Director: ${directorProfile?.fullname || 'N/A'}`, 14, 36)
      doc.text(`Report Period: ${params.fromDate} to ${params.toDate}`, 14, 42)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 48)

      let yPosition = 58

      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('Summary', 14, yPosition)
      yPosition += 8

      doc.setFontSize(10)
      doc.setFont(undefined, 'normal')
      doc.text(`Total Tasks: ${summary.totalTasks}`, 14, yPosition)
      doc.text(`Completed: ${summary.completedTasks}`, 70, yPosition)
      doc.text(`Ongoing: ${summary.ongoingTasks}`, 120, yPosition)
      doc.text(`Overdue: ${summary.overdueTasks}`, 170, yPosition)
      yPosition += 6

      const completionRate = summary?.completionRate ?? '0.00'
      doc.text(`Unassigned: ${summary.unassignedTasks}`, 14, yPosition)
      doc.text(`Completed On Time: ${summary.completedOnTime}`, 70, yPosition)
      doc.text(`Completed Late: ${summary.completedLate}`, 120, yPosition)
      yPosition += 6
      doc.text(`Completion Rate: ${completionRate}%`, 14, yPosition)
      yPosition += 10

      if (tasks.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('Task Details', 14, yPosition)
        yPosition += 5

        const sortedTasks = this.sortTasksByDeadline(tasks)
        const tableData = sortedTasks.map(task => {
          const taskName = task.title || 'Untitled Task'
          const displayTaskName = taskName.length > 40 ? `${taskName.substring(0, 40)}...` : taskName

          return [
            displayTaskName,
            task.status || 'N/A',
            task.priority || 'N/A',
            task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline',
            task.deadlineStatus || 'Unknown',
            task.owner_profile?.fullname || 'Unassigned',
            task.project?.title || 'Non-Project'
          ]
        })

        autoTable(doc, {
          startY: yPosition,
          head: [['Tasks Name', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Assigned To', 'Project']],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 45 },
            1: { cellWidth: 20 },
            2: { cellWidth: 20 },
            3: { cellWidth: 22 },
            4: { cellWidth: 28 },
            5: { cellWidth: 30 },
            6: { cellWidth: 30 }
          }
        })
      }

      const fileName = this.getReportFileName(params, 'pdf')
      doc.save(fileName)
    },

    downloadDepartmentReportExcel(data, params) {
      try {
        import('xlsx').then((XLSX) => {
          this.generateDepartmentReportExcel(data, params, XLSX)
        })
      } catch (error) {
        console.error('Error loading Excel library for department report:', error)
        this.showNotification('Excel generation library not available', 'error')
      }
    },

    generateDepartmentReportExcel(data, params, XLSX) {
      const { department, directorProfile, summary, tasks } = data
      const wb = XLSX.utils.book_new()

      const completionRateValue = summary?.completionRate ?? '0.00'
      const summaryData = [
        ['Department Task Report'],
        [''],
        ['Department', department?.name || 'N/A'],
        ['Director', directorProfile?.fullname || 'N/A'],
        ['Report Period', `${params.fromDate} to ${params.toDate}`],
        ['Generated', new Date().toLocaleString()],
        [''],
        ['Summary Statistics'],
        ['Total Tasks', summary.totalTasks],
        ['Completed Tasks', summary.completedTasks],
        ['Ongoing Tasks', summary.ongoingTasks],
        ['Overdue Tasks', summary.overdueTasks],
        ['Unassigned Tasks', summary.unassignedTasks],
        ['Completed On Time Tasks', summary.completedOnTime],
        ['Completed Late Tasks', summary.completedLate],
        ['Completion Rate (%)', completionRateValue]
      ]

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
      summaryWs['!cols'] = [{ wch: 28 }, { wch: 24 }]
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

      if (tasks.length > 0) {
        const taskData = [
          ['Tasks Name', 'Description', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Assigned To', 'Creator', 'Project']
        ]

        const sortedTasks = this.sortTasksByDeadline(tasks)

        sortedTasks.forEach(task => {
          const taskName = task.title || 'Untitled Task'

          taskData.push([
            taskName,
            task.description,
            task.status,
            task.priority,
            task.deadline,
            task.deadlineStatus || 'Unknown',
            task.owner_profile?.fullname || 'Unassigned',
            task.creator_profile?.fullname || 'N/A',
            task.project?.title || 'Non-Project'
          ])
        })

        const tasksWs = XLSX.utils.aoa_to_sheet(taskData)
        tasksWs['!cols'] = [
          { wch: 35 }, // Tasks Name
          { wch: 40 }, // Description
          { wch: 15 }, // Status
          { wch: 12 }, // Priority
          { wch: 18 }, // Deadline
          { wch: 20 }, // Deadline Status
          { wch: 25 }, // Assigned To
          { wch: 25 }, // Creator
          { wch: 25 }  // Project
        ]
        XLSX.utils.book_append_sheet(wb, tasksWs, 'Tasks')
      }

      const fileName = this.getReportFileName(params, 'xlsx')
      XLSX.writeFile(wb, fileName)
    },

    // Team Report Download Methods
    downloadTeamReportPDF(data, params) {
      try {
        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTable) => {
            this.generateTeamReportPDF(data, params, jsPDF, autoTable.default)
          })
        })
      } catch (error) {
        console.error('Error loading PDF libraries for team report:', error)
        this.showNotification('PDF generation library not available', 'error')
      }
    },

    generateTeamReportPDF(data, params, jsPDF, autoTable) {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      })

      const { department, managerProfile, summary, tasks } = data

      doc.setFontSize(18)
      doc.setFont(undefined, 'bold')
      doc.text('Team Task Report', 14, 20)

      doc.setFontSize(12)
      doc.setFont(undefined, 'normal')
      doc.text(`Department: ${department?.name || 'N/A'}`, 14, 30)
      doc.text(`Manager: ${managerProfile?.fullname || 'N/A'}`, 14, 36)
      doc.text(`Report Period: ${params.fromDate} to ${params.toDate}`, 14, 42)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 48)

      let yPosition = 58

      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('Summary', 14, yPosition)
      yPosition += 8

      doc.setFontSize(10)
      doc.setFont(undefined, 'normal')
      doc.text(`Total Tasks: ${summary.totalTasks}`, 14, yPosition)
      doc.text(`Completed: ${summary.completedTasks}`, 70, yPosition)
      doc.text(`Ongoing: ${summary.ongoingTasks}`, 120, yPosition)
      doc.text(`Overdue: ${summary.overdueTasks}`, 170, yPosition)
      yPosition += 6

      const completionRate = summary?.completionRate ?? '0.00'
      doc.text(`Unassigned: ${summary.unassignedTasks}`, 14, yPosition)
      doc.text(`Completed On Time: ${summary.completedOnTime}`, 70, yPosition)
      doc.text(`Completed Late: ${summary.completedLate}`, 120, yPosition)
      yPosition += 6
      doc.text(`Completion Rate: ${completionRate}%`, 14, yPosition)
      yPosition += 10

      // Tasks by Employee Section
      if (summary.tasksByEmployee && Object.keys(summary.tasksByEmployee).length > 0) {
        doc.setFontSize(12)
        doc.setFont(undefined, 'bold')
        doc.text('Tasks by Employee', 14, yPosition)
        yPosition += 6

        doc.setFontSize(9)
        doc.setFont(undefined, 'normal')
        const employees = Object.entries(summary.tasksByEmployee)
        employees.forEach(([employee, count], index) => {
          const xPos = 14 + (index % 3) * 65
          if (index > 0 && index % 3 === 0) yPosition += 5
          doc.text(`${employee}: ${count}`, xPos, yPosition)
        })
        yPosition += 10
      }

      // Average Completion Time Per Employee
      if (summary.averageCompletionTimePerEmployee && Object.keys(summary.averageCompletionTimePerEmployee).length > 0) {
        doc.setFontSize(12)
        doc.setFont(undefined, 'bold')
        doc.text('Avg Completion Time Per Task', 14, yPosition)
        yPosition += 6

        doc.setFontSize(9)
        doc.setFont(undefined, 'normal')
        const employees = Object.entries(summary.averageCompletionTimePerEmployee)
        employees.forEach(([employee, avgDays], index) => {
          const xPos = 14 + (index % 3) * 65
          if (index > 0 && index % 3 === 0) yPosition += 5
          doc.text(`${employee}: ${avgDays} days`, xPos, yPosition)
        })
        yPosition += 10
      }

      if (tasks.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('Task Details', 14, yPosition)
        yPosition += 5

        const sortedTasks = this.sortTasksByDeadline(tasks)
        const tableData = sortedTasks.map(task => {
          const taskName = task.title || 'Untitled Task'
          const displayTaskName = taskName.length > 40 ? `${taskName.substring(0, 40)}...` : taskName

          return [
            displayTaskName,
            task.status || 'N/A',
            task.priority || 'N/A',
            task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline',
            task.deadlineStatus || 'Unknown',
            task.owner_profile?.fullname || 'Unassigned',
            task.project?.title || 'Non-Project'
          ]
        })

        autoTable(doc, {
          startY: yPosition,
          head: [['Tasks Name', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Assigned To', 'Project']],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 45 },
            1: { cellWidth: 20 },
            2: { cellWidth: 20 },
            3: { cellWidth: 22 },
            4: { cellWidth: 28 },
            5: { cellWidth: 30 },
            6: { cellWidth: 30 }
          }
        })
      }

      const fileName = this.getReportFileName(params, 'pdf')
      doc.save(fileName)
    },

    downloadTeamReportExcel(data, params) {
      try {
        import('xlsx').then((XLSX) => {
          this.generateTeamReportExcel(data, params, XLSX)
        })
      } catch (error) {
        console.error('Error loading Excel library for team report:', error)
        this.showNotification('Excel generation library not available', 'error')
      }
    },

    generateTeamReportExcel(data, params, XLSX) {
      const { department, managerProfile, summary, tasks } = data
      const wb = XLSX.utils.book_new()

      const completionRateValue = summary?.completionRate ?? '0.00'
      const summaryData = [
        ['Team Task Report'],
        [''],
        ['Department', department?.name || 'N/A'],
        ['Manager', managerProfile?.fullname || 'N/A'],
        ['Report Period', `${params.fromDate} to ${params.toDate}`],
        ['Generated', new Date().toLocaleString()],
        [''],
        ['Summary Statistics'],
        ['Total Tasks', summary.totalTasks],
        ['Completed Tasks', summary.completedTasks],
        ['Ongoing Tasks', summary.ongoingTasks],
        ['Overdue Tasks', summary.overdueTasks],
        ['Unassigned Tasks', summary.unassignedTasks],
        ['Completed On Time Tasks', summary.completedOnTime],
        ['Completed Late Tasks', summary.completedLate],
        ['Completion Rate (%)', completionRateValue],
        ['']
      ]

      // Add task breakdown by employee
      if (summary.tasksByEmployee && Object.keys(summary.tasksByEmployee).length > 0) {
        summaryData.push(['Tasks by Employee'])
        Object.entries(summary.tasksByEmployee).forEach(([employee, count]) => {
          summaryData.push([employee, count])
        })
        summaryData.push([''])
      }

      // Add average completion time per employee
      if (summary.averageCompletionTimePerEmployee && Object.keys(summary.averageCompletionTimePerEmployee).length > 0) {
        summaryData.push(['Average Completion Time per Employee'])
        Object.entries(summary.averageCompletionTimePerEmployee).forEach(([employee, avgDays]) => {
          summaryData.push([employee, `${avgDays} days`])
        })
        summaryData.push([''])
      }

      // Add task breakdown by status
      if (summary.tasksByStatus && Object.keys(summary.tasksByStatus).length > 0) {
        summaryData.push(['Tasks by Status'])
        Object.entries(summary.tasksByStatus).forEach(([status, count]) => {
          summaryData.push([status, count])
        })
        summaryData.push([''])
      }

      // Add task breakdown by priority
      if (summary.tasksByPriority && Object.keys(summary.tasksByPriority).length > 0) {
        summaryData.push(['Tasks by Priority'])
        Object.entries(summary.tasksByPriority).forEach(([priority, count]) => {
          summaryData.push([priority, count])
        })
      }

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
      summaryWs['!cols'] = [{ wch: 30 }, { wch: 25 }]
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

      if (tasks.length > 0) {
        const taskData = [
          ['Tasks Name', 'Description', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Assigned To', 'Creator', 'Project']
        ]

        const sortedTasks = this.sortTasksByDeadline(tasks)

        sortedTasks.forEach(task => {
          const taskName = task.title || 'Untitled Task'

          taskData.push([
            taskName,
            task.description,
            task.status,
            task.priority,
            task.deadline,
            task.deadlineStatus || 'Unknown',
            task.owner_profile?.fullname || 'Unassigned',
            task.creator_profile?.fullname || 'N/A',
            task.project?.title || 'Non-Project'
          ])
        })

        const tasksWs = XLSX.utils.aoa_to_sheet(taskData)
        tasksWs['!cols'] = [
          { wch: 35 }, // Tasks Name
          { wch: 40 }, // Description
          { wch: 15 }, // Status
          { wch: 12 }, // Priority
          { wch: 18 }, // Deadline
          { wch: 20 }, // Deadline Status
          { wch: 25 }, // Assigned To
          { wch: 25 }, // Creator
          { wch: 25 }  // Project
        ]
        XLSX.utils.book_append_sheet(wb, tasksWs, 'Team Tasks')
      }

      const fileName = this.getReportFileName(params, 'xlsx')
      XLSX.writeFile(wb, fileName)
    },

    // Organization Report Download Methods
    downloadOrganizationReportPDF(data, params) {
      try {
        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTable) => {
            this.generateOrganizationReportPDF(data, params, jsPDF, autoTable.default)
          })
        })
      } catch (error) {
        console.error('Error loading PDF libraries for organization report:', error)
        this.showNotification('PDF generation library not available', 'error')
      }
    },

    generateOrganizationReportPDF(data, params, jsPDF, autoTable) {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      })

      const { executiveSummary, departmentBreakdown, employeeUtilization, projectPortfolio, trends } = data

      // Header
      doc.setFontSize(20)
      doc.setFont(undefined, 'bold')
      doc.text('Organization-Wide Summary Report', 14, 15)
      
      doc.setFontSize(11)
      doc.setFont(undefined, 'normal')
      doc.text('HR and Admin Department', 14, 22)
      doc.text(`Report Period: ${params.fromDate} to ${params.toDate}`, 14, 28)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 34)

      let yPosition = 45

      // Executive Summary
      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('EXECUTIVE SUMMARY', 14, yPosition)
      yPosition += 7

      doc.setFontSize(9)
      doc.setFont(undefined, 'normal')
      doc.text(`Total Employees: ${executiveSummary.totalEmployees}`, 14, yPosition)
      doc.text(`Total Projects: ${executiveSummary.totalProjects}`, 80, yPosition)
      doc.text(`Total Tasks: ${executiveSummary.totalTasks}`, 145, yPosition)
      doc.text(`Completion Rate: ${executiveSummary.completionRate}%`, 210, yPosition)
      yPosition += 5
      doc.text(`Completed: ${executiveSummary.completedTasks}`, 14, yPosition)
      doc.text(`In Progress: ${executiveSummary.inProgressTasks}`, 80, yPosition)
      doc.text(`Overdue: ${executiveSummary.overdueTasks}`, 145, yPosition)
      doc.text(`Avg Tasks/Employee: ${executiveSummary.averageTasksPerEmployee}`, 210, yPosition)
      yPosition += 10

      // Department Breakdown
      if (departmentBreakdown.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('DEPARTMENT PERFORMANCE', 14, yPosition)
        yPosition += 5

        const deptTableData = departmentBreakdown.map(dept => [
          dept.name,
          dept.employeeCount.toString(),
          dept.totalTasks.toString(),
          dept.completedTasks.toString(),
          `${dept.completionRate}%`,
          dept.tasksPerEmployee
        ])

        autoTable(doc, {
          startY: yPosition,
          head: [['Department', 'Employees', 'Total Tasks', 'Completed', 'Completion %', 'Tasks/Employee']],
          body: deptTableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold',
            fontSize: 9
          },
          styles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 50 },
            1: { cellWidth: 30 },
            2: { cellWidth: 30 },
            3: { cellWidth: 30 },
            4: { cellWidth: 30 },
            5: { cellWidth: 30 }
          }
        })

        yPosition = doc.lastAutoTable.finalY + 10
      }

      // Employee Utilization
      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('EMPLOYEE UTILIZATION', 14, yPosition)
      yPosition += 7

      doc.setFontSize(9)
      doc.setFont(undefined, 'normal')
      const stats = employeeUtilization.statistics
      doc.text(`Average Tasks per Employee: ${employeeUtilization.averageTasksPerEmployee}`, 14, yPosition)
      yPosition += 5
      doc.text(`Under-Utilized: ${stats.underUtilizedCount} (${stats.underUtilizedPercentage}%)`, 14, yPosition)
      doc.text(`Normal Workload: ${stats.normalCount} (${stats.normalPercentage}%)`, 80, yPosition)
      doc.text(`Overloaded: ${stats.overloadedCount} (${stats.overloadedPercentage}%)`, 180, yPosition)
      yPosition += 10

      // Project Portfolio
      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('PROJECT PORTFOLIO', 14, yPosition)
      yPosition += 7

      doc.setFontSize(9)
      doc.setFont(undefined, 'normal')
      doc.text(`Total Projects: ${projectPortfolio.summary.totalProjects}`, 14, yPosition)
      doc.text(`Total Tasks: ${projectPortfolio.summary.totalTasks}`, 80, yPosition)
      doc.text(`Completed: ${projectPortfolio.summary.totalCompleted}`, 145, yPosition)
      doc.text(`Completion Rate: ${projectPortfolio.summary.completionRate}%`, 210, yPosition)
      yPosition += 10

      // Trends (if available)
      if (trends) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('PRODUCTIVITY TRENDS', 14, yPosition)
        yPosition += 7

        doc.setFontSize(9)
        doc.setFont(undefined, 'normal')
        doc.text(`Analysis Period: ${trends.dateRangeDays} days`, 14, yPosition)
        yPosition += 5
        doc.text(`Total Tasks Created: ${trends.totalTasksInPeriod}`, 14, yPosition)
        yPosition += 5
        doc.text(`Most Active Day: ${trends.peakActivityDays.mostActiveDay.day} (${trends.peakActivityDays.mostActiveDay.count} tasks)`, 14, yPosition)
      }

      const fileName = this.getReportFileName(params, 'pdf')
      doc.save(fileName)
    },

    downloadOrganizationReportExcel(data, params) {
      try {
        import('xlsx').then((XLSX) => {
          this.generateOrganizationReportExcel(data, params, XLSX)
        })
      } catch (error) {
        console.error('Error loading Excel library for organization report:', error)
        this.showNotification('Excel generation library not available', 'error')
      }
    },

    generateOrganizationReportExcel(data, params, XLSX) {
      const { executiveSummary, departmentBreakdown, employeeUtilization, projectPortfolio, trends } = data
      const wb = XLSX.utils.book_new()

      // Executive Summary Sheet
      const summaryData = [
        ['Organization-Wide Summary Report'],
        ['HR and Admin Department'],
        [''],
        ['Report Period', `${params.fromDate} to ${params.toDate}`],
        ['Generated', new Date().toLocaleString()],
        [''],
        ['EXECUTIVE SUMMARY'],
        ['Total Employees', executiveSummary.totalEmployees],
        ['Total Projects', executiveSummary.totalProjects],
        ['Total Tasks', executiveSummary.totalTasks],
        ['Completed Tasks', executiveSummary.completedTasks],
        ['In Progress Tasks', executiveSummary.inProgressTasks],
        ['Under Review Tasks', executiveSummary.underReviewTasks],
        ['Unassigned Tasks', executiveSummary.unassignedTasks],
        ['Overdue Tasks', executiveSummary.overdueTasks],
        ['Completion Rate (%)', executiveSummary.completionRate],
        ['Average Tasks per Employee', executiveSummary.averageTasksPerEmployee],
        [''],
        ['EMPLOYEE UTILIZATION'],
        ['Average Tasks per Employee', employeeUtilization.averageTasksPerEmployee],
        ['Under-Utilized Employees', `${employeeUtilization.statistics.underUtilizedCount} (${employeeUtilization.statistics.underUtilizedPercentage}%)`],
        ['Normal Workload Employees', `${employeeUtilization.statistics.normalCount} (${employeeUtilization.statistics.normalPercentage}%)`],
        ['Overloaded Employees', `${employeeUtilization.statistics.overloadedCount} (${employeeUtilization.statistics.overloadedPercentage}%)`],
        [''],
        ['PROJECT PORTFOLIO'],
        ['Total Projects', projectPortfolio.summary.totalProjects],
        ['Total Tasks (Projects)', projectPortfolio.summary.totalTasks],
        ['Completed Tasks', projectPortfolio.summary.totalCompleted],
        ['Completion Rate (%)', projectPortfolio.summary.completionRate]
      ]

      if (trends) {
        summaryData.push(
          [''],
          ['PRODUCTIVITY TRENDS'],
          ['Analysis Period (days)', trends.dateRangeDays],
          ['Total Tasks in Period', trends.totalTasksInPeriod],
          ['Most Active Day', `${trends.peakActivityDays.mostActiveDay.day} (${trends.peakActivityDays.mostActiveDay.count} tasks)`]
        )
      }

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
      summaryWs['!cols'] = [{ wch: 35 }, { wch: 25 }]
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Executive Summary')

      // Department Breakdown Sheet
      if (departmentBreakdown.length > 0) {
        const deptData = [
          ['DEPARTMENT PERFORMANCE BREAKDOWN'],
          [''],
          ['Department', 'Employees', 'Total Tasks', 'Completed', 'In Progress', 'Under Review', 'Unassigned', 'Completion %', 'Tasks/Employee', 'Avg Completed/Employee']
        ]

        departmentBreakdown.forEach(dept => {
          deptData.push([
            dept.name,
            dept.employeeCount,
            dept.totalTasks,
            dept.completedTasks,
            dept.inProgressTasks,
            dept.underReviewTasks,
            dept.unassignedTasks,
            dept.completionRate,
            dept.tasksPerEmployee,
            dept.averageCompletedPerEmployee
          ])
        })

        const deptWs = XLSX.utils.aoa_to_sheet(deptData)
        deptWs['!cols'] = [
          { wch: 30 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, 
          { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, 
          { wch: 16 }, { wch: 20 }
        ]
        XLSX.utils.book_append_sheet(wb, deptWs, 'Departments')
      }

      // Employee Utilization Sheets
      if (employeeUtilization.underUtilized.length > 0) {
        const underUtilData = [
          ['UNDER-UTILIZED EMPLOYEES'],
          [''],
          ['Employee', 'Department', 'Total Tasks', 'Completed Tasks', 'Utilization %']
        ]

        employeeUtilization.underUtilized.forEach(emp => {
          underUtilData.push([
            emp.employeeName,
            emp.department,
            emp.totalTasks,
            emp.completedTasks,
            emp.utilizationPercentage
          ])
        })

        const underUtilWs = XLSX.utils.aoa_to_sheet(underUtilData)
        underUtilWs['!cols'] = [{ wch: 25 }, { wch: 25 }, { wch: 12 }, { wch: 15 }, { wch: 15 }]
        XLSX.utils.book_append_sheet(wb, underUtilWs, 'Under-Utilized')
      }

      if (employeeUtilization.overloaded.length > 0) {
        const overloadedData = [
          ['OVERLOADED EMPLOYEES'],
          [''],
          ['Employee', 'Department', 'Total Tasks', 'Completed Tasks', 'Utilization %']
        ]

        employeeUtilization.overloaded.forEach(emp => {
          overloadedData.push([
            emp.employeeName,
            emp.department,
            emp.totalTasks,
            emp.completedTasks,
            emp.utilizationPercentage
          ])
        })

        const overloadedWs = XLSX.utils.aoa_to_sheet(overloadedData)
        overloadedWs['!cols'] = [{ wch: 25 }, { wch: 25 }, { wch: 12 }, { wch: 15 }, { wch: 15 }]
        XLSX.utils.book_append_sheet(wb, overloadedWs, 'Overloaded')
      }

      // Projects by Department Sheet
      if (projectPortfolio.projectsByDepartment.length > 0) {
        const projDeptData = [
          ['PROJECTS BY DEPARTMENT'],
          [''],
          ['Department', 'Project Count', 'Total Tasks', 'Completed Tasks', 'Overdue Tasks', 'Completion %']
        ]

        projectPortfolio.projectsByDepartment.forEach(dept => {
          projDeptData.push([
            dept.departmentName,
            dept.projectCount,
            dept.totalTasks,
            dept.completedTasks,
            dept.overdueTasksCount,
            dept.completionRate
          ])
        })

        const projDeptWs = XLSX.utils.aoa_to_sheet(projDeptData)
        projDeptWs['!cols'] = [{ wch: 30 }, { wch: 15 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 14 }]
        XLSX.utils.book_append_sheet(wb, projDeptWs, 'Projects by Dept')
      }

      // Trends Sheet (if available)
      if (trends && trends.weeklyTaskCreation) {
        const trendsData = [
          ['PRODUCTIVITY TRENDS'],
          [''],
          ['Week', 'Tasks Created', 'Tasks Completed', 'Completion Rate %']
        ]

        trends.weeklyTaskCreation.forEach((weekCreated, index) => {
          const weekCompleted = trends.weeklyTaskCompletion[index]
          const weekRate = trends.weeklyCompletionRate[index]
          
          trendsData.push([
            weekCreated.week,
            weekCreated.count,
            weekCompleted ? weekCompleted.count : 0,
            weekRate ? weekRate.rate : '0.00'
          ])
        })

        trendsData.push(
          [''],
          ['PEAK ACTIVITY DAYS'],
          ['Day', 'Task Count']
        )

        trends.peakActivityDays.allDays.forEach(day => {
          trendsData.push([day.day, day.count])
        })

        const trendsWs = XLSX.utils.aoa_to_sheet(trendsData)
        trendsWs['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 16 }, { wch: 18 }]
        XLSX.utils.book_append_sheet(wb, trendsWs, 'Trends')
      }

      const fileName = this.getReportFileName(params, 'xlsx')
      XLSX.writeFile(wb, fileName)
    },

    // Project Report Download Methods
    downloadPDF(data, params) {
      try {
        import('jspdf').then(({ jsPDF }) => {
          import('jspdf-autotable').then((autoTable) => {
            this.generateProjectReportPDF(data, params, jsPDF, autoTable.default)
          })
        })
      } catch (error) {
        console.error('Error loading PDF libraries for project report:', error)
        this.showNotification('PDF generation library not available', 'error')
      }
    },

    generateProjectReportPDF(data, params, jsPDF, autoTable) {
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      })

      const { project, projectOwner, requestingUser, summary, tasks } = data

      // Header
      doc.setFontSize(18)
      doc.setFont(undefined, 'bold')
      doc.text('Project Portfolio Report', 14, 20)

      // Project Information
      doc.setFontSize(12)
      doc.setFont(undefined, 'normal')
      doc.text(`Project: ${project?.title || 'N/A'}`, 14, 30)
      doc.text(`Owner: ${projectOwner?.fullname || 'N/A'}`, 14, 36)
      doc.text(`Report Generated By: ${requestingUser?.fullname || 'N/A'} (${requestingUser?.role || 'N/A'})`, 14, 42)
      doc.text(`Report Period: ${params.fromDate} to ${params.toDate}`, 14, 48)
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 54)

      let yPosition = 65

      // Summary Section
      doc.setFontSize(14)
      doc.setFont(undefined, 'bold')
      doc.text('Portfolio Summary', 14, yPosition)
      yPosition += 8

      doc.setFontSize(10)
      doc.setFont(undefined, 'normal')
      
      // First row of summary stats
      doc.text(`Total Tasks: ${summary.totalTasks || 0}`, 14, yPosition)
      doc.text(`Completed: ${summary.completedTasks || 0}`, 70, yPosition)
      doc.text(`Ongoing: ${summary.ongoingTasks || 0}`, 120, yPosition)
      doc.text(`Overdue: ${summary.overdueTasks || 0}`, 170, yPosition)
      doc.text(`Under Review: ${summary.underReviewTasks || 0}`, 220, yPosition)
      yPosition += 6

      // Second row of summary stats
      const completionRate = summary?.completionRate ?? '0.00'
      doc.text(`Unassigned: ${summary.unassignedTasks || 0}`, 14, yPosition)
      doc.text(`Completion Rate: ${completionRate}%`, 70, yPosition)
      doc.text(`Completed On Time: ${summary.completedOnTime || 0}`, 170, yPosition)
      yPosition += 6
      doc.text(`Completed Late: ${summary.completedLate || 0}`, 14, yPosition)
      yPosition += 10

      // Task Breakdown by Project Member
      if (summary.tasksByAssignee && Object.keys(summary.tasksByAssignee).length > 0) {
        doc.setFontSize(12)
        doc.setFont(undefined, 'bold')
        doc.text('Tasks by Project Member', 14, yPosition)
        yPosition += 6

        doc.setFontSize(9)
        doc.setFont(undefined, 'normal')
        const assignees = Object.entries(summary.tasksByAssignee)
        assignees.forEach(([assignee, count], index) => {
          const xPos = 14 + (index % 4) * 70
          if (index > 0 && index % 4 === 0) yPosition += 5
          doc.text(`${assignee}: ${count}`, xPos, yPosition)
        })
        yPosition += 10
      }

      // Average Completion Time Per Member
      if (summary.averageCompletionTimePerMember && Object.keys(summary.averageCompletionTimePerMember).length > 0) {
        doc.setFontSize(12)
        doc.setFont(undefined, 'bold')
        doc.text('Avg Completion Time Per Task', 14, yPosition)
        yPosition += 6

        doc.setFontSize(9)
        doc.setFont(undefined, 'normal')
        const members = Object.entries(summary.averageCompletionTimePerMember)
        members.forEach(([member, avgDays], index) => {
          const xPos = 14 + (index % 3) * 95
          if (index > 0 && index % 3 === 0) yPosition += 5
          doc.text(`${member}: ${avgDays} days`, xPos, yPosition)
        })
        yPosition += 10
      }

      // Detailed Project Tasks Table
      if (tasks && tasks.length > 0) {
        doc.setFontSize(14)
        doc.setFont(undefined, 'bold')
        doc.text('Detailed Task List', 14, yPosition)
        yPosition += 5

        const sortedTasks = this.sortTasksByDeadline(tasks)
        const tableData = sortedTasks.map(task => {
          const title = task.title || 'Untitled Task'
          const displayTitle = title.length > 35 ? `${title.substring(0, 35)}...` : title

          return [
            displayTitle,
            task.status || 'N/A',
            task.priority || 'N/A',
            task.deadline ? new Date(task.deadline).toLocaleDateString() : 'No deadline',
            task.deadlineStatus || 'No deadline',
            task.owner_profile?.fullname || 'Unassigned'
          ]
        })

        autoTable(doc, {
          startY: yPosition,
          head: [['Task Name', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Assigned To']],
          body: tableData,
          theme: 'striped',
          headStyles: {
            fillColor: [41, 128, 185],
            textColor: 255,
            fontStyle: 'bold'
          },
          styles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 70 },  // Task Name
            1: { cellWidth: 30 },  // Status
            2: { cellWidth: 25 },  // Priority
            3: { cellWidth: 30 },  // Deadline
            4: { cellWidth: 40 },  // Deadline Status
            5: { cellWidth: 38 }   // Assigned To
          }
        })
      } else {
        doc.setFontSize(10)
        doc.setFont(undefined, 'italic')
        doc.text('No tasks found for the selected period.', 14, yPosition)
      }

      // Save the PDF
      const fileName = this.getReportFileName(params, 'pdf')
      doc.save(fileName)
    },

    downloadExcel(data, params) {
      try {
        import('xlsx').then((XLSX) => {
          this.generateProjectReportExcel(data, params, XLSX)
        })
      } catch (error) {
        console.error('Error loading Excel library for project report:', error)
        this.showNotification('Excel generation library not available', 'error')
      }
    },

    generateProjectReportExcel(data, params, XLSX) {
      const { project, projectOwner, requestingUser, summary, tasks } = data
      const wb = XLSX.utils.book_new()

      // Summary Sheet
      const completionRateValue = summary?.completionRate ?? '0.00'
      
      const summaryData = [
        ['Project Portfolio Report'],
        [''],
        ['Project', project?.title || 'N/A'],
        ['Project Description', project?.description || 'N/A'],
        ['Project Owner', projectOwner?.fullname || 'N/A'],
        ['Owner Email', projectOwner?.email || 'N/A'],
        ['Report Generated By', requestingUser?.fullname || 'N/A'],
        ['Generator Role', requestingUser?.role || 'N/A'],
        ['Generator Email', requestingUser?.email || 'N/A'],
        ['Report Period', `${params.fromDate} to ${params.toDate}`],
        ['Generated', new Date().toLocaleString()],
        [''],
        ['Summary Statistics'],
        ['Total Tasks', summary.totalTasks || 0],
        ['Completed Tasks', summary.completedTasks || 0],
        ['Ongoing Tasks', summary.ongoingTasks || 0],
        ['Overdue Tasks', summary.overdueTasks || 0],
        ['Under Review Tasks', summary.underReviewTasks || 0],
        ['Unassigned Tasks', summary.unassignedTasks || 0],
        ['Completed On Time Tasks', summary.completedOnTime || 0],
        ['Completed Late Tasks', summary.completedLate || 0],
        ['Completion Rate (%)', completionRateValue],
        ['']
      ]

      // Add task breakdown by project member
      if (summary.tasksByAssignee && Object.keys(summary.tasksByAssignee).length > 0) {
        summaryData.push(['Tasks by Project Member'])
        Object.entries(summary.tasksByAssignee).forEach(([assignee, count]) => {
          summaryData.push([assignee, count])
        })
        summaryData.push([''])
      }

      // Add average completion time per member
      if (summary.averageCompletionTimePerMember && Object.keys(summary.averageCompletionTimePerMember).length > 0) {
        summaryData.push(['Average Completion Time per Project Member'])
        Object.entries(summary.averageCompletionTimePerMember).forEach(([member, avgDays]) => {
          summaryData.push([member, `${avgDays} days`])
        })
        summaryData.push([''])
      }

      // Add task breakdown by status
      if (summary.tasksByStatus && Object.keys(summary.tasksByStatus).length > 0) {
        summaryData.push(['Tasks by Status'])
        Object.entries(summary.tasksByStatus).forEach(([status, count]) => {
          summaryData.push([status, count])
        })
        summaryData.push([''])
      }

      // Add task breakdown by priority
      if (summary.tasksByPriority && Object.keys(summary.tasksByPriority).length > 0) {
        summaryData.push(['Tasks by Priority'])
        Object.entries(summary.tasksByPriority).forEach(([priority, count]) => {
          summaryData.push([priority, count])
        })
      }

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryData)
      summaryWs['!cols'] = [{ wch: 30 }, { wch: 25 }]
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary')

      // Project Detail Sheet - Tasks
      if (tasks && tasks.length > 0) {
        const taskData = [
          ['Task Name', 'Description', 'Status', 'Priority', 'Deadline', 'Deadline Status', 'Created At', 'Completed At', 'Assigned To']
        ]

        const sortedTasks = this.sortTasksByDeadline(tasks)

        sortedTasks.forEach(task => {
          const title = task.title || 'Untitled Task'

          taskData.push([
            title,
            task.description || '',
            task.status || 'N/A',
            task.priority || 'N/A',
            task.deadline || 'No deadline',
            task.deadlineStatus || 'No deadline',
            task.created_at || '',
            task.completed_datetime || '',
            task.owner_profile?.fullname || 'Unassigned'
          ])
        })

        const tasksWs = XLSX.utils.aoa_to_sheet(taskData)
        tasksWs['!cols'] = [
          { wch: 35 }, // Task Name
          { wch: 45 }, // Description
          { wch: 15 }, // Status
          { wch: 12 }, // Priority
          { wch: 20 }, // Deadline
          { wch: 25 }, // Deadline Status
          { wch: 20 }, // Created At
          { wch: 20 }, // Completed At
          { wch: 25 }  // Assigned To
        ]
        XLSX.utils.book_append_sheet(wb, tasksWs, 'Project Tasks')
      }

      // Save file
      const fileName = this.getReportFileName(params, 'xlsx')
      XLSX.writeFile(wb, fileName)
    },

    getReportFileName(params, extension) {
      const type = params.reportType.charAt(0).toUpperCase() + params.reportType.slice(1)
      const dateRange = `${params.fromDate}_to_${params.toDate}`
      return `${type}_Report_${dateRange}.${extension}`
    },

    showNotification(message, type = 'success') {
      this.notification = {
        show: true,
        message,
        type
      }

      setTimeout(() => {
        this.notification.show = false
      }, 5000)
    }
  }
}
</script>

<style scoped>
.reports-container {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.header {
  margin-bottom: 2rem;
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

/* Form Card */
.report-form-card {
  background: white;
  border: 1px solid #e4e4e7;
  border-radius: 0.75rem;
  padding: 2rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.report-form {
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

/* Form Sections */
.form-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.section-title {
  font-size: 1.25rem;
  font-weight: 600;
  color: #18181b;
  margin: 0;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid #f4f4f5;
}

/* Form Layout */
.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
}

@media (max-width: 768px) {
  .form-row {
    grid-template-columns: 1fr;
  }
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.form-group label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #374151;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.form-group label.required::after {
  content: "*";
  color: #ef4444;
  font-weight: 700;
}

.form-input {
  padding: 0.75rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  transition: all 0.2s ease;
  background: white;
}

.form-input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
}

.form-input:disabled {
  background-color: #f9fafb;
  color: #6b7280;
  cursor: not-allowed;
}

.helper-text {
  font-size: 0.75rem;
  color: #6b7280;
  margin: 0;
}

/* Date Presets */
.date-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.preset-btn {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  background: white;
  color: #374151;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.preset-btn:hover {
  border-color: #2563eb;
  color: #2563eb;
}

.preset-btn.active {
  background: #2563eb;
  border-color: #2563eb;
  color: white;
}

/* Checkbox Group */
.checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.checkbox-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  cursor: pointer;
  font-size: 0.875rem;
  color: #374151;
}

.checkbox-item input[type="checkbox"] {
  display: none;
}

.checkmark {
  width: 1.25rem;
  height: 1.25rem;
  border: 2px solid #d1d5db;
  border-radius: 0.25rem;
  position: relative;
  transition: all 0.2s ease;
}

.checkbox-item input[type="checkbox"]:checked + .checkmark {
  background-color: #2563eb;
  border-color: #2563eb;
}

.checkbox-item input[type="checkbox"]:checked + .checkmark::after {
  content: "✓";
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: white;
  font-size: 0.875rem;
  font-weight: 700;
}

.checkbox-label {
  font-weight: 500;
}

/* Generate Button */
.form-actions {
  display: flex;
  justify-content: center;
  padding-top: 1rem;
}

.generate-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  color: white;
  border: none;
  border-radius: 0.5rem;
  padding: 1rem 2rem;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  min-width: 200px;
  justify-content: center;
}

.generate-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, #1d4ed8 0%, #1e40af 100%);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
}

.generate-btn:disabled {
  background: #9ca3af;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.spinner {
  width: 1rem;
  height: 1rem;
  border: 2px solid transparent;
  border-top: 2px solid currentColor;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.icon {
  font-size: 1.25rem;
}

/* Notification */
.notification {
  position: fixed;
  top: 20px;
  right: 20px;
  padding: 1rem 1.5rem;
  border-radius: 0.5rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 2000;
  font-size: 0.875rem;
  font-weight: 500;
  animation: slideIn 0.3s ease;
  max-width: 400px;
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
  background: #10b981;
  color: white;
}

.notification.error {
  background: #ef4444;
  color: white;
}

/* Loading State */
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  gap: 1rem;
}

.loading-container p {
  color: #6b7280;
  font-size: 0.875rem;
  margin: 0;
}

/* Responsive Design */
@media (max-width: 1024px) {
  .reports-container {
    padding: 1.5rem;
  }
}

@media (max-width: 768px) {
  .reports-container {
    padding: 1.25rem;
  }

  .page-header h1 {
    font-size: 1.75rem;
  }

  .form-row {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .date-presets {
    grid-template-columns: repeat(2, 1fr);
  }

  .action-group {
    flex-direction: column;
    gap: 0.75rem;
  }

  .action-group button {
    width: 100%;
    justify-content: center;
  }
}

@media (max-width: 640px) {
  .reports-container {
    padding: 1rem;
  }

  .page-header h1 {
    font-size: 1.5rem;
  }

  .report-form-card {
    padding: 1.5rem;
  }

  .date-presets {
    grid-template-columns: repeat(2, 1fr);
  }

  .preset-btn {
    text-align: center;
  }
}
</style>
