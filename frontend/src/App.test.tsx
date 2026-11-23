import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LoginBridge } from './App';
import { login, signup } from './lib/authSession';

vi.mock('./lib/authSession', () => ({
  login: vi.fn(),
  signup: vi.fn(),
  logout: vi.fn(),
}));

function renderLoginBridge() {
  const onAuthenticated = vi.fn();
  render(<LoginBridge onAuthenticated={onAuthenticated} sessionExpired={false} />);
  return { onAuthenticated };
}

function fillSignupForm() {
  fireEvent.click(screen.getByText('¿No tenés cuenta? Registrate'));
  fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'a@b.com' } });
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'password123' } });
}

describe('LoginBridge - signup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls onAuthenticated when signup returns a session immediately (email confirmation disabled)', async () => {
    vi.mocked(signup).mockResolvedValue({ confirmed: true });
    const { onAuthenticated } = renderLoginBridge();

    fillSignupForm();
    fireEvent.click(screen.getByText('Registrarse'));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
  });

  it('does NOT call onAuthenticated and shows the confirmation message when signup is pending email confirmation', async () => {
    vi.mocked(signup).mockResolvedValue({ confirmed: false });
    const { onAuthenticated } = renderLoginBridge();

    fillSignupForm();
    fireEvent.click(screen.getByText('Registrarse'));

    await waitFor(() =>
      expect(
        screen.getByText('Revisá tu correo para confirmar tu cuenta antes de iniciar sesión.'),
      ).toBeInTheDocument(),
    );
    expect(onAuthenticated).not.toHaveBeenCalled();
    expect(login).not.toHaveBeenCalled();
  });

  it('switches back to the login form after showing the confirmation message', async () => {
    vi.mocked(signup).mockResolvedValue({ confirmed: false });
    renderLoginBridge();

    fillSignupForm();
    fireEvent.click(screen.getByText('Registrarse'));

    await waitFor(() => expect(screen.getByText('Entrar')).toBeInTheDocument());
  });

  it('shows a generic error message (not the confirmation message) when signup throws', async () => {
    vi.mocked(signup).mockRejectedValue(new Error('El correo ya está registrado'));
    const { onAuthenticated } = renderLoginBridge();

    fillSignupForm();
    fireEvent.click(screen.getByText('Registrarse'));

    await waitFor(() => expect(screen.getByText('El correo ya está registrado')).toBeInTheDocument());
    expect(
      screen.queryByText('Revisá tu correo para confirmar tu cuenta antes de iniciar sesión.'),
    ).not.toBeInTheDocument();
    expect(onAuthenticated).not.toHaveBeenCalled();
  });
});

describe('LoginBridge - login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calls onAuthenticated when login succeeds', async () => {
    vi.mocked(login).mockResolvedValue(undefined);
    const { onAuthenticated } = renderLoginBridge();

    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'a@b.com' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByText('Entrar'));

    await waitFor(() => expect(onAuthenticated).toHaveBeenCalledTimes(1));
  });
});
