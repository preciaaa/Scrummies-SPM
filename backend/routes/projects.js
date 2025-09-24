// backend/routes/profiles.js
const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();
const auth = require('../lib/auth');

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
    if (error) throw error
    res.json({ projects: data })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/projects?userId=<id>
router.get('/', async (req, res) => {
  const { userId } = req.query
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
      .or(`owner.eq.${userId},teamMembers.cs.{${userId}}`) // cs = contains array
    if (error) throw error
    res.json({ projects: data })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

module.exports = router;
