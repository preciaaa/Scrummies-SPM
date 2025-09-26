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
      .from('tasks')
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