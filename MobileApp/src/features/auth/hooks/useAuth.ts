import { use } from 'react';

import { AuthContext, type AuthContextValue } from '@/providers/AuthProvider';

/** The signed-in account and the sign-in/out actions (providers/AuthProvider.tsx). */
export function useAuth(): AuthContextValue {
  const value = use(AuthContext);
  if (value === null) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
