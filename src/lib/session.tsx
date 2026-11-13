import type { Session } from '@supabase/supabase-js';
import { focusManager, QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { localToday } from '@/domain/dates';

import { asApiError, fetchMyMemberships, fetchMyProfile, type Membership, type Profile } from './api';
import { supabase } from './supabase';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, error) => count < 1 && asApiError(error).app.retryable,
      // Reconnect and return-to-app always refetch: the server is the source of truth.
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
    },
    mutations: { retry: false },
  },
});

/** On phones "focus" means the app came back to the foreground. */
export function useAppFocusRefetch() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
    return () => sub.remove();
  }, []);
}

// A scanned invitation waits here while the helper verifies their number.
const PENDING_INVITE = 'kasambahai.pendingInvite';
const PENDING_NAME = 'kasambahai.pendingName';

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage is a convenience here; the flow still works without it.
  }
};

export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'noHousehold'; userId: string; phone: string | null; profile: Profile | null }
  | { status: 'inactive'; userId: string; phone: string | null; profile: Profile | null }
  | { status: 'member'; userId: string; phone: string | null; profile: Profile | null; membership: Membership & { workspace: { name: string; timezone: string } } };

type SessionContextValue = {
  state: SessionState;
  pendingInvite: string | null;
  setPendingInvite: (token: string | null) => void;
  pendingName: string;
  setPendingName: (name: string) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [pendingInvite, setPendingInviteState] = useState<string | null>(() => read(PENDING_INVITE));
  const [pendingName, setPendingNameState] = useState<string>(() => read(PENDING_NAME) ?? '');

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => alive && setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const userId = session?.user.id ?? null;
  const context = useQuery({
    queryKey: ['me', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const [memberships, profile] = await Promise.all([fetchMyMemberships(userId!), fetchMyProfile(userId!)]);
      return { memberships, profile };
    },
  });

  const setPendingInvite = useCallback((token: string | null) => {
    write(PENDING_INVITE, token);
    setPendingInviteState(token);
  }, []);
  const setPendingName = useCallback((name: string) => {
    write(PENDING_NAME, name || null);
    setPendingNameState(name);
  }, []);

  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ['me'] });
  }, [client]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    // Nothing from this account may stay visible to the next person on this phone.
    client.clear();
    setPendingInvite(null);
    setPendingName('');
  }, [client, setPendingInvite, setPendingName]);

  const state = useMemo<SessionState>(() => {
    if (session === undefined) return { status: 'loading' };
    if (!session) return { status: 'signedOut' };
    if (context.isPending) return { status: 'loading' };
    if (context.isError) {
      return { status: 'error', message: asApiError(context.error).app.message, retry: () => void context.refetch() };
    }
    const phone = session.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : null;
    const base = { userId: session.user.id, phone, profile: context.data.profile };
    const active = context.data.memberships.find((m) => m.status === 'active' && m.workspace);
    if (active?.workspace) return { status: 'member', ...base, membership: { ...active, workspace: active.workspace } };
    if (context.data.memberships.some((m) => m.status === 'inactive')) return { status: 'inactive', ...base };
    return { status: 'noHousehold', ...base };
  }, [session, context.isPending, context.isError, context.error, context.data, context.refetch]);

  const value = useMemo(
    () => ({ state, pendingInvite, setPendingInvite, pendingName, setPendingName, refresh, signOut }),
    [state, pendingInvite, setPendingInvite, pendingName, setPendingName, refresh, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

/** For screens that only render for an active member. Throws if used elsewhere. */
export function useMember() {
  const { state } = useSession();
  if (state.status !== 'member') throw new Error('This screen needs an active household member');
  const { membership } = state;
  return {
    userId: state.userId,
    phone: state.phone,
    profile: state.profile,
    membershipId: membership.id,
    workspaceId: membership.workspace_id,
    role: membership.role,
    isOwner: membership.role === 'owner',
    householdName: membership.workspace.name,
    timezone: membership.workspace.timezone,
    today: localToday(membership.workspace.timezone),
  };
}
