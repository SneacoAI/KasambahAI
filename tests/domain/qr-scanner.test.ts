import { describe, expect, it } from 'vitest';

import { buildJoinLink } from '@/domain/invite';
import {
  CAMERA_CONSTRAINTS,
  CAMERA_ERROR_COPY,
  cameraUnavailable,
  classifyCameraError,
  computeScanCrop,
  evaluateScannedQr,
  INVALID_QR_COOLDOWN_MS,
  isOverconstrained,
  MAX_SCAN_SIZE,
} from '@/domain/qr-scanner';

const secure = { isSecureContext: true, hasMediaDevices: true };
const named = (name: string) => ({ name, message: 'raw browser text' });
const TOKEN = 'a'.repeat(64);

describe('cameraUnavailable', () => {
  it('allows a secure page with a camera API', () => {
    expect(cameraUnavailable(secure)).toBeNull();
  });
  it('refuses plain http and browsers without mediaDevices', () => {
    expect(cameraUnavailable({ isSecureContext: false, hasMediaDevices: true })).toBe('unsupported');
    expect(cameraUnavailable({ isSecureContext: true, hasMediaDevices: false })).toBe('unsupported');
  });
});

describe('classifyCameraError', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['PermissionDeniedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'no_camera'],
    ['DevicesNotFoundError', 'no_camera'],
    ['OverconstrainedError', 'no_camera'],
    ['NotReadableError', 'in_use'],
    ['TrackStartError', 'in_use'],
    ['AbortError', 'in_use'],
    ['NotSupportedError', 'unsupported'],
    ['SomethingNew', 'failed'],
  ] as const)('%s -> %s', (name, kind) => {
    expect(classifyCameraError(named(name), secure)).toBe(kind);
  });

  it('reports an insecure page or missing camera API before looking at the error', () => {
    expect(classifyCameraError(named('NotAllowedError'), { isSecureContext: false, hasMediaDevices: true })).toBe('unsupported');
    expect(classifyCameraError(named('NotAllowedError'), { isSecureContext: true, hasMediaDevices: false })).toBe('unsupported');
  });

  it('copes with values that are not errors', () => {
    expect(classifyCameraError(undefined, secure)).toBe('failed');
    expect(classifyCameraError('NotAllowedError', secure)).toBe('failed');
    expect(classifyCameraError({ name: 42 }, secure)).toBe('failed');
  });

  it('never shows raw browser text, and offers retry only where retrying can help', () => {
    for (const copy of Object.values(CAMERA_ERROR_COPY)) expect(copy.message).not.toContain('raw browser text');
    expect(CAMERA_ERROR_COPY.denied.retryable).toBe(true);
    expect(CAMERA_ERROR_COPY.in_use.retryable).toBe(true);
    expect(CAMERA_ERROR_COPY.no_camera.retryable).toBe(false);
    expect(CAMERA_ERROR_COPY.unsupported.retryable).toBe(false);
  });
});

describe('camera request', () => {
  it('never asks for the microphone and prefers the rear camera first', () => {
    for (const c of CAMERA_CONSTRAINTS) expect(c.audio).toBe(false);
    expect(CAMERA_CONSTRAINTS[0].video).toMatchObject({ facingMode: { ideal: 'environment' } });
    expect(CAMERA_CONSTRAINTS.at(-1)?.video).toBe(true);
  });

  it('loosens the request only for rejected settings', () => {
    expect(isOverconstrained(named('OverconstrainedError'))).toBe(true);
    expect(isOverconstrained(named('ConstraintNotSatisfiedError'))).toBe(true);
    expect(isOverconstrained(named('NotAllowedError'))).toBe(false);
    expect(isOverconstrained(null)).toBe(false);
  });
});

describe('computeScanCrop', () => {
  it('takes the centre square of a landscape frame', () => {
    expect(computeScanCrop(1280, 720)).toEqual({ sx: 280, sy: 0, sSize: 720, dSize: MAX_SCAN_SIZE });
  });
  it('takes the centre square of a portrait frame', () => {
    expect(computeScanCrop(720, 1280)).toEqual({ sx: 0, sy: 280, sSize: 720, dSize: MAX_SCAN_SIZE });
  });
  it('does not enlarge small frames', () => {
    expect(computeScanCrop(320, 240)).toEqual({ sx: 40, sy: 0, sSize: 240, dSize: 240 });
  });
  it('caps 4K frames', () => {
    expect(computeScanCrop(3840, 2160)).toEqual({ sx: 840, sy: 0, sSize: 2160, dSize: MAX_SCAN_SIZE });
  });
  it('waits while the video has no size', () => {
    expect(computeScanCrop(0, 0)).toBeNull();
    expect(computeScanCrop(640, 0)).toBeNull();
    expect(computeScanCrop(Number.NaN, 480)).toBeNull();
  });
});

describe('evaluateScannedQr', () => {
  it('accepts the owner invite link', () => {
    expect(evaluateScannedQr(buildJoinLink('https://kasambahai.vercel.app', TOKEN), 0, null)).toEqual({ kind: 'valid', token: TOKEN });
  });
  it('accepts the bare code, case-insensitively', () => {
    expect(evaluateScannedQr(TOKEN.toUpperCase(), 0, null)).toEqual({ kind: 'valid', token: TOKEN });
  });
  it('accepts a valid code even right after a wrong one', () => {
    expect(evaluateScannedQr(TOKEN, 100, 0)).toEqual({ kind: 'valid', token: TOKEN });
  });
  it('reports a QR code that is not ours', () => {
    expect(evaluateScannedQr('https://example.com', 0, null)).toEqual({ kind: 'invalid' });
    expect(evaluateScannedQr('https://kasambahai.vercel.app/join?t=short', 0, null)).toEqual({ kind: 'invalid' });
  });
  it('stays quiet about wrong codes during the cooldown, then reports again', () => {
    expect(evaluateScannedQr('hello', 1000, 0)).toEqual({ kind: 'ignored' });
    expect(evaluateScannedQr('hello', INVALID_QR_COOLDOWN_MS, 0)).toEqual({ kind: 'invalid' });
  });
});
