const express = require('express');
const ProjectController = require('../controllers/ProjectController');

const router = express.Router();
const controller = new ProjectController();

router.get('/', controller.listProjects);
router.get('/check-name', controller.checkName);
router.get('/user/:userId', controller.listUserProjects);
router.get('/collaborator/:userId', controller.getCollaboratorProjects);
router.post('/project_collaborators', controller.addCollaborator);
router.get('/:id/collaborators', controller.getCollaborators);
router.get('/:id', controller.getProject);
router.post('/', controller.createProject);
router.patch('/:id', controller.updateProject);
router.delete('/:id', controller.deleteProject);

// GET /api/projects - get all projects
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabaseClient
      .from('project')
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
      .from('project')
      .select('*');
        
    if (error) throw error;
    
    // Filter projects for this user
    const userProjects = data.filter(project => 
      project.owner === userId ||
      (project.teamMembers && project.teamMembers.includes(userId))
    );
    
    res.json({ projects: userProjects });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/check-name - check if project name exists
router.get('/check-name', async (req, res) => {
  const { title } = req.query;
  
  if (!title) {
    return res.status(400).json({ error: 'Project name is required' });
  }

  try {
    const { data, error } = await supabaseClient
      .from('project')
      .select('id')
      .ilike('title', title.trim()) // Case-insensitive comparison
      .limit(1);

    if (error) throw error;

    res.json({ exists: data && data.length > 0 });
  } catch (err) {
    console.error('Error checking project name:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects - create a new project
router.post('/', async (req, res) => {
  const { title, description } = req.body;
  
  // Validate required fields
  if (!title || typeof title !== 'string') {
    return res.status(400).json({ 
      error: 'Project title is required and must be a string' 
    });
  }

  if (!description || typeof description !== 'string') {
    return res.status(400).json({ 
      error: 'Project description is required and must be a string' 
    });
  }
  
  try {
    // Check for duplicates
    const { data: existingProjects } = await supabaseClient
      .from('project')
      .select('id')
      .ilike('title', title.trim())
      .limit(1);

    if (existingProjects && existingProjects.length > 0) {
      return res.status(409).json({ 
        error: 'A project with this name already exists' 
      });
    }

    // Insert the new project
    const { data, error } = await supabaseClient
      .from('project')
      .insert([{ 
        title: title.trim(), 
        description: description.trim()
      }])
      .select()
      .single();

    if (error) throw error;
    
    res.status(201).json({ project: data });
  } catch (err) {
    console.error('Error creating project:', err);
    
    if (err.code === '23505') {
      return res.status(409).json({ 
        error: 'A project with this name already exists' 
      });
    }
    
    res.status(500).json({ error: err.message });
  }
});



// GET /api/projects/:id - get single project
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const { data, error } = await supabaseClient
      .from('project')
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
// router.post('/', async (req, res) => {
//   const { title, description } = req.body;
//   try {
//     const { data, error } = await supabaseClient
//       .from('project')
//       .insert([{ 
//         title: title, 
//         description: description
//       }])
//       .select()
//       .single();
//     if (error) throw error;
//     res.json({ project: data });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
//   }
// });

// PATCH /api/projects/:id - update a project
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, status } = req.body;
  try {
    const { data, error } = await supabaseClient
      .from('project')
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
      .from('project')
      .delete()
      .eq('id', id);
    if (error) throw error;
    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/projects/:id/collaborators - Enhanced to include role_id
router.get('/:id/collaborators', async (req, res) => {
  const { id } = req.params;
  try {
    console.log('Fetching collaborators for project:', id);
    
    // Get project collaborators with joined profile data including role_id
    const { data, error } = await supabaseClient
      .from('project_collaborator')
      .select(`
        project_id,
        collaborator_id,
        profiles!collaborator_id (
          id,
          fullname,
          role_id
        )
      `)
      .eq('project_id', id);
    
    if (error) throw error;
    
    console.log('Raw collaborator data:', data);
    
    // Transform the data to include role_id
    const collaborators = (data || []).map(item => ({
      id: item.collaborator_id,
      fullname: item.profiles?.fullname || 'Unknown',
      role_id: item.profiles?.role_id || null
    }));
    
    console.log('Formatted collaborators with roles:', collaborators);
    res.json({ collaborators });
  } catch (err) {
    console.error('Error fetching collaborators:', err);
    res.status(500).json({ error: err.message });
  }
});


// GET /api/projects/collaborator/:userId - projects where user is a collaborator
router.get('/collaborator/:userId', async (req, res) => {
  const { userId } = req.params;

  try {
    const { data, error } = await supabaseClient
      .from('project_collaborator')
      .select(`
        project_id,
        project:project_id (
          id,
          title,
          description
        )
      `)
      .eq('collaborator_id', userId);

    if (error) throw error;

    // Map to return clean project list
    const projects = data.map(p => p.project);

    res.json({ projects });
  } catch (err) {
    console.error("Error fetching collaborator projects:", err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/projects/:id/collaborators - Enhanced to include role_id
// router.get('/:id/collaborators', async (req, res) => {
//   const { title, description } = req.body;
//   try {
//     const { data, error } = await supabaseClient
//       .from('project')
//       .insert([{ 
//         title: title, 
//         description: description
//       }])
//       .select()
//       .single();
//     if (error) throw error;
//     res.json({ project: data });
//   } catch (err) {
//     res.status(500).json({ error: err.message });
  
//   }
// });



router.post('/project_collaborators', async (req, res) => {
  const { project_id, collaborator_id } = req.body;

  try {
    const { data, error } = await supabaseClient
      .from('project_collaborator')
      .insert([{ project_id, collaborator_id }])
      .select()
      .single();

    if (error) throw error;
    res.json({ project_collaborator: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/profiles/:id - get single profile
// router.get('/:id', async (req, res) => {
//   const { id } = req.params;
//   try {
//     const { data, error } = await supabaseClient
//       .from('profiles')
//       .select('*')
//       .eq('id', id)
//       .single();
    
//     if (error) throw error;
//     res.json({ profile: data });
//   } catch (err) {
//     console.error('Error fetching profile:', err);
//     res.status(500).json({ error: err.message });
//   }
// });


module.exports = router;
