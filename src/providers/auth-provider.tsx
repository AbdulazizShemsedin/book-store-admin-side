'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { UserProfile } from '@/types/domain';
import { authService } from '@/lib/auth/auth-service';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ErrorState } from '@/components/ui/error-state';
import { useRouter } from 'next/navigation';

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signin: (email: string, pin: string) => Promise<void>;
  signout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const client = useQueryClient();
  const [active, setActive] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const profile = useQuery({
    queryKey: ['admin-profile'],
    queryFn: ({ signal }) => authService.profile(signal),
    enabled: active === true,
    refetchOnWindowFocus: 'always',
  });

  useEffect(() => {
    const marker = document.cookie.split('; ').includes('tewba_session_active=true');
    setActive(marker);
  }, []);

  const signin = async (email: string, pin: string) => {
    setBusy(true);
    try {
      await client.cancelQueries({ queryKey: ['admin-profile'] });
      const user = await authService.signin(email, pin);
      client.clear();
      client.setQueryData(['admin-profile'], user);
      setActive(true);
    } finally {
      setBusy(false);
    }
  };

  const signout = async () => {
    setBusy(true);
    setActive(false);
    try {
      await client.cancelQueries();
      await authService.signout();
    } finally {
      client.clear();
      router.replace('/login');
      setBusy(false);
    }
  };

  if (active && profile.error && !profile.data) {
    return (
      <div className="mx-auto max-w-lg py-24 text-center">
        <ErrorState title="Could not load your profile" message={profile.error.message}
          onRetry={() => profile.refetch()} />
        <button className="text-sm underline" onClick={signout}>Sign out</button>
      </div>
    );
  }

  const user = active ? profile.data ?? null : null;
  const isLoading = busy || active === undefined || (!!active && profile.isPending);
  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        signin,
        signout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
