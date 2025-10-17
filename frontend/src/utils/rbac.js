// Role-based access control utilities
export const ROLES = {
  EMPLOYEE: 'employee',
  MANAGER: 'manager',
  DIRECTOR: 'director',
  HR: 'hr',
  INTERN: 'intern'
}

export const PERMISSIONS = {
  // Task permissions
  VIEW_OWN_TASKS: 'view_own_tasks',
  CREATE_TASKS: 'create_tasks',
  ASSIGN_TASKS: 'assign_tasks',
  DELETE_ANY_TASK: 'delete_any_task',
  
  // Employee permissions
  VIEW_EMPLOYEES: 'view_employees',
  CREATE_EMPLOYEE: 'create_employee',
  MANAGE_EMPLOYEES: 'manage_employees',
  
  // Project permissions
  VIEW_PROJECTS: 'view_projects',
  CREATE_PROJECTS: 'create_projects',
  MANAGE_PROJECTS: 'manage_projects',
  DELETE_PROJECTS: 'delete_projects',
  
  // Data permissions
  VIEW_REPORTS: 'view_reports',
  VIEW_ACTIVITY_LOGS: 'view_activity_logs',
  VIEW_FINANCIAL_DATA: 'view_financial_data',
  
  // System permissions
  SYSTEM_CONFIG: 'system_config',
  USER_MANAGEMENT: 'user_management',
  MODIFY_ROLES: 'modify_roles'
}

// Role hierarchy with permissions
export const ROLE_PERMISSIONS = {
  [ROLES.EMPLOYEE]: [
    PERMISSIONS.VIEW_OWN_TASKS,
    PERMISSIONS.CREATE_TASKS,
    PERMISSIONS.VIEW_PROJECTS,
    PERMISSIONS.VIEW_REPORTS
  ],
  
  [ROLES.MANAGER]: [
    PERMISSIONS.VIEW_OWN_TASKS,
    PERMISSIONS.CREATE_TASKS,
    PERMISSIONS.ASSIGN_TASKS,
    PERMISSIONS.VIEW_PROJECTS,
    PERMISSIONS.CREATE_PROJECTS,
    PERMISSIONS.MANAGE_PROJECTS,
    PERMISSIONS.VIEW_EMPLOYEES,
    PERMISSIONS.MANAGE_EMPLOYEES,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_ACTIVITY_LOGS
  ],
  
  [ROLES.DIRECTOR]: [
    PERMISSIONS.VIEW_OWN_TASKS,
    PERMISSIONS.CREATE_TASKS,
    PERMISSIONS.ASSIGN_TASKS,
    PERMISSIONS.VIEW_PROJECTS,
    PERMISSIONS.CREATE_PROJECTS,
    PERMISSIONS.MANAGE_PROJECTS,
    PERMISSIONS.DELETE_PROJECTS,
    PERMISSIONS.VIEW_EMPLOYEES,
    PERMISSIONS.MANAGE_EMPLOYEES,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_ACTIVITY_LOGS,
    PERMISSIONS.VIEW_FINANCIAL_DATA,
    PERMISSIONS.SYSTEM_CONFIG
  ],
  
  [ROLES.HR]: [
    PERMISSIONS.VIEW_OWN_TASKS,
    PERMISSIONS.CREATE_TASKS,
    PERMISSIONS.VIEW_PROJECTS,
    PERMISSIONS.VIEW_EMPLOYEES,
    PERMISSIONS.CREATE_EMPLOYEE,
    PERMISSIONS.MANAGE_EMPLOYEES,
    PERMISSIONS.USER_MANAGEMENT,
    PERMISSIONS.MODIFY_ROLES,
    PERMISSIONS.VIEW_REPORTS,
    PERMISSIONS.VIEW_ACTIVITY_LOGS
  ],
  
  [ROLES.INTERN]: [
    PERMISSIONS.VIEW_OWN_TASKS,
    PERMISSIONS.CREATE_TASKS
  ]
}

