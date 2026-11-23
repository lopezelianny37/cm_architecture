import { apiClient, setToken, setRefreshToken, clearToken } from './apiClient';

interface SessionShape {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
}

interface AuthResponse {
  user: { id: string; email?: string };
  session: SessionShape;
}

interface SignupResponse extends AuthResponse {
  // Present on the signup response: true when Supabase's "Confirm email"
  // setting is on and signUp() didn't return a session — the account was
  // created but the person must click the confirmation link before they
  // can log in.
  needsEmailConfirmation: boolean;
}

export interface SignupResult {
  /** false when the account was created but is pending email confirmation
   * (no session yet) — the caller must NOT treat this as a login. */
  confirmed: boolean;
}

function storeSession(session: SessionShape): void {
  if (session.access_token) {
    setToken(session.access_token);
  }
  if (session.refresh_token) {
    setRefreshToken(session.refresh_token);
  }
}

export async function login(email: string, password: string): Promise<void> {
  const result = await apiClient.post<AuthResponse>('/auth/login', { email, password });
  if (!result.session.access_token) {
    throw new Error('No se recibió token de sesión');
  }
  storeSession(result.session);
}

export async function signup(email: string, password: string): Promise<SignupResult> {
  const result = await apiClient.post<SignupResponse>('/auth/signup', { email, password });
  if (result.needsEmailConfirmation || !result.session.access_token) {
    return { confirmed: false };
  }
  storeSession(result.session);
  return { confirmed: true };
}

export function logout(): void {
  clearToken();
}
