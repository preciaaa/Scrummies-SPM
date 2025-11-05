<template>
  <div class="employees-container">
    <div class="header-section">     
      <h1>Employees Overview</h1>

      <div class="button-group">
        <!-- Add Employee button - only visible to managers/admins -->
        <button 
          v-if="isHR"
          @click="showSignupModal = true"
          class="btn btn-success signup-btn"
          title="Add new employee"
        >
          <i class="bi bi-person-plus"></i> Add Employee
        </button>
        
        <!-- Export button - only visible to managers -->
        <button 
          v-if="canExportReports" 
          @click="showExportModal = true"
          class="btn btn-primary export-btn"
          title="Export employee task reports"
        >
          <i class="bi bi-download"></i>
          Export Employee Reports
        </button>
      </div>

      <!-- SignUp modal -->
      <SignUp 
        v-if="showSignupModal" 
        @close="showSignupModal = false" 
      />
    </div>

    <!-- Employee list/grid -->
    <div class="employees-content">
      <p v-if="loading">Loading employees and tasks...</p>
      <p v-else-if="employees.length === 0">No employees found.</p>
      <div v-else-if="employees.length === 1 && currentUser && employees[0].id === currentUser.id" class="info-message">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="16" x2="12" y2="12"></line>
          <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
        <span>You are viewing your own employee profile and tasks.</span>
      </div>
      <div v-else class="employees-grid">
        <div v-for="employee in employees" :key="employee.id" class="employee-card">
          <div class="employee-header">
            <h3>{{ employee.fullname }}</h3>
            <span class="role-badge">{{ employee.role || 'N/A' }}</span>

          </div>
          <p class="department-info">{{ employee.department || 'N/A' }}</p>
          
          <!-- Task Summary -->
          <div class="task-summary">
            <h4>Task Summary</h4>
            <div class="task-stats">
              <div class="stat-item unassigned">
                <span class="stat-label">Unassigned</span>
                <span class="stat-value">{{ getEmployeeTaskCount(employee.id, 'unassigned') }}</span>
              </div>
              <div class="stat-item ongoing">
                <span class="stat-label">Ongoing</span>
                <span class="stat-value">{{ getEmployeeTaskCount(employee.id, 'ongoing') }}</span>
              </div>
              <div class="stat-item review">
                <span class="stat-label">Review</span>
                <span class="stat-value">{{ getEmployeeTaskCount(employee.id, 'under review') }}</span>
              </div>
              <div class="stat-item completed">
                <span class="stat-label">Completed</span>
                <span class="stat-value">{{ getEmployeeTaskCount(employee.id, 'completed') }}</span>
              </div>
            </div>
            <div class="total-tasks">
              Total: <strong>{{ getEmployeeTaskCount(employee.id, 'all') }}</strong>
            </div>
          </div>

          <!-- View Tasks Button -->
          <button class="btn btn-outline-primary btn-sm view-tasks-btn" @click="viewEmployeeTasks(employee)" title="View all tasks for this employee">
            <i class="bi bi-list-task"></i> View All Tasks
          </button>
        </div>
      </div>
    </div>

    <!-- Task Details Modal -->
    <div v-if="showTaskModal" class="modal-overlay" @click.self="closeTaskModal">
      <div class="modal-content task-modal">
        <div class="modal-header">
          <div>
            <h2>{{ selectedEmployee?.fullname }}'s Tasks</h2>
            <p class="modal-subtitle">{{ selectedEmployee?.role?.name }} - {{ selectedEmployee?.department?.name }}</p>
          </div>
          <button class="close-btn" @click="closeTaskModal">&times;</button>
        </div>
        
        <div class="modal-body">
          <!-- Task Tabs -->
          <ul class="task-tabs">
            <li 
              v-for="status in taskStatuses" 
              :key="status.value"
              :class="{ active: selectedTaskStatus === status.value }"
              @click="selectedTaskStatus = status.value"
            >
              <span class="tab-label">{{ status.label }}</span>
              <span class="tab-count">{{ getEmployeeTaskCount(selectedEmployee?.id, status.value) }}</span>
            </li>
          </ul>

          <!-- Task List -->
          <div class="task-list">
            <div v-if="filteredEmployeeTasks.length === 0" class="no-tasks">
              No {{ selectedTaskStatus }} tasks found.
            </div>
            <div v-else>
              <div 
                v-for="task in filteredEmployeeTasks" 
                :key="task.id" 
                class="task-item"
                :class="{ 
                  'overdue': isOverdue(task),
                  'due-soon': isDueSoon(task) && !isOverdue(task)
                }"
              >
                <div class="task-main">
                  <h4>{{ task.title }}</h4>
                  <div class="task-meta">
                    <span class="task-badge" :class="getTaskBadgeClass(task.status)">
                      {{ task.status }}
                    </span>
                    <span v-if="task.priority && parseInt(task.priority) > 7" class="priority-badge">
                      High Priority
                    </span>
                    <span v-if="task.owner === selectedEmployee?.id" class="owner-badge">
                      Owner
                    </span>
                    <span v-else class="collaborator-badge">
                      Collaborator
                    </span>
                  </div>
                  <div class="task-dates">
                    <span v-if="task.created_at">Created: {{ formatDate(task.created_at) }}</span>
                    <span v-if="task.deadline">Due: {{ formatDate(task.deadline) }}</span>
                    <span v-if="task.completed_datetime">Completed: {{ formatDate(task.completed_datetime) }}</span>
                  </div>
                  <p v-if="task.description" class="task-description">{{ task.description }}</p>
                </div>
              </div>
            </div>
          </div>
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
          <button @click="closeExportModal" class="btn btn-secondary">Cancel</button>
          <button @click="exportReport" :disabled="exporting" class="btn btn-primary">
            <i class="bi bi-download"></i> {{ exporting ? 'Exporting...' : 'Export Report' }}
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
import SignUp from './SignUp.vue';
import { hasPermission, PERMISSIONS, ROLES } from '../utils/rbac.js'
import axios from 'axios'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import * as XLSX from 'xlsx'

