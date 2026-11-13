import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';

import { ChoreForm } from '@/features/chores/ChoreForm';
import { useMembers } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, fetchTask } from '@/lib/api';
import { ErrorState, LoadingRows, Screen } from '@/ui/core';

function EditChore({ taskId }: { taskId: string }) {
  const members = useMembers();
  // Always edit the latest saved version, never a cached one.
  const task = useQuery({ queryKey: ['task', taskId], queryFn: () => fetchTask(taskId), staleTime: 0, gcTime: 0 });

  if (members.isPending || task.isPending) {
    return (
      <Screen title="Change chore" back>
        <LoadingRows rows={3} label="Loading the chore" />
      </Screen>
    );
  }
  if (members.isError || task.isError || !members.data) {
    const error = asApiError(members.error ?? task.error).app;
    return (
      <Screen title="Change chore" back>
        <ErrorState
          message={error.message}
          permission={error.kind === 'permission'}
          onRetry={() => {
            void members.refetch();
            void task.refetch();
          }}
        />
      </Screen>
    );
  }
  if (!task.data || task.data.archived_at) {
    return (
      <Screen title="Change chore" back>
        <ErrorState permission message={task.data ? 'This chore was archived and can no longer be changed.' : 'This is no longer available to you. It may have been removed.'} />
      </Screen>
    );
  }
  // Remount the form when a newer version arrives, so it never saves over it with stale values.
  return <ChoreForm key={task.data.row_version} members={members.data} task={task.data} />;
}

export default function EditChoreRoute() {
  const { taskId } = useLocalSearchParams<{ taskId: string }>();
  return <MemberGate ownerOnly>{typeof taskId === 'string' ? <EditChore taskId={taskId} /> : null}</MemberGate>;
}
