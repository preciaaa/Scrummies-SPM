<template>
  <div class="role-access-test p-4">
    <h3 class="mb-4">Role-Based Access Control Test</h3>
    
    <!-- Current User Info -->
    <div class="alert alert-info mb-4">
      <h5>Current User: {{ currentUser.fullname }}</h5>
      <p class="mb-0">
        <strong>Role:</strong> 
        <span class="badge fs-6" :class="getRoleBadgeClass(currentUser.role)">
          {{ currentUser.role?.toUpperCase() }}
        </span>
      </p>
      <small class="text-muted" v-if="!user">
        <em>⚠️ Using default test user - no authenticated user found</em>
      </small>
    </div>

    <!-- Role Switcher (for testing purposes) -->
    <div class="card mb-4">
      <div class="card-header">
        <h6 class="mb-0">🧪 Test Role Switching (Development Only)</h6>
      </div>
      <div class="card-body">
        <p class="text-muted mb-3">Switch between roles to test access controls:</p>
        <div class="btn-group" role="group">
          <button 
            v-for="role in availableRoles" 
            :key="role"
            class="btn btn-outline-secondary"
            :class="{ active: testRole === role }"
            @click="switchTestRole(role)"
          >
            <span>{{ getRoleIcon(role) }}</span>
            {{ role.toUpperCase() }}
          </button>
        </div>
        <div class="mt-2">
          <small class="text-muted">
            Current Test Role: <strong>{{ testRole?.toUpperCase() }}</strong>
          </small>
        </div>
      </div>
    </div>

    <!-- Access Control Tests -->
    <div class="row">
      <!-- Navigation Access Test -->
      <div class="col-md-6 mb-4">
        <div class="card h-100">
          <div class="card-header">
            <h6 class="mb-0">📊 Navigation Access</h6>
          </div>
          <div class="card-body">
            <div class="access-item mb-2" v-for="route in navigationTests" :key="route.name">
              <div class="d-flex justify-content-between align-items-center">
                <span>{{ route.label }}</span>
                <span v-if="checkRouteAccess(route)" class="badge bg-success">
                  ✓ Accessible
                </span>
                <span v-else class="badge bg-danger">
                  ✗ Restricted
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Feature Access Test -->
      <div class="col-md-6 mb-4">
        <div class="card h-100">
          <div class="card-header">
            <h6 class="mb-0">⚙️ Feature Access</h6>
          </div>
          <div class="card-body">
            <div class="access-item mb-2" v-for="feature in featureTests" :key="feature.name">
              <div class="d-flex justify-content-between align-items-center">
                <span>{{ feature.label }}</span>
                <span v-if="checkFeatureAccess(feature)" class="badge bg-success">
                  ✓ Allowed
                </span>
                <span v-else class="badge bg-danger">
                  ✗ Denied
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Data Access Test -->
      <div class="col-md-6 mb-4">
        <div class="card h-100">
          <div class="card-header">
            <h6 class="mb-0">🗄️ Data Access</h6>
          </div>
          <div class="card-body">
            <div class="access-item mb-2" v-for="data in dataTests" :key="data.name">
              <div class="d-flex justify-content-between align-items-center">
                <span>{{ data.label }}</span>
                <span v-if="checkDataAccess(data)" class="badge bg-success">
                  ✓ Can View
                </span>
                <span v-else class="badge bg-danger">
                  ✗ Cannot View
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- CRUD Operations Test -->
      <div class="col-md-6 mb-4">
        <div class="card h-100">
          <div class="card-header">
            <h6 class="mb-0">📝 CRUD Operations</h6>
          </div>
          <div class="card-body">
            <div class="access-item mb-2" v-for="operation in crudTests" :key="operation.name">
              <div class="d-flex justify-content-between align-items-center">
                <span>{{ operation.label }}</span>
                <span v-if="checkCrudAccess(operation)" class="badge bg-success">
                  ✓ Permitted
                </span>
                <span v-else class="badge bg-danger">
                  ✗ Forbidden
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Test Summary -->
    <div class="card mt-4">
      <div class="card-header">
        <h6 class="mb-0">📋 Test Summary for {{ testRole?.toUpperCase() }}</h6>
      </div>
      <div class="card-body">
        <div class="row text-center">
          <div class="col-3">
            <h4 class="text-success">{{ accessSummary.allowed }}</h4>
            <small class="text-muted">Allowed</small>
          </div>
          <div class="col-3">
            <h4 class="text-danger">{{ accessSummary.denied }}</h4>
            <small class="text-muted">Denied</small>
          </div>
          <div class="col-3">
            <h4 class="text-primary">{{ accessSummary.total }}</h4>
            <small class="text-muted">Total Tests</small>
          </div>
          <div class="col-3">
            <h4 class="text-info">{{ Math.round((accessSummary.allowed / accessSummary.total) * 100) }}%</h4>
            <small class="text-muted">Access Rate</small>
          </div>
        </div>
      </div>
    </div>

    <!-- Role Hierarchy Info -->
    <div class="card mt-4">
      <div class="card-header">
        <h6 class="mb-0">🏗️ Role Hierarchy & Permissions</h6>
      </div>
      <div class="card-body">
        <div class="row">
          <div class="col-md-3 mb-3" v-for="role in roleHierarchy" :key="role.name">
            <div class="text-center p-3 border rounded">
              <div class="mb-2">
                <span class="badge fs-6" :class="getRoleBadgeClass(role.name)">
                  {{ role.name.toUpperCase() }}
                </span>
              </div>
              <div class="small text-muted">
                <div><strong>Level:</strong> {{ role.level }}</div>
                <div><strong>Permissions:</strong> {{ role.permissions.length }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ROLES } from '../utils/rbac.js'

