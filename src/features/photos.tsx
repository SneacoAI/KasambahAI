import { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { choosePhoto, type LocalPhoto, type PickResult, takePhoto, uploadPhoto, type UploadPurpose, type UploadStage } from '@/lib/media';
import { color, theme } from '@/theme';
import { Banner, Icon } from '@/ui/core';

const { space, radius, tap } = theme;

export const STAGE_LABEL: Record<UploadStage, string> = {
  preparing: 'Preparing photo…',
  sending: 'Sending photo…',
  checking: 'Checking photo…',
};

type Denied = Extract<PickResult, { kind: 'denied' }>;

/** Camera or gallery, with the refusal kept so the screen can say how to allow it. */
export function usePhotoPick() {
  const [denied, setDenied] = useState<Denied | null>(null);
  const pick = useCallback(async (source: 'camera' | 'gallery'): Promise<LocalPhoto | null> => {
    setDenied(null);
    const result = source === 'camera' ? await takePhoto() : await choosePhoto();
    if (result.kind === 'picked') return result.photo;
    if (result.kind === 'denied') setDenied(result);
    return null;
  }, []);
  return { pick, denied, clearDenied: () => setDenied(null) };
}

export function PermissionNotice({ denied }: { denied: Denied | null }) {
  if (!denied) return null;
  const camera = denied.source === 'camera';
  return (
    <Banner
      tone="waiting"
      message={
        camera
          ? 'The camera is turned off for KasambahAI. Allow it in Settings, or choose a photo from the gallery instead.'
          : 'Photos are turned off for KasambahAI. Allow them in Settings, or take a new photo with the camera instead.'
      }
      actionLabel="Open Settings"
      onAction={() => void Linking.openSettings()}
    />
  );
}

/**
 * Uploads a set of local photos and remembers which ones already reached the server, so
 * "Try again" after a failure sends only what is missing and never the same photo twice.
 */
export function usePhotoUploader(target: { workspaceId: string; purpose: UploadPurpose; parentId: string | null }) {
  const done = useRef(new Map<string, string>());
  const { workspaceId, purpose, parentId } = target;
  return useCallback(
    async (photos: LocalPhoto[], onStage?: (stage: UploadStage, index: number) => void): Promise<string[]> => {
      const ids: string[] = [];
      for (const [index, photo] of photos.entries()) {
        let id = done.current.get(photo.uri);
        if (!id) {
          id = await uploadPhoto(photo, { workspaceId, purpose, parentId }, (stage) => onStage?.(stage, index));
          done.current.set(photo.uri, id);
        }
        ids.push(id);
      }
      return ids;
    },
    [workspaceId, purpose, parentId],
  );
}

/** Small previews of photos chosen but not yet sent, each with its own remove control. */
export function LocalPhotoStrip({ photos, onRemove, label }: { photos: LocalPhoto[]; onRemove?: (uri: string) => void; label: string }) {
  if (photos.length === 0) return null;
  return (
    <View style={styles.strip}>
      {photos.map((photo, index) => (
        <View key={photo.uri}>
          <Image source={{ uri: photo.uri }} accessibilityLabel={`${label} ${index + 1} of ${photos.length}`} contentFit="cover" style={styles.thumb} />
          {onRemove ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${label.toLowerCase()} ${index + 1}`} onPress={() => onRemove(photo.uri)} style={styles.remove} hitSlop={8}>
              <Icon name="close" size={18} tint={color.danger} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  thumb: { width: 104, height: 104, borderRadius: radius.md, backgroundColor: color.sunken },
  remove: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: tap.min - 12,
    height: tap.min - 12,
    borderRadius: radius.pill,
    backgroundColor: color.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
