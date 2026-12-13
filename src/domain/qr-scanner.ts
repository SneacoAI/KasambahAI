/**
 * In-browser QR scanning on /join: the pure parts, kept here so they can be tested without a camera.
 * The scanner only reads the owner's invite QR and hands the token to the existing join flow;
 * the server still checks it, and nobody joins until they tap Join on the next screen.
 */
import { parseJoinPayload } from './invite';

export type QrCameraErrorKind = 'denied' | 'no_camera' | 'in_use' | 'unsupported' | 'failed';

export type CameraEnv = { isSecureContext: boolean; hasMediaDevices: boolean };

/** Plain copy for each camera problem. `retryable` decides whether "Try the camera again" is offered. */
export const CAMERA_ERROR_COPY: Record<QrCameraErrorKind, { message: string; retryable: boolean }> = {
  denied: {
    message: 'Camera access is blocked for this page. Allow the camera in your browser settings, then try again, or type the household code below.',
    retryable: true,
  },
  no_camera: { message: 'No camera was found on this device. Type or paste the household code below.', retryable: false },
  in_use: {
    message: 'The camera could not start. It may be in use by another app. Close that app and try again, or type the code below.',
    retryable: true,
  },
  unsupported: {
    message: 'This browser cannot scan here. Open this page in Chrome or Safari, or type the household code below.',
    retryable: false,
  },
  failed: { message: 'The camera stopped unexpectedly. Try again, or type the household code below.', retryable: true },
};

/** Camera only, never the microphone. Rear camera first; the looser fallbacks are for phones that reject the first ask. */
export const CAMERA_CONSTRAINTS: readonly MediaStreamConstraints[] = [
  { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
  { audio: false, video: { facingMode: 'environment' } },
  { audio: false, video: true },
];

/** How long to wait after each look at the camera before the next one, in ms (about five looks a second). */
export const SCAN_INTERVAL_MS = 180;
/** A wrong QR code is reported at most this often, so the message does not flicker or repeat to screen readers. */
export const INVALID_QR_COOLDOWN_MS = 1500;
/** Largest square, in px, handed to the fallback decoder. Bigger frames cost battery without reading better. */
export const MAX_SCAN_SIZE = 480;

/** Whether the browser can be asked for the camera at all. Checked before any request is made. */
export function cameraUnavailable(env: CameraEnv): QrCameraErrorKind | null {
  return env.isSecureContext && env.hasMediaDevices ? null : 'unsupported';
}

function errorName(error: unknown): string {
  return typeof error === 'object' && error !== null && 'name' in error && typeof error.name === 'string' ? error.name : '';
}

/** True when the browser turned down the camera settings asked for, and a looser ask may still work. */
export function isOverconstrained(error: unknown): boolean {
  const name = errorName(error);
  return name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError';
}

/** Sorts a getUserMedia failure into one of a few plain explanations. Raw browser text is never shown. */
export function classifyCameraError(error: unknown, env: CameraEnv): QrCameraErrorKind {
  const unavailable = cameraUnavailable(env);
  if (unavailable) return unavailable;
  switch (errorName(error)) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'no_camera';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'in_use';
    case 'TypeError':
    case 'NotSupportedError':
      return 'unsupported';
    default:
      return 'failed';
  }
}

export type ScanCrop = { sx: number; sy: number; sSize: number; dSize: number };

/**
 * The centre square of the camera frame, the same part the on-screen square shows, scaled down to at
 * most `maxSize`. Returns null while the video has no size yet.
 */
export function computeScanCrop(videoWidth: number, videoHeight: number, maxSize: number = MAX_SCAN_SIZE): ScanCrop | null {
  if (!(videoWidth > 0) || !(videoHeight > 0)) return null;
  const sSize = Math.floor(Math.min(videoWidth, videoHeight));
  return {
    sx: Math.floor((videoWidth - sSize) / 2),
    sy: Math.floor((videoHeight - sSize) / 2),
    sSize,
    dSize: Math.min(sSize, maxSize),
  };
}

export type ScanResult = { kind: 'valid'; token: string } | { kind: 'invalid' } | { kind: 'ignored' };

/**
 * What to do with text read from a QR code. A KasambahAI invite gives its token; anything else is
 * reported once per cooldown and otherwise ignored, so the camera keeps looking.
 */
export function evaluateScannedQr(
  raw: string,
  nowMs: number,
  lastInvalidAtMs: number | null,
  cooldownMs: number = INVALID_QR_COOLDOWN_MS,
): ScanResult {
  const token = parseJoinPayload(raw);
  if (token) return { kind: 'valid', token };
  if (lastInvalidAtMs !== null && nowMs - lastInvalidAtMs < cooldownMs) return { kind: 'ignored' };
  return { kind: 'invalid' };
}
