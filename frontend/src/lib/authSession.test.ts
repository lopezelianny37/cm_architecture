import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, setToken, setRefreshToken } from './apiClient';
import { login, signup } from './authSession';

vi.mock('./apiClient', () => ({
  apiClient: { post: vi.fn() },
  setToken: vi.fn(),
  setRefreshToken: vi.fn(),
  clearToken: vi.fn(),
}));

describe('signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores the session and reports confirmed:true when Supabase returns a session immediately', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      user: { id: 'u1', email: 'a@b.com' },
      session: { access_token: 'tok', refresh_token: 'ref', token_type: 'bearer' },
      needsEmailConfirmation: false,
    });

    const result = await signup('a@b.com', 'password123');

    expect(result).toEqual({ confirmed: true });
    expect(setToken).toHaveBeenCalledWith('tok');
    expect(setRefreshToken).toHaveBeenCalledWith('ref');
  });

  it('does not store a session and reports confirmed:false when email confirmation is pending (needsEmailConfirmation)', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      user: { id: 'u1', email: 'a@b.com' },
      session: {},
      needsEmailConfirmation: true,
    });

    const result = await signup('a@b.com', 'password123');

    expect(result).toEqual({ confirmed: false });
    expect(setToken).not.toHaveBeenCalled();
    expect(setRefreshToken).not.toHaveBeenCalled();
  });

  it('also treats a missing access_token as unconfirmed if needsEmailConfirmation were ever absent (defensive)', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      user: { id: 'u1' },
      session: {},
    });

    const result = await signup('a@b.com', 'password123');

    expect(result).toEqual({ confirmed: false });
    expect(setToken).not.toHaveBeenCalled();
  });
});

describe('login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stores the session when access_token is present', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      user: { id: 'u1' },
      session: { access_token: 'tok', refresh_token: 'ref' },
    });

    await login('a@b.com', 'password123');

    expect(setToken).toHaveBeenCalledWith('tok');
    expect(setRefreshToken).toHaveBeenCalledWith('ref');
  });

  it('throws when no access_token is returned', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ user: { id: 'u1' }, session: {} });

    await expect(login('a@b.com', 'password123')).rejects.toThrow('No se recibió token de sesión');
    expect(setToken).not.toHaveBeenCalled();
  });
});
