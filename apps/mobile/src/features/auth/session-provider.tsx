import { createContext, use, useMemo, useState, type PropsWithChildren } from 'react';

type Session = { isSignedIn: boolean; signIn: () => void; signOut: () => void };

const SessionContext = createContext<Session | null>(null);

/**
 * Placeholder session state so routing can be built now.
 * Replace with real tokens (expo-secure-store) once the API auth module exists.
 */
export function SessionProvider({ children }: PropsWithChildren) {
  const [isSignedIn, setIsSignedIn] = useState(false);

  const value = useMemo(
    () => ({ isSignedIn, signIn: () => setIsSignedIn(true), signOut: () => setIsSignedIn(false) }),
    [isSignedIn],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}
