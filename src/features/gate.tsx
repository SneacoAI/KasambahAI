import { Redirect } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

import { type SessionState, useSession } from '@/lib/session';
import { theme } from '@/theme';
import { BrandSeal } from '@/ui/brand';
import { LoadingRows, Screen } from '@/ui/core';

type Status = SessionState['status'];

export function FullLoading({ label = 'Loading', brand }: { label?: string; brand?: boolean }) {
  return (
    <Screen scroll={false}>
      <View style={{ paddingTop: 96, gap: theme.space[6] }}>
        {brand ? <BrandSeal size={48} /> : null}
        <LoadingRows rows={3} label={label} />
      </View>
    </Screen>
  );
}

/**
 * Keeps a screen for the people it is meant for and sends everyone else to the start,
 * which routes them by their real state. This is navigation, not security: every read and
 * write is checked again by the server, whatever screen it came from.
 */
export function Gate({ allow, ownerOnly, children }: PropsWithChildren<{ allow: Status[]; ownerOnly?: boolean }>) {
  const { state } = useSession();
  if (state.status === 'loading') return <FullLoading />;
  if (!allow.includes(state.status)) return <Redirect href="/" />;
  if (ownerOnly && (state.status !== 'member' || state.membership.role !== 'owner')) return <Redirect href="/" />;
  return <>{children}</>;
}

/** Shorthand for screens inside a household. */
export function MemberGate({ ownerOnly, children }: PropsWithChildren<{ ownerOnly?: boolean }>) {
  return (
    <Gate allow={['member']} ownerOnly={ownerOnly}>
      {children}
    </Gate>
  );
}
