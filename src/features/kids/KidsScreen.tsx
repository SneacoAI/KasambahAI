import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { addDays, formatTime, parseTimeInput, relativeDay } from '@/domain/dates';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { archiveChild, archiveChildRecord, asApiError, type Child, type ChildRecord, type ChildTab, listChildRecords, listChildren, saveChild, saveChildRecord } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, ErrorState, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';

import { KidsEventRow, useKidsTimeline } from './shared';

const { space } = theme;
type Tab = 'schedule' | ChildTab;
const TABS: { value: Tab; label: string }[] = [
  { value: 'schedule', label: 'Schedule' },
  { value: 'school', label: 'School' },
  { value: 'meals', label: 'Meals' },
  { value: 'medicine', label: 'Medicine' },
  { value: 'notes', label: 'Notes' },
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

  const run = async (label: string, work: () => Promise<unknown>) => {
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
        setProfile(null);
        setEditing(null);
        setFailure(error.message);
      }
      return false;
    } finally {
      setBusy(null);
    }
  };

  const openProfile = (existing: Child | null) => {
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
    <Screen title="Kids" onRefresh={refresh} edges={['top']} tabbed right={<Button label="Add child" icon="plus" compact onPress={() => openProfile(null)} />}>
      {failure ? <Banner message={failure} /> : null}
      {!child ? (
        <EmptyState
          icon="account-child-outline"
          title="No child added yet"
          body="Add a child to plan their day and keep school, meal and medicine notes in one place. Everything stays private to you until you share it."
          actionLabel="Add a child"
          onAction={() => openProfile(null)}
        />
      ) : (
        <>
          {list.length > 1 ? <ChipRow label="Which child" value={child.id} onChange={setPicked} options={list.map((c) => ({ value: c.id, label: shortName(c.name) || c.name }))} /> : null}
          <Card style={{ backgroundColor: color.kids }}>
            <Text variant="heading" style={{ color: color.kidsInk }}>
              {child.name}
            </Text>
            <Text variant="small" style={{ color: color.kidsInk }}>
              {[child.grade, child.school].filter(Boolean).join(' · ') || 'No grade or school added'}
            </Text>
            <LinkButton label="Change details" icon="pencil-outline" tone="info" onPress={() => openProfile(child)} />
          </Card>

          <ChipRow label="Section" value={tab} onChange={setTab} options={TABS} />

          {tab === 'schedule' ? (
            <>
              <Button label="Plan something" variant="secondary" icon="calendar-plus" onPress={() => router.push({ pathname: '/kids-plan/new', params: { child: child.id } })} />
              {timeline.isPending ? (
                <LoadingRows rows={3} label="Loading the schedule" />
              ) : mine.length === 0 ? (
                <EmptyState icon="calendar-blank-outline" title="Nothing planned for the next few days" body="Add pick-ups, meals, activities or reminders. Assign one to a helper and it appears in their Kids tab." />
              ) : (
                days.map((d) => (
                  <View key={d} style={{ gap: space[2] }}>
                    <SectionLabel>{relativeDay(d, today)}</SectionLabel>
                    {mine
                      .filter((o) => o.local_date === d)
                      .map((o) => (
                        <KidsEventRow key={o.id} event={o} who={o.assignee_membership_id ? shortName(members.byId.get(o.assignee_membership_id)?.display_name) || 'Helper' : 'Not assigned'} />
                      ))}
                  </View>
                ))
              )}
            </>
          ) : (
            <>
              {records.isPending ? (
                <LoadingRows rows={2} label="Loading" />
              ) : tabRecords.length === 0 ? (
                <EmptyState icon="note-text-outline" title="Nothing here yet" body={TAB_HELP[tab].empty} />
              ) : (
                tabRecords.map((r) => (
                  <Card key={r.id}>
                    <View style={{ gap: 2 }}>
                      <Text variant="bodyStrong">{r.title}</Text>
                      {r.time_of_day ? (
                        <Text variant="small" tone="muted">
                          {formatTime(r.time_of_day)}
                        </Text>
                      ) : null}
                    </View>
                    {r.body ? <Text variant="body">{r.body}</Text> : null}
                    <Text variant="small" tone="muted">
                      {r.shared.length === 0
                        ? 'Private to you'
                        : `Shared with ${r.shared.map((id) => shortName(members.byId.get(id)?.display_name) || 'a helper').join(', ')}`}
                    </Text>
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
            {profile?.existing ? <Button label="Archive this child" variant="danger" onPress={() => void run('Archiving…', () => archiveChild(profile.existing!)).then((ok) => ok && setPicked(null))} /> : null}
          </>
        }>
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
            {editing?.existing ? <Button label="Remove this note" variant="danger" onPress={() => void run('Removing…', () => archiveChildRecord(editing.existing!))} /> : null}
          </>
        }>
        {editing ? (
          <>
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
