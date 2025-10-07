const { supabaseClient } = require('../lib/supabaseClient');
const AuthService = require('./AuthService');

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

    if (!normalizedRoleId || !normalizedDepartmentId) {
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
      { role_id: 4, name: 'Intern' },
    ];
  }

  getDepartments() {
    return [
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

  async delete(id) {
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

module.exports = ProfileService;