// Props are now optional - component can work standalone
const props = defineProps({
  user: {
    type: Object,
    required: false,
    default: null
  }
})

// Default user for testing when no user is provided
const defaultUser = {
  fullname: 'Test User',
  role: ROLES.EMPLOYEE
}

// Use provided user or default for testing
const currentUser = computed(() => props.user || defaultUser)
const testRole = ref(currentUser.value.role)
const availableRoles = Object.values(ROLES)

// Role hierarchy and permissions
const roleHierarchy = [
  {
    name: ROLES.INTERN,
    level: 0,
    permissions: ['view_own_tasks', 'create_tasks']
  },
  {
    name: ROLES.EMPLOYEE,
    level: 1,
    permissions: ['view_own_tasks', 'create_tasks', 'view_projects']
  },
  {
    name: ROLES.MANAGER,
    level: 2,
    permissions: ['view_own_tasks', 'create_tasks', 'assign_tasks', 'view_projects', 'manage_employees', 'view_reports']
  },
  {
    name: ROLES.DIRECTOR,
    level: 3,
    permissions: ['all_manager_permissions', 'system_config', 'financial_data', 'delete_projects']
  },
  {
    name: ROLES.HR,
    level: 3,
    permissions: ['user_management', 'create_employee', 'modify_roles', 'view_reports']
  }
]

// Navigation tests
const navigationTests = [
  { name: 'home', label: 'Dashboard Home', allowedRoles: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'employees', label: 'Employee Management', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'projects', label: 'Project Management', allowedRoles: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'activity', label: 'Activity Logs', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'reports', label: 'Reports & Analytics', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] }
]

// Feature tests
const featureTests = [
  { name: 'create_task', label: 'Create New Task', allowedRoles: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'assign_task', label: 'Assign Task to Others', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR] },
  { name: 'delete_task', label: 'Delete Any Task', allowedRoles: [ROLES.DIRECTOR] },
  { name: 'create_employee', label: 'Create Employee Account', allowedRoles: [ROLES.HR] },
  { name: 'modify_roles', label: 'Modify User Roles', allowedRoles: [ROLES.HR] },
  { name: 'view_salary', label: 'View Salary Information', allowedRoles: [ROLES.HR, ROLES.DIRECTOR] }
]

// Data access tests
const dataTests = [
  { name: 'own_tasks', label: 'Own Tasks', allowedRoles: [ROLES.EMPLOYEE, ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'team_tasks', label: 'Team Tasks', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR] },
  { name: 'all_tasks', label: 'All Tasks', allowedRoles: [ROLES.DIRECTOR] },
  { name: 'employee_list', label: 'Employee Directory', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'performance_data', label: 'Performance Metrics', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR, ROLES.HR] },
  { name: 'financial_data', label: 'Financial Information', allowedRoles: [ROLES.DIRECTOR] }
]

// CRUD operations tests
const crudTests = [
  { name: 'create_project', label: 'Create Project', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR] },
  { name: 'update_project', label: 'Update Any Project', allowedRoles: [ROLES.MANAGER, ROLES.DIRECTOR] },
  { name: 'delete_project', label: 'Delete Project', allowedRoles: [ROLES.DIRECTOR] },
  { name: 'create_user', label: 'Create User Account', allowedRoles: [ROLES.HR] },
  { name: 'update_user_role', label: 'Update User Role', allowedRoles: [ROLES.HR] },
  { name: 'delete_user', label: 'Delete User Account', allowedRoles: [ROLES.HR, ROLES.DIRECTOR] }
]

// Access check functions
function checkRouteAccess(route) {
  return route.allowedRoles.includes(testRole.value)
}

function checkFeatureAccess(feature) {
  return feature.allowedRoles.includes(testRole.value)
}

function checkDataAccess(data) {
  return data.allowedRoles.includes(testRole.value)
}

function checkCrudAccess(operation) {
  return operation.allowedRoles.includes(testRole.value)
}

// Switch test role
function switchTestRole(role) {
  testRole.value = role
}

// Get role styling - matches the organizational color scheme
function getRoleBadgeClass(role) {
  const classes = {
    [ROLES.INTERN]: 'bg-secondary',            // Gray
    [ROLES.EMPLOYEE]: 'bg-warning text-dark',  // Yellow
    [ROLES.MANAGER]: 'bg-danger',              // Red  
    [ROLES.DIRECTOR]: 'bg-success',            // Green
    [ROLES.HR]: 'bg-primary'                   // Blue
  }
  return classes[role] || 'bg-secondary'
}

function getRoleIcon(role) {
  const icons = {
    [ROLES.INTERN]: '👨‍🎓',
    [ROLES.EMPLOYEE]: '👨‍💼',
    [ROLES.MANAGER]: '👨‍💻',
    [ROLES.DIRECTOR]: '👨‍🏢',
    [ROLES.HR]: '👥'
  }
  return icons[role] || '👤'
}

// Access summary
const accessSummary = computed(() => {
  const allTests = [...navigationTests, ...featureTests, ...dataTests, ...crudTests]
  const allowed = allTests.filter(test => test.allowedRoles.includes(testRole.value)).length
  const total = allTests.length
  
  return {
    allowed,
    denied: total - allowed,
    total
  }
})
</script>

<style scoped>
.role-access-test {
  max-width: 1200px;
  margin: 0 auto;
}

.access-item {
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 4px;
}

.btn-group .btn.active {
  background-color: #0d6efd;
  color: white;
}

.card {
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
</style>