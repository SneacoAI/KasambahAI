import type { Session } from '@supabase/supabase-js';
import { focusManager, QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { type ActorType, sessionEnded } from '@/domain/auth';
import { localToday } from '@/domain/dates';

import { asApiError, fetchMyMemberships, fetchMyProfile, type Membership, type Profile } from './api';
import { browserSession, supabase } from './supabase';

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

/**
 * A scanned invitation waits here between /join and /join-confirm. Session storage only:
 * it never outlives the tab and is cleared as soon as the code is used or dropped.
 */
const PENDING_INVITE = 'kasambahai.pendingInvite';

export type { ActorType } from '@/domain/auth';

type Identity = { userId: string; actorType: ActorType; email: string | null; profile: Profile | null };

export type SessionState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'error'; message: string; retry: () => void }
  | ({ status: 'noHousehold' } & Identity)
  | ({ status: 'member'; membership: Membership & { workspace: { name: string; timezone: string } } } & Identity);

type SessionContextValue = {
  state: SessionState;
  pendingInvite: string | null;
  setPendingInvite: (token: string | null) => void;
  /** This browser's helper session was just ended by the server (access turned off or moved to another phone). */
  accessEnded: boolean;
  clearAccessEnded: () => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

/**
 * Owners sign in with a verified email. Helpers get a server-made session from a QR code;
 * their internal address is never shown. Read only from server-set app metadata.
 */
export function actorTypeOf(session: Session): ActorType {
  return session.user.app_metadata?.actor_type === 'helper_qr' ? 'helper_qr' : 'owner_email';
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const client = useQueryClient();
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [pendingInvite, setPendingInviteState] = useState<string | null>(() => browserSession.getItem(PENDING_INVITE) as string | null);
  const [accessEnded, setAccessEnded] = useState(false);
  const lastUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const apply = (next: Session | null) => {
      const id = next?.user.id ?? null;
      // A different person (or nobody) now uses this browser: nothing cached for the last one may show.
      if (lastUser.current !== undefined && lastUser.current !== id) client.clear();
      lastUser.current = id;
      if (next) setAccessEnded(false);
      setSession(next);
    };
    supabase.auth.getSession().then(({ data }) => alive && apply(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => apply(next));
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client]);

  const userId = session?.user.id ?? null;
  const context = useQuery({
    queryKey: ['me', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      try {
        const [memberships, profile] = await Promise.all([fetchMyMemberships(userId!), fetchMyProfile()]);
        return { memberships, profile };
      } catch (e) {
        // The server no longer accepts this session (revoked, banned, signed out elsewhere, or a helper whose
        // access was turned off or moved to another phone): drop it here too. The auth listener then clears
        // everything cached for this person, and a Reconnect QR code can sign the helper back in.
        const actorType = session ? actorTypeOf(session) : 'owner_email';
        if (sessionEnded(actorType, asApiError(e).app.code)) {
          if (actorType === 'helper_qr') setAccessEnded(true);
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }
        throw e;
      }
    },
  });

  const setPendingInvite = useCallback((token: string | null) => {
    if (token === null) browserSession.removeItem(PENDING_INVITE);
    else browserSession.setItem(PENDING_INVITE, token);
    setPendingInviteState(token);
  }, []);

  const clearAccessEnded = useCallback(() => setAccessEnded(false), []);

  const refresh = useCallback(async () => {
    await client.invalidateQueries({ queryKey: ['me'] });
  }, [client]);

  const signOut = useCallback(async () => {
    // Local scope: ends this browser's session even when the server already revoked it.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    // Nothing from this account may stay visible to the next person on this browser.
    client.clear();
    setPendingInvite(null);
  }, [client, setPendingInvite]);

  const state = useMemo<SessionState>(() => {
    if (session === undefined) return { status: 'loading' };
    if (!session) return { status: 'signedOut' };
    if (context.isPending) return { status: 'loading' };
    if (context.isError) {
      return { status: 'error', message: asApiError(context.error).app.message, retry: () => void context.refetch() };
    }
    const actorType = actorTypeOf(session);
    const base: Identity = {
      userId: session.user.id,
      actorType,
      email: actorType === 'owner_email' ? (session.user.email ?? null) : null,
      profile: context.data.profile,
    };
    // The server lists only active memberships to their own member, so a turned-off membership is never seen
    // here: a helper's session is refused (and dropped above), and a turned-off owner reads as no household.
    const active = context.data.memberships.find((m) => m.status === 'active' && m.workspace);
    if (active?.workspace) return { status: 'member', ...base, membership: { ...active, workspace: active.workspace } };
    return { status: 'noHousehold', ...base };
  }, [session, context]);

  const value = useMemo(
    () => ({ state, pendingInvite, setPendingInvite, accessEnded, clearAccessEnded, refresh, signOut }),
    [state, pendingInvite, setPendingInvite, accessEnded, clearAccessEnded, refresh, signOut],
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
    actorType: state.actorType,
    email: state.email,
    contactPhone: state.profile?.contact_phone ?? null,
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
