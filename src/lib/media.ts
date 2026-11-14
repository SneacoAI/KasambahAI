import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { toAppError } from '@/domain/errors';

import { ApiError, asApiError } from './api';
import { MEDIA_BUCKET, supabase } from './supabase';

/** A photo the person has chosen but which is not on the server yet. */
export type LocalPhoto = { uri: string; width: number; height: number };

export type UploadPurpose = 'chore_reference' | 'chore_completion' | 'chore_issue' | 'receipt';
export type UploadStage = 'preparing' | 'sending' | 'checking';

const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.72;

export type PickResult =
  | { kind: 'picked'; photo: LocalPhoto }
  | { kind: 'cancelled' }
  | { kind: 'denied'; source: 'camera' | 'gallery'; canAskAgain: boolean };

async function finish(result: ImagePicker.ImagePickerResult): Promise<PickResult> {
  if (result.canceled || !result.assets?.[0]) return { kind: 'cancelled' };
  const asset = result.assets[0];
  return { kind: 'picked', photo: { uri: asset.uri, width: asset.width, height: asset.height } };
}

export async function takePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { kind: 'denied', source: 'camera', canAskAgain: permission.canAskAgain };
  return finish(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false }));
}

export async function choosePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { kind: 'denied', source: 'gallery', canAskAgain: permission.canAskAgain };
  return finish(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false }));
}

/**
 * Re-encodes to a bounded JPEG. This keeps uploads small on prepaid data and drops the
 * original file's metadata (location, device) because a fresh image is written.
 */
async function prepare(photo: LocalPhoto): Promise<{ bytes: ArrayBuffer; mime: 'image/jpeg' }> {
  const longest = Math.max(photo.width, photo.height);
  const context = ImageManipulator.manipulate(photo.uri);
  if (longest > MAX_EDGE) {
    context.resize(photo.width >= photo.height ? { width: MAX_EDGE } : { height: MAX_EDGE });
  }
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  const response = await fetch(saved.uri);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0) throw new ApiError(toAppError({ code: 'empty_file' }));
  return { bytes, mime: 'image/jpeg' };
}

/**
 * Uploads one photo and returns the verified attachment id.
 *
 *   intent (server issues the only path this file may be written to)
 *   -> upload to private storage
 *   -> server reads the stored bytes and marks the upload verified
 *
 * Nothing about the chore changes here. If any step fails the chore keeps its status and
 * the caller can run this again with the same local photo.
 */
export async function uploadPhoto(
  photo: LocalPhoto,
  target: { workspaceId: string; purpose: UploadPurpose; parentId: string | null },
  onStage?: (stage: UploadStage) => void,
): Promise<string> {
  try {
    onStage?.('preparing');
    const { bytes, mime } = await prepare(photo);

    onStage?.('sending');
    const intent = await supabase.rpc('create_upload_intent', {
      p_workspace: target.workspaceId,
      p_purpose: target.purpose,
      p_mime: mime,
      p_byte_size: bytes.byteLength,
      p_parent_id: target.parentId,
    });
    if (intent.error) throw intent.error;
    const { attachment_id: attachmentId, object_path: objectPath } = intent.data as { attachment_id: string; object_path: string };

    const upload = await supabase.storage.from(MEDIA_BUCKET).upload(objectPath, bytes, { contentType: mime, upsert: false });
    if (upload.error) throw new ApiError(toAppError({ code: 'upload_missing' }));

    onStage?.('checking');
    const check = await supabase.functions.invoke('finalize-attachment', { body: { attachment_id: attachmentId } });
    if (check.error) {
      let body: { code?: string } | null = null;
      try {
        body = await (check.error as { context?: Response }).context?.json();
      } catch {
        body = null;
      }
      throw new ApiError(toAppError(body?.code ? { code: body.code } : { message: check.error.message }));
    }
    if ((check.data as { status?: string })?.status !== 'verified') {
      throw new ApiError(toAppError({ code: 'photo_not_ready' }));
    }
    return attachmentId;
  } catch (e) {
    throw asApiError(e);
  }
}

/** A short-lived link to a private photo. Access is decided by the storage policy at request time. */
export async function signedPhotoUrl(objectPath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(objectPath, 300);
  if (error || !data?.signedUrl) throw asApiError(error ?? { message: 'not_found' });
  return data.signedUrl;
}
