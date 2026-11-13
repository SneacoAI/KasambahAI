import { Gate } from '@/features/gate';
import { useSession } from '@/lib/session';
import { Banner, Button, Screen, Text } from '@/ui/core';

function InactiveScreen() {
  const { refresh, signOut } = useSession();
  return (
    <Screen
      title="Access turned off"
      footer={
        <>
          <Button label="Check again" icon="refresh" onPress={() => void refresh()} />
          <Button label="Sign out" variant="quiet" onPress={() => void signOut()} />
        </>
      }>
      <Banner tone="waiting" message="The owner turned off your access to this household. You cannot see its chores or photos now." />
      <Text variant="body" tone="muted">
        If this is a mistake, ask the owner to open Helpers and restore your access. Your past work is kept.
      </Text>
    </Screen>
  );
}

export default function Inactive() {
  return (
    <Gate allow={['inactive']}>
      <InactiveScreen />
    </Gate>
  );
}
