import { supabaseClient } from '../lib/supabaseClient.js';
import AuthService from './AuthService.js';

class ProfileService {
  constructor({ supabase = supabaseClient, authService = new AuthService({ supabase }) } = {}) {
    this.supabase = supabase;
    this.authService = authService;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async authenticate({ email, password }) {
    if (!email || !password) {
      throw this.createError('Email and password are required.', 400);
    }

    return this.authService.signIn({ email, password });
  }

  async signUp({ email, password, fullname, role_id, department_id }) {
    const normalizedRoleId = Number(role_id);
    const normalizedDepartmentId = Number(department_id);

    if (!normalizedRoleId || normalizedDepartmentId === undefined) {
      throw this.createError('Role and Department are required', 400);
    }

    const { user } = await this.authService.signUp({ email, password });

    if (!user) {
      throw this.createError('Signup failed: no user returned from Supabase', 400);
    }

    const { data: profile, error: profileError } = await this.supabase
      .from('profiles')
      .upsert([
        {
          id: user.id,
          fullname,
          role_id: normalizedRoleId,
          department_id: normalizedDepartmentId,
        },
      ])
      .select()
      .single();

    if (profileError) {
      throw this.createError(profileError.message, profileError.status || 400);
    }

    return { user, profile };
  }

  getRoles() {
    return [
      { role_id: 1, name: 'Director' },
      { role_id: 2, name: 'Manager' },
      { role_id: 3, name: 'Employee' },
    ];
  }

  getDepartments() {
    return [
      { dept_id: 0, name: 'MD' },
      { dept_id: 1, name: 'Sales' },
      { dept_id: 2, name: 'Consultancy' },
      { dept_id: 3, name: 'HR and Admin' },
      { dept_id: 4, name: 'Finance' },
      { dept_id: 5, name: 'IT' },
      { dept_id: 6, name: 'Engineering Operation' },
      { dept_id: 7, name: 'System Solutioning' },
    ];
  }

  async getCurrentUser(token) {
    const { user } = await this.authService.getUser(token);

    if (!user) {
      throw this.createError('Unauthorized', 401);
    }

    const { data: profile, error: profileError } = await this.supabase
      .from('profiles')
      .select('id, fullname, role_id, department_id')
      .eq('id', user.id)
      .single();

    if (profileError) {
      throw this.createError('Failed to fetch profile', profileError.status || 500);
    }

    return { user, profile };
  }

  async getDepartmentMembers(departmentId) {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('id, fullname')
      .eq('department_id', departmentId);

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data || [];
  }

  async addProjectCollaborator({ project_id, collaborator_id }) {
    const { data, error } = await this.supabase
      .from('project_collaborator')
      .insert([{ project_id, collaborator_id }])
      .select()
      .single();

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }

  async getAll() {
    const { data, error } = await this.supabase.from('profiles').select('*');

    if (error) {
      throw this.createError(error.message, error.status || 500);
    }

    return data;
  }

  // New method for company-wide employees access (HR and Managing Director)
  async getCompanyEmployees(userId) {
    const { data: userProfile, error: userError } = await this.supabase
      .from('profiles')
      .select('id, department_id')
      .eq('id', userId)
      .single();

    console.log('🧩 Fetched user profile for company employees:', userProfile);

    if (userError) {
      throw this.createError('Failed to fetch user profile', userError.status || 500);
    }

    const deptId = Number(userProfile.department_id);
    console.log('🧭 department_id (converted to number):', deptId);

    if (deptId !== 3 && deptId !== 0) {
      throw this.createError(
   
        'Access denied. Only HR and Managing Directors can view all company employees.',
        403
      );
    }
  }
  async searchProfiles(query, projectId) {
      if (!query || query.trim().length < 2) {
        throw this.createError('Search query must be at least 2 characters', 400);
      }

      const searchTerm = query.trim();

      console.log('🔍 Searching profiles with term:', searchTerm, 'for project:', projectId);

      // Get all profiles matching the search term (by name)
      const { data: profiles, error: searchError } = await this.supabase
        .from('profiles')
        .select('id, fullname, role_id, department_id')
        .ilike('fullname', `%${searchTerm}%`);

      if (searchError) {
        console.error('❌ Search error:', searchError);
        throw this.createError(searchError.message, searchError.status || 500);
      }

      console.log('📦 Found profiles by name:', profiles?.length || 0);

      // Fetch emails from auth.users for the profiles
      const profilesWithEmail = await Promise.all((profiles || []).map(async (profile) => {
        const { data: authData } = await this.supabase.auth.admin.getUserById(profile.id);
        return {
          ...profile,
          email: authData?.user?.email || null
        };
      }));

      // Also search by email in auth.users
      const { data: { users: usersByEmail }, error: emailSearchError } = await this.supabase.auth.admin.listUsers();

      if (!emailSearchError && usersByEmail) {
        const matchingUsers = usersByEmail.filter(user =>
          user.email && user.email.toLowerCase().includes(searchTerm.toLowerCase())
        );

        console.log('📧 Found users by email:', matchingUsers.length);

        // Fetch profiles for users found by email
        for (const user of matchingUsers) {
          // Check if already in results
          if (!profilesWithEmail.find(p => p.id === user.id)) {
            const { data: profile, error: profileError } = await this.supabase
              .from('profiles')
              .select('id, fullname, role_id, department_id')
              .eq('id', user.id)
              .single();

            if (!profileError && profile) {
              profilesWithEmail.push({
                ...profile,
                email: user.email
              });
            }
          }
        }
      }

      console.log('📦 Total profiles found:', profilesWithEmail.length);

      // If projectId is provided, exclude users who are already collaborators
      if (projectId) {
        const { data: existingCollaborators, error: collabError } = await this.supabase
          .from('project_collaborator')
          .select('collaborator_id')
          .eq('project_id', projectId);

        if (collabError) {
          console.error('❌ Collaborator fetch error:', collabError);
          throw this.createError(collabError.message, collabError.status || 500);
        }

        const existingIds = new Set((existingCollaborators || []).map(c => c.collaborator_id));

        console.log('📋 Existing collaborator IDs:', Array.from(existingIds));

        // Also exclude the project owner
        const { data: project, error: projectError } = await this.supabase
          .from('project')
          .select('owner')
          .eq('id', projectId)
          .single();

        if (!projectError && project) {
          existingIds.add(project.owner);
          console.log('👤 Project owner:', project.owner);
        }

        const filtered = profilesWithEmail.filter(p => !existingIds.has(p.id));
        console.log('✅ Filtered results:', filtered.length);
        return filtered;
      }

      return profilesWithEmail;
    }

  async searchProfilesByDepartment(query, projectId, departmentId) {
      if (!query || query.trim().length < 2) {
        throw this.createError('Search query must be at least 2 characters', 400);
      }

      if (!departmentId) {
        throw this.createError('Department ID is required', 400);
      }

      const searchTerm = query.trim();

      console.log('🔍 Searching profiles in department:', departmentId, 'with term:', searchTerm, 'for project:', projectId);

      // Get all profiles matching the search term in the same department (by name)
      const { data: profiles, error: searchError } = await this.supabase
        .from('profiles')
        .select('id, fullname, role_id, department_id')
        .eq('department_id', departmentId)
        .ilike('fullname', `%${searchTerm}%`);

      if (searchError) {
        console.error('❌ Search error:', searchError);
        throw this.createError(searchError.message, searchError.status || 500);
      }

      console.log('📦 Found profiles in department by name:', profiles?.length || 0);

      // Fetch emails from auth.users for the profiles
      const profilesWithEmail = await Promise.all((profiles || []).map(async (profile) => {
        const { data: authData } = await this.supabase.auth.admin.getUserById(profile.id);
        return {
          ...profile,
          email: authData?.user?.email || null
        };
      }));

      // Also search by email in auth.users
      const { data: { users: usersByEmail }, error: emailSearchError } = await this.supabase.auth.admin.listUsers();

      if (!emailSearchError && usersByEmail) {
        const matchingUsers = usersByEmail.filter(user =>
          user.email && user.email.toLowerCase().includes(searchTerm.toLowerCase())
        );

        console.log('📧 Found users by email:', matchingUsers.length);

        // Fetch profiles for users found by email
        for (const user of matchingUsers) {
          // Check if already in results
          if (!profilesWithEmail.find(p => p.id === user.id)) {
            const { data: profile, error: profileError } = await this.supabase
              .from('profiles')
              .select('id, fullname, role_id, department_id')
              .eq('id', user.id)
              .eq('department_id', departmentId)
              .single();

            if (!profileError && profile) {
              profilesWithEmail.push({
                ...profile,
                email: user.email
              });
            }
          }
        }
      }

      console.log('📦 Total profiles found in department:', profilesWithEmail.length);

      // If projectId is provided, exclude users who are already collaborators
      if (projectId) {
        const { data: existingCollaborators, error: collabError } = await this.supabase
          .from('project_collaborator')
          .select('collaborator_id')
          .eq('project_id', projectId);

        if (collabError) {
          console.error('❌ Collaborator fetch error:', collabError);
          throw this.createError(collabError.message, collabError.status || 500);
        }

        const existingIds = new Set((existingCollaborators || []).map(c => c.collaborator_id));

        console.log('📋 Existing collaborator IDs:', Array.from(existingIds));

        // Also exclude the project owner
        const { data: project, error: projectError } = await this.supabase
          .from('project')
          .select('owner')
          .eq('id', projectId)
          .single();

        if (!projectError && project) {
          existingIds.add(project.owner);
          console.log('👤 Project owner:', project.owner);
        }

        const filtered = profilesWithEmail.filter(p => !existingIds.has(p.id));
        console.log('✅ Filtered results (department only):', filtered.length);
        return filtered;
      }

      return profilesWithEmail;
    }

  async getById(id) {
      const { data, error } = await this.supabase
        .from('profiles')
        .select('id, fullname, role_id, department_id')
        .eq('id', id)
        .single();

      if (error) {
        const status = error.status === 406 ? 404 : error.status || 404;
        throw this.createError(error.message, status);
      }

      return data;
    }

  async create(payload) {
      const { data, error } = await this.supabase
        .from('profiles')
        .insert(payload)
        .select()
        .single();

      if (error) {
        throw this.createError(error.message, error.status || 400);
      }

      return data;
    }

  async update(id, payload) {
      const { data, error } = await this.supabase
        .from('profiles')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw this.createError(error.message, error.status || 400);
      }

      return data;
    }

  async delete (id) {
      const { error } = await this.supabase
        .from('profiles')
        .delete()
        .eq('id', id);

      if (error) {
        throw this.createError(error.message, error.status || 400);
      }

      return { message: 'profile deleted successfully' };
    }
  }

export default ProfileService;