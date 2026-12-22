import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMe } from '@/entities/user/api/userApi';
import { userQueryKey, type User } from '@/entities/user/model/types';
import {
  clearAccessToken,
  refreshAccessToken,
  setAccessToken,
  setSessionExpiredHandler,
} from '@/shared/api/client';
import { loginRequest, logoutRequest, type LoginRequest } from '../api/authApi';
import { AuthContext, type AuthContextValue } from './auth-context';

let bootstrapInFlight: Promise<User | null> | null = null;

async function bootstrapSession(): Promise<User | null> {
  const refreshed = await refreshAccessToken();
  if (refreshed === null) {
    return null;
  }
  try {
    const response = await getMe({ skipAuthRefresh: true });
    return response.data;
  } catch {
    clearAccessToken();
    return null;
  }
}

function loadSession(): Promise<User | null> {
  if (bootstrapInFlight !== null) {
    return bootstrapInFlight;
  }
  bootstrapInFlight = (async () => {
    try {
      return await bootstrapSession();
    } finally {
      bootstrapInFlight = null;
    }
  })();
  return bootstrapInFlight;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const userRef = useRef<User | null>(null);

  const applyUser = useCallback(
    (next: User | null): void => {
      const previous = userRef.current;
      if (previous?.id !== next?.id) {
        queryClient.clear();
      }
      userRef.current = next;
      setUser(next);
      if (next !== null) {
        queryClient.setQueryData(userQueryKey(next.id), next);
      }
    },
    [queryClient],
  );

  useEffect(() => {
    let active = true;
    void loadSession().then((sessionUser) => {
      if (!active) {
        return;
      }
      applyUser(sessionUser);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [applyUser]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      clearAccessToken();
      applyUser(null);
      void navigate('/login', { replace: true });
    });
    return () => {
      setSessionExpiredHandler(null);
    };
  }, [applyUser, navigate]);

  const login = useCallback(
    async (input: LoginRequest): Promise<User> => {
      const response = await loginRequest(input);
      setAccessToken(response.data.accessToken);
      const nextUser: User = response.data.user;
      applyUser(nextUser);
      return nextUser;
    },
    [applyUser],
  );

  const logout = useCallback(
    async (notice?: string): Promise<void> => {
      try {
        await logoutRequest();
      } catch {
        // Локальную сессию очищаем даже при недоступности сервера.
      }
      clearAccessToken();
      applyUser(null);
      void navigate('/login', {
        replace: true,
        state: notice === undefined ? null : { message: notice, from: '/' },
      });
    },
    [applyUser, navigate],
  );

  const updateUser = useCallback(
    (next: User): void => {
      applyUser(next);
    },
    [applyUser],
  );

  const refreshUser = useCallback(async (): Promise<User> => {
    const response = await getMe();
    applyUser(response.data);
    return response.data;
  }, [applyUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      status: user?.status ?? null,
      isLoading,
      login,
      logout,
      updateUser,
      refreshUser,
    }),
    [user, isLoading, login, logout, updateUser, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