// Get user ID from sessionStorage
const storedProfile = sessionStorage.getItem('profile')
const userIdFromStorage = storedProfile ? JSON.parse(storedProfile)?.id : null
const showSignupModal = ref(false)

// State for full user profile
const fullUserProfile = ref(null)
const profileLoading = ref(false)
const error = ref(null)

// Auth store
const authStore = useAuthStore()
const currentUser = computed(() => fullUserProfile.value || authStore.userProfile.value)
const isHR = computed(() => Number(currentUser.value?.department_id) === 3)

// Permission check
const canExportReports = computed(() => {
  if (!currentUser.value) return false
  
  let userRole = ''
  
  if (currentUser.value.role?.name) {
    userRole = currentUser.value.role.name.toLowerCase()
  } else if (currentUser.value.role_id) {
    const roleMap = {
      1: 'director',
      2: 'manager',
      3: 'employee',
      4: 'hr'
    }
    userRole = roleMap[currentUser.value.role_id] || ''
  }
  
  return hasPermission(userRole, PERMISSIONS.VIEW_REPORTS)
})

// Data
const employees = ref([])
const allTasks = ref([])
const departments = ref([])
const loading = ref(false)
const showExportModal = ref(false)
const showTaskModal = ref(false)
const selectedEmployee = ref(null)
const selectedTaskStatus = ref('all')
const exporting = ref(false)

// Task statuses for tabs
const taskStatuses = [
  { label: 'All', value: 'all' },
  { label: 'Unassigned', value: 'unassigned' },
  { label: 'Ongoing', value: 'ongoing' },
  { label: 'Under Review', value: 'under review' },
  { label: 'Completed', value: 'completed' }
]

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
const hrTestResult = ref(null);

async function testHREndpoint() {
  try {
    const user = fullUserProfile.value;
    if (!user) {
      hrTestResult.value = { success: false, message: 'No user loaded' };
      return;
    }
    
    const response = await axios.get(`http://localhost:5000/api/tasks/company/${user.id}`);
    hrTestResult.value = { 
      success: true, 
      message: `✅ Success! Loaded ${response.data.tasks?.length || 0} company tasks` 
    };

  } catch (error) {
    hrTestResult.value = { 
      success: false, 
      message: `❌ Error: ${error.response?.data?.error || error.message}` 
    };
    console.error('HR Endpoint Test Failed:', error);
  }
}
// Store all fetched tasks keyed by employee ID
const employeeTasksMap = ref({})

