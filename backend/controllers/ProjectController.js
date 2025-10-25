import ProjectService from '../services/ProjectService.js';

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
    this.getProjectMembers = this.getProjectMembers.bind(this);
    this.transferOwnership = this.transferOwnership.bind(this);
  }

  async listProjects(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const projects = await this.projectService.getAll(token);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async listUserProjects(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const { userId } = req.params;
      const projects = await this.projectService.getUserProjects(userId, token);

      res.json({
        success: true,
        projects,
        projectIds: projects.map(p => p.id)
      });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async checkName(req, res) {
    try {
      const exists = await this.projectService.checkNameExists(req.query.title);
      res.json({ exists });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getProject(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const project = await this.projectService.getById(req.params.id, token);
      res.json({ project });
    } catch (error) {
      this.handleError(res, error, 404);
    }
  }

  async createProject(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const project = await this.projectService.create(req.body, token);
      res.status(201).json({ project });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async updateProject(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const project = await this.projectService.update(req.params.id, req.body, token);
      res.json({ project });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async deleteProject(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const result = await this.projectService.delete(req.params.id, token);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async getCollaborators(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const collaborators = await this.projectService.getCollaborators(req.params.id, token);
      res.json({ collaborators });
    } catch (error) {
      this.handleError(res, error);
    }
  }
  async listAllUserProjects(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1]; // strip 'Bearer '
      const projects = await this.projectService.getAllUserProjects(req.params.userId, token);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error); // service will set 401 if unauthorized
    }
  }

  async getCollaboratorProjects(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const projects = await this.projectService.getCollaboratorProjects(req.params.userId, token);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async addCollaborator(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const projectCollaborator = await this.projectService.addCollaborator(req.body, token);
      res.status(201).json({ project_collaborator: projectCollaborator });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async inviteCollaborator(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const { projectId } = req.params;      
      const { collaborator_id } = req.body;   

      const invitation = await this.projectService.inviteCollaborator({
        project_id: projectId,
        collaborator_id,
        token
      });

      res.status(201).json(invitation);
    } catch (error) {
      this.handleError(res, error);
    }
  }


  async removeCollaborator(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const result = await this.projectService.removeCollaborator(
        req.params.projectId,
        req.params.userId, 
        token
      );
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 403);
    }
  }

  async getProjectMembers(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const members = await this.projectService.getProjectMembers(req.params.id, token);
      res.json({ members });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async transferOwnership(req, res) {
    try {
      const token = req.headers.authorization?.split(' ')[1];
      const { projectId } = req.params;
      const { currentOwnerId, newOwnerId } = req.body || {};
      const result = await this.projectService.transferOwnership({ projectId, currentOwnerId, newOwnerId, token });
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  handleError(res, error, defaultStatus = 500) {
    const status = error?.statusCode || error?.status || defaultStatus;
    res.status(status).json({ error: error?.message || 'Unexpected error occurred' });
  }
}

export default ProjectController;
