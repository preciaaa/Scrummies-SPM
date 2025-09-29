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

// POST /api/profiles/signup
router.post('/signup', async (req, res) => {
  try {
    let { email, password, fullname, role_id, department_id } = req.body;
    console.log("📥 Signup attempt:", { email, fullname, role_id, department_id });

    // Ensure numbers
    role_id = Number(role_id);
    department_id = Number(department_id);

    if (!role_id || !department_id) {
      return res.status(400).json({ error: "Role and Department are required" });
    }

    // 1. Create user in Supabase Auth
    const { data, error: authError } = await supabaseClient.auth.signUp({
      email,
      password,
    });

    if (authError) {
      console.error("❌ Auth signup error:", authError);
      return res.status(authError.status || 400).json({ error: authError.message });
    }

    const user = data.user;
    if (!user) {
      return res.status(400).json({ error: "Signup failed: no user returned from Supabase" });
    }

    // 2. Insert/Update into profiles table
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .upsert([
        {
          id: user.id,
          fullname,
          role_id,
          department_id,
        },
      ])
      .select()
      .single();

    if (profileError) {
      console.error("❌ Profile insert error:", profileError);
      return res.status(400).json({ error: profileError.message });
    }

    console.log("✅ Signup success:", { user, profile });
    res.status(201).json({ user, profile });

  } catch (err) {
    console.error("🔥 Unexpected signup error:", err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/profiles/roles
router.get('/roles', async (req, res) => {
    try {
        const roles = [
      { role_id: 1, name: 'Director' },
      { role_id: 2, name: 'Manager' },
      { role_id: 3, name: 'Employee' },
      { role_id: 4, name: 'Intern' }
    ];
    res.json(roles);
    } catch (error) {
    res.status(500).json({ error: 'Failed to fetch roles' });
  }
});

router.get('/departments', (req, res) => {
  try {
    const departments = [
      { dept_id: 1, name: 'Sales' },
      { dept_id: 2, name: 'Consultancy' },
      { dept_id: 3, name: 'HR and Admin' },
      { dept_id: 4, name: 'Finance' },
      { dept_id: 5, name: 'IT' },
      { dept_id: 6, name: 'Engineering Operation' },
      { dept_id: 7, name: 'System Solutioning' }
    ];
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch departments' });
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

// GET /api/profiles/:id - Get profile by ID with all fields
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('id, fullname, role_id, department_id')
            .eq('id', id)
            .single();
        
        if (error) throw error;
        
        res.json({ profile: data });
    } catch (err) {
        console.error('Error fetching profile:', err);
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

// GET /api/profiles/auth/currentUser - Enhanced to return complete profile
router.get('/auth/currentUser', async (req, res) => {
  try {
    const { user, error } = await supabaseClient.auth.getUser(req.headers.authorization || '')
    if (error || !user) return res.status(401).json({ error: 'Unauthorized' })

    // Fetch complete profile with all fields including role_id
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', user.id)
      .single()

    if (profileError) {
      console.error('Profile fetch error:', profileError)
      throw profileError
    }

    console.log('Current user profile:', profile)
    res.json({ user, profile })
  } catch (err) {
    console.error('Error fetching current user:', err)
    res.status(500).json({ error: 'Failed to fetch current user' })
  }
})


module.exports = router;