import { jest } from '@jest/globals';

// Mock supabase client
const mockFrom = {
  select: jest.fn(() => mockEq),
  upsert: jest.fn(),
};
const mockEq = {
  eq: jest.fn(() => mockSingle),
};
const mockSingle = {
  single: jest.fn(),
};

const mockSupabase = {
  auth: {
    signUp: jest.fn(),
    signInWithPassword: jest.fn(),
    signOut: jest.fn(),
    getUser: jest.fn(),
  },
  from: jest.fn(() => mockFrom),
};


jest.unstable_mockModule('../../lib/supabaseClient.js', () => ({
  supabaseClient: mockSupabase,
}));


const authLib = await import('../../lib/auth.js');

describe('auth lib', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('signUpEmployee succeeds and inserts profile', async () => {
    const fakeUser = { id: 'u1' };
    mockSupabase.auth.signUp.mockResolvedValue({ data: { user: fakeUser }, error: null });
    mockFrom.upsert.mockResolvedValue({ error: null });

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
    expect(mockFrom.upsert).toHaveBeenCalled();
    });

    test('signInEmployee returns user and profile', async () => {
    const fakeUser = { id: 'u1' };
    const fakeProfile = { id: 'u1', fullname: 'Alice' };
    mockSupabase.auth.signInWithPassword.mockResolvedValue({ data: { user: fakeUser } });
    mockSingle.single.mockResolvedValue({ data: fakeProfile });

    const result = await authLib.signInEmployee({
        email: 'alice@test.com',
        password: 'pass123',
    });

    expect(result).toEqual({ user: fakeUser, profile: fakeProfile });
    });

});
