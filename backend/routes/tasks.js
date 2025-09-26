// backend/routes/profiles.js
const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();

// GET /api/tasks?userId=<id>
router.get('/', async (req, res) => {
  const { userId } = req.query
  try {
    const { data, error } = await supabaseClient
      .from('tasks')
      .select('*')
      .eq('owner_id', userId)

    if (error) throw error
    res.json({ tasks: data })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// POST /api/tasks - Create a new task with debugging
router.post('/', async (req, res) => {
  console.log('=== POST /api/tasks ===');
  console.log('Request body:', req.body);
  
  const { title, description, status, priority, deadline, owner_id, assignee_id } = req.body;
  
  try {
    // Validate required fields
    if (!title || !owner_id) {
      console.log('Validation failed: missing title or owner_id');
      return res.status(400).json({ 
        error: 'Title and owner_id are required fields' 
      });
    }

    // Create task object with defaults
    const taskData = {
    title: title.trim(),
    description: description ? description.trim() : null,
    status: status || 'pending',
    priority: priority || 'medium',
    deadline: deadline || null,
    owner_id,
    assignee_id: assignee_id || owner_id,
    created_at: new Date().toISOString()
  };

    console.log('Task data to insert:', taskData);

    // Convert deadline to proper format if provided
    if (taskData.deadline) {
      try {
        taskData.deadline = new Date(taskData.deadline).toISOString();
        console.log('Converted deadline:', taskData.deadline);
      } catch (dateError) {
        console.log('Date conversion error:', dateError);
        return res.status(400).json({ error: 'Invalid deadline format' });
      }
    }

    console.log('Inserting task into Supabase...');
    const { data, error } = await supabaseClient
      .from('task')
      .insert([taskData])
      .select()
      .single();

    console.log('Supabase insert completed');
    console.log('Insert error:', error);
    console.log('Insert data:', data);

    if (error) {
      console.error('Supabase insert error:', error);
      throw error;
    }

    console.log('Task created successfully:', data);
    res.status(201).json({ 
      message: 'Task created successfully',
      task: data 
    });
    
  } catch (err) {
    console.error('=== ERROR in POST /api/tasks ===');
    console.error('Error:', err);
    res.status(500).json({ 
      error: err.message || 'Failed to create task',
      details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

// PUT /api/tasks/:id - Update a task
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;
  
  console.log('=== PUT /api/tasks/:id ===');
  console.log('Task ID:', id);
  console.log('Update data:', updateData);
  
  try {
    const { data, error } = await supabaseClient
      .from('task')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json({ 
      message: 'Task updated successfully',
      task: data 
    });
    
  } catch (err) {
    console.error('Error updating task:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/assign', async (req, res) => {
  const { taskId, newOwnerId, projectId, managerId } = req.body

  try {
    // Get project members
    const { data: members, error: membersError } = await supabaseClient
      .from('project_members')
      .select('user_id, profiles(role_id, manager_id)')
      .eq('project_id', projectId)

    if (membersError) throw membersError

    // Find manager and subordinates
    const manager = members.find(m => m.user_id === managerId)
    const subordinates = members.filter(m => m.profiles.manager_id === managerId)

    // Only allow manager or above to assign, and only to subordinates
    if (!manager || !['Manager', 'Admin'].includes(manager.profiles.role_id)) {
      return res.status(403).json({ error: 'Only managers or above can assign tasks.' })
    }
    if (!subordinates.some(s => s.user_id === newOwnerId)) {
      return res.status(403).json({ error: 'Can only assign to your subordinates.' })
    }

    // Transfer ownership
    const { data, error } = await supabaseClient
      .from('task')
      .update({ owner_id: newOwnerId })
      .eq('id', taskId)
      .eq('project_id', projectId)
      .select()

    if (error) throw error
    res.json({ task: data[0] })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router;