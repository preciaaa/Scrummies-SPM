const { supabaseClient } = require('../lib/supabaseClient');

class AuthService {
  constructor({ supabase = supabaseClient } = {}) {
    this.supabase = supabase;
  }

  createError(message, status = 500) {
    const error = new Error(message);
    error.statusCode = status;
    return error;
  }

  async signUp({ email, password }) {
    const { data, error } = await this.supabase.auth.signUp({ email, password });

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    return data;
  }

  async signIn({ email, password }) {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }

    const { data: profile, error: profileError } = await this.supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (profileError) {
      throw this.createError(profileError.message, profileError.status || 500);
    }

    return { user: data.user, session: data.session, profile };
  }

  async signOut() {
    const { error } = await this.supabase.auth.signOut();

    if (error) {
      throw this.createError(error.message, error.status || 400);
    }
  }

  async getUser(token) {
    const accessToken = typeof token === 'string' && token.startsWith('Bearer ')
      ? token.slice(7)
      : token;

    const { data, error } = await this.supabase.auth.getUser(accessToken || undefined);

    if (error) {
      throw this.createError(error.message, error.status || 401);
    }

    return data;
  }
}

module.exports = AuthService;