// Fetch full user profile from API
async function fetchCurrentUserProfile() {
  if (!userIdFromStorage) {
    console.log('No user ID found in session storage')
    return
  }
  
  try {
    profileLoading.value = true
    const res = await axios.get(`http://localhost:5000/api/profiles/${userIdFromStorage}`)
    fullUserProfile.value = res.data.profile
  } catch (error) {
    console.error('Error fetching user profile:', error)
  } finally {
    profileLoading.value = false
  }
}

// Add these functions to your script section

// Get projects for current user
async function getProjectsForCurrentUser() {
  try {
    const userId = fullUserProfile.value?.id
    if (!userId) return []
    
    const response = await axios.get('http://localhost:5000/api/projects')
    const allProjects = response.data.projects || []
    
    
    const ownedProjectIds = allProjects
      .filter(p => p.owner === userId)
      .map(p => p.id)
    
    
    const collaboratorProjectIds = []
    
    for (const project of allProjects) {
      if (project.owner === userId) continue
      
      try {
        const collabRes = await axios.get(`http://localhost:5000/api/projects/${project.id}/collaborators`)
        const collaborators = collabRes.data.collaborators || []
        
        const isCollaborator = collaborators.some(c => c.id === userId)
        if (isCollaborator) {
          collaboratorProjectIds.push(project.id)
        }
      } catch (err) {
        console.warn(`Could not check collaborators for project ${project.id}:`, err.message)
      }
    }
    
    
    const allProjectIds = [...ownedProjectIds, ...collaboratorProjectIds]
    
    return allProjectIds
  } catch (error) {
    console.error('❌ Error fetching user projects:', error)
    return []
  }
}

// Get all teammates from projects (including owners and all collaborators)
async function getProjectTeammates(projectIds, currentUserId) {
  try {
    const teammateIds = new Set()
    
    
    for (const projectId of projectIds) {
      try {
        // Get project details
        const projectRes = await axios.get(`http://localhost:5000/api/projects/${projectId}`)
        const project = projectRes.data.project
        
        if (!project) {
          console.warn(`⚠️ Project ${projectId} not found`)
          continue
        }
                
        // Add project owner
        if (project.owner && project.owner !== currentUserId) {
          teammateIds.add(project.owner)
        }
        
        // Get collaborators from the API
        try {
          const collabRes = await axios.get(`http://localhost:5000/api/projects/${projectId}/collaborators`)
          const collaborators = collabRes.data.collaborators || []
          
          
          collaborators.forEach(collab => {
            if (collab.id && collab.id !== currentUserId) {
              teammateIds.add(collab.id)
            }
          })
        } catch (collabError) {
          console.warn(`  ⚠️ Could not fetch collaborators for project ${projectId}:`, collabError.message)
        }
      } catch (projectError) {
        console.warn(`⚠️ Could not fetch project ${projectId}:`, projectError.message)
      }
    }
    
 
    
    if (teammateIds.size === 0) {
      return []
    }
    
    // Fetch profiles for all teammates
    const profileRes = await axios.get('http://localhost:5000/api/profiles')
    const allProfiles = profileRes.data.profiles || []
    
    const teammateProfiles = allProfiles.filter(p => teammateIds.has(p.id))
    

    teammateProfiles.forEach(p => {
    
    })
    
    return teammateProfiles
  } catch (error) {
    console.error('❌ Error fetching project teammates:', error)
    return []
  }
}
async function fetchEmployees() {
  try {
    loading.value = true;
    const user = fullUserProfile.value;
    if (!user) return;

    const roleMap = {
      1: 'Director',
      2: 'Manager',
      3: 'Employee',
    };

   

    // Check if user is HR (department_id === 3)
    const isHR = user.department_id === 3;
    const isMD = user.department_id === 0;

    let allProfiles = [];

    if (isHR || isMD) {
      // HR: Fetch all company employees
     
      const res = await axios.get(`http://localhost:5000/api/tasks/company/${user.id}/employees`);
      allProfiles = res.data.employees || [];
      
    
    } else {
      // Non-HR: Use existing logic
      const res = await axios.get('http://localhost:5000/api/profiles');
      allProfiles = res.data.profiles || [];
  

      if (user.role_id === 1) {
        allProfiles = allProfiles.filter(
          p => p.id !== user.id && p.department_id === user.department_id && p.role_id !== 1
        );
      } else if (user.role_id === 2) {
        allProfiles = allProfiles.filter(
          p => p.id !== user.id && p.role_id >= 3 && p.department_id === user.department_id
        );
      } else {
        
        const projectIds = await getProjectsForCurrentUser();
        
        if (projectIds.length > 0) {
          const teammates = await getProjectTeammates(projectIds, user.id);
          
       
          const teammateIds = new Set(teammates.map(t => t.id));
          
          if (teammateIds.has(user.id)) {
            console.warn(`⚠️ WARNING: Current user ${user.id} was in teammates set, removing...`)
            teammateIds.delete(user.id)
          }
          
          allProfiles = allProfiles.filter(p => teammateIds.has(p.id));
        } else {
          allProfiles = [];
        }
      }
    }

    employees.value = allProfiles
      .filter(p => p.id !== user.id)
      .map(p => {
        // Convert both to numbers for comparison to handle type mismatches
        const employeeDeptId = parseInt(p.department_id);
        
        const deptMatch = departments.value.find(d => {
          const deptIdNum = parseInt(d.dept_id);
          return deptIdNum === employeeDeptId;
        });
        
        if (!deptMatch) {
          console.warn(`⚠️ No department match for ${p.fullname} (dept_id: ${employeeDeptId}). Available: [${departments.value.map(d => d.dept_id).join(', ')}]`);
        }
        
        return {
          id: p.id,
          fullname: p.fullname,
          role_id: p.role_id,
          role: roleMap[p.role_id] || 'N/A',
          department_id: p.department_id,
          department: deptMatch?.name || 'N/A'
        };
      }); 

  } catch (error) {
    console.error('❌ Error fetching employees:', error);
    if (error.response?.status === 403) {
      showNotification('Access denied. Only HR or MD can view all company employees.', 'error');
    }
  } finally {
    loading.value = false;
  }
}
// Fetch all tasks (for managers/directors) or employee-specific (for employees)
async function fetchAllTasks() {
  try {
    const user = fullUserProfile.value;
    if (!user) return;

    const role = user.role?.name?.toLowerCase() || '';

    let endpoint = '';
    if (role === 'manager') {
      endpoint = `http://localhost:5000/api/tasks/department/${user.department_id}`;
    } else if (role === 'director') {
      endpoint = `http://localhost:5000/api/tasks/department/${user.department_id}?exclude_directors=true`;
    } else {
      endpoint = `http://localhost:5000/api/tasks/user/${user.id}`;
    }

    const res = await axios.get(endpoint);
    allTasks.value = res.data.tasks || res.data.task || [];

  } catch (error) {
    console.error('Error fetching tasks:', error);
    showNotification('Failed to load tasks', 'error');
  }
}

