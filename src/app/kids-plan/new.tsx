import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { addDays, formatDate, formatTime, parseTimeInput, WEEKDAY_SHORT } from '@/domain/dates';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { KIND_LABEL } from '@/features/kids/shared';
import { archiveChildEvent, asApiError, type ChildEventKind, type ChildSeries, fetchChildSeries, type Member, saveChildEvent } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, Chip, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';
import { Field, FormSection } from '@/ui/forms';

const { space } = theme;
const KINDS: ChildEventKind[] = ['activity', 'school', 'meal', 'medicine'];
type Errors = Partial<Record<'title' | 'time' | 'weekdays', string>>;

function PlanForm({ childId, series, members }: { childId: string; series?: ChildSeries; members: Member[] }) {
  const { today, membershipId } = useMember();
  const refresh = useRefreshHousehold();
  const people = members.filter((m) => m.status === 'active');
  const [kind, setKind] = useState<ChildEventKind>(series?.kind ?? 'activity');
  const [title, setTitle] = useState(series?.title ?? '');
  const [instructions, setInstructions] = useState(series?.instructions ?? '');
  const [recurrence, setRecurrence] = useState<'once' | 'daily' | 'weekly'>(series?.recurrence ?? 'once');
  const [onceDate, setOnceDate] = useState(series?.once_date && series.once_date >= today ? series.once_date : today);
  const [weekdays, setWeekdays] = useState<number[]>(series?.weekdays ?? [1, 2, 3, 4, 5]);
  const [time, setTime] = useState(series ? formatTime(series.start_time) : '');
  const [assignee, setAssignee] = useState<string | null>(series ? series.assignee_membership_id : null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const key = useRef(Crypto.randomUUID());
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  const save = async () => {
    const clean = title.trim().replace(/\s+/g, ' ');
    const parsed = parseTimeInput(time);
    const next: Errors = {};
    if (clean.length < 1 || clean.length > 120) next.title = 'Say what it is, in up to 120 characters.';
    if (!parsed) next.time = 'Enter a time, like 3:30 PM.';
    if (recurrence === 'weekly' && weekdays.length === 0) next.weekdays = 'Choose at least one weekday.';
    setErrors(next);
    const first = Object.values(next)[0];
    setFailure(first ? `Not saved yet. ${first}` : null);
    if (first || !parsed) return;
    setBusy('Saving…');
    try {
      await saveChildEvent(childId, { kind, title: clean, instructions: instructions.trim(), recurrence, onceDate, weekdays: [...weekdays].sort((a, b) => a - b), time: parsed, assignee }, key.current, series);
      await refresh();
      if (router.canGoBack()) router.back();
      else router.replace('/kids');
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') key.current = Crypto.randomUUID();
      setFailure(error.message);
    } finally {
      setBusy(null);
    }
  };

  const archive = async () => {
    if (!series) return;
    setBusy('Removing…');
    try {
      await archiveChildEvent(series);
      await refresh();
      router.replace('/kids');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      title={series ? 'Change the plan' : 'Plan something'}
      back
      footer={
        <>
          {failure ? <Banner message={failure} actionLabel={failure.startsWith('Not saved yet.') ? undefined : 'Try again'} onAction={() => void save()} /> : null}
          <Button label={series ? 'Save changes' : 'Add to the schedule'} busyLabel={busy} onPress={() => void save()} />
        </>
      }>
      <FormSection title="What it is">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Kind">
          {KINDS.map((k) => (
            <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        <Field label="Title" hint="Like Sundo sa school or Merienda." value={title} onChangeText={setTitle} error={errors.title} maxLength={120} />
        <Field
          label="Instructions"
          hint={kind === 'medicine' ? 'Your own instructions, exactly as you want them followed. The assigned helper sees these.' : 'What the person doing it needs to know. The assigned helper sees these.'}
          value={instructions}
          onChangeText={setInstructions}
          multiline
          optional
          maxLength={1000}
        />
        {kind === 'medicine' ? <Banner tone="info" message="A helper can only acknowledge a reminder. The app never records that medicine was given, and gives no advice." /> : null}
      </FormSection>

      <FormSection title="When">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="How often">
          <Chip label="One time" selected={recurrence === 'once'} onPress={() => setRecurrence('once')} />
          <Chip label="Every day" selected={recurrence === 'daily'} onPress={() => setRecurrence('daily')} />
          <Chip label="Chosen weekdays" selected={recurrence === 'weekly'} onPress={() => setRecurrence('weekly')} />
        </View>
        {recurrence === 'once' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2], paddingRight: space[4] }} accessibilityRole="radiogroup" accessibilityLabel="Date">
            {days.map((d) => (
              <Chip key={d} label={d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : formatDate(d)} selected={onceDate === d} onPress={() => setOnceDate(d)} />
            ))}
          </ScrollView>
        ) : null}
        {recurrence === 'weekly' ? (
          <View style={{ gap: space[2] }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
              {WEEKDAY_SHORT.map((label, i) => {
                const on = weekdays.includes(i + 1);
                return <Chip key={label} role="checkbox" label={label} selected={on} onPress={() => setWeekdays((list) => (on ? list.filter((d) => d !== i + 1) : [...list, i + 1]))} />;
              })}
            </View>
            {errors.weekdays ? (
              <Text variant="small" tone="danger" accessibilityRole="alert">
                {errors.weekdays}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Field label="Time" hint="Like 3:30 PM or 15:30." value={time} onChangeText={setTime} error={errors.time} maxLength={8} autoCapitalize="characters" />
        {series ? (
          <Text variant="small" tone="muted">
            Changes apply from today onward. Days already done keep what they showed.
          </Text>
        ) : null}
      </FormSection>

      <FormSection title="Who does it">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Assigned to">
          <Chip label="No one yet" selected={assignee === null} onPress={() => setAssignee(null)} />
          {people.map((m) => (
            <Chip key={m.membership_id} label={m.membership_id === membershipId ? 'Me' : shortName(m.display_name) || 'Helper'} selected={assignee === m.membership_id} onPress={() => setAssignee(m.membership_id)} />
          ))}
        </View>
        <Text variant="small" tone="muted">
          An assigned helper sees the child&apos;s first name, the time and these instructions. Nothing else about the child.
        </Text>
      </FormSection>

      {series ? (
        <FormSection title="Remove">
          <Button label="Remove from the schedule" variant="danger" icon="archive-outline" busyLabel={busy === 'Removing…' ? busy : null} onPress={() => void archive()} />
        </FormSection>
      ) : null}
    </Screen>
  );
}

function PlanRoute({ childId, seriesId }: { childId: string; seriesId?: string }) {
  const members = useMembers();
  const series = useQuery({ queryKey: ['kids', 'series', seriesId], queryFn: () => fetchChildSeries(seriesId!), enabled: Boolean(seriesId), staleTime: 0, gcTime: 0 });
  if (members.isPending || (seriesId && series.isPending)) {
    return (
      <Screen title="Plan something" back>
        <LoadingRows rows={3} label="Loading" />
      </Screen>
    );
  }
  if (!members.data || (seriesId && !series.data)) {
    return (
      <Screen title="Plan something" back>
        <ErrorState permission={!members.isError && !series.isError} message={members.isError || series.isError ? asApiError(members.error ?? series.error).app.message : 'This activity was removed from the schedule.'} />
      </Screen>
    );
  }
  return <PlanForm key={series.data?.row_version ?? 'new'} childId={childId} series={series.data ?? undefined} members={members.data} />;
}

export default function KidsPlanRoute() {
  const { child, series } = useLocalSearchParams<{ child?: string; series?: string }>();
  return <MemberGate ownerOnly>{typeof child === 'string' && child ? <PlanRoute childId={child} seriesId={typeof series === 'string' && series ? series : undefined} /> : null}</MemberGate>;
}
