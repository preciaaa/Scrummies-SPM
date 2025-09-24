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

module.exports = router;