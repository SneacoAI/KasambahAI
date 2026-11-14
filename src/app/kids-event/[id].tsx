import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatInstantTime, formatTime, relativeDay } from '@/domain/dates';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { EVENT_STATUS, KIND_LABEL } from '@/features/kids/shared';
import { asApiError, type ChildOccurrence, completeChildEvent, fetchChildOccurrence, reopenChildEvent } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Badge, Banner, Button, ErrorState, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';
import { SuccessMoment } from '@/ui/parts';

const { space } = theme;

function EventDetail({ event, onChanged }: { event: ChildOccurrence; onChanged: () => Promise<unknown> }) {
  const { isOwner, membershipId, today, timezone } = useMember();
  const members = useMembers();
  const medicine = event.kind === 'medicine';
  const mine = event.assignee_membership_id === membershipId;
  const status = EVENT_STATUS[event.status];
  const [note, setNote] = useState('');
  const [reopening, setReopening] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const run = async (label: string, work: () => Promise<unknown>) => {
    setFailure(null);
    setBusy(label);
    try {
      await work();
      setReopening(false);
      await onChanged();
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind === 'conflict' || error.kind === 'not_found') void onChanged();
      setReopening(false);
      setFailure(error.message);
    } finally {
      setBusy(null);
    }
  };

  const canFinish = event.status === 'scheduled' && (mine || isOwner);
  const assignee = event.assignee_membership_id ? shortName(members.byId.get(event.assignee_membership_id)?.display_name) || (mine ? 'You' : 'A helper') : 'Not assigned';

  return (
    <Screen
      title={event.title}
      back
      onRefresh={onChanged}
      footer={
        canFinish ? (
          <Button
            label={medicine ? 'Acknowledge reminder' : 'Mark as done'}
            icon={medicine ? 'eye-check-outline' : 'check'}
            busyLabel={reopening ? null : busy}
            onPress={() => void run('Saving…', () => completeChildEvent(event, note.trim()))}
          />
        ) : undefined
      }>
      <View style={{ gap: space[2] }}>
        <Badge label={status.label} tone={status.tone} icon={status.icon} />
        <Text variant="body" tone="muted">
          {[event.child_name, KIND_LABEL[event.kind], `${relativeDay(event.local_date, today)} ${formatTime(event.start_time)}`, isOwner ? assignee : null].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {failure ? <Banner message={failure} /> : null}

      {event.status === 'done' ? (
        <SuccessMoment tone="done" icon="check-bold" title="Tapos na." body={event.completed_at ? `Marked done at ${formatInstantTime(event.completed_at, timezone)}.` : 'Marked done.'} />
      ) : null}
      {event.status === 'acknowledged' ? (
        <SuccessMoment
          tone="waiting"
          icon="eye-check-outline"
          title="Reminder acknowledged"
          body={`${event.completed_at ? `Seen at ${formatInstantTime(event.completed_at, timezone)}. ` : ''}This records that the reminder was seen. It is not a record that medicine was given.`}
        />
      ) : null}

      <View style={{ gap: space[2] }}>
        <SectionLabel>{isOwner ? 'Instructions for whoever does this' : 'What the owner asked'}</SectionLabel>
        <Text variant="body">{event.instructions.trim() ? event.instructions : 'No extra instructions.'}</Text>
      </View>
      {event.note ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>Note left</SectionLabel>
          <Text variant="body">“{event.note}”</Text>
        </View>
      ) : null}

      {canFinish ? (
        <>
          {medicine ? (
            <Banner tone="info" message="Acknowledging means you saw this reminder. Follow the owner's instructions exactly; the app does not advise on medicine and does not record a dose." />
          ) : null}
          <Field label="Note for the owner" value={note} onChangeText={setNote} optional multiline maxLength={300} />
        </>
      ) : null}

      {isOwner ? (
        <View style={{ gap: space[1] }}>
          <SectionLabel>Owner actions</SectionLabel>
          {event.status === 'done' || event.status === 'acknowledged' ? (
            <LinkButton
              label="Reopen this"
              icon="backup-restore"
              onPress={() => {
                setReason('');
                setReasonError(null);
                setReopening(true);
              }}
            />
          ) : null}
          <LinkButton label="Change the plan" icon="pencil-outline" onPress={() => router.push({ pathname: '/kids-plan/new', params: { child: event.child_id, series: event.series_id } })} />
        </View>
      ) : null}

      <Sheet
        visible={reopening}
        title="Reopen this?"
        onClose={() => (busy ? undefined : setReopening(false))}
        footer={
          <Button
            label="Reopen"
            busyLabel={reopening ? busy : null}
            onPress={() => {
              if (reason.trim() === '') return setReasonError('Add a short reason.');
              void run('Saving…', () => reopenChildEvent(event, reason.trim()));
            }}
          />
        }>
        <Text variant="body" tone="muted">
          It goes back to &quot;to do&quot;. The earlier mark and your reason stay in the household&apos;s record.
        </Text>
        <Field label="Why is it reopened?" value={reason} onChangeText={setReason} error={reasonError} multiline maxLength={300} />
      </Sheet>
    </Screen>
  );
}

function EventRoute({ id }: { id: string }) {
  const refresh = useRefreshHousehold();
  const event = useQuery({ queryKey: ['kids', 'event', id], queryFn: () => fetchChildOccurrence(id), refetchInterval: 30_000 });
  const onChanged = async () => {
    await Promise.all([event.refetch(), refresh()]);
  };
  if (event.isPending) {
    return (
      <Screen title="Kids" back>
        <LoadingRows rows={3} label="Loading" />
      </Screen>
    );
  }
  if (!event.data || event.data.status === 'cancelled') {
    const error = event.isError ? asApiError(event.error).app : null;
    return (
      <Screen title="Kids" back>
        <ErrorState permission={!error || error.kind !== 'network'} message={error?.message ?? 'This is no longer assigned to you, or the plan changed.'} onRetry={error ? () => void event.refetch() : undefined} />
      </Screen>
    );
  }
  return <EventDetail key={`${id}:${event.data.row_version}`} event={event.data} onChanged={onChanged} />;
}

export default function KidsEventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MemberGate>{typeof id === 'string' ? <EventRoute id={id} /> : null}</MemberGate>;
}
