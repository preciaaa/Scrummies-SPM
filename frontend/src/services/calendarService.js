import { ref } from 'vue'
import supabase from './supabase.js'
import { authService } from './supabase.js'
import apiService from './apiService.js'

// Composable for calendar data management
export function useCalendarService() {
  const loading = ref(false)
  const error = ref(null)

  // Get current user's project team members
  async function getProjectTeamMembers(projectId = null) {
    loading.value = true
    error.value = null
    
    try {
      // Get current user's profile to determine default project
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        throw new Error('User not authenticated')
      }

      const userProfile = await authService.getProfile(user.id)
      if (!userProfile) {
        throw new Error('User profile not found')
      }

      // Use provided projectId or get user's default project, fallback to first available project
      let targetProjectId = projectId
      
      if (!targetProjectId) {
        // Get user's projects (where they are a collaborator)
        const { data: userProjects, error: projectError } = await supabase
          .from('project_collaborator')
          .select(`
            project_id,
            project:project_id (
              id,
              title,
              description
            )
          `)
          .eq('collaborator_id', user.id)

        if (projectError) throw projectError

        if (userProjects && userProjects.length > 0) {
          targetProjectId = userProjects[0].project_id
        } else {
          // If user is not a collaborator in any project, return empty array
          return []
        }
      }

      // Verify user is a member of this project before fetching data
      const hasAccess = await isProjectMember(targetProjectId)
      if (!hasAccess) {
        console.warn(`User ${user.id} does not have access to project ${targetProjectId}`)
        throw new Error('Access denied: You are not a member of this project')
      }

      // Get project info to include owner in the team list
      const { data: projectInfo, error: projectInfoError } = await supabase
        .from('project')
        .select(`
          id,
          owner,
          owner_profile:owner (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          )
        `)
        .eq('id', targetProjectId)
        .single()

      if (projectInfoError) {
        console.error('Error fetching project owner information:', projectInfoError)
      }

      // Get all collaborators for the target project
      const { data: collaborators, error: collabError } = await supabase
        .from('project_collaborator')
        .select(`
          collaborator_id,
          profiles:collaborator_id (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          )
        `)
        .eq('project_id', targetProjectId)

      let teamMembers = []
      let collaboratorFetchFailed = false
      
      if (!collabError && collaborators) {
        // Transform the collaborator data
        teamMembers = collaborators.map(collab => ({
          id: collab.profiles.id,
          fullname: collab.profiles.fullname,
          email: collab.profiles.email,
          name: collab.profiles.fullname, // alias for consistency
          role: collab.profiles.role?.name || 'Unknown',
          department: collab.profiles.department?.name || 'Unknown'
        }))
      } else {
        collaboratorFetchFailed = Boolean(collabError)
        if (collabError) {
          console.warn('Supabase collaborator query failed, will attempt API fallback:', collabError)
        }
      }

      const isProjectOwner = projectInfo?.owner === user.id

      // Ensure the project owner is part of the team
      if (projectInfo?.owner_profile) {
        const ownerProfile = {
          id: projectInfo.owner_profile.id,
          fullname: projectInfo.owner_profile.fullname,
          email: projectInfo.owner_profile.email,
          name: projectInfo.owner_profile.fullname,
          role: projectInfo.owner_profile.role?.name || 'Unknown',
          department: projectInfo.owner_profile.department?.name || 'Unknown'
        }

        const exists = teamMembers.some(member => member.id === ownerProfile.id)
        if (!exists) {
          teamMembers.push(ownerProfile)
        }
      }

      // Fallback: fetch collaborators via API when Supabase RLS hides them
      if (targetProjectId && (collaboratorFetchFailed || teamMembers.length === 0 || (isProjectOwner && teamMembers.every(member => member.id === user.id)))) {
        try {
          const response = await apiService.getProjectCollaborators(targetProjectId)
          const collaboratorPayload = response?.data || response
          const backendCollaborators = collaboratorPayload?.collaborators || []
          const ROLE_NAME_MAP = { 1: 'Director', 2: 'Manager', 3: 'Employee', 4: 'Intern' }

          backendCollaborators.forEach(collab => {
            if (!collab?.id) {
              return
            }

            const exists = teamMembers.some(member => member.id === collab.id)
            if (exists) {
              return
            }

            const roleName = collab.role?.name || ROLE_NAME_MAP[collab.role_id] || 'Unknown'

            teamMembers.push({
              id: collab.id,
              fullname: collab.fullname || collab.name || 'Unknown',
              email: collab.email || null,
              name: collab.fullname || collab.name || 'Unknown',
              role: roleName,
              department: collab.department || 'Unknown'
            })
          })
        } catch (apiError) {
          console.error('API fallback for project collaborators failed:', apiError)
        }
      }

      // Also get users who have tasks in this project (including current user)
      const { data: taskUsers, error: taskUserError } = await supabase
        .from('task')
        .select(`
          owner,
          createdBy,
          owner_profile:owner (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          ),
          creator_profile:createdBy (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          )
        `)
        .eq('project_id', targetProjectId)

      if (!taskUserError && taskUsers) {
        // Collect all unique users from tasks
        const taskUserProfiles = new Map()
        
        taskUsers.forEach(task => {
          if (task.owner_profile) {
            taskUserProfiles.set(task.owner_profile.id, {
              id: task.owner_profile.id,
              fullname: task.owner_profile.fullname,
              email: task.owner_profile.email,
              name: task.owner_profile.fullname,
              role: task.owner_profile.role?.name || 'Unknown',
              department: task.owner_profile.department?.name || 'Unknown'
            })
          }
          if (task.creator_profile && task.creator_profile.id !== task.owner_profile?.id) {
            taskUserProfiles.set(task.creator_profile.id, {
              id: task.creator_profile.id,
              fullname: task.creator_profile.fullname,
              email: task.creator_profile.email,
              name: task.creator_profile.fullname,
              role: task.creator_profile.role?.name || 'Unknown',
              department: task.creator_profile.department?.name || 'Unknown'
            })
          }
        })

        // Merge with collaborators, avoiding duplicates
        const existingIds = new Set(teamMembers.map(member => member.id))
        taskUserProfiles.forEach(profile => {
          if (!existingIds.has(profile.id)) {
            teamMembers.push(profile)
          }
        })
      }

      console.log('Team members found:', teamMembers)
      return teamMembers

    } catch (err) {
      console.error('Error fetching team members:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get tasks where the user is a collaborator
  async function getTasksCollaboratedByUser(userId = null) {
    loading.value = true
    error.value = null

    try {
      let collaboratorId = userId

      if (!collaboratorId) {
        const user = await authService.getCurrentUser()
        if (!user?.id) {
          throw new Error('User not authenticated')
        }
        collaboratorId = user.id
      }

      const { data: collaboratorRows, error: collaboratorError } = await supabase
        .from('task_collaborator')
        .select('task_id')
        .eq('collaborator_id', collaboratorId)

      if (collaboratorError) throw collaboratorError

      const taskIds = (collaboratorRows || []).map(row => row.task_id)
      if (taskIds.length === 0) {
        return []
      }

      const { data: tasksData, error: tasksError } = await supabase
        .from('task')
        .select(`
          *,
          project:project_id (
            id,
            title,
            description
          ),
          owner_profile:owner (
            id,
            fullname,
            email
          ),
          creator_profile:createdBy (
            id,
            fullname,
            email
          )
        `)
        .in('id', taskIds)
        .order('deadline', { ascending: true })

      if (tasksError) throw tasksError

      let collaboratorsByTask = []

      const { data: collaboratorDetails, error: collaboratorDetailsError } = await supabase
        .from('task_collaborator')
        .select(`
          task_id,
          collaborator_id,
          profiles:collaborator_id (
            id,
            fullname,
            email,
            role:role_id (
              role_id,
              name
            ),
            department:department_id (
              dept_id,
              name
            )
          )
        `)
        .in('task_id', taskIds)

      if (collaboratorDetailsError) {
        console.warn('Error fetching collaborator details for collaborator tasks:', collaboratorDetailsError)
      } else if (collaboratorDetails) {
        collaboratorsByTask = collaboratorDetails
      }

      return (tasksData || []).map(task => {
        const collaborators = collaboratorsByTask
          .filter(tc => tc.task_id === task.id)
          .map(tc => tc.profiles || {
            id: tc.collaborator_id,
            fullname: 'Unknown',
            email: null
          })

        return {
          ...task,
          collaborators,
          ownerName: task.owner_profile?.fullname || 'Unassigned',
          creatorName: task.creator_profile?.fullname || 'Unknown'
        }
      })
    } catch (err) {
      console.error('Error fetching collaborator tasks:', err)
      const message = err?.message?.toLowerCase?.() || ''
      if (message.includes('permission denied')) {
        return []
      }
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get tasks owned by a specific user (regardless of project)
  async function getTasksOwnedByUser(userId = null) {
    loading.value = true
    error.value = null

    try {
      let ownerId = userId

      if (!ownerId) {
        const user = await authService.getCurrentUser()
        if (!user?.id) {
          throw new Error('User not authenticated')
        }
        ownerId = user.id
      }

      const { data: tasksData, error: taskError } = await supabase
        .from('task')
        .select(`
          *,
          project:project_id (
            id,
            title,
            description
          ),
          owner_profile:owner (
            id,
            fullname,
            email
          ),
          creator_profile:createdBy (
            id,
            fullname,
            email
          )
        `)
        .eq('owner', ownerId)
        .order('deadline', { ascending: true })

      if (taskError) throw taskError

      const tasks = tasksData || []
      const taskIds = tasks.map(task => task.id)
      let collaboratorsByTask = []

      if (taskIds.length > 0) {
        const { data: collabData, error: collabError } = await supabase
          .from('task_collaborator')
          .select(`
            task_id,
            collaborator_id,
            profiles:collaborator_id (
              id,
              fullname,
              email,
              role:role_id (
                role_id,
                name
              ),
              department:department_id (
                dept_id,
                name
              )
            )
          `)
          .in('task_id', taskIds)

        if (collabError) {
          console.warn('Error fetching collaborators for personal tasks:', collabError)
        } else if (collabData) {
          collaboratorsByTask = collabData
        }
      }

      return tasks.map(task => {
        const collaborators = collaboratorsByTask
          .filter(tc => tc.task_id === task.id)
          .map(tc => tc.profiles || {
            id: tc.collaborator_id,
            fullname: 'Unknown',
            email: null
          })

        return {
          ...task,
          collaborators,
          ownerName: task.owner_profile?.fullname || 'You',
          creatorName: task.creator_profile?.fullname || 'Unknown'
        }
      })
    } catch (err) {
      console.error('Error fetching personal tasks:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get tasks for the current project
  async function getProjectTasks(projectId = null) {
    loading.value = true
    error.value = null
    
    try {
      // Get current user
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        throw new Error('User not authenticated')
      }

      console.log('Current user ID:', user.id)

      // Use provided projectId or get user's default project
      let targetProjectId = projectId
      
      if (!targetProjectId) {
        // Get user's projects (where they are a collaborator or have tasks)
        const { data: userProjects, error: projectError } = await supabase
          .from('project_collaborator')
          .select('project_id')
          .eq('collaborator_id', user.id)

        console.log('User projects from collaborator table:', userProjects)

        if (projectError) {
          console.warn('Project collaborator query failed:', projectError)
          // Fallback: try to get projects where user has tasks
          const { data: taskProjects, error: taskProjectError } = await supabase
            .from('task')
            .select('project_id')
            .or(`owner.eq.${user.id},createdBy.eq.${user.id}`)
            .not('project_id', 'is', null)

          if (!taskProjectError && taskProjects && taskProjects.length > 0) {
            // Get unique project IDs
            const uniqueProjectIds = [...new Set(taskProjects.map(t => t.project_id))]
            targetProjectId = uniqueProjectIds[0]
            console.log('Fallback: Using project from user tasks:', targetProjectId)
          } else {
            console.log('No projects found for user')
            return []
          }
        } else if (userProjects && userProjects.length > 0) {
          targetProjectId = userProjects[0].project_id
        } else {
          // Final fallback: check for tasks owned by user
          const { data: userTasks, error: userTaskError } = await supabase
            .from('task')
            .select('project_id')
            .or(`owner.eq.${user.id},createdBy.eq.${user.id}`)
            .not('project_id', 'is', null)
            .limit(1)

          if (!userTaskError && userTasks && userTasks.length > 0) {
            targetProjectId = userTasks[0].project_id
            console.log('Using project ID from user tasks:', targetProjectId)
          } else {
            console.log('No projects found for user')
            return []
          }
        }
      }

      console.log('Target project ID:', targetProjectId)

      // Verify user is a member of this project before fetching tasks
      const hasAccess = await isProjectMember(targetProjectId)
      if (!hasAccess) {
        console.warn(`User ${user.id} does not have access to project ${targetProjectId}`)
        throw new Error('Access denied: You are not a member of this project')
      }

      // Determine project owner so we can tailor fallbacks
      let projectOwnerId = null
      try {
        const { data: projectRecord, error: projectOwnerError } = await supabase
          .from('project')
          .select('owner')
          .eq('id', targetProjectId)
          .single()

        if (!projectOwnerError) {
          projectOwnerId = projectRecord?.owner || null
        } else {
          console.warn('Unable to fetch project owner before loading tasks:', projectOwnerError)
        }
      } catch (ownerLookupError) {
        console.warn('Unexpected error fetching project owner before loading tasks:', ownerLookupError)
      }

      const isProjectOwner = projectOwnerId === user.id

      // Get tasks for the project, including owner and creator info
      const { data: supabaseTasks, error: taskError } = await supabase
        .from('task')
        .select(`
          *,
          owner_profile:owner (
            id,
            fullname,
            email
          ),
          creator_profile:createdBy (
            id,
            fullname,
            email
          ),
          project:project_id (
            id,
            title,
            description
          ),
          parent_task:parent_task_id (
            id,
            title
          )
        `)
        .eq('project_id', targetProjectId)
        .order('created_at', { ascending: false })

      let tasks = supabaseTasks || []

      if (taskError) {
        console.warn('Supabase task query failed, attempting API fallback:', taskError)
      }

      if (taskError || (tasks.length === 0 && isProjectOwner)) {
        try {
          const response = await apiService.getProjectTasksByProject({ projectId: targetProjectId })
          const fallbackTasks = response?.data?.task || response?.data?.tasks || []

          if (Array.isArray(fallbackTasks) && fallbackTasks.length > 0) {
            console.log('Using backend API fallback for project tasks')
            tasks = fallbackTasks
          } else if (taskError) {
            throw taskError
          }
        } catch (fallbackError) {
          console.error('API fallback for project tasks failed:', fallbackError)
          if (taskError) {
            throw taskError
          }
        }
      }

      // Also get task collaborators to identify all people involved in tasks
      const taskIds = tasks.map(task => task.id)
      let taskCollaborators = []
      
      if (taskIds.length > 0) {
        const { data: collabData, error: collabError } = await supabase
          .from('task_collaborator')
          .select(`
            task_id,
            collaborator_id,
            profiles:collaborator_id (
              id,
              fullname,
              email,
              role:role_id (
                role_id,
                name
              ),
              department:department_id (
                dept_id,
                name
              )
            )
          `)
          .in('task_id', taskIds)

        if (!collabError && collabData) {
          taskCollaborators = collabData
        }
      }

      // Enhance tasks with collaborator information
      const enhancedTasks = tasks.map(task => {
        const collaborators = taskCollaborators
          .filter(tc => tc.task_id === task.id)
          .map(tc => tc.profiles)

        return {
          ...task,
          collaborators,
          ownerName: task.owner_profile?.fullname || 'Unassigned',
          creatorName: task.creator_profile?.fullname || 'Unknown'
        }
      })

      return enhancedTasks

    } catch (err) {
      console.error('Error fetching tasks:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get tasks assigned to specific team members
  async function getTasksByAssignees(assigneeIds, projectId = null) {
    loading.value = true
    error.value = null
    
    try {
      const allTasks = await getProjectTasks(projectId)
      
      // Filter tasks by assignees (owner or collaborators)
      const filteredTasks = allTasks.filter(task => {
        // Check if task owner is in assignee list
        if (task.owner && assigneeIds.includes(task.owner)) {
          return true
        }
        
        // Check if any collaborator is in assignee list
        return task.collaborators.some(collab => assigneeIds.includes(collab.id))
      })

      return filteredTasks

    } catch (err) {
      console.error('Error fetching tasks by assignees:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get tasks due within a specific date range
  async function getTasksDueInRange(startDate, endDate, projectId = null) {
    loading.value = true
    error.value = null
    
    try {
      const allTasks = await getProjectTasks(projectId)
      
      const start = new Date(startDate)
      const end = new Date(endDate)
      
      const tasksInRange = allTasks.filter(task => {
        if (!task.deadline) return false
        
        const taskDeadline = new Date(task.deadline)
        return taskDeadline >= start && taskDeadline <= end
      })

      return tasksInRange

    } catch (err) {
      console.error('Error fetching tasks in date range:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Get project information
  async function getProjectInfo(projectId = null) {
    loading.value = true
    error.value = null
    
    try {
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        throw new Error('User not authenticated')
      }

      let targetProjectId = projectId
      
      if (!targetProjectId) {
        // Get user's first project
        const { data: userProjects, error: projectError } = await supabase
          .from('project_collaborator')
          .select('project_id')
          .eq('collaborator_id', user.id)
          .limit(1)

        if (projectError) throw projectError
        
        if (userProjects && userProjects.length > 0) {
          targetProjectId = userProjects[0].project_id
        } else {
          return null
        }
      }

      const { data: project, error: projectError } = await supabase
        .from('project')
        .select('*')
        .eq('id', targetProjectId)
        .single()

      if (projectError) throw projectError

      return project

    } catch (err) {
      console.error('Error fetching project info:', err)
      error.value = err.message
      return null
    } finally {
      loading.value = false
    }
  }

  // Get user's available projects
  async function getUserProjects() {
    loading.value = true
    error.value = null
    
    try {
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        throw new Error('User not authenticated')
      }

      const { data: userProjects, error: projectError } = await supabase
        .from('project_collaborator')
        .select(`
          project_id,
          project:project_id (
            id,
            title,
            description
          )
        `)
        .eq('collaborator_id', user.id)

      if (projectError) throw projectError

      return userProjects.map(up => up.project)

    } catch (err) {
      console.error('Error fetching user projects:', err)
      error.value = err.message
      return []
    } finally {
      loading.value = false
    }
  }

  // Update task status (useful for calendar interactions)
  async function updateTaskStatus(taskId, newStatus) {
    loading.value = true
    error.value = null
    
    try {
      const { data, error: updateError } = await supabase
        .from('task')
        .update({ 
          status: newStatus,
          last_updated: new Date().toISOString()
        })
        .eq('id', taskId)
        .select()

      if (updateError) throw updateError

      return data[0]

    } catch (err) {
      console.error('Error updating task status:', err)
      error.value = err.message
      return null
    } finally {
      loading.value = false
    }
  }

  // Check if current user is a member of the specified project
  async function isProjectMember(projectId) {
    try {
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        return false
      }

      const { data, error } = await supabase
        .from('project_collaborator')
        .select('project_id')
        .eq('project_id', projectId)
        .eq('collaborator_id', user.id)
        .limit(1)

      if (error) {
        console.error('Error checking project membership:', error)
        return false
      }

      if (data && data.length > 0) {
        return true
      }

      // Fall back to checking if the user is the project owner
      const { data: projectInfo, error: projectError } = await supabase
        .from('project')
        .select('owner')
        .eq('id', projectId)
        .single()

      if (projectError) {
        console.error('Error fetching project owner:', projectError)
        return false
      }

      return projectInfo?.owner === user.id
    } catch (err) {
      console.error('Error verifying project access:', err)
      return false
    }
  }

  // Create a new task (useful for calendar date clicks)
  async function createTask(taskData) {
    loading.value = true
    error.value = null
    
    try {
      const user = await authService.getCurrentUser()
      if (!user?.id) {
        throw new Error('User not authenticated')
      }

      const { data, error: createError } = await supabase
        .from('task')
        .insert({
          ...taskData,
          createdBy: user.id,
          created_at: new Date().toISOString(),
          last_updated: new Date().toISOString()
        })
        .select()

      if (createError) throw createError

      return data[0]

    } catch (err) {
      console.error('Error creating task:', err)
      error.value = err.message
      return null
    } finally {
      loading.value = false
    }
  }

  return {
    loading,
    error,
    getProjectTeamMembers,
    getProjectTasks,
    getTasksOwnedByUser,
    getTasksCollaboratedByUser,
    getTasksByAssignees,
    getTasksDueInRange,
    getProjectInfo,
    getUserProjects,
    updateTaskStatus,
    createTask,
    isProjectMember
  }
}

