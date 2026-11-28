import { createContext } from 'react';
import type { User } from '../types';

export type AuthState = {
  user: User | null;
  loading: boolean;
  signIn: (token: string, user: User) => void;
  signOut: () => void;
  refresh: () => Promise<void>;
};

export const AuthContext = createContext<AuthState | null>(null);