/**
 * Check if a user has a specific permission
 * @param {string} userRole - The user's role
 * @param {string} permission - The permission to check
 * @returns {boolean}
 */
export function hasPermission(userRole, permission) {
  if (!userRole || !permission) return false
  
  const rolePermissions = ROLE_PERMISSIONS[userRole.toLowerCase()] || []
  return rolePermissions.includes(permission)
}

/**
 * Check if a user can access a specific route
 * @param {string} userRole - The user's role
 * @param {string} routeName - The route name
 * @returns {boolean}
 */
export function canAccessRoute(userRole, routeName) {
  const routePermissions = {
    'home': [PERMISSIONS.VIEW_OWN_TASKS],
    'activity': [PERMISSIONS.VIEW_ACTIVITY_LOGS],
    'employees': [PERMISSIONS.VIEW_EMPLOYEES],
    'projects': [PERMISSIONS.VIEW_PROJECTS],
    'reports': [PERMISSIONS.VIEW_REPORTS],
    'ProjectDetails': [PERMISSIONS.VIEW_PROJECTS],
    'ProjectCalendar': [PERMISSIONS.VIEW_PROJECTS],
    'PersonalCalendar': [PERMISSIONS.VIEW_OWN_TASKS],
    'DepartmentCalendar': [PERMISSIONS.VIEW_REPORTS],
    'TeamCalendar': [PERMISSIONS.MANAGE_PROJECTS],
    'role-test': [PERMISSIONS.VIEW_OWN_TASKS], // Any authenticated user can access role test
    'landing': [], // Landing page is open to all
    'login': [], // Login page is open to all
    'signup': [] // Signup page is open to all
  }
  
  const requiredPermissions = routePermissions[routeName]
  
  // If route is not defined, deny access (unknown route)
  if (requiredPermissions === undefined) {
    return false
  }
  
  // If no specific permissions required for route, allow access (open route)
  if (requiredPermissions.length === 0) {
    return true
  }
  
  // Check if user has any of the required permissions
  return requiredPermissions.some(permission => hasPermission(userRole, permission))
}

/**
 * Get all permissions for a role
 * @param {string} userRole - The user's role
 * @returns {string[]}
 */
export function getRolePermissions(userRole) {
  return ROLE_PERMISSIONS[userRole?.toLowerCase()] || []
}

/**
 * Check if user role has higher or equal privilege than required role
 * @param {string} userRole - The user's role
 * @param {string} requiredRole - The minimum required role
 * @returns {boolean}
 */
export function hasRoleLevel(userRole, requiredRole) {
  const roleLevels = {
    [ROLES.EMPLOYEE]: 1,
    [ROLES.MANAGER]: 2,
    [ROLES.DIRECTOR]: 3,
    [ROLES.HR]: 3 // HR has same level as Director but different permissions
  }
  
  const userLevel = roleLevels[userRole?.toLowerCase()]
  const requiredLevel = roleLevels[requiredRole?.toLowerCase()]
  
  // If either role is invalid, return false
  if (userLevel === undefined || requiredLevel === undefined) {
    return false
  }
  
  return userLevel >= requiredLevel
}

/**
 * Filter array of items based on user permissions
 * @param {Array} items - Items to filter
 * @param {string} userRole - The user's role
 * @param {Function} accessChecker - Function to check access for each item
 * @returns {Array}
 */
export function filterByAccess(items, userRole, accessChecker) {
  return items.filter(item => accessChecker(userRole, item))
}

/**
 * Create a permission-aware component wrapper
 * @param {string} userRole - The user's role
 * @param {string|string[]} requiredPermissions - Required permission(s)
 * @returns {boolean}
 */
export function createPermissionCheck(userRole, requiredPermissions) {
  if (Array.isArray(requiredPermissions)) {
    return requiredPermissions.some(permission => hasPermission(userRole, permission))
  }
  return hasPermission(userRole, requiredPermissions)
}

// Export utility functions for Vue components
export default {
  ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  hasPermission,
  canAccessRoute,
  getRolePermissions,
  hasRoleLevel,
  filterByAccess,
  createPermissionCheck
}
