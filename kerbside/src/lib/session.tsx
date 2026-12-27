import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Person } from './types';

type Session = {
  /** undefined while the saved session is loading */
  userId: string | null | undefined;
  /** null when signed in but no username has been chosen yet */
  me: Person | null | undefined;
  error: unknown;
  retry: () => void;
};
const Context = createContext<Session>({ userId: undefined, me: undefined, error: null, retry: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const [userId, setUserId] = useState<string | null>();
  useEffect(
    () => api.onUser((id) => setUserId((previous) => {
      if (previous && previous !== id) cache.clear();
      return id;
    })),
    [cache],
  );
  const me = useQuery({ queryKey: ['person', userId], queryFn: () => api.getPerson(userId!), enabled: !!userId });
  return (
    <Context value={{ userId, me: userId ? me.data : undefined, error: me.data === undefined ? me.error : null, retry: me.refetch }}>
      {children}
    </Context>
  );
}

export const useSession = () => use(Context);
/** For screens behind the sign-in gate. */
export const useMyId = () => use(Context).userId ?? '';
