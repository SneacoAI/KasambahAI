import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatPhMobile } from '@/domain/phone';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, type Member, setMemberStatus } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, Banner, Button, Card, EmptyState, ErrorState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Sheet } from '@/ui/forms';
import { Initials } from '@/ui/parts';

const { space } = theme;

function HelpersList() {
  const { membershipId } = useMember();
  const members = useMembers();
  const refresh = useRefreshHousehold();
  const [target, setTarget] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const change = async () => {
    if (!target) return;
    const turningOff = target.status === 'active';
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      const result = await setMemberStatus(target.membership_id, !turningOff);
      await refresh();
      setNotice(
        turningOff
          ? result.unresolved_assignments > 0
            ? `${target.display_name ?? 'This helper'} can no longer open the household. ${result.unresolved_assignments} open ${result.unresolved_assignments === 1 ? 'chore is' : 'chores are'} still assigned to them: reassign from Chores.`
            : `${target.display_name ?? 'This helper'} can no longer open the household.`
          : `${target.display_name ?? 'This helper'} has access again.`,
      );
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(false);
      setTarget(null);
    }
  };

  const list = members.data ?? [];
  const helpers = list.filter((m) => m.role === 'helper');
  const owners = list.filter((m) => m.role === 'owner');
  const turningOff = target?.status === 'active';

  const card = (m: Member) => (
    <Card key={m.membership_id}>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
        <Initials name={m.display_name} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong">
            {m.display_name ?? 'No name yet'}
            {m.membership_id === membershipId ? ' (you)' : ''}
          </Text>
          <Text variant="small" tone="muted">
            {[m.job_label, formatPhMobile(m.phone)].filter(Boolean).join(' · ') || 'Verified number not shown'}
          </Text>
          <View style={{ marginTop: space[1] }}>
            {m.role === 'owner' ? <Badge label="Owner" tone="info" /> : m.status === 'active' ? <Badge label="Active" tone="done" icon="check" /> : <Badge label="Access off" tone="neutral" />}
          </View>
        </View>
      </View>
      {m.role === 'helper' ? (
        m.status === 'active' ? (
          <Button label="Turn off access" variant="danger" compact onPress={() => setTarget(m)} />
        ) : (
          <Button label="Restore access" variant="secondary" compact onPress={() => setTarget(m)} />
        )
      ) : null}
    </Card>
  );

  return (
    <Screen
      title="Helpers"
      back
      onRefresh={refresh}
      footer={<Button label="Add a helper" icon="qrcode" onPress={() => router.push('/helpers/invite')} accessibilityHint="Shows a QR code for the helper to scan" />}>
      {failure ? <Banner message={failure} /> : null}
      {notice ? <Banner tone="info" message={notice} /> : null}
      {members.isPending ? (
        <LoadingRows rows={3} label="Loading helpers" />
      ) : members.isError && list.length === 0 ? (
        <ErrorState message={asApiError(members.error).app.message} permission={asApiError(members.error).app.kind === 'permission'} onRetry={() => void members.refetch()} />
      ) : (
        <>
          <View style={{ gap: space[3] }}>
            <SectionLabel>Helpers</SectionLabel>
            {helpers.length === 0 ? (
              <EmptyState
                icon="account-plus-outline"
                title="No helpers yet"
                body="Show a QR code. Your helper scans it, verifies their own mobile number and appears here. You do not need to approve anything."
              />
            ) : (
              helpers.map(card)
            )}
          </View>
          <View style={{ gap: space[3] }}>
            <SectionLabel>Owner</SectionLabel>
            {owners.map(card)}
          </View>
          <Text variant="small" tone="muted">
            Helpers see only the chores assigned to them. They cannot see each other, this list, or anyone&apos;s mobile number.
          </Text>
        </>
      )}

      <Sheet
        visible={Boolean(target)}
        title={turningOff ? `Turn off access for ${target?.display_name ?? 'this helper'}?` : `Restore access for ${target?.display_name ?? 'this helper'}?`}
        onClose={() => (busy ? undefined : setTarget(null))}
        footer={
          <Button
            label={turningOff ? 'Turn off access' : 'Restore access'}
            variant={turningOff ? 'danger' : 'primary'}
            busyLabel={busy ? 'Saving…' : null}
            onPress={() => void change()}
          />
        }>
        <Text variant="body" style={{ color: color.ink }}>
          {turningOff
            ? 'They will not be able to open this household, its chores or its photos. Their past work is kept, and you can restore access at any time.'
            : 'They will see the chores assigned to them again, using the same mobile number.'}
        </Text>
      </Sheet>
    </Screen>
  );
}

export default function HelpersRoute() {
  return (
    <MemberGate ownerOnly>
      <HelpersList />
    </MemberGate>
  );
}
