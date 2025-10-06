const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();

// GET /api/tasks/userTasksIncludingCollaborator?userId=<uuid> - get task which user is an pwner and collaborator of
router.get('/userTasksIncludingCollaborator', async (req, res) => {
  const userId = req.query.userId;
  if (!userId) return res.status(400).json({ error: 'userId query parameter is required' });

  try {
    // 1. Fetch task IDs where user is a collaborator
    const { data: collaboratorTasks, error: collabError } = await supabaseClient
      .from('task_collaborator')
      .select('task_id')
      .eq('collaborator_id', userId);

    if (collabError) throw collabError;

    const collaboratorTaskIds = collaboratorTasks.map(t => t.task_id);

    // 2. Fetch tasks where user is either owner OR collaborator
    const { data, error } = await supabaseClient
      .from('task')
      .select(`
        *,
        project:project_id (id, title),
        owner_profile:owner (id, fullname),
        collaborators:task_collaborator (
          profiles:collaborator_id (id, fullname)
        )
      `)
      .or(`owner.eq.${userId},id.in.(${collaboratorTaskIds.join(',')})`);

    if (error) throw error;

    res.json({
      tasks: data.map(task => ({
        ...task,
        project: task.project,
        assignTo: task.owner_profile,
        collaborators: task.collaborators?.map(c => c.profiles) || [],
      })),
    });
  } catch (err) {
    console.error('Error fetching tasks including collaborator:', err);
    res.status(500).json({ error: err.message });
  }
});
// GET /api/tasks/userTask?owner=<uuid>
router.get('/userTask', async (req, res) => {
  const owner = req.query.owner || req.query.userId;
  if (!owner) {
    return res.status(400).json({ error: 'owner or userId query parameter is required' });
  }

  try {
    const { data, error } = await supabaseClient
      .from('task')
      .select('*')
      .eq('owner', owner); 

    if (error) throw error;

    res.json({ task: data });
  } catch (err) {
    console.error('Error fetching user task:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tasks/userTaskByProject?owner=<uuid>&projectId=<id> - get user task for a project
router.get('/userTaskByProject', async (req, res) => {
  const { owner, projectId, createdBy } = req.query;

  try {
    let query = supabaseClient.from('task').select('*');
    if (owner) query = query.eq('owner', owner);
    if (createdBy) query = query.eq('createdBy', createdBy);
    if (projectId) query = query.eq('project_id', projectId);

    const { data, error } = await query;
    if (error) throw error;

    res.json({ task: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// GET /api/tasks/:taskId/collaborators - Get all collaborators for a specific task
router.get('/:taskId/collaborators', async (req, res) => {
  const { taskId } = req.params;
  
  try {
    const { data, error } = await supabaseClient
      .from('task_collaborator')
      .select(`
        collaborator_id,
        profiles:collaborator_id (
          id,
          fullname,
          role_id
        )
      `)
      .eq('task_id', taskId);

    if (error) throw error;

    const collaborators = data.map(item => ({
      id: item.profiles.id,
      fullname: item.profiles.fullname,
      role_id: item.profiles.role_id
    }));

    res.json({ collaborators });
  } catch (err) {
    console.error('Error fetching task collaborators:', err);
    res.status(500).json({ error: err.message });
  }
});
// GET /api/tasks/:id - get task by task id
// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabaseClient
      .from('task')
      .select(`
        *,
        project:project_id (id, title),
        owner_profile:owner (id, fullname),
        collaborators:task_collaborator (
          profiles:collaborator_id (id, fullname)
        )
      `)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;

    res.json({
      task: {
        ...data,
        project: data.project,
        assignTo: data.owner_profile,
        collaborators: data.collaborators?.map(c => c.profiles) || [],
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create task
router.post('/', async (req, res) => {
  const { 
    title, description, priority, status, deadline, createdBy, 
    project_id, owner, role_id, collaborators, 
    isRecurringTask, setInterval 
  } = req.body;

  try {
    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Task title is required" });
    }

    console.log('📝 Creating task with data:', {
      title,
      createdBy,
      project_id,
      owner,
      collaborators
    });

    // --- 🔹 Project validation ---
    if (project_id) {
      const { data: projectCollab, error: collabError } = await supabaseClient
        .from('project_collaborator')
        .select('project_id')
        .eq('project_id', project_id)
        .eq('collaborator_id', createdBy)
        .maybeSingle();

      if (collabError) {
        console.error("Error checking project collaborator:", collabError);
        return res.status(500).json({ error: "Error verifying project access" });
      }

      if (!projectCollab) {
        return res.status(403).json({ error: "You are not a collaborator of this project" });
      }
    }

    // --- 🔹 Recurrence validation ---
    let recurrenceFlag = false;
    let recurrenceInterval = null;

    if (isRecurringTask === true || isRecurringTask === "true") {
      recurrenceFlag = true;

      const intervalNum = parseFloat(setInterval);
      if (isNaN(intervalNum) || intervalNum <= 0 || intervalNum > 30) {
        return res.status(400).json({ error: "Invalid recurrence interval. Must be between 0.001 and 30 days." });
      }
      recurrenceInterval = intervalNum;
    }

    // --- 🔹 Deadline validation ---
    let deadlineValue = null;
    if (deadline) {
      const d = new Date(deadline);
      if (isNaN(d.getTime()) || d <= new Date()) {
        return res.status(400).json({ error: "Deadline must be a valid future date" });
      }
      deadlineValue = d.toISOString();
    }

    // --- 🔹 Final owner fallback ---
    const finalOwner = !owner ? createdBy : owner;

    // --- 🔹 Insert task ---
    const { data: newTask, error: insertError } = await supabaseClient
      .from('task')
      .insert([{
        title: title.trim(),
        description: description || null,
        priority: priority || '5',
        deadline: deadlineValue,
        project_id,
        createdBy,
        owner: finalOwner,
        status: status || 'ongoing',
        isRecurringTask: recurrenceFlag,
        setInterval: recurrenceInterval,
        last_recurred_at: recurrenceFlag ? new Date().toISOString() : null, // ⬅ track recurrence start
        created_at: new Date().toISOString(),
        last_updated: new Date().toISOString()
      }])
      .select()
      .single();

    if (insertError) throw insertError;

    console.log('✅ Task created with ID:', newTask.id);

    // --- 🔹 Collect all unique collaborators (invited + creator) ---
    const allCollaboratorIds = new Set();

    // Add creator first
    allCollaboratorIds.add(String(createdBy));

    // Add invited collaborators
    if (collaborators && Array.isArray(collaborators)) {
      collaborators.forEach(id => {
        if (id) allCollaboratorIds.add(String(id));
      });
    }

    console.log('👥 All unique collaborators to add:', Array.from(allCollaboratorIds));

    // --- 🔹 Insert collaborators for this task ---
    if (allCollaboratorIds.size > 0) {
      const collaboratorRecords = Array.from(allCollaboratorIds).map(collaboratorId => ({
        task_id: parseInt(newTask.id),
        collaborator_id: collaboratorId
      }));

      const { error: collabInsertError } = await supabaseClient
        .from('task_collaborator')
        .insert(collaboratorRecords);

      if (collabInsertError) {
        console.error('❌ Error adding task collaborators:', collabInsertError);
        return res.status(500).json({
          error: "Task created but failed to add collaborators",
          details: collabInsertError.message,
          task: newTask
        });
      }
    }

    // --- 🔹 If recurring, schedule duplication ---
    if (recurrenceFlag && recurrenceInterval) {
      console.log(`⏰ Task ${newTask.id} set to recur every ${recurrenceInterval} days`);
      // You could later add a cron job to check tasks where:
      //   NOW() >= last_recurred_at + setInterval days
      // and clone them (with collaborators)
    }

    res.status(201).json({ task: newTask });

  } catch (err) {
    console.error("Error creating task:", err);
    res.status(500).json({ error: err.message });
  }
});
// POST /api/tasks/:taskId/collaborators - Add collaborators to a task
router.post('/:taskId/collaborators', async (req, res) => {
  const { taskId } = req.params;
  const { collaborators } = req.body;

  if (!collaborators || !Array.isArray(collaborators)) {
    return res.status(400).json({ error: 'collaborators must be an array of user IDs' });
  }

  try {
    const collaboratorRecords = collaborators.map(collaboratorId => ({
      task_id: parseInt(taskId),
      collaborator_id: String(collaboratorId)
    }));

    console.log('Adding collaborators to task:', taskId, collaboratorRecords);

    const { data, error } = await supabaseClient
      .from('task_collaborator')
      .insert(collaboratorRecords)
      .select();

    if (error) throw error;

    res.status(201).json({ 
      message: 'Collaborators added successfully',
      collaborators: data 
    });
  } catch (err) {
    console.error('Error adding task collaborators:', err);
    res.status(500).json({ error: err.message });
  }
});
// PATCH /api/tasks/:id
// Update by (status, title, priority, deadline, owner)
router.patch('/:id', async (req, res) => {
  const taskId = req.params.id;
  const updates = { ...req.body, last_updated: new Date().toISOString() };

  if (updates.status === 'completed') {
    updates.completed_datetime = new Date().toISOString();
  } else if (updates.status && updates.status !== 'completed') {
    updates.completed_datetime = null;
  }

  try {
    const { data, error } = await supabaseClient
      .from('task')
      .update(updates)
      .eq('id', taskId)
      .select()
      .single();

    if (error) throw error;
    res.json({ task: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/tasks/:id - delete task by id
router.delete('/:id', async (req, res) => {
  try {
    const { error } = await supabaseClient
      .from('task')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;
    res.json({ message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:taskId/collaborators/:collaboratorId', async (req, res) => {
  const { taskId, collaboratorId } = req.params;
  try {
    const { error } = await supabaseClient
      .from('task_collaborator')
      .delete()
      .eq('task_id', taskId)
      .eq('collaborator_id', collaboratorId);
    if (error) throw error;
    res.json({ message: 'Collaborator removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tasks/assign - assign task by id
router.post('/assign', async (req, res) => {
  const { taskId, newOwnerId, assignerId } = req.body;

  try {
    // 1. Fetch assigner and new assignee profiles
    const { data: assigner, error: assignerError } = await supabaseClient
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', assignerId)
      .single();
    if (assignerError || !assigner) return res.status(404).json({ error: 'Assigner not found.' });

    const { data: assignee, error: assigneeError } = await supabaseClient
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', newOwnerId)
      .single();
    if (assigneeError || !assignee) return res.status(404).json({ error: 'Assignee not found.' });

    // 2. Fetch assigner role name
    const { data: roleData, error: roleError } = await supabaseClient
      .from('role')
      .select('name')
      .eq('role_id', assigner.role_id)
      .single();
    if (roleError || !roleData) return res.status(500).json({ error: 'Assigner role not found.' });

    const assignerRole = roleData.name;

    // 3. Permission check
    const allowedRoles = ['Admin', 'Director', 'Manager'];
    if (!allowedRoles.includes(assignerRole)) {
      return res.status(403).json({ error: 'You do not have permission to assign task.' });
    }

    // 4. Determine allowed assignees
    let allowed = false;

    if (['Admin', 'Director'].includes(assignerRole)) {
      allowed = true; // can assign to anyone
    } else if (assignerRole === 'Manager') {
      // managers can assign only within their department
      allowed = assigner.department_id === assignee.department_id;
    }

    if (!allowed) {
      return res.status(403).json({ error: 'You cannot assign this task to this user.' });
    }

    // 5. Update task owner
    const { data: task, error: taskError } = await supabaseClient
      .from('task')
      .update({ owner: newOwnerId, last_updated: new Date().toISOString() })
      .eq('id', taskId)
      .select()
      .single();

    if (taskError || !task) return res.status(404).json({ error: 'Task not found.' });

    res.json({ task });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});


module.exports = router;
