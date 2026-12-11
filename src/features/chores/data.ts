import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { isDueToday, isUnresolved, type OccurrenceLike } from '@/domain/chores';
import { addDays, type LocalDate } from '@/domain/dates';
import { listMembers, listOccurrences, listOpenOccurrencesBefore, type Member, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';

/** How far back completed work stays listed, and how far ahead chores are generated. */
const DAYS_BACK = 30;
const DAYS_AHEAD = 14;

/**
 * The household's chores as this person may see them. The server filters: an owner
 * receives every chore, a helper only their own.
 *
 * For the owner, chores from before the window that are still open (to do, blocked, waiting
 * for review, sent back) are added, so cross-day work does not drop out of Home and Chores
 * after 30 days. That extra list is capped at OLDER_OPEN_LIMIT, newest first.
 */
export function useOccurrences() {
  const { workspaceId, today, isOwner } = useMember();
  return useQuery({
    queryKey: ['occurrences', workspaceId, today, isOwner],
    queryFn: async () => {
      const from = addDays(today, -DAYS_BACK);
      const [older, recent] = await Promise.all([
        isOwner ? listOpenOccurrencesBefore(workspaceId, from) : Promise.resolve([] as Occurrence[]),
        listOccurrences(workspaceId, from, addDays(today, DAYS_AHEAD)),
      ]);
      // Oldest first, like the window list.
      return [...older].reverse().concat(recent);
    },
    // The other person's phone changes this list; keep it fresh while the screen is open.
    refetchInterval: 20_000,
  });
}

/** Owner only: the server refuses this call for helpers. */
export function useMembers() {
  const { workspaceId, isOwner } = useMember();
  const query = useQuery({
    queryKey: ['members', workspaceId],
    queryFn: () => listMembers(workspaceId),
    enabled: isOwner,
    refetchInterval: 20_000,
  });
  const byId = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of query.data ?? []) map.set(m.membership_id, m);
    return map;
  }, [query.data]);
  return { ...query, byId };
}

export function useRefreshHousehold() {
  const client = useQueryClient();
  const { workspaceId } = useMember();
  return useCallback(
    () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ['occurrences', workspaceId] }),
        client.invalidateQueries({ queryKey: ['occurrence'] }),
        client.invalidateQueries({ queryKey: ['home', workspaceId] }),
        client.invalidateQueries({ queryKey: ['activity', workspaceId] }),
        client.invalidateQueries({ queryKey: ['members', workspaceId] }),
        client.invalidateQueries({ queryKey: ['notifications', workspaceId] }),
        client.invalidateQueries({ queryKey: ['expenses', workspaceId] }),
        client.invalidateQueries({ queryKey: ['expense-summary', workspaceId] }),
        client.invalidateQueries({ queryKey: ['expense'] }),
        client.invalidateQueries({ queryKey: ['pantry'] }),
        client.invalidateQueries({ queryKey: ['kids'] }),
      ]),
    [client, workspaceId],
  );
}

export type OwnerListFilter = 'today' | 'upcoming' | 'needs_review' | 'completed';

/**
 * The owner's Chores filters. "Today" uses the same rule as the Home figure (everything
 * due today that was not skipped) and also keeps open work from earlier days in view.
 */
export function matchesOwnerList(o: OccurrenceLike, filter: OwnerListFilter, today: LocalDate): boolean {
  switch (filter) {
    case 'today':
      return isDueToday(o, today) || (o.local_date < today && isUnresolved(o.status));
    case 'upcoming':
      return o.local_date > today && isUnresolved(o.status);
    case 'needs_review':
      return o.status === 'needs_review';
    case 'completed':
      return o.status === 'completed';
  }
}

const OPEN_ORDER: Record<Occurrence['status'], number> = {
  blocked: 0,
  needs_review: 1,
  redo_requested: 2,
  pending: 3,
  completed: 4,
  skipped: 5,
};

/** Work that needs someone first, then by due time. Completed lists run newest first. */
export function sortForList(list: Occurrence[], newestFirst = false): Occurrence[] {
  return [...list].sort((a, b) => {
    if (newestFirst) return (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at);
    return OPEN_ORDER[a.status] - OPEN_ORDER[b.status] || a.due_at.localeCompare(b.due_at);
  });
}
