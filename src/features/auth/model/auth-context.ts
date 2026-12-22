import { createContext, useContext } from 'react';
import type { AccountStatus, User, UserRole } from '@/entities/user/model/types';
import type { LoginRequest } from '../api/authApi';

export interface AuthContextValue {
  user: User | null;
  role: UserRole | null;
  status: AccountStatus | null;
  isLoading: boolean;
  login(input: LoginRequest): Promise<User>;
  logout(notice?: string): Promise<void>;
  updateUser(user: User): void;
  refreshUser(): Promise<User>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return value;
}
