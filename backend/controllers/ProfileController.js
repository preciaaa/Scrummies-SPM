import ProfileService from '../services/ProfileService.js';

class ProfileController {
  constructor({ profileService = new ProfileService() } = {}) {
    this.profileService = profileService;

    this.authenticate = this.authenticate.bind(this);
    this.signUp = this.signUp.bind(this);
    this.listRoles = this.listRoles.bind(this);
    this.listDepartments = this.listDepartments.bind(this);
    this.getCurrentUser = this.getCurrentUser.bind(this);
    this.getDepartmentMembers = this.getDepartmentMembers.bind(this);
    this.addProjectCollaborator = this.addProjectCollaborator.bind(this);
    this.listProfiles = this.listProfiles.bind(this);
    this.searchProfiles = this.searchProfiles.bind(this);
    this.getProfile = this.getProfile.bind(this);
    this.createProfile = this.createProfile.bind(this);
    this.updateProfile = this.updateProfile.bind(this);
    this.deleteProfile = this.deleteProfile.bind(this);
  }

  async authenticate(req, res) {
    try {
      const result = await this.profileService.authenticate(req.body);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async signUp(req, res) {
    try {
      const result = await this.profileService.signUp(req.body);
      res.status(201).json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  listRoles(_req, res) {
    res.json(this.profileService.getRoles());
  }

  listDepartments(_req, res) {
    res.json(this.profileService.getDepartments());
  }

  async getCurrentUser(req, res) {
    try {
      const token = req.headers.authorization || req.headers.Authorization;
      const result = await this.profileService.getCurrentUser(token);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 401);
    }
  }

  async getDepartmentMembers(req, res) {
    try {
      const profiles = await this.profileService.getDepartmentMembers(req.params.departmentId);
      res.json({ profiles });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async addProjectCollaborator(req, res) {
    try {
      const collaborator = await this.profileService.addProjectCollaborator(req.body);
      res.status(201).json({ collaborator });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async listProfiles(_req, res) {
    try {
      const profiles = await this.profileService.getAll();
      res.json({ profiles });
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async searchProfiles(req, res) {
    try {
      const { query, projectId, departmentId } = req.query;
      
      // If departmentId is provided, use department-specific search
      if (departmentId) {
        const profiles = await this.profileService.searchProfilesByDepartment(
          query, 
          projectId, 
          departmentId
        );
        res.json({ profiles });
      } else {
        const profiles = await this.profileService.searchProfiles(query, projectId);
        res.json({ profiles });
      }
    } catch (error) {
      this.handleError(res, error);
    }
  }

  async getProfile(req, res) {
    try {
      const profile = await this.profileService.getById(req.params.id);

      // Get email from auth.users
      let email = null;
      try {
        const { data: authData } = await this.profileService.supabase.auth.admin.getUserById(req.params.id);
        email = authData?.user?.email || null;
      } catch (authError) {
        console.warn('Could not fetch email for profile:', req.params.id);
      }

      res.json({ profile: { ...profile, email } });
    } catch (error) {
      this.handleError(res, error, 404);
    }
  }

  async createProfile(req, res) {
    try {
      const profile = await this.profileService.create(req.body);
      res.status(201).json({ profile });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async updateProfile(req, res) {
    try {
      const profile = await this.profileService.update(req.params.id, req.body);
      res.json({ profile });
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  async deleteProfile(req, res) {
    try {
      const result = await this.profileService.delete(req.params.id);
      res.json(result);
    } catch (error) {
      this.handleError(res, error, 400);
    }
  }

  handleError(res, error, defaultStatus = 500) {
    const status = error?.statusCode || error?.status || defaultStatus;
    const payload = { error: error?.message || 'Unexpected error occurred' };

    if (error?.details) {
      payload.details = error.details;
    }

    if (error?.task) {
      payload.task = error.task;
    }

    res.status(status).json(payload);
  }
}

export default ProfileController;
