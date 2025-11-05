import ProjectService from '../services/ProjectService.js';
import ActivityService from '../services/ActivityService.js';
class ProjectController {
  constructor({ projectService = new ProjectService(), activityService = new ActivityService() } = {}) {
    this.projectService = projectService;
    this.activityService = activityService;
    this.listProjects = this.listProjects.bind(this);
    this.listUserProjects = this.listUserProjects.bind(this);
    this.listAllUserProjects = this.listAllUserProjects.bind(this);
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
      const projects = await this.projectService.getAll();
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async listUserProjects(req, res) {
    try {
      const { userId } = req.params;
      const projects = await this.projectService.getUserProjects(userId);

      res.json({
        success: true,
        projects,
        projectIds: projects.map(p => p.id)
      });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async listAllUserProjects(req, res) {
    try {
      const { userId } = req.params;
      const projects = await this.projectService.getAllUserProjects(userId);
      res.json({ projects });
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
      const project = await this.projectService.getById(req.params.id);
      res.json({ project });
    } catch (error) {
      this.handleError(res, error, 404);
    }
  }

  async createProject(req, res) {
    try {
      const project = await this.projectService.create(req.body);

      // ✅ Fix: Use lowercase activityService and add proper error handling
      try {
        await this.activityService.logActivity({
          type: 'project_creation',
          description: `Created project "${project.title}"`,
          taskId: null, // Projects don't have taskId
          userId: req.body.owner // ✅ Use owner from request body, not req.user.id
        });
      } catch (activityError) {
        console.error('Failed to log project creation activity:', activityError);
        // Don't fail the whole request if activity logging fails
      }

      res.status(201).json({ project });
    } catch (error) {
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
      res.json({ collaborators });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async getCollaboratorProjects(req, res) {
    try {
      const { userId } = req.params;
      const projects = await this.projectService.getCollaboratorProjects(userId);
      res.json({ projects });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async addCollaborator(req, res) {
    try {
      const { project_id, collaborator_id, invitedBy } = req.body;

      // Add collaborator to project
      const projectCollaborator = await this.projectService.addCollaborator(req.body);

      try {
        // Get project and collaborator details
        const project = await this.projectService.getById(project_id);

        let collaboratorName = `User #${collaborator_id}`;
        try {
          const collaborator = await this.projectService.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', collaborator_id)
            .single();

          if (collaborator.data) {
            collaboratorName = collaborator.data.fullname;
          }
        } catch (err) {
          console.warn('Could not fetch collaborator name:', err);
        }

        await this.activityService.logActivity({
          type: 'project_invitation',
          description: `Invited ${collaboratorName} to project "${project.title}"`,
          taskId: null, // No task for project invitations
          userId: invitedBy || project.owner
        });
      } catch (activityError) {
        console.error('Failed to log project invitation activity:', activityError);
      }

      res.status(201).json({ project_collaborator: projectCollaborator });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async inviteCollaborator(req, res) {
    try {
      const { projectId } = req.params;
      const { collaborator_id, invitedBy } = req.body;

      const invitation = await this.projectService.inviteCollaborator({
        project_id: projectId,
        collaborator_id
      });

      try {
        const project = await this.projectService.getById(projectId);

        let collaboratorName = `User #${collaborator_id}`;
        try {
          const collaborator = await this.projectService.supabase
            .from('profiles')
            .select('fullname')
            .eq('id', collaborator_id)
            .single();

          if (collaborator.data) {
            collaboratorName = collaborator.data.fullname;
          }
        } catch (err) {
          console.warn('Could not fetch collaborator name:', err);
        }

        await this.activityService.logActivity({
          type: 'project_invitation',
          description: `Invited ${collaboratorName} to project "${project.title}"`,
          taskId: null,
          userId: invitedBy || project.owner
        });
      } catch (activityError) {
        console.error('Failed to log project invitation activity:', activityError);
      }

      res.status(201).json(invitation);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async removeCollaborator(req, res) {
    try {
      const result = await this.projectService.removeCollaborator(
        req.params.projectId,
        req.params.userId
      );
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 403);
    }
  }

  async getProjectMembers(req, res) {
    try {
      const members = await this.projectService.getProjectMembers(req.params.id);
      res.json({ members });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async transferOwnership(req, res) {
    try {
      const { projectId } = req.params;
      const { currentOwnerId, newOwnerId } = req.body || {};
      const result = await this.projectService.transferOwnership({
        projectId,
        currentOwnerId,
        newOwnerId
      });
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  handleError(res, error, defaultStatus = 500) {
    if (process.env.NODE_ENV !== 'production') {
      console.error('[ProjectController] Error:', error);
    }
    const status = error?.statusCode || error?.status || defaultStatus;
    res.status(status).json({ error: error?.message || 'Unexpected error occurred' });
  }
}

export default ProjectController;
