import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api';
import type { User } from '../types';
import { AuthContext } from './context';

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !!localStorage.getItem('token'));

  const signOut = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  const signIn = useCallback((token: string, u: User) => {
    localStorage.setItem('token', token);
    setUser(u);
  }, []);

  const refresh = useCallback(async () => {
    setUser(await api<User>('/users/me'));
  }, []);

  // restore the session when the page is (re)loaded
  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api<User>('/users/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  // the API said the token is no longer valid (expired, account suspended...)
  useEffect(() => {
    const onExpired = () => signOut();
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [signOut]);

  const value = useMemo(() => ({ user, loading, signIn, signOut, refresh }), [user, loading, signIn, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
