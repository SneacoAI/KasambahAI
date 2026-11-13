import { ChoreForm } from '@/features/chores/ChoreForm';
import { useMembers } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError } from '@/lib/api';
import { ErrorState, LoadingRows, Screen } from '@/ui/core';

function NewChore() {
  const members = useMembers();
  if (members.isPending) {
    return (
      <Screen title="Add a chore" back>
        <LoadingRows rows={3} label="Loading the household" />
      </Screen>
    );
  }
  if (members.isError || !members.data) {
    const error = asApiError(members.error).app;
    return (
      <Screen title="Add a chore" back>
        <ErrorState message={error.message} permission={error.kind === 'permission'} onRetry={() => void members.refetch()} />
      </Screen>
    );
  }
  return <ChoreForm members={members.data} />;
}

export default function NewChoreRoute() {
  return (
    <MemberGate ownerOnly>
      <NewChore />
    </MemberGate>
  );
}
