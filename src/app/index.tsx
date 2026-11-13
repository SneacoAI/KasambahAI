import { Redirect } from 'expo-router';

import { FullLoading } from '@/features/gate';
import { useSession } from '@/lib/session';
import { Button, ErrorState, Screen } from '@/ui/core';

/** The start: sends each person to the one place their verified state allows. */
export default function Start() {
  const { state, pendingInvite, signOut } = useSession();

  switch (state.status) {
    case 'loading':
      return <FullLoading label="Opening KasambahAI" />;
    case 'signedOut':
      return <Redirect href="/welcome" />;
    case 'error':
      return (
        <Screen title="KasambahAI">
          <ErrorState message={state.message} onRetry={state.retry} />
          <Button label="Sign out" variant="quiet" onPress={() => void signOut()} />
        </Screen>
      );
    case 'noHousehold':
      return <Redirect href={pendingInvite ? '/join-confirm' : '/setup'} />;
    case 'inactive':
      return <Redirect href="/inactive" />;
    case 'member':
      return <Redirect href={state.membership.role === 'owner' ? '/home' : '/tasks'} />;
  }
}