// Fetch tasks for an employee and cache them
async function fetchEmployeeTasks(employeeId) {
  if (!employeeId) return [];

  try {
    // Fetch tasks where user is owner/collaborator
    const userRes = await axios.get(`http://localhost:5000/api/tasks/user/${employeeId}`);
    const userTasks = userRes.data.tasks || [];

    // Fetch tasks from projects the user is in (but not directly assigned to)
    let projectTasks = [];
    try {
      const projectRes = await axios.get(`http://localhost:5000/api/tasks/user/${employeeId}/projects`);
      projectTasks = projectRes.data.tasks || [];
    } catch (projError) {
      console.warn(`Could not fetch project tasks for ${employeeId}:`, projError.message);
      // Continue without project tasks if endpoint fails
    }

    // Merge + dedupe by task ID
    const allTasks = [...userTasks, ...projectTasks].filter(
      (t, i, arr) => arr.findIndex(tt => tt.id === t.id) === i
    );


    employeeTasksMap.value[employeeId] = allTasks;
    return allTasks;
  } catch (error) {
    console.error(`❌ Error fetching tasks for ${employeeId}:`, error);
    return [];
  }
}

// Get task count for an employee
function getEmployeeTaskCount(employeeId, status) {
  if (!employeeId) return 0
  const tasks = employeeTasksMap.value[employeeId] || []

  if (status === 'all') return tasks.length
  return tasks.filter(task => task.status === status).length
}

// When viewing tasks
async function viewEmployeeTasks(employee) {
  selectedEmployee.value = employee
  selectedTaskStatus.value = 'all'
  showTaskModal.value = true

  if (!employeeTasksMap.value[employee.id]) {
    const tasks = await fetchEmployeeTasks(employee.id)
    employeeTasksMap.value[employee.id] = tasks
  }
}

