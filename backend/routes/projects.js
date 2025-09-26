const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();
const auth = require('../lib/auth');

// GET /api/tasks?userId=<id>
router.get('/', async (req, res) => {
  const { userId } = req.query;
  try {
    const { data, error } = await supabaseClient
      .from('tasks')
      .select('*')
      .eq('owner_id', userId);
    if (error) throw error;
    res.json({ tasks: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  const taskId = req.params.id;
  try {
    const { data, error } = await supabaseClient
      .from('tasks')
      .select('*')
      .eq('id', taskId)
      .single();
    if (error) throw error;
    res.json({ task: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/tasks
router.post('/', async (req, res) => {
  const { title, description, priority, dueDate, owner_id, assignedTo, createdBy, userName } = req.body;
  try {
    const auditEntry = {
      id: Date.now(),
      userName: userName || 'unknown',
      description: `created task "${title}"`,
      timestamp: new Date().toISOString()
    };
    const { data, error } = await supabaseClient
      .from('tasks')
      .insert([{
        title,
        description,
        priority,
        dueDate,
        owner_id,
        assignedTo,
        createdBy,
        completed: false,
        status: 'active',
        audit_log: [auditEntry],
        created_at: new Date().toISOString()
      }])
      .select();
    if (error) throw error;
    res.json({ task: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/tasks/:id
router.patch('/:id', async (req, res) => {
  const taskId = req.params.id;
  const { newStatus, userName, description } = req.body;
  try {
    const { data: task, error: getError } = await supabaseClient
      .from('tasks')
      .select('audit_log, status')
      .eq('id', taskId)
      .single();
    if (getError) throw getError;
    const auditEntry = {
      id: Date.now(),
      userName,
      description: description || `changed status from "${task.status}" to "${newStatus}"`,
      timestamp: new Date().toISOString()
    };
    const newAuditLog = (task.audit_log || []).concat(auditEntry);
    const { data, error } = await supabaseClient
      .from('tasks')
      .update({ status: newStatus, completed: (newStatus === 'completed'), audit_log: newAuditLog })
      .eq('id', taskId)
      .select();
    if (error) throw error;
    res.json({ task: data[0], auditEntry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  const taskId = req.params.id;
  const { userName } = req.body;

  try {
    const { data: task, error: getError } = await supabaseClient
      .from('tasks')
      .select('audit_log, title')
      .eq('id', taskId)
      .single();
    if (getError) throw getError;

    const auditEntry = {
      id: Date.now(),
      userName,
      description: `deleted task "${task.title}"`,
      timestamp: new Date().toISOString()
    };


    const { error } = await supabaseClient
      .from('tasks')
      .delete()
      .eq('id', taskId);
    if (error) throw error;

    res.json({ message: 'Task deleted', auditEntry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

//  POST /api/tasks/:id/view -- log viewing the task details
router.post('/:id/view', async (req, res) => {
  const taskId = req.params.id;
  const { userName } = req.body;
  try {
    const { data: task, error: getError } = await supabaseClient
      .from('tasks')
      .select('audit_log')
      .eq('id', taskId)
      .single();
    if (getError) throw getError;
    const auditEntry = {
      id: Date.now(),
      userName,
      description: 'viewed task details',
      timestamp: new Date().toISOString()
    };
    const newAuditLog = (task.audit_log || []).concat(auditEntry);
    const { error } = await supabaseClient
      .from('tasks')
      .update({ audit_log: newAuditLog })
      .eq('id', taskId);
    if (error) throw error;
    res.json({ message: 'Task view recorded', auditEntry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
