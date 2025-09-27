const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();

// GET /api/projects - get all projects
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*');
    if (error) throw error;
    res.json({ projects: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/user/:userId - get projects where user is owner
router.get('/user/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
      .or(`owner.eq.${userId},teamMembers.cs.{${userId}}`);
    if (error) throw error;
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// GET /api/projects/:id - get single project
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    res.json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects - create a new project
router.post('/', async (req, res) => {
  const { title, description, status } = req.body;
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .insert([{ title, description, status }])
      .select()
      .single();
    if (error) throw error;
    res.json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/projects/:id - update a project
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, status } = req.body;
  try {
    const { data, error } = await supabaseClient
      .from('projects')
      .update({ title, description, status })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    res.json({ project: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/projects/:id - delete a project
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { error } = await supabaseClient
      .from('projects')
      .delete()
      .eq('id', id);
    if (error) throw error;
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
