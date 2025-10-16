import { jest } from '@jest/globals';
import AuthService from '../../services/AuthService.js';

// Helper to create a mock Supabase auth object
function createSupabaseMock({ signUpData, signInData, getUserData, error = null } = {}) {
  return {
    auth: {
      signUp: jest.fn().mockResolvedValue({ data: signUpData, error }),
      signInWithPassword: jest.fn().mockResolvedValue({ data: signInData, error }),
      getUser: jest.fn().mockResolvedValue({ data: getUserData, error }),
      signOut: jest.fn().mockResolvedValue({ error }),
    },
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          single: jest.fn(() => ({ data: { id: 'u1', fullname: 'Test User' }, error: null })),
        })),
      })),
    })),
  };
}

describe('AuthService', () => {
  let supabase;
  let service;

  beforeEach(() => {
    supabase = createSupabaseMock();
    service = new AuthService({ supabase });
    jest.clearAllMocks();
  });

  // -------------------------------
  // createError()
  // -------------------------------
  test('createError() returns an Error object with statusCode', () => {
    const err = service.createError('Test message', 404);
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe('Test message');
    expect(err.statusCode).toBe(404);
  });

  // -------------------------------
  // signUp()
  // -------------------------------
  test('signUp() calls supabase.auth.signUp and returns data', async () => {
    const mockData = { user: { id: 'u1' } };
    supabase.auth.signUp.mockResolvedValue({ data: mockData, error: null });

    const result = await service.signUp({ email: 'a@b.com', password: '123' });
    expect(supabase.auth.signUp).toHaveBeenCalledWith({ email: 'a@b.com', password: '123' });
    expect(result).toEqual(mockData);
  });

  test('signUp() throws error if supabase returns error', async () => {
    supabase.auth.signUp.mockResolvedValue({ data: null, error: { message: 'Failed', status: 400 } });

    await expect(service.signUp({ email: 'a@b.com', password: '123' })).rejects.toThrow('Failed');
  });

  // -------------------------------
  // signIn()
  // -------------------------------
  test('signIn() calls supabase.auth.signInWithPassword and returns user+profile', async () => {
    const mockData = { user: { id: 'u1' }, session: { token: 'abc' } };
    supabase.auth.signInWithPassword.mockResolvedValue({ data: mockData, error: null });

    const result = await service.signIn({ email: 'a@b.com', password: '123' });
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.com', password: '123' });
    expect(result).toEqual({
      user: mockData.user,
      session: mockData.session,
      profile: { id: 'u1', fullname: 'Test User' },
    });
  });

  test('signIn() throws error if supabase returns error', async () => {
    supabase.auth.signInWithPassword.mockResolvedValue({ data: null, error: { message: 'Fail', status: 400 } });
    await expect(service.signIn({ email: 'a@b.com', password: '123' })).rejects.toThrow('Fail');
  });

  // -------------------------------
  // signOut()
  // -------------------------------
  test('signOut() calls supabase.auth.signOut', async () => {
    supabase.auth.signOut.mockResolvedValue({ error: null });
    await expect(service.signOut()).resolves.toBeUndefined();
    expect(supabase.auth.signOut).toHaveBeenCalled();
  });

  test('signOut() throws if supabase returns error', async () => {
    supabase.auth.signOut.mockResolvedValue({ error: { message: 'SignOut failed', status: 400 } });
    await expect(service.signOut()).rejects.toThrow('SignOut failed');
  });

  // -------------------------------
  // getUser()
  // -------------------------------
  test('getUser() calls supabase.auth.getUser and returns data', async () => {
    const userData = { user: { id: 'u1' } };
    supabase.auth.getUser.mockResolvedValue({ data: userData, error: null });

    const result = await service.getUser('token');
    expect(result).toEqual(userData);
  });

  test('getUser() throws if supabase returns error', async () => {
    supabase.auth.getUser.mockResolvedValue({ data: null, error: { message: 'Unauthorized', status: 401 } });
    await expect(service.getUser('token')).rejects.toThrow('Unauthorized');
  });

  test('getUser() strips Bearer prefix if present', async () => {
    const userData = { user: { id: 'u1' } };
    supabase.auth.getUser.mockResolvedValue({ data: userData, error: null });

    await service.getUser('Bearer abc123');
    expect(supabase.auth.getUser).toHaveBeenCalledWith('abc123');
  });
});
