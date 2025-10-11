const ProjectService = require('../services/ProjectService');

class ProjectController {
  constructor({ projectService = new ProjectService() } = {}) {
    this.projectService = projectService;

    this.listProjects = this.listProjects.bind(this);
    this.listUserProjects = this.listUserProjects.bind(this);
    this.checkName = this.checkName.bind(this);
    this.getProject = this.getProject.bind(this);
    this.createProject = this.createProject.bind(this);
    this.updateProject = this.updateProject.bind(this);
    this.deleteProject = this.deleteProject.bind(this);
    this.getCollaborators = this.getCollaborators.bind(this);
    this.getCollaboratorProjects = this.getCollaboratorProjects.bind(this);
    this.addCollaborator = this.addCollaborator.bind(this);
    this.inviteCollaborator = this.inviteCollaborator.bind(this);
    this.removeCollaborator = this.removeCollaborator.bind(this);
  }

  async listProjects(_req, res) {
    try {
      const projects = await this.projectService.getAll();
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async listUserProjects(req, res) {
    try {
      const projects = await this.projectService.getUserProjects(req.params.userId);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async checkName(req, res) {
    try {
      // Support both 'name' and 'title' query parameters
      const projectName = req.query.name || req.query.title;
      
      if (!projectName) {
        return res.status(400).json({ error: 'Project name is required' });
      }
      
      const exists = await this.projectService.checkNameExists(projectName);
      res.json({ exists, message: exists ? 'A project with this name already exists' : 'Name is available' });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getProject(req, res) {
    try {
      const project = await this.projectService.getById(req.params.id);
      res.json({ project });
    } catch (error) {
      this.handleError(res, error, 404);
    }
  }

  async createProject(req, res) {
    try {
      // Validate required fields (support both 'name' and 'title' for compatibility)
      const projectName = req.body.name || req.body.title;
      const projectDescription = req.body.description;

      // Check if name/title is provided and not empty
      if (!projectName || (typeof projectName === 'string' && projectName.trim() === '')) {
        return res.status(400).json({ error: 'Project name is required' });
      }

      // Check if description is provided and not empty
      if (projectDescription === undefined || projectDescription === null || 
          (typeof projectDescription === 'string' && projectDescription.trim() === '')) {
        return res.status(400).json({ error: 'Project description is required' });
      }

      // Get userId from req.user (set by auth middleware) or token
      const userId = req.user?.id;
      const token = req.headers.authorization || req.headers.Authorization;

      // Prepare project data (normalize to service expected format)
      const projectData = {
        title: projectName,
        description: projectDescription,
        owner: userId,
        collaborators: req.body.collaborators
      };

      const project = await this.projectService.create(projectData, token);
      
      // Return in format expected by tests (with 'name' field)
      const response = {
        ...project,
        name: project.title || project.name,
        owner_id: project.owner
      };
      
      res.status(201).json(response);
    } catch (error) {
      // Handle specific error cases with appropriate status codes
      if (error.message && error.message.includes('already exists')) {
        return res.status(409).json({ error: error.message });
      }
      this.handleError(res, error, 400);
    }
  }

  async updateProject(req, res) {
    try {
      const project = await this.projectService.update(req.params.id, req.body);
      res.json({ project });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async deleteProject(req, res) {
    try {
      const result = await this.projectService.delete(req.params.id);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getCollaborators(req, res) {
    try {
      const collaborators = await this.projectService.getCollaborators(req.params.id);
      
      // Return wrapped in object for frontend compatibility
      res.json({ collaborators: collaborators || [] });
    } catch (error) {
      // Return 404 if project not found
      if (error.message && (error.message.includes('not found') || error.message.includes('No project'))) {
        return res.status(404).json({ error: error.message });
      }
      this.handleError(res, error);
    }
  }
  async listAllUserProjects(req, res) {
    try {
      const projects = await this.projectService.getAllUserProjects(req.params.userId);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }
  async getCollaboratorProjects(req, res) {
    try {
      const projects = await this.projectService.getCollaboratorProjects(req.params.userId);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async addCollaborator(req, res) {
    try {
      const projectCollaborator = await this.projectService.addCollaborator(req.body);
      res.status(201).json({ project_collaborator: projectCollaborator });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async inviteCollaborator(req, res) {
    try {
      const projectId = req.params.projectId;
      // Support both 'userId' (from tests) and 'collaborator_id' (from frontend)
      const userId = req.body.userId || req.body.collaborator_id;
      const currentUserId = req.user?.id;
      
      if (!userId) {
        return res.status(400).json({ error: 'userId is required' });
      }
      
      const invitation = await this.projectService.inviteCollaborator(
        projectId,
        userId,
        currentUserId
      );
      
      res.status(200).json({ 
        message: 'Collaborator invited successfully',
        invitation 
      });
    } catch (error) {
      // Handle duplicate invitation
      if (error.message && error.message.includes('already a collaborator')) {
        return res.status(409).json({ error: error.message });
      }
      // Handle not found errors
      if (error.message && (error.message.includes('not found') || error.message.includes('User not found'))) {
        return res.status(404).json({ error: error.message });
      }
      // Handle permission errors
      if (error.message && error.message.includes('Only')) {
        return res.status(403).json({ error: error.message });
      }
      this.handleError(res, error, 409);
    }
  }

  async removeCollaborator(req, res) {
    try {
      const currentUserId = req.user?.id;
      
      const result = await this.projectService.removeCollaborator(
        req.params.projectId, 
        req.params.userId,
        currentUserId
      );
      res.json(result);
    } catch (error) {
      // Handle specific authorization errors
      if (error.message && error.message.includes('Only the project owner')) {
        return res.status(403).json({ error: error.message });
      }
      // Handle not found errors
      if (error.message && (error.message.includes('not found') || error.message.includes('No project'))) {
        return res.status(404).json({ error: error.message });
      }
      this.handleError(res, error, 403);
    }
  }

  handleError(res, error, defaultStatus = 500) {
    const status = error?.statusCode || error?.status || defaultStatus;
    res.status(status).json({ error: error?.message || 'Unexpected error occurred' });
  }
}

module.exports = ProjectController;
