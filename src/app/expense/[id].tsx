import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { addDays, formatDate, formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { CATEGORY_LABEL, EXPENSE_STATUS_LABEL, formatPeso } from '@/domain/money';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { EXPENSE_TONE } from '@/features/expenses/ExpensesScreen';
import { MemberGate } from '@/features/gate';
import { asApiError, type ExpenseDetail, fetchExpenseDetail, type PaymentMethod, reviewExpense, settleExpense, voidExpense } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Badge, Banner, Button, Card, Chip, ErrorState, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';
import { PhotoStrip, PrivatePhoto, SuccessMoment } from '@/ui/parts';

const { space } = theme;
type SheetKind = 'request_correction' | 'decline' | 'pay' | 'void';
const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'gcash', label: 'GCash' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'other', label: 'Other' },
];
const METHOD_LABEL: Record<string, string> = { cash: 'cash', gcash: 'GCash', bank: 'bank transfer', other: 'another way' };
const DECISION: Record<string, string> = { approve: 'Approved by the owner', request_correction: 'Sent back for a correction', decline: 'Declined by the owner', void: 'Voided by the owner' };

function Detail({ detail, onChanged }: { detail: ExpenseDetail; onChanged: () => Promise<unknown> }) {
  const { isOwner, membershipId, today, timezone } = useMember();
  const members = useMembers();
  const e = detail.expense;
  const r = e.current;
  const mine = e.submitter_membership_id === membershipId;
  const when = (iso: string) => `${relativeDay(instantLocalDate(iso, timezone), today)} ${formatInstantTime(iso, timezone)}`;

  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [paidOn, setPaidOn] = useState(today);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // Recording a payment is the one step that must never happen twice.
  const payKey = useRef(Crypto.randomUUID());

  const run = async (label: string, work: () => Promise<unknown>, inSheet: boolean) => {
    setFailure(null);
    setBusy(label);
    try {
      await work();
      setSheet(null);
      await onChanged();
    } catch (err) {
      const error = asApiError(err).app;
      if (error.kind === 'conflict' || error.kind === 'not_found') void onChanged();
      if (inSheet && error.kind === 'validation') setReasonError(error.message);
      else {
        setSheet(null);
        setFailure(error.message);
      }
    } finally {
      setBusy(null);
    }
  };

  const open = (kind: SheetKind) => {
    setReason('');
    setReasonError(null);
    setSheet(kind);
  };

  const confirm = () => {
    const clean = reason.trim();
    if (sheet === 'pay') {
      if (!method) return setReasonError('Choose how it was paid.');
      setReasonError(null);
      return void run('Recording…', () => settleExpense(e, paidOn, method, reference.trim(), payKey.current), true);
    }
    if (clean === '') return setReasonError(sheet === 'void' ? 'Say why this expense is voided.' : 'Say what needs to change, or why it is declined.');
    setReasonError(null);
    if (sheet === 'void') return void run('Saving…', () => voidExpense(e, clean), true);
    if (sheet) void run('Sending…', () => reviewExpense(e, sheet, clean), true);
  };

  const payment = detail.settlements.find((s) => s.kind === 'payment');
  const reversal = detail.settlements.find((s) => s.kind === 'reversal');
  const receipts = detail.revisions[0]?.receipts ?? [];
  const older = detail.revisions.slice(1);
  const submitter = members.byId.get(e.submitter_membership_id)?.display_name ?? null;

  const footer =
    isOwner && e.status === 'pending' ? (
      <>
        <Button label={r ? `Approve ${formatPeso(r.amount_centavos)}` : 'Approve'} icon="check" busyLabel={sheet ? null : busy} onPress={() => void run('Approving…', () => reviewExpense(e, 'approve', ''), false)} />
        <Button label="Ask for a correction" variant="secondary" onPress={() => open('request_correction')} />
      </>
    ) : isOwner && e.status === 'approved' ? (
      <Button label={r ? `Mark ${formatPeso(r.amount_centavos)} as paid` : 'Mark as paid'} icon="receipt-text-check-outline" onPress={() => open('pay')} />
    ) : mine && e.status === 'needs_correction' ? (
      <Button label="Correct and resend" icon="pencil-outline" onPress={() => router.push({ pathname: '/expense/new', params: { fix: e.id } })} />
    ) : null;

  return (
    <Screen title={r ? formatPeso(r.amount_centavos) : 'Expense'} back onRefresh={onChanged} footer={footer}>
      <View style={{ gap: space[2] }}>
        <Badge label={e.status === 'pending' && isOwner ? 'Needs review' : EXPENSE_STATUS_LABEL[e.status]} tone={EXPENSE_TONE[e.status]} icon={e.status === 'paid' ? 'check' : undefined} />
        <Text variant="body" tone="muted">
          {[r ? CATEGORY_LABEL[r.category] : null, r ? `bought ${formatDate(r.purchase_date)}` : null, isOwner ? submitter : null, e.kind === 'household' ? 'household expense' : 'to be paid back'].filter(Boolean).join(' · ')}
        </Text>
      </View>

      {failure ? <Banner message={failure} /> : null}
      {e.status === 'paid' && payment ? (
        <SuccessMoment tone="done" icon="receipt-text-check-outline" title={mine && !isOwner ? 'Bayad na.' : 'Paid'} body={`${formatPeso(payment.amount_centavos)} by ${METHOD_LABEL[payment.method]} on ${formatDate(payment.paid_on)}${payment.reference ? ` · ${payment.reference}` : ''}. Recorded by the owner; this app does not move money.`} />
      ) : null}
      {e.status === 'approved' && !isOwner ? <Banner tone="info" message="Approved. The owner will pay you back and record it here." /> : null}
      {e.status === 'pending' && !isOwner ? <Banner tone="waiting" message="Sent. Waiting for the owner to review it." /> : null}
      {(e.status === 'needs_correction' || e.status === 'declined' || e.status === 'voided') && e.decision_reason ? (
        <Banner tone={e.status === 'needs_correction' ? 'danger' : 'info'} message={`${e.status === 'needs_correction' ? 'Correction asked' : e.status === 'declined' ? 'Declined' : 'Voided'}: ${e.decision_reason}`} />
      ) : null}
      {reversal ? <Banner tone="info" message={`The payment of ${formatPeso(reversal.amount_centavos)} was reversed on ${formatDate(reversal.paid_on)}. Both records are kept.`} /> : null}

      <View style={{ gap: space[2] }}>
        <SectionLabel>What was bought</SectionLabel>
        <Text variant="body">{r?.description}</Text>
        {r?.merchant ? (
          <Text variant="small" tone="muted">
            From {r.merchant}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space[2] }}>
        <SectionLabel>Receipt</SectionLabel>
        {receipts.length === 1 ? <PrivatePhoto objectPath={receipts[0].object_path} label="Receipt photo" size="full" /> : <PhotoStrip photos={receipts} label="Receipt photo" />}
        {receipts.length === 0 ? (
          <Text variant="body" tone="muted">
            No receipt photo. {r?.no_receipt_reason ? `“${r.no_receipt_reason}”` : ''}
          </Text>
        ) : null}
      </View>

      {isOwner && (e.status === 'pending' || e.status === 'approved' || e.status === 'paid') ? (
        <View style={{ gap: space[1] }}>
          <SectionLabel>Other actions</SectionLabel>
          {e.status === 'pending' ? <LinkButton label="Decline this expense" icon="close-circle-outline" tone="danger" onPress={() => open('decline')} /> : null}
          {e.status !== 'pending' ? <LinkButton label="Void this expense" icon="cancel" tone="danger" onPress={() => open('void')} /> : null}
        </View>
      ) : null}

      {detail.decisions.length > 0 || older.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>History</SectionLabel>
          <Card>
            {detail.decisions.map((d) => (
              <View key={d.id} style={{ gap: 2 }}>
                <Text variant="smallStrong">{DECISION[d.decision]}</Text>
                {d.reason ? <Text variant="small">“{d.reason}”</Text> : null}
                <Text variant="small" tone="muted">
                  {when(d.created_at)}
                </Text>
              </View>
            ))}
            {older.map((o) => (
              <View key={o.id} style={{ gap: 2 }}>
                <Text variant="smallStrong">
                  Earlier version {o.revision_no}: {formatPeso(o.amount_centavos)}
                </Text>
                <Text variant="small">{o.description}</Text>
                <Text variant="small" tone="muted">
                  Sent {when(o.created_at)}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <Sheet
        visible={Boolean(sheet)}
        title={sheet === 'pay' ? 'Record the payment' : sheet === 'void' ? 'Void this expense?' : sheet === 'decline' ? 'Decline this expense?' : 'Ask for a correction'}
        onClose={() => (busy ? undefined : setSheet(null))}
        footer={
          <Button
            label={sheet === 'pay' ? 'Record as paid' : sheet === 'void' ? 'Void expense' : sheet === 'decline' ? 'Decline expense' : 'Send back'}
            variant={sheet === 'void' || sheet === 'decline' ? 'danger' : 'primary'}
            busyLabel={sheet ? busy : null}
            onPress={confirm}
          />
        }>
        {sheet === 'pay' ? (
          <>
            <Text variant="body" tone="muted">
              This records that you paid {r ? formatPeso(r.amount_centavos) : 'it'} yourself. The app does not send any money.
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Paid on">
              <Chip label="Today" selected={paidOn === today} onPress={() => setPaidOn(today)} />
              <Chip label="Yesterday" selected={paidOn === addDays(today, -1)} onPress={() => setPaidOn(addDays(today, -1))} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="How it was paid">
              {METHODS.map((m) => (
                <Chip key={m.value} label={m.label} selected={method === m.value} onPress={() => (setMethod(m.value), setReasonError(null))} />
              ))}
            </View>
            {reasonError ? (
              <Text variant="small" tone="danger" accessibilityRole="alert">
                {reasonError}
              </Text>
            ) : null}
            <Field label="Reference" hint="Like a GCash reference number." value={reference} onChangeText={setReference} optional maxLength={80} />
          </>
        ) : (
          <>
            <Text variant="body" tone="muted">
              {sheet === 'void'
                ? 'It stops counting as spending. Nothing is erased: the expense, and any payment recorded, stay in the history.'
                : sheet === 'decline'
                  ? 'The helper is told it was declined, with your reason. It will not count as spending.'
                  : 'It goes back to the helper with your note. They correct it and send it again.'}
            </Text>
            <Field label={sheet === 'request_correction' ? 'What needs to change?' : 'Reason'} value={reason} onChangeText={setReason} error={reasonError} multiline maxLength={300} />
          </>
        )}
      </Sheet>
    </Screen>
  );
}

function ExpenseRoute({ id }: { id: string }) {
  const refresh = useRefreshHousehold();
  const detail = useQuery({ queryKey: ['expense', id], queryFn: () => fetchExpenseDetail(id), refetchInterval: 30_000 });
  const onChanged = async () => {
    await Promise.all([detail.refetch(), refresh()]);
  };
  if (detail.isPending) {
    return (
      <Screen title="Expense" back>
        <LoadingRows rows={3} label="Loading the expense" />
      </Screen>
    );
  }
  if (!detail.data) {
    const error = detail.isError ? asApiError(detail.error).app : null;
    return (
      <Screen title="Expense" back>
        <ErrorState permission={!error || error.kind !== 'network'} message={error?.message ?? 'This is no longer available to you.'} onRetry={error ? () => void detail.refetch() : undefined} />
      </Screen>
    );
  }
  return <Detail key={`${id}:${detail.data.expense.row_version}`} detail={detail.data} onChanged={onChanged} />;
}

export default function ExpenseDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MemberGate>{typeof id === 'string' ? <ExpenseRoute id={id} /> : null}</MemberGate>;
}
