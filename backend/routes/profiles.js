// backend/routes/profiles.js
const express = require('express');
const { supabaseClient } = require('../lib/supabaseClient');
const router = express.Router();
const auth = require('../lib/auth');

// make auth route for auth function
router.post('/auth', async (req, res) => {
    try {
        const { email, password } = req.body;
        auth.signInEmployee({ email, password }).then(({ user, profile }) => {
            res.json({ user, profile });
        }).catch(err => {
            res.status(400).json({ error: err.message });
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET /api/profiles
router.get('/', async (req, res) => {
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*');
        
        if (error) throw error;
        
        res.json({ profiles: data });
    } catch (err) {
        console.error('Error fetching profiles:', err);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/profiles/:id
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('id', id)
            .single();
        
        if (error) throw error;
        
        res.json({ profile: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST /api/profiles
router.post('/', async (req, res) => {
    try {
        const { data, error } = await supabaseClient
            .from('profiles')
            .insert(req.body)
            .select()
            .single();
        
        if (error) throw error;
        
        res.status(201).json({ profile: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// PUT /api/profiles/:id
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabaseClient
            .from('profiles')
            .update(req.body)
            .eq('id', id)
            .select()
            .single();
        
        if (error) throw error;
        
        res.json({ profile: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/profiles/:id
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { error } = await supabaseClient
            .from('profiles')
            .delete()
            .eq('id', id);
        
        if (error) throw error;
        
        res.json({ message: 'profile deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
