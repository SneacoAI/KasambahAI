import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewInstance } from 'react-native';

import { INVITE_REASON } from '@/domain/errors';
import {
  CAMERA_CONSTRAINTS,
  CAMERA_ERROR_COPY,
  type CameraEnv,
  cameraUnavailable,
  classifyCameraError,
  computeScanCrop,
  evaluateScannedQr,
  isOverconstrained,
  type QrCameraErrorKind,
  SCAN_INTERVAL_MS,
} from '@/domain/qr-scanner';
import { color, theme } from '@/theme';
import { Banner, Button, Card, Text } from '@/ui/core';

const { space, radius, border } = theme;

/**
 * Explicit-tap QR scanner for /join (web only). The camera starts only when the helper taps
 * "Scan QR code" and stops on success, on Stop, on any error, when the page is hidden and when the
 * screen closes. Frames stay on one off-screen canvas that is cleared on stop; nothing read from the
 * camera is logged, stored or sent. A valid code is handed to `onToken`, which leads to the confirm
 * screen: scanning never joins anyone by itself.
 */

type Phase = { kind: 'idle' } | { kind: 'found' } | { kind: 'starting' } | { kind: 'scanning' } | { kind: 'error'; error: QrCameraErrorKind };

// BarcodeDetector is not in the TypeScript DOM library yet; only the part used here is described.
type DetectedCode = { rawValue: string };
type Detector = { detect(source: HTMLVideoElement): Promise<DetectedCode[]> };
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

type Decode = (video: HTMLVideoElement) => Promise<string | null>;

function cameraEnv(): CameraEnv {
  return {
    isSecureContext: typeof window !== 'undefined' && window.isSecureContext === true,
    hasMediaDevices: typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function',
  };
}

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

