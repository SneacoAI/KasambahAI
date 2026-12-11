import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { canSubmit, isOverdue } from '@/domain/chores';
import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { useHelperPanel } from '@/features/chores/HelperPanel';
import { useOwnerPanel } from '@/features/chores/OwnerPanel';
import { MemberGate } from '@/features/gate';
import { asApiError, fetchOccurrenceDetail, type Member, type OccurrenceDetail } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Card, ErrorState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { choreMeta, PhotoStrip, PrivatePhoto, StatusBadge, SuccessMoment } from '@/ui/parts';

const { space } = theme;

function useWhen() {
  const { today, timezone } = useMember();
  return (iso: string) => `${relativeDay(instantLocalDate(iso, timezone), today)} ${formatInstantTime(iso, timezone)}`;
}

/** Everything both roles read: what was asked, what was sent, what was decided. */
function Layout({ detail, forOwner, assigneeName, actions, footer }: { detail: OccurrenceDetail; forOwner: boolean; assigneeName: string | null; actions?: ReactNode; footer?: ReactNode }) {
  const { today, timezone } = useMember();
  const refresh = useRefreshHousehold();
  const when = useWhen();
  const o = detail.occurrence;
  const latest = detail.submissions[0] ?? null;
  const earlier = detail.submissions.slice(1);
  const openIssue = detail.issues.find((i) => !i.resolved_at) ?? null;
  const latestRedo = detail.reviews.find((r) => r.decision === 'redo') ?? null;

  return (
    <Screen title={o.title} back onRefresh={refresh} footer={footer}>
      <View style={{ gap: space[2] }}>
        <StatusBadge status={o.status} forOwner={forOwner} late={isOverdue(o)} />
        <Text variant="body" tone="muted">
          {choreMeta(o, today, timezone, forOwner ? assigneeName : null)}
        </Text>
      </View>

      {o.status === 'needs_review' && !forOwner ? (
        <SuccessMoment tone="waiting" icon="send-check-outline" title="Naipadala na." body="Sent. The owner will review it; you do not need to do anything now." />
      ) : null}
      {o.status === 'completed' && !forOwner ? <SuccessMoment tone="done" icon="check" title="Tapos na. Salamat." body={o.completed_at ? `Done ${when(o.completed_at).replace(/^[A-Z]/, (c) => c.toLowerCase())}.` : 'Done.'} /> : null}
      {o.status === 'redo_requested' ? <Banner message={`Redo requested: ${o.redo_reason || latestRedo?.comment || 'see the owner’s note.'}`} /> : null}
      {o.status === 'skipped' ? <Banner tone="info" message={`Skipped${o.skip_reason ? `: ${o.skip_reason}` : '.'} It is not counted as done or late.`} /> : null}
      {openIssue ? (
        <Card style={{ backgroundColor: color.dangerTint, borderColor: color.dangerTint }}>
          <Text variant="utility" tone="danger">
            Problem reported · {when(openIssue.created_at)}
          </Text>
          <Text variant="body" style={{ color: color.danger }}>
            {openIssue.reason}
          </Text>
          {openIssue.photo ? <PrivatePhoto objectPath={openIssue.photo.object_path} label="Photo of the problem" size="full" /> : null}
          {!forOwner ? (
            <Text variant="small" style={{ color: color.danger }}>
              The owner has been told. If it gets sorted, you can still send your photo below.
            </Text>
          ) : null}
        </Card>
      ) : null}

      <Card style={{ gap: space[2] }}>
        <SectionLabel>What to do</SectionLabel>
        <Text variant="body">{o.instructions.trim() ? o.instructions : 'No extra instructions for this chore.'}</Text>
        <Text variant="small" tone="muted">
          {o.photo_required ? 'A photo is needed to finish.' : 'A photo is optional.'} {o.review_required ? 'The owner reviews it before it counts as done.' : ''}
        </Text>
      </Card>

      {detail.references.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>How it should look</SectionLabel>
          <PhotoStrip photos={detail.references} label="Reference photo" />
        </View>
      ) : null}

      {latest ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>{`Sent ${when(latest.submitted_at)}`}</SectionLabel>
          {latest.photos.length === 1 ? (
            <PrivatePhoto objectPath={latest.photos[0].object_path} label="Photo of the finished chore" size="full" />
          ) : (
            <PhotoStrip photos={latest.photos} label="Photo of the finished chore" />
          )}
          {latest.photos.length === 0 ? (
            <Text variant="body" tone="muted">
              Marked done without a photo.
            </Text>
          ) : null}
          {latest.note ? <Text variant="body">“{latest.note}”</Text> : null}
        </View>
      ) : null}

      {actions}

      {earlier.length > 0 || detail.reviews.length > 0 || detail.issues.some((i) => i.resolved_at) ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>History</SectionLabel>
          <Card style={{ gap: space[3] }}>
            {detail.reviews.map((r) => (
              <View key={r.id} style={{ gap: 2 }}>
                <Text variant="smallStrong">{r.decision === 'approve' ? 'Approved by the owner' : 'Redo requested by the owner'}</Text>
                {r.comment ? <Text variant="small">“{r.comment}”</Text> : null}
                <Text variant="small" tone="muted">
                  {when(r.decided_at)}
                </Text>
              </View>
            ))}
            {detail.issues
              .filter((i) => i.resolved_at)
              .map((i) => (
                <View key={i.id} style={{ gap: 2 }}>
                  <Text variant="smallStrong">Problem sorted</Text>
                  <Text variant="small">“{i.reason}”</Text>
                  {i.resolution_note ? <Text variant="small">Owner: “{i.resolution_note}”</Text> : null}
                  <Text variant="small" tone="muted">
                    {when(i.resolved_at!)}
                  </Text>
                </View>
              ))}
            {earlier.map((s) => (
              <View key={s.id} style={{ gap: space[2] }}>
                <Text variant="smallStrong">Earlier submission · sent {when(s.submitted_at)}</Text>
                <PhotoStrip photos={s.photos} label="Earlier photo" />
                {s.note ? <Text variant="small">“{s.note}”</Text> : null}
              </View>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function HelperView({ detail, onChanged }: { detail: OccurrenceDetail; onChanged: () => Promise<unknown> }) {
  const helper = useHelperPanel(detail.occurrence, onChanged);
  const open = canSubmit(detail.occurrence.status);
  return <Layout detail={detail} forOwner={false} assigneeName={null} actions={open ? helper.body : null} footer={open ? helper.footer : null} />;
}

function OwnerView({ detail, members, onChanged }: { detail: OccurrenceDetail; members: Member[]; onChanged: () => Promise<unknown> }) {
  const { membershipId } = useMember();
  const o = detail.occurrence;
  const owner = useOwnerPanel(o, members, onChanged);
  const helper = useHelperPanel(o, onChanged);
  // An owner can also be the one doing the chore.
  const mine = o.assignee_membership_id === membershipId && canSubmit(o.status);
  const assigneeName = members.find((m) => m.membership_id === o.assignee_membership_id)?.display_name ?? null;
  return (
    <Layout
      detail={detail}
      forOwner
      assigneeName={assigneeName}
      actions={
        <>
          {mine ? helper.body : null}
          {owner.body}
        </>
      }
      footer={owner.footer ?? (mine ? helper.footer : null)}
    />
  );
}

function Detail({ id }: { id: string }) {
  const { isOwner } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const detail = useQuery({ queryKey: ['occurrence', id], queryFn: () => fetchOccurrenceDetail(id), refetchInterval: 20_000 });
  const onChanged = async () => {
    await Promise.all([detail.refetch(), refresh()]);
  };

  if (detail.isPending || (isOwner && members.isPending)) {
    return (
      <Screen title="Chore" back>
        <LoadingRows rows={3} label="Loading the chore" />
      </Screen>
    );
  }
  if (detail.isError && !detail.data) {
    const error = asApiError(detail.error).app;
    return (
      <Screen title="Chore" back>
        <ErrorState message={error.message} permission={error.kind === 'permission' || error.kind === 'not_found'} onRetry={() => void detail.refetch()} />
      </Screen>
    );
  }
  if (!detail.data) {
    // The server returned nothing: it was reassigned, archived, or access was removed.
    return (
      <Screen title="Chore" back>
        <ErrorState permission message="This is no longer available to you. It may have been removed or reassigned." />
      </Screen>
    );
  }
  // Remount the action panels when the chore's version changes, so nothing acts on an old state.
  const key = `${detail.data.occurrence.id}:${detail.data.occurrence.row_version}`;
  return isOwner ? (
    <OwnerView key={key} detail={detail.data} members={members.data ?? []} onChanged={onChanged} />
  ) : (
    <HelperView key={key} detail={detail.data} onChanged={onChanged} />
  );
}

export default function OccurrenceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MemberGate>{typeof id === 'string' ? <Detail id={id} /> : null}</MemberGate>;
}
