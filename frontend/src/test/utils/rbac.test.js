import { describe, it, expect } from 'vitest'
import {
  ROLES,
  PERMISSIONS,
  hasPermission,
  canAccessRoute,
  getRolePermissions,
  hasRoleLevel,
  createPermissionCheck
} from '../../../src/utils/rbac.js'

describe('Role-Based Access Control (RBAC)', () => {
  
  describe('Role Constants', () => {
    it('defines all required roles', () => {
      expect(ROLES.EMPLOYEE).toBe('employee')
      expect(ROLES.MANAGER).toBe('manager')
      expect(ROLES.DIRECTOR).toBe('director')
      expect(ROLES.HR).toBe('hr')
    })
  })

  describe('Permission Checking', () => {
    describe('hasPermission function', () => {
      it('allows employee basic permissions only', () => {
        expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.VIEW_PROJECTS)).toBe(true)
        expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.ASSIGN_TASKS)).toBe(false)
        expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.MANAGE_EMPLOYEES)).toBe(false)
      })

      it('allows manager enhanced permissions', () => {
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.ASSIGN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.VIEW_PROJECTS)).toBe(true)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.MANAGE_EMPLOYEES)).toBe(true)
        
        // Should NOT have director-only permissions
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.SYSTEM_CONFIG)).toBe(false)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.DELETE_PROJECTS)).toBe(false)
        expect(hasPermission(ROLES.MANAGER, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
      })

      it('allows director executive permissions', () => {
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.ASSIGN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.VIEW_PROJECTS)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.DELETE_PROJECTS)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.MANAGE_EMPLOYEES)).toBe(true)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.SYSTEM_CONFIG)).toBe(true)
        
        // Should NOT have HR-only permissions
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
        expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.MODIFY_ROLES)).toBe(false)
      })

      it('allows HR people management permissions', () => {
        expect(hasPermission(ROLES.HR, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.VIEW_EMPLOYEES)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.CREATE_EMPLOYEE)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.MANAGE_EMPLOYEES)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.USER_MANAGEMENT)).toBe(true)
        expect(hasPermission(ROLES.HR, PERMISSIONS.MODIFY_ROLES)).toBe(true)
        
        // Should NOT have director technical permissions
        expect(hasPermission(ROLES.HR, PERMISSIONS.DELETE_PROJECTS)).toBe(false)
        expect(hasPermission(ROLES.HR, PERMISSIONS.SYSTEM_CONFIG)).toBe(false)
      })

      it('handles invalid inputs gracefully', () => {
        expect(hasPermission(null, PERMISSIONS.VIEW_OWN_TASKS)).toBe(false)
        expect(hasPermission(ROLES.EMPLOYEE, null)).toBe(false)
        expect(hasPermission('invalid_role', PERMISSIONS.VIEW_OWN_TASKS)).toBe(false)
      })

      it('is case insensitive for roles', () => {
        expect(hasPermission('EMPLOYEE', PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission('Employee', PERMISSIONS.CREATE_TASKS)).toBe(true)
        expect(hasPermission('manager', PERMISSIONS.ASSIGN_TASKS)).toBe(true)
      })
    })

    describe('createPermissionCheck function', () => {
      it('handles single permission checks', () => {
        const employeeCheck = createPermissionCheck(ROLES.EMPLOYEE, PERMISSIONS.CREATE_TASKS)
        expect(employeeCheck).toBe(true)
        
        const managerCheck = createPermissionCheck(ROLES.MANAGER, PERMISSIONS.CREATE_EMPLOYEE)
        expect(managerCheck).toBe(false) // Only HR can create employees
      })

      it('handles multiple permission checks (OR logic)', () => {
        const managerCheck = createPermissionCheck(ROLES.MANAGER, [
          PERMISSIONS.ASSIGN_TASKS,
          PERMISSIONS.CREATE_EMPLOYEE
        ])
        expect(managerCheck).toBe(true)
        
        const employeeCheck = createPermissionCheck(ROLES.EMPLOYEE, [
          PERMISSIONS.ASSIGN_TASKS,
          PERMISSIONS.CREATE_EMPLOYEE
        ])
        expect(employeeCheck).toBe(false)
        
        const mixedCheck = createPermissionCheck(ROLES.EMPLOYEE, [
          PERMISSIONS.CREATE_TASKS, // Employee has this
          PERMISSIONS.ASSIGN_TASKS  // Employee doesn't have this
        ])
        expect(mixedCheck).toBe(true) // Should be true because employee has CREATE_TASKS
      })
    })
  })

  describe('Route Access Control', () => {
    describe('canAccessRoute function', () => {
      it('allows all roles to access home route', () => {
        expect(canAccessRoute(ROLES.EMPLOYEE, 'home')).toBe(true)
        expect(canAccessRoute(ROLES.MANAGER, 'home')).toBe(true)
        expect(canAccessRoute(ROLES.DIRECTOR, 'home')).toBe(true)
        expect(canAccessRoute(ROLES.HR, 'home')).toBe(true)
      })

      it('restricts activity route to management roles only', () => {
        expect(canAccessRoute(ROLES.EMPLOYEE, 'activity')).toBe(false)
        expect(canAccessRoute(ROLES.MANAGER, 'activity')).toBe(true)
        expect(canAccessRoute(ROLES.DIRECTOR, 'activity')).toBe(true)
        expect(canAccessRoute(ROLES.HR, 'activity')).toBe(true)
      })

      it('allows manager and above to access employees route', () => {
        expect(canAccessRoute(ROLES.EMPLOYEE, 'employees')).toBe(false)
        expect(canAccessRoute(ROLES.MANAGER, 'employees')).toBe(true)
        expect(canAccessRoute(ROLES.DIRECTOR, 'employees')).toBe(true)
        expect(canAccessRoute(ROLES.HR, 'employees')).toBe(true)
      })

      it('allows employee and above to access projects route', () => {
        expect(canAccessRoute(ROLES.EMPLOYEE, 'projects')).toBe(true)
        expect(canAccessRoute(ROLES.MANAGER, 'projects')).toBe(true)
        expect(canAccessRoute(ROLES.DIRECTOR, 'projects')).toBe(true)
        expect(canAccessRoute(ROLES.HR, 'projects')).toBe(true)
      })

      it('handles unknown routes gracefully', () => {
        expect(canAccessRoute(ROLES.EMPLOYEE, 'unknown_route')).toBe(false)
      })
    })
  })

  describe('Role Hierarchy', () => {
    describe('hasRoleLevel function', () => {
      it('correctly compares role levels', () => {
        // Employee level checks
        expect(hasRoleLevel(ROLES.EMPLOYEE, ROLES.EMPLOYEE)).toBe(true)
        expect(hasRoleLevel(ROLES.EMPLOYEE, ROLES.MANAGER)).toBe(false)
        expect(hasRoleLevel(ROLES.EMPLOYEE, ROLES.DIRECTOR)).toBe(false)
        expect(hasRoleLevel(ROLES.EMPLOYEE, ROLES.HR)).toBe(false)

        // Manager level checks
        expect(hasRoleLevel(ROLES.MANAGER, ROLES.EMPLOYEE)).toBe(true)
        expect(hasRoleLevel(ROLES.MANAGER, ROLES.MANAGER)).toBe(true)
        expect(hasRoleLevel(ROLES.MANAGER, ROLES.DIRECTOR)).toBe(false)
        expect(hasRoleLevel(ROLES.MANAGER, ROLES.HR)).toBe(false)

        // Director level checks
        expect(hasRoleLevel(ROLES.DIRECTOR, ROLES.EMPLOYEE)).toBe(true)
        expect(hasRoleLevel(ROLES.DIRECTOR, ROLES.MANAGER)).toBe(true)
        expect(hasRoleLevel(ROLES.DIRECTOR, ROLES.DIRECTOR)).toBe(true)
        expect(hasRoleLevel(ROLES.DIRECTOR, ROLES.HR)).toBe(true)

        // HR level checks (same level as Director)
        expect(hasRoleLevel(ROLES.HR, ROLES.EMPLOYEE)).toBe(true)
        expect(hasRoleLevel(ROLES.HR, ROLES.MANAGER)).toBe(true)
        expect(hasRoleLevel(ROLES.HR, ROLES.DIRECTOR)).toBe(true)
        expect(hasRoleLevel(ROLES.HR, ROLES.HR)).toBe(true)
      })

      it('handles invalid roles', () => {
        expect(hasRoleLevel('invalid', ROLES.EMPLOYEE)).toBe(false)
        expect(hasRoleLevel(ROLES.EMPLOYEE, 'invalid')).toBe(false)
        expect(hasRoleLevel(null, ROLES.EMPLOYEE)).toBe(false)
      })
    })

    describe('getRolePermissions function', () => {
      it('returns correct permissions for each role', () => {
        const employeePerms = getRolePermissions(ROLES.EMPLOYEE)
        expect(employeePerms).toContain(PERMISSIONS.VIEW_OWN_TASKS)
        expect(employeePerms).toContain(PERMISSIONS.CREATE_TASKS)
        expect(employeePerms).not.toContain(PERMISSIONS.ASSIGN_TASKS)

        const managerPerms = getRolePermissions(ROLES.MANAGER)
        expect(managerPerms).toContain(PERMISSIONS.ASSIGN_TASKS)
        expect(managerPerms).toContain(PERMISSIONS.MANAGE_EMPLOYEES)
        expect(managerPerms).not.toContain(PERMISSIONS.SYSTEM_CONFIG)

        const directorPerms = getRolePermissions(ROLES.DIRECTOR)
        expect(directorPerms).toContain(PERMISSIONS.SYSTEM_CONFIG)
        expect(directorPerms).toContain(PERMISSIONS.DELETE_PROJECTS)
        expect(directorPerms).not.toContain(PERMISSIONS.CREATE_EMPLOYEE)

        const hrPerms = getRolePermissions(ROLES.HR)
        expect(hrPerms).toContain(PERMISSIONS.CREATE_EMPLOYEE)
        expect(hrPerms).toContain(PERMISSIONS.MODIFY_ROLES)
        expect(hrPerms).not.toContain(PERMISSIONS.SYSTEM_CONFIG)
      })

      it('returns empty array for invalid roles', () => {
        expect(getRolePermissions('invalid_role')).toEqual([])
        expect(getRolePermissions(null)).toEqual([])
      })
    })
  })

  describe('User Story: Create Employee Account', () => {
    it('verifies HR can create employee accounts', () => {
      expect(hasPermission(ROLES.HR, PERMISSIONS.CREATE_EMPLOYEE)).toBe(true)
    })

    it('verifies manager cannot create employee accounts (HR responsibility)', () => {
      expect(hasPermission(ROLES.MANAGER, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
    })

    it('verifies director cannot create employee accounts (HR responsibility)', () => {
      expect(hasPermission(ROLES.DIRECTOR, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
    })

    it('verifies employee cannot create employee accounts', () => {
      expect(hasPermission(ROLES.EMPLOYEE, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
    })

    it('verifies new employees have correct access based on their role', () => {
      // Simulate creating a new employee account
      const newEmployeeRole = ROLES.EMPLOYEE
      
      // New employee should have basic employee permissions
      expect(hasPermission(newEmployeeRole, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
      expect(hasPermission(newEmployeeRole, PERMISSIONS.CREATE_TASKS)).toBe(true)
      expect(hasPermission(newEmployeeRole, PERMISSIONS.VIEW_PROJECTS)).toBe(true)
      
      // But not management permissions
      expect(hasPermission(newEmployeeRole, PERMISSIONS.ASSIGN_TASKS)).toBe(false)
      expect(hasPermission(newEmployeeRole, PERMISSIONS.MANAGE_EMPLOYEES)).toBe(false)
      expect(hasPermission(newEmployeeRole, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
    })

    it('verifies route access for newly created accounts', () => {
      const newEmployee = ROLES.EMPLOYEE
      const newManager = ROLES.MANAGER
      
      // Employee access
      expect(canAccessRoute(newEmployee, 'home')).toBe(true)
      expect(canAccessRoute(newEmployee, 'projects')).toBe(true)
      expect(canAccessRoute(newEmployee, 'employees')).toBe(false)
      expect(canAccessRoute(newEmployee, 'activity')).toBe(false)
      
      // Manager access
      expect(canAccessRoute(newManager, 'home')).toBe(true)
      expect(canAccessRoute(newManager, 'projects')).toBe(true)
      expect(canAccessRoute(newManager, 'employees')).toBe(true)
      expect(canAccessRoute(newManager, 'activity')).toBe(true)
    })
  })

  describe('Authentication and Authorization Flow', () => {
    it('simulates complete onboarding flow', () => {
      // Step 1: HR wants to create a new employee
      const hrRole = ROLES.HR
      expect(hasPermission(hrRole, PERMISSIONS.CREATE_EMPLOYEE)).toBe(true)
      
      // Step 2: New employee account is created with employee role
      const newEmployeeRole = ROLES.EMPLOYEE
      
      // Step 3: Verify new employee can login and access appropriate features
      expect(canAccessRoute(newEmployeeRole, 'home')).toBe(true)
      expect(canAccessRoute(newEmployeeRole, 'projects')).toBe(true)
      
      // Step 4: Verify new employee has correct permissions
      expect(hasPermission(newEmployeeRole, PERMISSIONS.VIEW_OWN_TASKS)).toBe(true)
      expect(hasPermission(newEmployeeRole, PERMISSIONS.CREATE_TASKS)).toBe(true)
      
      // Step 5: Verify new employee cannot access restricted features
      expect(hasPermission(newEmployeeRole, PERMISSIONS.CREATE_EMPLOYEE)).toBe(false)
      expect(canAccessRoute(newEmployeeRole, 'activity')).toBe(false)
    })

    it('validates role-based data filtering', () => {
      // Simulate task access based on role
      const tasks = [
        { id: 1, type: 'own', assignedTo: 'user1' },
        { id: 2, type: 'team', assignedTo: 'user2' },
        { id: 3, type: 'company', assignedTo: 'user3' }
      ]
      
      // Role-based task visibility
      const canSeeTask = (role, task) => {
        if (role === ROLES.EMPLOYEE) return task.type === 'own'
        if (role === ROLES.MANAGER) return ['own', 'team'].includes(task.type)
        if (role === ROLES.DIRECTOR) return true
        if (role === ROLES.HR) return ['own', 'team'].includes(task.type) // HR can see team tasks for management
        return false
      }
      
      const employeeTasks = tasks.filter(task => canSeeTask(ROLES.EMPLOYEE, task))
      const managerTasks = tasks.filter(task => canSeeTask(ROLES.MANAGER, task))
      const directorTasks = tasks.filter(task => canSeeTask(ROLES.DIRECTOR, task))
      const hrTasks = tasks.filter(task => canSeeTask(ROLES.HR, task))
      
      expect(employeeTasks).toHaveLength(1)
      expect(managerTasks).toHaveLength(2)
      expect(directorTasks).toHaveLength(3)
      expect(hrTasks).toHaveLength(2)
    })
  })
})