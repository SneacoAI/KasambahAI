import { Redirect } from 'expo-router';

import { FullLoading } from '@/features/gate';
import { useSession } from '@/lib/session';
import { Button, ErrorState, Screen } from '@/ui/core';

/** The start: sends each person to the one place their verified state allows. */
export default function Start() {
  const { state, pendingInvite, setPendingInvite, accessEnded, signOut } = useSession();

  switch (state.status) {
    case 'loading':
      return <FullLoading label="Opening KasambahAI" brand />;
    case 'signedOut':
      // A QR code scanned on this tab waits to be used, even after a dead session was dropped.
      if (pendingInvite) return <Redirect href="/join-confirm" />;
      return <Redirect href={accessEnded ? '/inactive' : '/welcome'} />;
    case 'error':
      return (
        <Screen title="KasambahAI">
          <ErrorState message={state.message} onRetry={state.retry} />
          <Button
            label="Sign out"
            variant="quiet"
            onPress={() => {
              // The same person just scanned this code here; signing out must not throw it away.
              const kept = pendingInvite;
              void signOut().then(() => kept && setPendingInvite(kept));
            }}
          />
        </Screen>
      );
    case 'noHousehold':
      // Only an owner email account may start a household; a QR helper without one scans again.
      if (pendingInvite) return <Redirect href="/join-confirm" />;
      return <Redirect href={state.actorType === 'owner_email' ? '/setup' : '/join'} />;
    case 'member':
      return <Redirect href={state.membership.role === 'owner' ? '/home' : '/tasks'} />;
  }
}
