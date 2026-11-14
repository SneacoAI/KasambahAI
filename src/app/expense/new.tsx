import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';

import { ExpenseForm } from '@/features/expenses/ExpenseForm';
import { MemberGate } from '@/features/gate';
import { asApiError, fetchExpenseDetail } from '@/lib/api';
import { useMember } from '@/lib/session';
import { ErrorState, LoadingRows, Screen } from '@/ui/core';

/** Correcting an expense always starts from the latest saved version, never a cached one. */
function FixExpense({ id }: { id: string }) {
  const { membershipId } = useMember();
  const detail = useQuery({ queryKey: ['expense-fix', id], queryFn: () => fetchExpenseDetail(id), staleTime: 0, gcTime: 0 });
  if (detail.isPending) {
    return (
      <Screen title="Correct this expense" back>
        <LoadingRows rows={3} label="Loading the expense" />
      </Screen>
    );
  }
  const expense = detail.data?.expense;
  if (!expense || expense.status !== 'needs_correction' || expense.submitter_membership_id !== membershipId) {
    return (
      <Screen title="Correct this expense" back>
        <ErrorState
          permission={!detail.isError}
          message={detail.isError ? asApiError(detail.error).app.message : 'This expense is not waiting for a correction from you. Reload to see where it stands.'}
          onRetry={detail.isError ? () => void detail.refetch() : undefined}
        />
      </Screen>
    );
  }
  return <ExpenseForm key={expense.row_version} fix={expense} />;
}

export default function NewExpenseRoute() {
  const { fix } = useLocalSearchParams<{ fix?: string }>();
  return <MemberGate>{typeof fix === 'string' && fix ? <FixExpense id={fix} /> : <ExpenseForm />}</MemberGate>;
}
