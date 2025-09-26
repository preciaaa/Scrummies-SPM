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

router.get('/user/:userId', async (req, res) => {
  const { userId } = req.params
  try {
    const { data, error } = await supabaseClient
      .from('project_collaborator')
      .select('project_id')
      .eq('collaborator_id', userId)

    if (error) throw error
    res.json({ projects: data })
  } catch (err) {
    console.error('Error fetching user projects:', err)
    res.status(500).json({ error: err.message })
  }
})

router.get('/:projectId/collaborators', async (req, res) => {
  const { projectId } = req.params
  try {
    const { data, error } = await supabaseClient
      .from('project_collaborator')
      .select(`
        collaborator_id,
        profiles:collaborator_id (
          id,
          fullname
        )
      `)
      .eq('project_id', projectId)

    if (error) throw error

    // Flatten the nested data for frontend
    const collaborators = data.map(c => ({
      id: c.collaborator_id,
      fullname: c.profiles.fullname
    }))

    res.json({ collaborators })
  } catch (err) {
    console.error('Error fetching collaborators:', err)
    res.status(500).json({ error: err.message })
  }
})

module.exports = router;
