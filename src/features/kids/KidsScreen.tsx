import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { addDays, formatTime, parseTimeInput } from '@/domain/dates';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { archiveChild, archiveChildRecord, asApiError, type Child, type ChildRecord, type ChildTab, listChildRecords, listChildren, saveChild, saveChildRecord } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Art } from '@/ui/art';
import { Badge, Banner, Button, Card, Chip, type ChipOption, ChipRow, EmptyState, ErrorState, Icon, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { dayHeading, DayList } from '@/ui/parts';
import { Field, Sheet } from '@/ui/forms';

import { KidsEventRow, useKidsTimeline } from './shared';

const { space, radius } = theme;
const CHILD_ART = 68;
type Tab = 'schedule' | ChildTab;
const TABS: ChipOption<Tab>[] = [
  { value: 'schedule', label: 'Schedule', icon: 'calendar-outline' },
  { value: 'school', label: 'School', icon: 'school-outline' },
  { value: 'meals', label: 'Meals', icon: 'silverware-fork-knife' },
  { value: 'medicine', label: 'Medicine', icon: 'pill' },
  { value: 'notes', label: 'Notes', icon: 'note-text-outline' },
];
const TAB_HELP: Record<ChildTab, { empty: string; add: string; title: string; body: string; time: string | null }> = {
  school: { empty: 'Timetable, things to bring, reminders from the teacher.', add: 'Add a school note', title: 'What is it about', body: 'Details', time: 'School starts or ends at' },
  meals: { empty: 'Meal times, what to prepare, what to avoid.', add: 'Add a meal note', title: 'Which meal', body: 'What to prepare, and how', time: 'Meal time' },
  medicine: { empty: 'Your own instructions and reminder times. The app suggests nothing.', add: 'Add a medicine note', title: 'What it is for', body: 'Your instructions, exactly as you want them followed', time: 'Reminder time' },
  notes: { empty: 'Anything worth remembering about this child.', add: 'Add a note', title: 'Title', body: 'Note', time: null },
};

/** Owner's Kids module: pick a child, then the schedule or one of four kinds of record. */
export function KidsScreen() {
  const { workspaceId, today } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const children = useQuery({ queryKey: ['kids', 'children', workspaceId], queryFn: () => listChildren(workspaceId) });
  const timeline = useKidsTimeline();
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('schedule');
  const list = useMemo(() => children.data ?? [], [children.data]);
  const child = list.find((c) => c.id === picked) ?? list[0] ?? null;
  const records = useQuery({ queryKey: ['kids', 'records', child?.id], queryFn: () => listChildRecords(child!.id), enabled: Boolean(child) });
  const helpers = (members.data ?? []).filter((m) => m.role === 'helper' && m.status === 'active');
  const { width, fontScale } = useWindowDimensions();

  // --- child profile sheet ---
  const [profile, setProfile] = useState<{ existing: Child | null } | null>(null);
  const [name, setName] = useState('');
  const [grade, setGrade] = useState('');
  const [school, setSchool] = useState('');
  // --- record sheet ---
  const [editing, setEditing] = useState<{ tab: ChildTab; existing: ChildRecord | null } | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [time, setTime] = useState('');
  const [shared, setShared] = useState<string[]>([]);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inFlight = useRef(false);

  const run = async (label: string, work: () => Promise<unknown>) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setFailure(null);
    setBusy(label);
    try {
      await work();
      setProfile(null);
      setEditing(null);
      await Promise.all([children.refetch(), records.refetch(), refresh()]);
      return true;
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind === 'conflict' || error.kind === 'not_found') void Promise.all([children.refetch(), records.refetch()]);
      if (error.kind === 'validation') setFieldError(error.message);
      else {
        setFailure(error.message);
      }
      return false;
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const openProfile = (existing: Child | null) => {
    setFailure(null);
    setName(existing?.name ?? '');
    setGrade(existing?.grade ?? '');
    setSchool(existing?.school ?? '');
    setFieldError(null);
    setProfile({ existing });
  };
  const saveProfile = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 1 || clean.length > 60) return setFieldError('Enter the child’s name, up to 60 characters.');
    setFieldError(null);
    void run('Saving…', async () => {
      const result = await saveChild(workspaceId, { name: clean, grade: grade.trim(), school: school.trim() }, profile?.existing ?? undefined);
      setPicked(result.child_id);
    });
  };

  const openRecord = (recordTab: ChildTab, existing: ChildRecord | null) => {
    setFailure(null);
    setTitle(existing?.title ?? '');
    setBody(existing?.body ?? '');
    setTime(existing?.time_of_day ? formatTime(existing.time_of_day) : '');
    setShared(existing?.shared ?? []);
    setFieldError(null);
    setEditing({ tab: recordTab, existing });
  };
  const saveRecord = () => {
    if (!child || !editing) return;
    const clean = title.trim().replace(/\s+/g, ' ');
    if (clean.length < 1 || clean.length > 120) return setFieldError('Enter a title of up to 120 characters.');
    const parsed = time.trim() === '' ? null : parseTimeInput(time);
    if (time.trim() !== '' && !parsed) return setFieldError('Enter a time like 7:30 AM, or leave it empty.');
    setFieldError(null);
    void run('Saving…', () => saveChildRecord(child.id, { tab: editing.tab, title: clean, body: body.trim(), time: parsed, sharedWith: shared }, editing.existing ?? undefined));
  };

  // Today and the next three days: enough to plan by, short enough to read.
  const mine = (timeline.data ?? []).filter((o) => o.child_id === child?.id && o.local_date >= today && o.local_date <= addDays(today, 3));
  const days = [...new Set(mine.map((o) => o.local_date))];
  const tabRecords = (records.data ?? []).filter((r) => r.tab === tab);
  const todayCount = mine.filter((o) => o.local_date === today).length;
  // Medicine stays an art-free, plain operational surface, header included.
  const showArt = tab !== 'medicine' && fontScale < 1.35 && width / Math.max(1, fontScale) >= 300;

  if (children.isPending) {
    return (
      <Screen title="Kids" edges={['top']} tabbed>
        <LoadingRows rows={3} label="Loading" />
      </Screen>
    );
  }
  if (children.isError && list.length === 0) {
    return (
      <Screen title="Kids" edges={['top']} tabbed>
        <ErrorState message={asApiError(children.error).app.message} onRetry={() => void children.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen title="Kids" onRefresh={refresh} edges={['top']} tabbed right={<Button label="Add child" variant="tint" icon="plus" compact onPress={() => openProfile(null)} />}>
      {failure ? <Banner message={failure} /> : null}
      {!child ? (
        <EmptyState
          art="kids"
          title="No child added yet"
          body="Add a child to plan their day and keep school, meal and medicine notes in one place. Everything stays private to you until you share it."
          actionLabel="Add a child"
          onAction={() => openProfile(null)}
        />
      ) : (
        <>
          {list.length > 1 ? <ChipRow bleed label="Which child" value={child.id} onChange={setPicked} options={list.map((c) => ({ value: c.id, label: shortName(c.name) || c.name }))} /> : null}
          <View style={styles.child}>
            {showArt ? (
              <View style={styles.childArt}>
                <Art slot="kids" width={CHILD_ART} />
              </View>
            ) : null}
            {/* While the drawing shows, the name block is at least as tall as it, so the footer row starts below it. */}
            <View style={[{ gap: 2 }, showArt && { paddingRight: CHILD_ART, minHeight: CHILD_ART - space[2] }]}>
              <Text variant="heading" style={{ color: color.kidsInk }}>
                {child.name}
              </Text>
              <Text variant="small" style={{ color: color.kidsInk, fontFamily: theme.fonts.bodyMedium }}>
                {[child.grade, child.school].filter(Boolean).join(' · ') || 'No grade or school added'}
              </Text>
            </View>
            <View style={styles.childFoot}>
              {timeline.data ? (
                <View style={styles.childPill}>
                  <Text variant="utility" style={[{ color: color.kidsInk }, theme.tabular]}>
                    {todayCount === 0 ? 'Nothing planned today' : `${todayCount} planned today`}
                  </Text>
                </View>
              ) : null}
              <LinkButton label="Change details" icon="pencil-outline" tone="info" onPress={() => openProfile(child)} />
            </View>
          </View>

          <ChipRow bleed label="Section" value={tab} onChange={setTab} options={TABS} />

          {tab === 'schedule' ? (
            <>
              <Button label="Plan something" variant="secondary" icon="calendar-plus-outline" onPress={() => router.push({ pathname: '/kids-plan/new', params: { child: child.id } })} />
              {timeline.isPending ? (
                <LoadingRows rows={3} label="Loading the schedule" />
              ) : timeline.isError ? (
                <ErrorState message={asApiError(timeline.error).app.message} onRetry={() => void timeline.refetch()} />
              ) : mine.length === 0 ? (
                <EmptyState art="kids" title="Nothing planned for the next few days" body="Add pick-ups, meals, activities or reminders. Assign one to a helper and it appears in their Kids tab." />
              ) : (
                <DayList>
                  {days.map((d) => (
                    <View key={d} style={{ gap: space[2] }}>
                      <SectionLabel>{dayHeading(d, today)}</SectionLabel>
                      {mine
                        .filter((o) => o.local_date === d)
                        .map((o) => (
                          <KidsEventRow key={o.id} event={o} who={o.assignee_membership_id ? shortName(members.byId.get(o.assignee_membership_id)?.display_name) || 'Helper' : 'Not assigned'} />
                        ))}
                    </View>
                  ))}
                </DayList>
              )}
            </>
          ) : (
            <>
              {records.isPending ? (
                <LoadingRows rows={2} label="Loading" />
              ) : records.isError ? (
                <ErrorState message={asApiError(records.error).app.message} onRetry={() => void records.refetch()} />
              ) : tabRecords.length === 0 ? (
                <EmptyState icon={tab === 'medicine' ? 'pill' : tab === 'school' ? 'school-outline' : tab === 'meals' ? 'silverware-fork-knife' : 'note-text-outline'} title="Nothing here yet" body={TAB_HELP[tab].empty} />
              ) : (
                tabRecords.map((r) => (
                  <Card key={r.id} style={{ gap: space[2] }}>
                    <View style={styles.recordHead}>
                      <Text variant="bodyStrong" style={{ flex: 1, minWidth: 120 }}>
                        {r.title}
                      </Text>
                      {r.time_of_day ? (
                        <View style={styles.time}>
                          <Icon name="clock-outline" size={14} tint={color.kidsInk} />
                          <Text variant="utility" style={[{ color: color.kidsInk }, theme.tabular]}>
                            {formatTime(r.time_of_day)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    {r.body ? <Text variant="body">{r.body}</Text> : null}
                    {r.shared.length === 0 ? (
                      <Badge label="Private to you" icon="lock-outline" />
                    ) : (
                      <Badge label={`Shared with ${r.shared.map((id) => shortName(members.byId.get(id)?.display_name) || 'a helper').join(', ')}`} tone="info" icon="account-check-outline" />
                    )}
                    <LinkButton label="Change or share" icon="pencil-outline" onPress={() => openRecord(r.tab, r)} />
                  </Card>
                ))
              )}
              <Button label={TAB_HELP[tab].add} variant="secondary" icon="plus" onPress={() => openRecord(tab, null)} />
              {tab === 'medicine' ? (
                <Text variant="small" tone="muted">
                  These are your own instructions. The app does not advise on medicine, and a reminder marked by a helper means they saw it, not that anything was given.
                </Text>
              ) : null}
            </>
          )}
        </>
      )}

      <Sheet
        visible={Boolean(profile)}
        title={profile?.existing ? 'Change details' : 'Add a child'}
        onClose={() => (busy ? undefined : setProfile(null))}
        footer={
          <>
            <Button label={profile?.existing ? 'Save changes' : 'Add child'} busyLabel={profile ? busy : null} onPress={saveProfile} />
            {profile?.existing ? <Button label="Archive this child" variant="danger" disabled={Boolean(busy)} onPress={() => void run('Archiving…', () => archiveChild(profile.existing!)).then((ok) => ok && setPicked(null))} /> : null}
          </>
        }>
        {failure ? <Banner message={failure} /> : null}
        <Field label="Name" value={name} onChangeText={setName} error={fieldError} autoCapitalize="words" maxLength={60} />
        <Field label="Grade" value={grade} onChangeText={setGrade} optional maxLength={40} />
        <Field label="School" value={school} onChangeText={setSchool} optional maxLength={80} autoCapitalize="words" />
        <Text variant="small" tone="muted">
          No birth date or photo is needed. Helpers see only a first name, and only on what you assign to them.
        </Text>
      </Sheet>

      <Sheet
        visible={Boolean(editing)}
        title={editing?.existing ? 'Change this note' : editing ? TAB_HELP[editing.tab].add : ''}
        onClose={() => (busy ? undefined : setEditing(null))}
        footer={
          <>
            <Button label="Save" busyLabel={editing ? busy : null} onPress={saveRecord} />
            {editing?.existing ? <Button label="Remove this note" variant="danger" disabled={Boolean(busy)} onPress={() => void run('Removing…', () => archiveChildRecord(editing.existing!))} /> : null}
          </>
        }>
        {editing ? (
          <>
            {failure ? <Banner message={failure} /> : null}
            <Field label={TAB_HELP[editing.tab].title} value={title} onChangeText={setTitle} error={fieldError} maxLength={120} />
            <Field label={TAB_HELP[editing.tab].body} value={body} onChangeText={setBody} multiline optional maxLength={2000} />
            {TAB_HELP[editing.tab].time ? <Field label={TAB_HELP[editing.tab].time!} hint="Like 7:30 AM." value={time} onChangeText={setTime} optional maxLength={8} /> : null}
            <View style={{ gap: space[2] }}>
              <Text variant="smallStrong">Who can see this</Text>
              {helpers.length === 0 ? (
                <Text variant="small" tone="muted">
                  Only you. There are no helpers to share with yet.
                </Text>
              ) : (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                  {helpers.map((h) => {
                    const on = shared.includes(h.membership_id);
                    return <Chip key={h.membership_id} role="checkbox" label={shortName(h.display_name) || 'Helper'} selected={on} onPress={() => setShared((s) => (on ? s.filter((x) => x !== h.membership_id) : [...s, h.membership_id]))} />;
                  })}
                </View>
              )}
              <Text variant="small" tone="muted">
                {shared.length === 0 ? 'Private to you.' : 'Shared until you untick the name. Earlier wording is kept in the history for you only.'}
              </Text>
            </View>
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  child: { backgroundColor: color.kids, borderRadius: radius.lg, padding: space[4], gap: space[2], overflow: 'hidden' },
  childArt: { position: 'absolute', right: -6, top: space[2] },
  childFoot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[3], rowGap: 0 },
  childPill: { backgroundColor: color.paper, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1] },
  recordHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: space[2] },
  time: { flexDirection: 'row', alignItems: 'center', gap: space[1], backgroundColor: color.kids, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1], marginLeft: 'auto' },
});
