import { jest } from '@jest/globals';

// Mock supabase client
const mockUpsert = jest.fn();
const mockSelect = jest.fn();
const mockEq = jest.fn();
const mockSingle = jest.fn();

const mockSupabase = {
  auth: {
    signUp: jest.fn(),
    signInWithPassword: jest.fn(),
    signOut: jest.fn(),
    getUser: jest.fn(),
  },
  from: jest.fn(() => ({
    select: mockSelect.mockReturnValue({
      eq: mockEq.mockReturnValue({
        single: mockSingle,
      }),
    }),
    upsert: mockUpsert,
  })),
};

jest.unstable_mockModule('../../lib/supabaseClient.js', () => ({
  supabaseClient: mockSupabase,
}));

const authLib = await import('../../lib/auth.js');

describe('auth lib', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpsert.mockResolvedValue({ error: null });
    mockSelect.mockImplementation(() => ({ eq: mockEq.mockReturnValue({ single: mockSingle }) }));
    mockEq.mockImplementation(() => ({ single: mockSingle }));
  });

  test('signUpEmployee succeeds and inserts profile', async () => {
    const fakeUser = { id: 'u1' };
    mockSupabase.auth.signUp.mockResolvedValue({ data: { user: fakeUser }, error: null });

    const user = await authLib.signUpEmployee({
      fullname: 'Alice',
      email: 'alice@test.com',
      password: 'pass123',
      role_id: 1,
      department_id: 2,
    });

    expect(user).toEqual(fakeUser);
    expect(mockSupabase.auth.signUp).toHaveBeenCalledWith({
      email: 'alice@test.com',
      password: 'pass123',
    });
    expect(mockSupabase.from).toHaveBeenCalledWith('profiles');
    expect(mockUpsert).toHaveBeenCalledWith([{
      id: fakeUser.id,
      fullname: 'Alice',
      email: 'alice@test.com',
      role_id: 1,
      department_id: 2,
    }]);
  });

  test('signInEmployee returns user and profile', async () => {
    const fakeUser = { id: 'u1' };
    const fakeProfile = { id: 'u1', fullname: 'Alice' };
    mockSupabase.auth.signInWithPassword.mockResolvedValue({ data: { user: fakeUser }, error: null });
    mockSingle.mockResolvedValue({ data: fakeProfile, error: null });

    const result = await authLib.signInEmployee({
      email: 'alice@test.com',
      password: 'pass123',
    });

    expect(mockSupabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'alice@test.com',
      password: 'pass123',
    });
    expect(mockSupabase.from).toHaveBeenCalledWith('profiles');
    expect(mockSelect).toHaveBeenCalledWith('*');
    expect(result).toEqual({ user: fakeUser, profile: fakeProfile });
  });
});
