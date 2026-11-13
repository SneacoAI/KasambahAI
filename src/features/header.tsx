import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { listNotifications } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { IconButton, styles as core } from '@/ui/core';
import { Initials } from '@/ui/parts';

export function useNotifications() {
  const { workspaceId } = useMember();
  return useQuery({
    queryKey: ['notifications', workspaceId],
    queryFn: () => listNotifications(workspaceId),
    refetchInterval: 30_000,
  });
}

/** Inbox and profile, the same on every dashboard. */
export function HeaderActions() {
  const { profile } = useMember();
  const inbox = useNotifications();
  const unread = (inbox.data ?? []).filter((n) => !n.read_at).length;
  return (
    <View style={{ flexDirection: 'row', gap: theme.space[2], alignItems: 'center' }}>
      <IconButton icon="bell-outline" label="Inbox" badge={unread} onPress={() => router.push('/inbox')} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Your account"
        onPress={() => router.push('/account')}
        style={({ focused }: { pressed: boolean; focused?: boolean }) => [{ borderRadius: theme.tap.min / 2 }, focused && core.focus]}>
        <Initials name={profile?.display_name} />
      </Pressable>
    </View>
  );
}
