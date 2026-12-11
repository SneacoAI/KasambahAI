import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { shortName } from '@/domain/greeting';
import { formatPhMobile } from '@/domain/phone';
import { PANTRY_CATEGORIES, PANTRY_CATEGORY_LABEL, type PantryCategory } from '@/domain/quantity';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, listPantryGrants, type Member, type PantryGrant, setMemberStatus, setPantryCategoryGrant } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, Banner, Button, Card, Chip, EmptyState, ErrorState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Sheet, ToggleRow } from '@/ui/forms';
import { Initials } from '@/ui/parts';

const { space } = theme;

type Access = 'none' | 'view' | 'update';
const ACCESS_LABEL: Record<Access, string> = { none: 'Not shared', view: 'Can see', update: 'Can update' };

/**
 * The owner's per-group pantry sharing for one helper. Every change is saved at once and
 * the list is read back from the server. While the grants cannot be read, no controls are
 * shown, so nothing is changed from a guess.
 */
function PantryAccess({ helper }: { helper: Member }) {
  const { workspaceId } = useMember();
  const grants = useQuery({ queryKey: ['pantry', 'grants', workspaceId], queryFn: () => listPantryGrants(workspaceId), refetchOnMount: 'always' });
  const [saving, setSaving] = useState<PantryCategory | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);
  const name = shortName(helper.display_name) || 'this helper';

  const rowFor = (c: PantryCategory, list: PantryGrant[]) => list.find((g) => g.membership_id === helper.membership_id && g.item_id === null && g.category === c);

  const save = async (c: PantryCategory, access: Access, canCreate: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setFailure(null);
    setSaving(c);
    try {
      await setPantryCategoryGrant(workspaceId, helper.membership_id, c, access, access !== 'none' && canCreate);
    } catch (e) {
      setFailure(`${PANTRY_CATEGORY_LABEL[c]} was not changed. ${asApiError(e).app.message}`);
    } finally {
      // Read back what the server holds, whether or not the change went through.
      await grants.refetch();
      inFlight.current = false;
      setSaving(null);
    }
  };

  if (grants.isPending || (grants.isFetching && !grants.isFetchedAfterMount)) return <LoadingRows rows={3} label="Loading pantry access" />;
  if (grants.isError) {
    return <ErrorState message={`Pantry access could not be checked, so it cannot be changed yet. ${asApiError(grants.error).app.message}`} onRetry={() => void grants.refetch()} />;
  }
  const list = grants.data ?? [];
  // While one change is saving, every group's choices are held so nothing is changed from
  // a list that is about to be read back. The handlers ignore presses too, for keyboard use.
  const busy = saving !== null;
  const held = busy ? { opacity: 0.5, pointerEvents: 'none' as const } : null;

  return (
    <View style={{ gap: space[4] }}>
      <Text variant="small" tone="muted">
        Can see shares every item in a group with {name}, including items added later. Can update also lets them change amounts and restock. Can add items lets them add new items with a starting amount, without changing amounts later. Items you share one by one stay shared until you change them on the item.
      </Text>
      {failure ? <Banner message={failure} /> : null}
      {PANTRY_CATEGORIES.map((c) => {
        const row = rowFor(c, list);
        const access: Access = row ? (row.can_update ? 'update' : 'view') : 'none';
        const canCreate = Boolean(row?.can_create);
        const label = PANTRY_CATEGORY_LABEL[c];
        return (
          <View key={c} style={{ gap: space[2] }}>
            <Text variant="bodyStrong">{label}</Text>
            <View style={[{ gap: space[2] }, held]} accessibilityState={{ disabled: busy, busy: saving === c }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel={`${label} access for ${name}`}>
                {(['none', 'view', 'update'] as Access[]).map((a) => (
                  <Chip key={a} label={ACCESS_LABEL[a]} selected={access === a} onPress={() => (busy || access === a ? undefined : void save(c, a, canCreate))} />
                ))}
              </View>
              {access !== 'none' ? (
                <ToggleRow
                  label={`Can add items in ${label}`}
                  description={canCreate ? 'They can add new items here with a starting amount.' : 'Off: they cannot add new items here.'}
                  value={canCreate}
                  onChange={(next) => (busy ? undefined : void save(c, access, next))}
                />
              ) : null}
            </View>
            {saving === c ? (
              <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
                Saving…
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function HelpersList() {
  const { membershipId } = useMember();
  const members = useMembers();
  const refresh = useRefreshHousehold();
  const [target, setTarget] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; reconnect?: string } | null>(null);
  const [pantryFor, setPantryFor] = useState<string | null>(null);

  const change = async () => {
    if (!target) return;
    const turningOff = target.status === 'active';
    setBusy(true);
    setFailure(null);
    setNotice(null);
    try {
      const result = await setMemberStatus(target.membership_id, !turningOff);
      await refresh();
      const who = target.display_name ?? 'This helper';
      setNotice(
        turningOff
          ? {
              message:
                result.unresolved_assignments > 0
                  ? `${who} can no longer open the household and was signed out everywhere. ${result.unresolved_assignments} open ${result.unresolved_assignments === 1 ? 'chore is' : 'chores are'} still assigned to them: reassign from Chores.`
                  : `${who} can no longer open the household and was signed out everywhere.`,
            }
          : result.reconnect_required
            ? { message: `${who} has access again. Show them a Reconnect QR code so they can sign back in.`, reconnect: target.membership_id }
            : { message: `${who} has access again.` },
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
            {[m.job_label, formatPhMobile(m.phone) || 'No mobile number added'].filter(Boolean).join(' · ')}
          </Text>
          <View style={{ marginTop: space[1] }}>
            {m.role === 'owner' ? <Badge label="Owner" tone="info" /> : m.status === 'active' ? <Badge label="Active" tone="done" icon="check" /> : <Badge label="Access off" tone="neutral" />}
          </View>
        </View>
      </View>
      {m.role === 'helper' && m.status === 'active' ? (
        <>
          <Button
            label={pantryFor === m.membership_id ? 'Hide pantry access' : 'Pantry access'}
            icon="package-variant"
            variant="secondary"
            compact
            accessibilityHint="Choose which pantry groups this helper can see, update or add to"
            onPress={() => setPantryFor((open) => (open === m.membership_id ? null : m.membership_id))}
          />
          {pantryFor === m.membership_id ? <PantryAccess helper={m} /> : null}
        </>
      ) : null}
      {m.role === 'helper' && m.status === 'active' ? (
        <Button
          label="Reconnect device"
          icon="qrcode"
          variant="secondary"
          compact
          accessibilityHint="Shows a one-time QR code that signs this helper back in on a new or cleared phone"
          onPress={() => router.push({ pathname: '/invite', params: { mode: 'rebind', membershipId: m.membership_id } })}
        />
      ) : null}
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
      right={<Button label="Add" variant="tint" icon="qrcode" compact onPress={() => router.push('/invite')} accessibilityHint="Shows a QR code for a new helper to scan" />}>
      {failure ? <Banner message={failure} /> : null}
      {notice ? (
        <Banner
          tone="info"
          message={notice.message}
          actionLabel={notice.reconnect ? 'Show Reconnect QR' : undefined}
          onAction={notice.reconnect ? () => router.push({ pathname: '/invite', params: { mode: 'rebind', membershipId: notice.reconnect! } }) : undefined}
        />
      ) : null}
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
                art="joined"
                title="No helpers yet"
                body="Show a QR code. Your helper opens it with their phone camera, enters their name and appears here. No email or password, and nothing for you to approve."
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
            Helpers see only the chores assigned to them and the pantry groups or items you share. They cannot see each other, this list, or anyone&apos;s mobile number.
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
            ? 'They are signed out on every browser right away and cannot open this household, its chores or its photos. Their past work is kept, and you can restore access at any time.'
            : 'Their account and past work come back. To sign in again, they scan a Reconnect QR code you show them next.'}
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
