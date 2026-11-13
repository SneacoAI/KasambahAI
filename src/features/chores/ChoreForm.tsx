import * as Crypto from "expo-crypto";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import {
  addDays,
  dateParts,
  formatDate,
  formatTime,
  isLocalDate,
  type LocalDate,
  parseTimeInput,
  relativeDay,
  WEEKDAY_SHORT,
} from "@/domain/dates";
import {
  describeSchedule,
  nextDates,
  type Schedule,
  validateSchedule,
} from "@/domain/recurrence";
import {
  LocalPhotoStrip,
  PermissionNotice,
  STAGE_LABEL,
  usePhotoPick,
  usePhotoUploader,
} from "@/features/photos";
import {
  archiveTask,
  asApiError,
  createTask,
  type Member,
  type RecurrenceKind,
  type TaskInput,
  type TaskWithSchedule,
  updateTask,
} from "@/lib/api";
import type { LocalPhoto } from "@/lib/media";
import { useMember } from "@/lib/session";
import { theme } from "@/theme";
import { Banner, Button, Chip, Screen, Text } from "@/ui/core";
import { Field, FormSection, Sheet, ToggleRow } from "@/ui/forms";

import { useRefreshHousehold } from "./data";

const { space } = theme;
const MAX_REFERENCES = 3;
const KINDS: { value: RecurrenceKind; label: string }[] = [
  { value: "once", label: "One time" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Chosen weekdays" },
  { value: "monthly", label: "Monthly" },
];

type Errors = Partial<
  Record<
    "title" | "assignee" | "date" | "weekdays" | "monthDay" | "dueTime",
    string
  >
>;

export function ChoreForm({
  members,
  task,
}: {
  members: Member[];
  task?: TaskWithSchedule;
}) {
  const { workspaceId, today, membershipId } = useMember();
  const refresh = useRefreshHousehold();
  const editing = Boolean(task);
  const schedule = task?.schedule ?? null;
  const assignable = members.filter((m) => m.status === "active");

  const [title, setTitle] = useState(task?.title ?? "");
  const [instructions, setInstructions] = useState(task?.instructions ?? "");
  const [assignee, setAssignee] = useState<string | null>(
    schedule?.assignee_membership_id ??
      assignable.find((m) => m.role === "helper")?.membership_id ??
      null,
  );
  const [kind, setKind] = useState<RecurrenceKind>(
    schedule?.recurrence ?? "once",
  );
  const [onceDate, setOnceDate] = useState<LocalDate>(
    schedule?.once_date && schedule.once_date >= today
      ? schedule.once_date
      : today,
  );
  const [otherDate, setOtherDate] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>(
    schedule?.weekdays ?? [1, 2, 3, 4, 5],
  );
  const [monthDay, setMonthDay] = useState(
    String(schedule?.month_day ?? dateParts(today).day),
  );
  const [dueTime, setDueTime] = useState(
    schedule ? formatTime(schedule.due_local_time) : "",
  );
  const [photoRequired, setPhotoRequired] = useState(
    schedule?.photo_required ?? true,
  );
  const [reviewRequired, setReviewRequired] = useState(
    schedule?.review_required ?? false,
  );
  const [references, setReferences] = useState<LocalPhoto[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const { pick, denied } = usePhotoPick();
  const upload = usePhotoUploader({
    workspaceId,
    purpose: "chore_reference",
    parentId: null,
  });
  // One key per attempt at the same details: a retry after a dropped connection cannot create the chore twice.
  const key = useRef(Crypto.randomUUID());

  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const built = (): Schedule =>
    kind === "once"
      ? { kind, date: onceDate }
      : kind === "daily"
        ? { kind }
        : kind === "weekly"
          ? { kind, weekdays }
          : { kind, monthDay: Number(monthDay) };
  const preview = (() => {
    const s = built();
    if (validateSchedule(s, today)) return null;
    const next = nextDates(s, today, 3).map((d) => relativeDay(d, today));
    return next.length
      ? `${describeSchedule(s)}. Next: ${next.join(", ")}.`
      : describeSchedule(s);
  })();

  const clear = (field: keyof Errors) => {
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
    if (failure?.startsWith("Not saved yet.")) setFailure(null);
  };

  const addReference = async (source: "camera" | "gallery") => {
    const photo = await pick(source);
    if (photo)
      setReferences((list) =>
        list.length >= MAX_REFERENCES ? list : [...list, photo],
      );
  };

  const save = async () => {
    const cleanTitle = title.trim().replace(/\s+/g, " ");
    const time = parseTimeInput(dueTime);
    const problem = validateSchedule(built(), today);
    const next: Errors = {};
    if (cleanTitle.length < 1 || cleanTitle.length > 120)
      next.title = "Give the chore a name, up to 120 characters.";
    if (!assignee) next.assignee = "Choose who does this chore.";
    if (!time) next.dueTime = "Enter a due time, like 7:30 AM.";
    if (problem === "date_required" || problem === "date_in_past")
      next.date = "Choose today or a later date.";
    if (problem === "weekday_required")
      next.weekdays = "Choose at least one weekday.";
    if (problem === "month_day_invalid")
      next.monthDay = "Enter a day of the month from 1 to 31.";
    setErrors(next);
    const first = Object.values(next)[0];
    // The first problem is repeated beside the button, because the field may be scrolled out of view.
    setFailure(first ? `Not saved yet. ${first}` : null);
    if (first || !assignee || !time) return;

    const input: TaskInput = {
      title: cleanTitle,
      instructions: instructions.trim(),
      assignee,
      recurrence: kind,
      dueTime: time,
      onceDate: kind === "once" ? onceDate : null,
      weekdays: kind === "weekly" ? [...weekdays].sort((a, b) => a - b) : null,
      monthDay: kind === "monthly" ? Number(monthDay) : null,
      photoRequired,
      reviewRequired,
    };

    try {
      const referenceIds = await upload(references, (stage, index) =>
        setBusy(`${STAGE_LABEL[stage]} ${index + 1} of ${references.length}`),
      );
      setBusy("Saving chore…");
      if (task)
        await updateTask(task.id, task.row_version, input, referenceIds);
      else await createTask(workspaceId, input, referenceIds, key.current);
      await refresh();
      if (router.canGoBack()) router.back();
      else router.replace("/chores");
    } catch (e) {
      const error = asApiError(e).app;
      // Keep the key only when the same request may still be in flight; a corrected form is a new request.
      if (error.kind !== "network") key.current = Crypto.randomUUID();
      setFailure(
        references.length > 0 && error.kind === "network"
          ? `${error.message} The chore is not saved yet; your photos are kept here.`
          : error.message,
      );
    } finally {
      setBusy(null);
    }
  };

  const archive = async () => {
    if (!task) return;
    setBusy("Archiving…");
    setFailure(null);
    try {
      await archiveTask(task.id, task.row_version);
      await refresh();
      setConfirmArchive(false);
      router.replace("/chores");
    } catch (e) {
      setConfirmArchive(false);
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      title={editing ? "Change chore" : "Add a chore"}
      back
      footer={
        <>
          {failure ? (
            <Banner
              message={failure}
              actionLabel={
                failure.startsWith("Not saved yet.") ? undefined : "Try again"
              }
              onAction={() => void save()}
            />
          ) : null}
          <Button
            label={editing ? "Save changes" : "Add chore"}
            busyLabel={busy}
            onPress={() => void save()}
          />
        </>
      }
    >
      <FormSection title="The chore">
        <Field
          label="Chore"
          hint="Short and specific, like Water the plants."
          value={title}
          onChangeText={(t) => {
            setTitle(t);
            clear("title");
          }}
          error={errors.title}
          maxLength={120}
          autoCapitalize="sentences"
        />
        <Field
          label="Bilin · what to do"
          hint="Anything the helper should know: where, how, what to avoid."
          value={instructions}
          onChangeText={setInstructions}
          multiline
          optional
          maxLength={2000}
        />
      </FormSection>

      <FormSection title="Who does it">
        {assignable.length === 0 ? (
          <Text variant="body" tone="muted">
            No one can be assigned yet.
          </Text>
        ) : (
          <View
            style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}
            accessibilityRole="radiogroup"
            accessibilityLabel="Assigned to"
          >
            {assignable.map((m) => (
              <Chip
                key={m.membership_id}
                label={
                  m.membership_id === membershipId
                    ? `${m.display_name ?? "Me"} (me)`
                    : (m.display_name ?? "Helper")
                }
                selected={assignee === m.membership_id}
                onPress={() => setAssignee(m.membership_id)}
              />
            ))}
          </View>
        )}
        {errors.assignee ? (
          <Text variant="small" tone="danger" accessibilityRole="alert">
            {errors.assignee}
          </Text>
        ) : null}
        {assignable.every((m) => m.role === "owner") ? (
          <Text variant="small" tone="muted">
            No helper has joined yet. You can assign this to yourself now and
            reassign it later.
          </Text>
        ) : null}
      </FormSection>

      <FormSection title="When">
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}
          accessibilityRole="radiogroup"
          accessibilityLabel="How often"
        >
          {KINDS.map((k) => (
            <Chip
              key={k.value}
              label={k.label}
              selected={kind === k.value}
              onPress={() => setKind(k.value)}
            />
          ))}
        </View>

        {kind === "once" ? (
          <View style={{ gap: space[2] }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space[2], paddingRight: space[4] }}
              accessibilityRole="radiogroup"
              accessibilityLabel="Date"
            >
              {days.map((d) => (
                <Chip
                  key={d}
                  label={
                    d === today
                      ? "Today"
                      : d === addDays(today, 1)
                        ? "Tomorrow"
                        : formatDate(d)
                  }
                  selected={onceDate === d}
                  onPress={() => {
                    setOnceDate(d);
                    setOtherDate("");
                  }}
                />
              ))}
            </ScrollView>
            <Field
              label="Another date"
              hint="Year-month-day, like 2026-12-24."
              value={otherDate}
              onChangeText={(t) => {
                setOtherDate(t);
                if (isLocalDate(t.trim())) setOnceDate(t.trim());
              }}
              error={errors.date}
              optional
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          </View>
        ) : null}

        {kind === "weekly" ? (
          <View style={{ gap: space[2] }}>
            <View
              style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}
              accessibilityLabel="Weekdays"
            >
              {WEEKDAY_SHORT.map((name, i) => {
                const day = i + 1;
                const on = weekdays.includes(day);
                return (
                  <Chip
                    key={name}
                    role="checkbox"
                    label={name}
                    selected={on}
                    onPress={() =>
                      setWeekdays((list) =>
                        on ? list.filter((d) => d !== day) : [...list, day],
                      )
                    }
                  />
                );
              })}
            </View>
            {errors.weekdays ? (
              <Text variant="small" tone="danger" accessibilityRole="alert">
                {errors.weekdays}
              </Text>
            ) : null}
          </View>
        ) : null}

        {kind === "monthly" ? (
          <Field
            label="Day of the month"
            hint="1 to 31. Shorter months use their last day."
            value={monthDay}
            onChangeText={(t) => {
              setMonthDay(t.replace(/\D/g, "").slice(0, 2));
              clear("monthDay");
            }}
            error={errors.monthDay}
            keyboardType="number-pad"
            maxLength={2}
          />
        ) : null}

        <Field
          label="Due time"
          hint="Like 7:30 AM or 19:30."
          value={dueTime}
          onChangeText={(t) => {
            setDueTime(t);
            clear("dueTime");
          }}
          error={errors.dueTime}
          autoCapitalize="characters"
          maxLength={8}
        />
        {preview ? (
          <Text variant="small" tone="muted">
            {preview}
          </Text>
        ) : null}
        {editing ? (
          <Text variant="small" tone="muted">
            Changes apply from today onward. Chores already sent or finished
            keep their history.
          </Text>
        ) : null}
      </FormSection>

      <FormSection title="Proof">
        <ToggleRow
          label="Photo required"
          description={
            photoRequired
              ? "The helper must send a photo to finish."
              : "The helper can mark it done without a photo."
          }
          value={photoRequired}
          onChange={setPhotoRequired}
        />
        <ToggleRow
          label="Review before done"
          description={
            reviewRequired
              ? "It waits for you to approve it. Until then it is not counted as done."
              : "It is done as soon as the helper sends it."
          }
          value={reviewRequired}
          onChange={setReviewRequired}
        />
      </FormSection>

      <FormSection title="Reference photos">
        <Text variant="small" tone="muted">
          {editing
            ? `Show how it should look when done. Photos added earlier are kept; add up to ${MAX_REFERENCES} more.`
            : `Show how it should look when done. Up to ${MAX_REFERENCES} photos, seen only by you and the assigned helper.`}
        </Text>
        <LocalPhotoStrip
          photos={references}
          label="Reference photo"
          onRemove={(uri) =>
            setReferences((list) => list.filter((p) => p.uri !== uri))
          }
        />
        <PermissionNotice denied={denied} />
        {references.length < MAX_REFERENCES ? (
          <View style={{ gap: space[2] }}>
            <Button
              label="Take a reference photo"
              variant="secondary"
              icon="camera-outline"
              compact
              onPress={() => void addReference("camera")}
            />
            <Button
              label="Choose from gallery"
              variant="quiet"
              icon="image-outline"
              compact
              onPress={() => void addReference("gallery")}
            />
          </View>
        ) : null}
      </FormSection>

      {editing ? (
        <FormSection title="Remove">
          <Button
            label="Archive this chore"
            variant="danger"
            icon="archive-outline"
            onPress={() => setConfirmArchive(true)}
          />
        </FormSection>
      ) : null}

      <Sheet
        visible={confirmArchive}
        title="Archive this chore?"
        onClose={() => setConfirmArchive(false)}
        footer={
          <Button
            label="Archive chore"
            variant="danger"
            busyLabel={busy === "Archiving…" ? busy : null}
            onPress={() => void archive()}
          />
        }
      >
        <Text variant="body">
          It stops repeating and open copies are cancelled. Finished chores and
          their photos are kept.
        </Text>
      </Sheet>
    </Screen>
  );
}
