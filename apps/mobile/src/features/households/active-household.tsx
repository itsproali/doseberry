import type { HouseholdSummary } from '@doseberry/shared';
import * as SecureStore from 'expo-secure-store';
import { createContext, type PropsWithChildren, use, useEffect, useMemo, useState } from 'react';

import { useHouseholds } from '@/features/households/households-api';

const STORAGE_KEY = 'doseberry.activeHouseholdId';

type ActiveHousehold = {
  household: HouseholdSummary | undefined;
  households: HouseholdSummary[];
  isOwner: boolean;
  isLoading: boolean;
  error: unknown;
  refetch: () => void;
  setActive: (id: string) => void;
};

const Context = createContext<ActiveHousehold | null>(null);

/** Which household the app is showing. Remembers the choice; defaults to the first owned one. */
export function ActiveHouseholdProvider({
  children,
  enabled,
}: PropsWithChildren<{ enabled: boolean }>) {
  const query = useHouseholds(enabled);
  const [storedId, setStoredId] = useState<string | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then(setStoredId)
      .catch(() => {});
  }, []);

  const value = useMemo<ActiveHousehold>(() => {
    const households = query.data ?? [];
    const household =
      households.find((h) => h.id === storedId) ??
      households.find((h) => h.role === 'OWNER') ??
      households[0];
    return {
      household,
      households,
      isOwner: household?.role === 'OWNER',
      isLoading: query.isPending,
      error: query.error,
      refetch: () => void query.refetch(),
      setActive: (id) => {
        setStoredId(id);
        SecureStore.setItemAsync(STORAGE_KEY, id).catch(() => {});
      },
    };
  }, [query, storedId]);

  return <Context value={value}>{children}</Context>;
}

export function useActiveHousehold(): ActiveHousehold {
  const value = use(Context);
  if (!value) throw new Error('useActiveHousehold must be used inside ActiveHouseholdProvider');
  return value;
}
