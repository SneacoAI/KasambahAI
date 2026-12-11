import * as Crypto from 'expo-crypto';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { canReportProblem } from '@/domain/chores';
import { LocalPhotoStrip, PermissionNotice, STAGE_LABEL, usePhotoPick, usePhotoUploader } from '@/features/photos';
import { asApiError, type Occurrence, reportIssue, submitOccurrence } from '@/lib/api';
import type { LocalPhoto } from '@/lib/media';
import { color, theme } from '@/theme';
import { Banner, Button, Icon, LinkButton, styles as core, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';
import { LocalPhotoPreview } from '@/ui/parts';

const { space } = theme;
const MAX_PHOTOS = 6;

type Failure = { message: string; upload: boolean; detail: string };

/**
 * The assigned person's side of a chore: add a photo, send it, or say what is in the way.
 * The chore's status changes only when the server confirms; a failed upload leaves it as it was.
 */
export function useHelperPanel(occurrence: Occurrence, onChanged: () => Promise<unknown>) {
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [issuePhoto, setIssuePhoto] = useState<LocalPhoto | null>(null);

  const { pick, denied } = usePhotoPick();
  const upload = usePhotoUploader({ workspaceId: occurrence.workspace_id, purpose: 'chore_completion', parentId: occurrence.id });
  const uploadIssue = usePhotoUploader({ workspaceId: occurrence.workspace_id, purpose: 'chore_issue', parentId: occurrence.id });
  // The same key is reused when the same send is retried, so a retry can never count twice.
  const sendKey = useRef(Crypto.randomUUID());
  const issueKey = useRef(Crypto.randomUUID());

  const add = async (source: 'camera' | 'gallery') => {
    const photo = await pick(source);
    if (photo) {
      setFailure(null);
      setPhotos((list) => (list.length >= MAX_PHOTOS ? list : [...list, photo]));
    }
  };

  const send = async () => {
    setFailure(null);
    let uploaded = false;
    try {
      const ids = await upload(photos, (stage, index) => setBusy(photos.length > 1 ? `${STAGE_LABEL[stage]} ${index + 1} of ${photos.length}` : STAGE_LABEL[stage]));
      uploaded = true;
      setBusy('Saving…');
      await submitOccurrence(occurrence, ids, note.trim(), sendKey.current);
      sendKey.current = Crypto.randomUUID();
      setPhotos([]);
      setNote('');
      await onChanged();
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') sendKey.current = Crypto.randomUUID();
      // Someone else changed the chore: show the latest before the person tries again.
      if (error.kind === 'conflict' || error.kind === 'not_found' || error.kind === 'permission') void onChanged();
      // A photo the server refused says why; anything else is most likely the connection.
      const detail = error.kind === 'validation' || error.kind === 'rate_limit' || error.kind === 'permission' ? error.message : 'Check your connection, then try again. Your photo is kept here.';
      setFailure({ message: error.message, upload: !uploaded && photos.length > 0, detail });
    } finally {
      setBusy(null);
    }
  };

  const report = async () => {
    const clean = reason.trim();
    if (clean.length < 1 || clean.length > 500) {
      setReasonError('Say what is in the way, in up to 500 characters.');
      return;
    }
    setReasonError(null);
    setFailure(null);
    try {
      setBusy('Sending…');
      const ids = issuePhoto ? await uploadIssue([issuePhoto], (stage) => setBusy(STAGE_LABEL[stage])) : [];
      setBusy('Sending…');
      await reportIssue(occurrence, clean, ids[0] ?? null, issueKey.current);
      issueKey.current = Crypto.randomUUID();
      setReporting(false);
      setReason('');
      setIssuePhoto(null);
      await onChanged();
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') issueKey.current = Crypto.randomUUID();
      if (error.kind === 'conflict' || error.kind === 'not_found') void onChanged();
      setReasonError(error.message);
    } finally {
      setBusy(null);
    }
  };

  const needsPhoto = occurrence.photo_required && photos.length === 0;

  const body = (
    <View style={{ gap: space[3] }}>
      {photos.length === 1 ? (
        <LocalPhotoPreview photo={photos[0]} label="Your photo, not sent yet" onRemove={busy ? undefined : () => setPhotos([])} />
      ) : (
        <LocalPhotoStrip photos={photos} label="Your photo" onRemove={busy ? undefined : (uri) => setPhotos((list) => list.filter((p) => p.uri !== uri))} />
      )}
      {photos.length === 0 && !busy ? (
        // The empty frame is itself a way to the camera, the same action as Take a photo below.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="No photo yet. Take a photo."
          onPress={() => void add('camera')}
          style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.frame, pressed && { backgroundColor: color.primaryTint }, focused && core.focus]}>
          <Icon name="camera-outline" size={32} tint={color.primaryInk} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="bodyStrong">No photo yet</Text>
            <Text variant="small" tone="muted">
              {occurrence.photo_required ? 'Tap here when the chore is done.' : 'A photo is optional. Tap here to add one.'}
            </Text>
          </View>
        </Pressable>
      ) : null}
      {photos.length > 0 ? (
        <View style={styles.notSent}>
          <Text variant="smallStrong" tone="waiting">
            Not sent yet. Check the photo shows the finished chore, then send.
          </Text>
        </View>
      ) : null}
      <PermissionNotice denied={denied} />
      {failure ? (
        <Banner
          message={failure.upload ? `The photo did not upload, so the chore is not sent. ${failure.detail}` : failure.message}
          actionLabel={photos.length > 0 || !occurrence.photo_required ? 'Try again' : undefined}
          onAction={() => void send()}
        />
      ) : null}
      {photos.length > 0 && photos.length < MAX_PHOTOS && !busy ? (
        <View style={{ gap: space[2] }}>
          <Button label="Add another photo" variant="quiet" icon="camera-plus-outline" compact onPress={() => void add('camera')} />
          <Button label="Add from gallery" variant="quiet" icon="image-outline" compact onPress={() => void add('gallery')} />
        </View>
      ) : null}
      {photos.length > 0 || !occurrence.photo_required ? (
        <Field label="Note for the owner" value={note} onChangeText={setNote} optional multiline maxLength={500} editable={!busy} />
      ) : null}
      {canReportProblem(occurrence.status) && !busy ? <LinkButton label="Report a problem" icon="alert-outline" tone="danger" onPress={() => setReporting(true)} /> : null}

      <Sheet
        visible={reporting}
        title="Report a problem"
        onClose={() => (busy ? undefined : setReporting(false))}
        footer={<Button label="Send to the owner" busyLabel={reporting ? busy : null} onPress={() => void report()} />}>
        <Text variant="body" tone="muted">
          Use this when you cannot finish: something is missing, broken or unsafe. The owner is told right away.
        </Text>
        <Field label="What is in the way?" hint="Like: Walang sabon. No detergent left." value={reason} onChangeText={setReason} error={reasonError} multiline maxLength={500} />
        {issuePhoto ? (
          <LocalPhotoStrip photos={[issuePhoto]} label="Problem photo" onRemove={() => setIssuePhoto(null)} />
        ) : (
          <Button
            label="Add a photo of the problem"
            variant="quiet"
            icon="camera-outline"
            compact
            onPress={() =>
              void pick('camera').then((photo) => {
                if (photo) setIssuePhoto(photo);
              })
            }
          />
        )}
      </Sheet>
    </View>
  );

  const footer =
    photos.length > 0 ? (
      <Button label={photos.length === 1 ? 'Send photo' : `Send ${photos.length} photos`} icon="send-outline" busyLabel={reporting ? null : busy} onPress={() => void send()} />
    ) : (
      <>
        <Button label="Take a photo" icon="camera-outline" onPress={() => void add('camera')} />
        <Button label="Choose from gallery" variant="secondary" icon="image-outline" onPress={() => void add('gallery')} />
        {needsPhoto ? null : <Button label="Mark as done without a photo" variant="quiet" busyLabel={reporting ? null : busy} onPress={() => void send()} />}
      </>
    );

  return { body, footer };
}

const styles = StyleSheet.create({
  // Dashed muted-ink edge on white: about 7:1, so the frame reads as a target in daylight.
  frame: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: theme.radius.md,
    borderWidth: theme.border.strong,
    borderStyle: 'dashed',
    borderColor: color.controlEdge,
    backgroundColor: color.surface,
  },
  notSent: { backgroundColor: color.waitingTint, borderRadius: theme.radius.md, paddingVertical: space[3], paddingHorizontal: space[4] },
});