// Filtered tasks in modal
const filteredEmployeeTasks = computed(() => {
  if (!selectedEmployee.value) return []
  const allTasks = employeeTasksMap.value[selectedEmployee.value.id] || []
  if (selectedTaskStatus.value === 'all') return allTasks
  return allTasks.filter(t => t.status === selectedTaskStatus.value)
})

// Close task modal
function closeTaskModal() {
  showTaskModal.value = false
  selectedEmployee.value = null
  selectedTaskStatus.value = 'all'
}

// Date helpers
function isOverdue(task) {
  return task.deadline && new Date(task.deadline) < new Date() && task.status !== 'completed'
}

function isDueSoon(task) {
  if (!task.deadline) return false
  const now = new Date()
  const deadline = new Date(task.deadline)
  const diff = deadline.getTime() - now.getTime()
  return diff > 0 && diff < 48 * 60 * 60 * 1000
}

function formatDate(d) {
  if (!d) return '—'
  const date = new Date(d)
  return isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

// Style helpers
function getRoleBadgeClass(role) {
  const r = role?.toLowerCase() || ''
  if (r === 'director') return 'role-director'
  if (r === 'manager') return 'role-manager'
  if (r === 'employee') return 'role-employee'
  return 'role-default'
}

function getTaskBadgeClass(status) {
  const s = status?.toLowerCase() || ''
  if (s === 'completed') return 'status-completed'
  if (s === 'ongoing') return 'status-ongoing'
  if (s === 'under review') return 'status-review'
  if (s === 'unassigned') return 'status-unassigned'
  return 'status-default'
}

// Fetch departments (improved: normalize keys + retry once)
async function fetchDepartments() {
  try {

    const res = await axios.get('http://localhost:5000/api/profiles/departments');
    
    // Try multiple possible response structures
    let raw = [];
    if (Array.isArray(res.data)) {
      // Response is directly an array
      raw = res.data;
    } else if (res.data.departments) {
      // Response is { departments: [...] }
      raw = res.data.departments;
    } else if (res.data.department) {
      // Response is { department: [...] }
      raw = res.data.department;
    } else if (res.data.data) {
      // Response is { data: [...] }
      raw = Array.isArray(res.data.data) ? res.data.data : [res.data.data];
    } else {
      // Last resort: try to extract any array from the response
      const possibleArray = Object.values(res.data).find(val => Array.isArray(val));
      if (possibleArray) {
        raw = possibleArray;
      }
    }


    // Normalize departments to always have dept_id as number and name
    departments.value = raw.map(d => {
      // Try ALL possible ID field names
      const rawId = d.dept_id ?? d.id ?? d.deptId ?? d.department_id ?? d.departmentId ?? d.dept_Id;
      
      // Try ALL possible name field names
      const rawName = d.name ?? d.department_name ?? d.departmentName ?? d.dept_name ?? d.deptName ?? d.displayName;
      
      return {
        // coerce to number when possible to avoid string/number mismatch
        dept_id: rawId !== undefined ? parseInt(rawId, 10) : undefined,
        name: rawName || `Department ${rawId ?? 'Unknown'}`,
        // keep original for debugging
        __raw: d
      }
    }).filter(d => d.dept_id !== undefined && !isNaN(d.dept_id));

    // If response format unexpected, still set departments to raw (for debug)
    if (departments.value.length === 0 && raw.length > 0) {
      console.warn('fetchDepartments: normalized to zero entries — storing raw for debugging');
      departments.value = raw.map((d, i) => ({
        dept_id: d.dept_id ? parseInt(d.dept_id, 10) : (d.id ? parseInt(d.id,10) : undefined),
        name: d.name || `Dept ${i}`,
        __raw: d
      }));
    }

    // retry once if nothing useful returned (maybe transient)
    if (departments.value.length === 0) {
      console.warn('fetchDepartments returned empty — retrying once...');
      await new Promise(resolve => setTimeout(resolve, 500)); // Wait 500ms before retry
      try {
        const retryRes = await axios.get('http://localhost:5000/api/profiles/departments');
        const retryRaw = retryRes.data.departments || [];
        departments.value = retryRaw.map(d => ({
          dept_id: d.dept_id ? parseInt(d.dept_id, 10) : (d.id ? parseInt(d.id,10) : undefined),
          name: d.name || d.department_name || `Dept ${d.dept_id ?? d.id ?? 'Unknown'}`,
          __raw: d
        })).filter(d => d.dept_id !== undefined && !isNaN(d.dept_id));
      } catch (retryErr) {
        console.error('fetchDepartments retry failed:', retryErr?.message || retryErr);
      }
    }

    
    // Ensure we return after data is set
    return departments.value;
  } catch (error) {
    console.error('❌ Error fetching departments:', error);
    return [];
  }
}


// Generate report data
async function generateReportData() {
  try {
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

// Generate filename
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
  
  doc.setFontSize(18)
  doc.setFont(undefined, 'bold')
  doc.text('Employee Performance Report', 14, 20)
  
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
  
  if (reportData.length === 0) {
    doc.setFontSize(12)
    doc.text('No data available for the selected filters.', 14, yPosition + 10)
  } else {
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
  
  const fileName = generateFileName() + '.pdf'
  doc.save(fileName)
}

// Export as XLSX
async function exportAsXLSX(reportResponse) {
  const wb = XLSX.utils.book_new()
  
  const reportData = reportResponse.employees || []
  const summary = reportResponse.summary || {}
  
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
    const excelData = [
      ['Employee Performance Report'],
      [''],
      []
    ]
    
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
    
    excelData.push([''])
    excelData.push(['Summary Statistics'])
    excelData.push(['Total Employees:', summary.totalEmployees || 0])
    excelData.push(['Total Projected Tasks:', summary.totalProjected || 0])
    excelData.push(['Total In Progress Tasks:', summary.totalInProgress || 0])
    excelData.push(['Total Under Review Tasks:', summary.totalUnderReview || 0])
    excelData.push(['Total Completed Tasks:', summary.totalCompleted || 0])
    excelData.push(['Grand Total Tasks:', summary.grandTotal || 0])
    
    const ws = XLSX.utils.aoa_to_sheet(excelData)
    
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
  
  const fileName = generateFileName() + '.xlsx'
  XLSX.writeFile(wb, fileName)
}

// Export report
async function exportReport() {
  try {
    exporting.value = true
    
    const reportData = await generateReportData()
    
    if (exportOptions.value.format === 'pdf') {
      await exportAsPDF(reportData)
    } else if (exportOptions.value.format === 'xlsx') {
      await exportAsXLSX(reportData)
    }
    
    const message = reportData.employees && reportData.employees.length === 0 
      ? 'Export completed successfully. No data available for the selected filters.'
      : 'Report exported successfully!'
    showNotification(message, 'success')
    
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
  await fetchCurrentUserProfile()
  await fetchDepartments()
  await fetchEmployees()

  // 🔽 new code
  for (const emp of employees.value) {
    if (!employeeTasksMap.value[emp.id]) {
      const tasks = await fetchEmployeeTasks(emp.id)
      employeeTasksMap.value[emp.id] = tasks
    }
  }

  await fetchAllTasks()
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

/* Using global .btn classes */
.export-btn {
  white-space: nowrap;
}

.employees-content {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.info-message {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: #e3f2fd;
  border: 1px solid #2196f3;
  border-radius: 8px;
  color: #1565c0;
  font-size: 14px;
  margin-bottom: 20px;
}

.info-message svg {
  flex-shrink: 0;
}

.employees-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.employee-card {
  padding: 20px;
  background: #f8f9fa;
  border-radius: 8px;
  border: 1px solid #e9ecef;
  transition: all 0.2s ease;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.employee-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.employee-header {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 12px;
}

.employee-card h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #2c3e50;
  flex: 1;
}

.role-badge {
  padding: 4px 12px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}

.role-director {
  background: #e74c3c;
  color: white;
}

.role-manager {
  background: #3498db;
  color: white;
}

.role-employee {
  background: #95a5a6;
  color: white;
}

.role-default {
  background: #ecf0f1;
  color: #7f8c8d;
}

.department-info {
  margin: 0;
  font-size: 14px;
  color: #6c757d;
}

.task-summary {
  background: white;
  padding: 16px;
  border-radius: 6px;
  border: 1px solid #dee2e6;
}

.task-summary h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #495057;
}

.task-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px;
  border-radius: 6px;
  gap: 4px;
}

.stat-item.unassigned {
  background: #fff3cd;
  border: 1px solid #ffc107;
}

.stat-item.ongoing {
  background: #cfe2ff;
  border: 1px solid #0d6efd;
}

.stat-item.review {
  background: #cff4fc;
  border: 1px solid #0dcaf0;
}

.stat-item.completed {
  background: #d1e7dd;
  border: 1px solid #198754;
}

.stat-label {
  font-size: 11px;
  color: #495057;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #2c3e50;
}

.total-tasks {
  text-align: center;
  padding-top: 8px;
  border-top: 1px solid #dee2e6;
  font-size: 14px;
  color: #495057;
}

/* Using global .btn classes */
.view-tasks-btn {
  width: 100%;
  justify-content: center;
}

/* Task Modal Styles */
.task-modal {
  max-width: 900px;
}

.modal-subtitle {
  margin: 4px 0 0 0;
  font-size: 14px;
  color: #6c757d;
  font-weight: normal;
}

.task-tabs {
  display: flex;
  list-style: none;
  padding: 0;
  margin: 0 0 20px 0;
  border-bottom: 2px solid #e9ecef;
  gap: 4px;
  overflow-x: auto;
}

.task-tabs li {
  padding: 12px 20px;
  cursor: pointer;
  border-bottom: 3px solid transparent;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  color: #6c757d;
  font-weight: 500;
}

.task-tabs li:hover {
  background: #f8f9fa;
  color: #2c3e50;
}

.task-tabs li.active {
  color: #2980b9;
  border-bottom-color: #2980b9;
  background: #f8f9fa;
}

.tab-label {
  font-size: 14px;
}

.tab-count {
  background: #e9ecef;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
}

.task-tabs li.active .tab-count {
  background: #2980b9;
  color: white;
}

.task-list {
  max-height: 500px;
  overflow-y: auto;
}

.no-tasks {
  text-align: center;
  padding: 40px;
  color: #6c757d;
  font-size: 14px;
}

.task-item {
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
  margin-bottom: 12px;
  border: 1px solid #e9ecef;
  transition: all 0.2s ease;
}

.task-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.task-item.overdue {
  border-left: 4px solid #e74c3c;
  background: #fee;
}

.task-item.due-soon {
  border-left: 4px solid #f39c12;
  background: #fff8e1;
}

.task-main h4 {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: #2c3e50;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.task-badge,
.priority-badge,
.owner-badge,
.collaborator-badge {
  padding: 4px 10px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 500;
}

.status-unassigned {
  background: #ffc107;
  color: #000;
}

.status-ongoing {
  background: #0d6efd;
  color: white;
}

.status-review {
  background: #0dcaf0;
  color: #000;
}

.status-completed {
  background: #198754;
  color: white;
}

.status-default {
  background: #6c757d;
  color: white;
}

.priority-badge {
  background: #e74c3c;
  color: white;
}

.owner-badge {
  background: #8e44ad;
  color: white;
}

.collaborator-badge {
  background: #95a5a6;
  color: white;
}

.task-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  color: #6c757d;
  margin-bottom: 8px;
}

.task-description {
  margin: 8px 0 0 0;
  font-size: 14px;
  color: #495057;
  line-height: 1.5;
}
.button-group {
  display: flex;
  gap: 0;
}

.button-group .btn {
  border-radius: 0;
}

.button-group .btn:first-child {
  border-top-left-radius: 6px;
  border-bottom-left-radius: 6px;
}

.button-group .btn:last-child {
  border-top-right-radius: 6px;
  border-bottom-right-radius: 6px;
  border-left: none;
}
/* Modal Overlay */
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

/* Using global .btn classes from main.css */

/* Notification */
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
@media (max-width: 1024px) {
  .employee-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .employees-container {
    padding: 1rem;
  }

  .header-section {
    flex-direction: column;
    gap: 16px;
    align-items: flex-start;
  }
  
  .export-btn {
    width: 100%;
    justify-content: center;
  }

  .employee-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }

  .employee-card {
    padding: 1.25rem;
  }

  .stat-group {
    flex-direction: column;
    align-items: flex-start;
  }

  .employee-actions {
    flex-direction: column;
    gap: 0.5rem;
  }

  .employee-actions button {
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
  
  .task-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .task-tabs {
    font-size: 13px;
  }
  
  .task-tabs li {
    padding: 10px 16px;
  }
}
</style>