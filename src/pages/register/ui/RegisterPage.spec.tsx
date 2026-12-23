import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as AuthApiModule from '@/features/auth/api/authApi';
import type { RegisterRequest, RegisterResponse } from '@/features/auth/api/authApi';
import { ThemeProvider } from '@/features/theme/model/ThemeProvider';
import { ApiError } from '@/shared/api/client';
import { RegisterPage } from './RegisterPage';

const authApiMocks = vi.hoisted(() => ({
  register: vi.fn<(body: RegisterRequest) => Promise<RegisterResponse>>(),
}));

vi.mock('@/features/auth/api/authApi', async (importOriginal) => {
  const actual = await importOriginal<typeof AuthApiModule>();
  return { ...actual, register: authApiMocks.register };
});

beforeEach(() => {
  authApiMocks.register.mockReset();
});

afterEach(() => {
  cleanup();
});

function renderRegisterPage() {
  render(
    <MemoryRouter initialEntries={['/register']}>
      <ThemeProvider>
        <RegisterPage />
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('RegisterPage', () => {
  it('offers only public roles and never ADMIN', () => {
    renderRegisterPage();
    const select = screen.getByLabelText('Роль');
    const options = within(select).getAllByRole('option');
    expect(options.map((option) => option.getAttribute('value'))).toEqual([
      'ORGANIZER',
      'PURCHASER',
      'SUPPLIER',
      'COURIER',
    ]);
    expect(select).not.toHaveTextContent('Администратор');
  });

  it('shows supplier fields only for SUPPLIER role', async () => {
    const user = userEvent.setup();
    renderRegisterPage();
    expect(screen.queryByLabelText('Название поставщика')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Роль'), 'SUPPLIER');
    expect(screen.getByLabelText('Название поставщика')).toBeInTheDocument();
    expect(screen.getByLabelText('Город')).toBeInTheDocument();
    expect(screen.getByLabelText('Улица / проспект / переулок')).toBeInTheDocument();
    expect(screen.getByLabelText('Дом / корпус')).toBeInTheDocument();
    expect(screen.getByLabelText('Офис / помещение')).toBeInTheDocument();
  });

  it('shows EMAIL_TAKEN on the email field and preserves input', async () => {
    const user = userEvent.setup();
    authApiMocks.register.mockRejectedValue(new ApiError(409, 'EMAIL_TAKEN', 'Email занят'));
    renderRegisterPage();

    await user.type(screen.getByLabelText('Электронная почта'), 'taken@example.com');
    await user.type(screen.getByLabelText('Пароль'), 'Correct-Horse-1');
    await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Организатор');
    await user.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));

    expect(await screen.findByText('Адрес электронной почты уже используется')).toBeInTheDocument();
    expect(screen.getByLabelText('Электронная почта')).toHaveValue('taken@example.com');
    expect(authApiMocks.register).toHaveBeenCalledWith({
      email: 'taken@example.com',
      password: 'Correct-Horse-1',
      fullName: 'Анна Организатор',
      role: 'ORGANIZER',
    });
  });
});
