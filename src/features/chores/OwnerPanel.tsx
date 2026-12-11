import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { asApiError, type Member, type Occurrence, occurrenceAction, type OwnerAction, reviewOccurrence } from '@/lib/api';
import { theme } from '@/theme';
import { Banner, Button, Chip, LinkButton, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';

const { space } = theme;

type SheetKind = 'redo' | OwnerAction;

const SHEET: Record<SheetKind, { title: string; body: string; field: string; hint?: string; action: string; required: boolean; danger?: boolean }> = {
  redo: {
    title: 'Ask for a redo',
    body: 'The chore goes back to the helper with your note. The photo already sent stays in the history.',
    field: 'What needs to be redone?',
    hint: 'Like: Pakilinis pa ang salamin. The mirror still has marks.',
    action: 'Send back for a redo',
    required: true,
  },
  skip: {
    title: 'Skip this time?',
    body: 'Only this day is skipped. It is not counted as done or as late, and you can restore it.',
    field: 'Why is it skipped?',
    action: 'Skip this chore',
    required: true,
    danger: true,
  },
  restore: {
    title: 'Restore this chore',
    body: 'It goes back to the helper’s list for the same day.',
    field: 'Why is it restored?',
    action: 'Restore chore',
    required: true,
  },
  reassign: {
    title: 'Give this to someone else',
    body: 'Only this day changes hands. To change who does it every time, change the chore itself.',
    field: 'Why is it reassigned?',
    action: 'Reassign chore',
    required: true,
  },
  resolve: {
    title: 'Problem sorted?',
    body: 'The chore returns to the helper’s list as to do.',
    field: 'Note for the helper',
    action: 'Reopen the chore',
    required: false,
  },
};

/** The owner's decisions on one day's chore. Every one is checked and recorded by the server. */
export function useOwnerPanel(occurrence: Occurrence, members: Member[], onChanged: () => Promise<unknown>) {
  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [newAssignee, setNewAssignee] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const status = occurrence.status;
  const others = members.filter((m) => m.status === 'active' && m.membership_id !== occurrence.assignee_membership_id);

  const open = (kind: SheetKind) => {
    setReason('');
    setReasonError(null);
    setNewAssignee(null);
    setSheet(kind);
  };

  const run = async (label: string, work: () => Promise<unknown>, inSheet: boolean) => {
    setFailure(null);
    setBusy(label);
    try {
      await work();
      setSheet(null);
      await onChanged();
    } catch (e) {
      const error = asApiError(e).app;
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

  const approve = () => {
    if (!occurrence.current_submission_id) return;
    const submission = occurrence.current_submission_id;
    void run('Approving…', () => reviewOccurrence(occurrence, submission, 'approve', ''), false);
  };

  const confirm = () => {
    if (!sheet) return;
    const config = SHEET[sheet];
    const clean = reason.trim();
    if (config.required && clean === '') {
      setReasonError('Add a short reason.');
      return;
    }
    if (clean.length > 500) {
      setReasonError('Keep it to 500 characters or fewer.');
      return;
    }
    if (sheet === 'reassign' && !newAssignee) {
      setReasonError('Choose who takes this chore.');
      return;
    }
    setReasonError(null);
    if (sheet === 'redo') {
      const submission = occurrence.current_submission_id;
      if (!submission) return;
      void run('Sending…', () => reviewOccurrence(occurrence, submission, 'redo', clean), true);
    } else {
      void run('Saving…', () => occurrenceAction(occurrence, sheet, clean, sheet === 'reassign' ? newAssignee : null), true);
    }
  };

  const canSkip = status === 'pending' || status === 'blocked' || status === 'needs_review' || status === 'redo_requested';
  const canReassign = (status === 'pending' || status === 'blocked' || status === 'redo_requested') && others.length > 0;
  const config = sheet ? SHEET[sheet] : null;

  const body = (
    <View style={{ gap: space[2] }}>
      {failure ? <Banner message={failure} /> : null}
      <SectionLabel>Owner actions</SectionLabel>
      {status === 'completed' && occurrence.current_submission_id ? <LinkButton label="Ask for a redo" icon="restore" onPress={() => open('redo')} /> : null}
      {canReassign ? <LinkButton label="Give this to someone else" icon="account-switch-outline" onPress={() => open('reassign')} /> : null}
      {canSkip ? <LinkButton label="Skip this time" icon="skip-next-outline" onPress={() => open('skip')} /> : null}
      {status === 'skipped' ? <LinkButton label="Restore this chore" icon="backup-restore" onPress={() => open('restore')} /> : null}
      <LinkButton label="Change the chore itself" icon="pencil-outline" onPress={() => router.push({ pathname: '/chore/[taskId]', params: { taskId: occurrence.task_id } })} />

      <Sheet
        visible={Boolean(sheet)}
        title={config?.title ?? ''}
        onClose={() => (busy ? undefined : setSheet(null))}
        footer={config ? <Button label={config.action} variant={config.danger ? 'danger' : 'primary'} busyLabel={sheet ? busy : null} onPress={confirm} /> : null}>
        {config ? (
          <>
            <Text variant="body" tone="muted">
              {config.body}
            </Text>
            {sheet === 'reassign' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="New assignee">
                {others.map((m) => (
                  <Chip key={m.membership_id} label={m.display_name ?? 'Helper'} selected={newAssignee === m.membership_id} onPress={() => setNewAssignee(m.membership_id)} />
                ))}
              </View>
            ) : null}
            <Field label={config.field} hint={config.hint} value={reason} onChangeText={setReason} error={reasonError} multiline optional={!config.required} maxLength={500} />
          </>
        ) : null}
      </Sheet>
    </View>
  );

  const footer =
    status === 'needs_review' && occurrence.current_submission_id ? (
      <>
        <Button label="Approve" icon="check" busyLabel={sheet ? null : busy} onPress={approve} />
        <Button label="Ask for a redo" variant="secondary" icon="restore" onPress={() => open('redo')} />
      </>
    ) : status === 'blocked' ? (
      <Button label="Problem sorted, reopen chore" icon="check" onPress={() => open('resolve')} />
    ) : null;

  return { body, footer };
}