/** Asks for the camera, loosening the ask only when the browser rejects the settings themselves. */
async function openCamera(isCurrent: () => boolean): Promise<MediaStream> {
  let lastError: unknown = null;
  for (const constraints of CAMERA_CONSTRAINTS) {
    if (!isCurrent()) throw new DOMException('Scan cancelled', 'AbortError');
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      if (!isOverconstrained(error)) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

/** Reads the centre square with jsQR. The owner's QR is always dark on white, so the inverted pass is skipped. */
function canvasDecoder(getCanvas: () => HTMLCanvasElement): Decode {
  return async (video) => {
    const crop = computeScanCrop(video.videoWidth, video.videoHeight);
    if (!crop) return null;
    const canvas = getCanvas();
    if (canvas.width !== crop.dSize) canvas.width = crop.dSize;
    if (canvas.height !== crop.dSize) canvas.height = crop.dSize;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(video, crop.sx, crop.sy, crop.sSize, crop.sSize, 0, 0, crop.dSize, crop.dSize);
    const image = context.getImageData(0, 0, crop.dSize, crop.dSize);
    return jsQR(image.data, crop.dSize, crop.dSize, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

/** Uses the browser's own QR reader where there is one (Android Chrome), otherwise jsQR. */
async function createDecoder(getCanvas: () => HTMLCanvasElement): Promise<Decode> {
  const fallback = canvasDecoder(getCanvas);
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  if (!Native) return fallback;
  try {
    const formats = Native.getSupportedFormats ? await Native.getSupportedFormats() : ['qr_code'];
    if (!formats.includes('qr_code')) return fallback;
    const detector = new Native({ formats: ['qr_code'] });
    let useNative = true;
    return async (video) => {
      if (!useNative) return fallback(video);
      try {
        const codes = await detector.detect(video);
        return codes[0]?.rawValue ?? null;
      } catch {
        // Some desktop builds list the detector but cannot run it. Stay on jsQR for this session.
        useNative = false;
        return fallback(video);
      }
    };
  } catch {
    return fallback;
  }
}

export function QrScanner({ onToken }: { onToken: (token: string) => void }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [wrongCode, setWrongCode] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Bumped on every start and stop; async work that finishes under an old number is thrown away. */
  const attemptRef = useRef(0);
  const lastInvalidRef = useRef<number | null>(null);
  const onTokenRef = useRef(onToken);
  /** The Scan / Try again button, and whether it should take focus once it is back on screen. */
  const scanButtonRef = useRef<ViewInstance>(null);
  const refocusRef = useRef(false);

  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  /** Turns everything off. Safe to call any number of times, from any state. */
  const stopCamera = useCallback(() => {
    attemptRef.current += 1;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) stopTracks(stream);
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.srcObject = null;
    }
    const canvas = canvasRef.current;
    if (canvas) {
      // Zero size drops the last frame the canvas held.
      canvas.width = 0;
      canvas.height = 0;
    }
    lastInvalidRef.current = null;
  }, []);

  const fail = useCallback(
    (error: QrCameraErrorKind) => {
      stopCamera();
      refocusRef.current = true;
      setWrongCode(false);
      setPhase({ kind: 'error', error });
    },
    [stopCamera],
  );

  const start = () => {
    stopCamera();
    setWrongCode(false);
    const env = cameraEnv();
    const unavailable = cameraUnavailable(env);
    if (unavailable) {
      setPhase({ kind: 'error', error: unavailable });
      return;
    }
    const attempt = attemptRef.current;
    const isCurrent = () => attempt === attemptRef.current;
    setPhase({ kind: 'starting' });
    // Called straight from the tap, so Safari treats the camera request as the person's own action.
    openCamera(isCurrent).then(
      (stream) => {
        if (!isCurrent()) {
          // Stopped, closed or hidden while the browser was still asking: release it at once.
          stopTracks(stream);
          return;
        }
        streamRef.current = stream;
        for (const track of stream.getVideoTracks()) {
          track.addEventListener('ended', () => {
            // The camera was working and then went away (unplugged, taken by another app, turned off by the system).
            if (isCurrent()) fail('failed');
          });
        }
        setPhase({ kind: 'scanning' });
      },
      (error: unknown) => {
        if (isCurrent()) fail(classifyCameraError(error, env));
      },
    );
  };

  const stop = () => {
    stopCamera();
    refocusRef.current = true;
    setWrongCode(false);
    setPhase({ kind: 'idle' });
  };

  // Once the stream is in hand and the video is on screen: attach it and look for a code a few times a second.
  const scanning = phase.kind === 'scanning';
  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    const attempt = attemptRef.current;
    const isCurrent = () => attempt === attemptRef.current;

    video.muted = true;
    video.srcObject = stream;
    video.play().catch(() => {
      // Autoplay of a muted inline video is allowed; if a browser still refuses, the loop below keeps
      // waiting for frames and Stop camera still works.
    });

    const getCanvas = () => {
      canvasRef.current ??= document.createElement('canvas');
      return canvasRef.current;
    };

    let decode: Decode | null = null;
    const schedule = () => {
      if (isCurrent()) timerRef.current = setTimeout(tick, SCAN_INTERVAL_MS);
    };
    const tick = async () => {
      timerRef.current = null;
      if (!isCurrent()) return;
      let raw: string | null = null;
      if (video.readyState >= 2 && video.videoWidth > 0) {
        try {
          decode ??= await createDecoder(getCanvas);
          raw = await decode(video);
        } catch {
          raw = null;
        }
      }
      if (!isCurrent()) return;
      if (raw !== null) {
        const now = Date.now();
        const result = evaluateScannedQr(raw, now, lastInvalidRef.current);
        if (result.kind === 'valid') {
          // Camera off before moving on, so the light goes out as the next screen opens.
          stopCamera();
          setWrongCode(false);
          setPhase({ kind: 'found' });
          onTokenRef.current(result.token);
          return;
        }
        if (result.kind === 'invalid') {
          lastInvalidRef.current = now;
          setWrongCode(true);
        }
      }
      schedule();
    };
    schedule();

    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [scanning, stopCamera]);

  // Leaving the page, switching apps or locking the phone turns the camera off.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const off = () => {
      stopCamera();
      setWrongCode(false);
      setPhase((current) => (current.kind === 'starting' || current.kind === 'scanning' ? { kind: 'idle' } : current));
    };
    const onVisibility = () => {
      if (document.hidden) off();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', off);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', off);
    };
  }, [stopCamera]);

  // Stop camera and camera errors remove the button that had focus. Hand focus to the Scan / Try again
  // button so keyboard and screen-reader users land on the next thing to do, not at the top of the page.
  // With no retry button (no camera, unsupported browser) the alert banner is announced instead.
  const idle = phase.kind === 'idle' || phase.kind === 'error';
  useEffect(() => {
    if (!idle || !refocusRef.current) return;
    refocusRef.current = false;
    scanButtonRef.current?.focus();
  }, [idle, phase]);

  // Closing the screen (Back, a route change) turns the camera off.
  useEffect(() => () => stopCamera(), [stopCamera]);

  // On a short phone the camera card starts low on the screen, and the wrong-code message can make it
  // taller. If Stop camera would end up near or below the fold, line the card up with the top once, as
  // the camera starts, so the view and Stop camera stay on screen without moving while the person aims.
  // It jumps without animation.
  const active = phase.kind === 'starting' || phase.kind === 'scanning';
  useEffect(() => {
    if (!active || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const stopButton = document.getElementById(STOP_ID);
    if (stopButton && stopButton.getBoundingClientRect().bottom + ROOM_TO_GROW > window.innerHeight) {
      document.getElementById(CARD_ID)?.scrollIntoView({ block: 'start' });
    }
  }, [active]);

  if (Platform.OS !== 'web') return null;

  if (phase.kind === 'found') return <Banner tone="done" message="QR code read. Opening the household…" />;

  if (phase.kind === 'idle' || phase.kind === 'error') {
    const copy = phase.kind === 'error' ? CAMERA_ERROR_COPY[phase.error] : null;
    return (
      <View style={styles.idle}>
        {copy ? <Banner tone={copy.retryable ? 'danger' : 'info'} message={copy.message} /> : null}
        {!copy || copy.retryable ? (
          <Button
            ref={scanButtonRef}
            label={copy ? 'Try the camera again' : 'Scan QR code'}
            icon="qrcode-scan"
            variant={copy ? 'secondary' : 'primary'}
            accessibilityHint="Opens your camera here to read the owner's QR code"
            onPress={start}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View nativeID={CARD_ID}>
      <Card style={styles.card}>
        <View style={styles.viewport}>
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Camera view for scanning the owner's QR code"
            style={videoStyle}
          />
          {/* A still frame showing where to hold the code. It never moves. */}
          <View style={styles.frame} pointerEvents="none" aria-hidden>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
          </View>
        </View>

        {/* A wrong code takes the instruction's place instead of adding a row, so Stop camera moves as little as possible. */}
        {wrongCode ? (
          <Banner tone="waiting" message={INVITE_REASON.not_found} />
        ) : (
          <Text variant="body" accessibilityLiveRegion="polite">
            {phase.kind === 'starting' ? 'Starting the camera…' : "Point the camera at the QR code on the owner's phone."}
          </Text>
        )}

        <View nativeID={STOP_ID}>
          <Button label="Stop camera" icon="close" variant="quiet" onPress={stop} />
        </View>
      </Card>
    </View>
  );
}

const videoStyle = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' } as const;

const STOP_ID = 'join-qr-stop';
const CARD_ID = 'join-qr-camera';
/** About how much taller the card gets when the status line turns into the wrong-code message. */
const ROOM_TO_GROW = 96;
const CORNER = 36;

const styles = StyleSheet.create({
  idle: { gap: space[3] },
  card: { padding: space[3] },
  viewport: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 1,
    alignSelf: 'center',
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: color.ink,
  },
  frame: { position: 'absolute', top: '14%', right: '14%', bottom: '14%', left: '14%' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: color.primary },
  topLeft: { top: 0, left: 0, borderTopWidth: border.strong * 2, borderLeftWidth: border.strong * 2, borderTopLeftRadius: radius.sm },
  topRight: { top: 0, right: 0, borderTopWidth: border.strong * 2, borderRightWidth: border.strong * 2, borderTopRightRadius: radius.sm },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: border.strong * 2, borderLeftWidth: border.strong * 2, borderBottomLeftRadius: radius.sm },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: border.strong * 2, borderRightWidth: border.strong * 2, borderBottomRightRadius: radius.sm },
});
