import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

import { emailChangePending, INTERNAL_EMAIL_DOMAIN, normalizeOwnerEmail, sessionEnded } from '@/domain/auth';
import { toAppError } from '@/domain/errors';

// The installed auth client's own parser for /verify responses, so the tests follow the real response shape.
const { _sessionResponse } = createRequire(import.meta.url)('@supabase/auth-js/dist/main/lib/fetch') as {
  _sessionResponse: (data: unknown) => { data: { session: unknown; user: { new_email?: string | null } | null } };
};

describe('normalizeOwnerEmail', () => {
  it('trims and lowercases a valid address', () => {
    expect(normalizeOwnerEmail('  Maria.Santos@Example.PH ')).toEqual({ ok: true, email: 'maria.santos@example.ph' });
  });

  it('reports an empty address separately from a wrong one', () => {
    expect(normalizeOwnerEmail('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(normalizeOwnerEmail(undefined as unknown as string)).toEqual({ ok: false, reason: 'empty' });
    for (const bad of ['not-an-email', 'a@b', 'a b@example.com', '@example.com']) {
      expect(normalizeOwnerEmail(bad)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('refuses the internal helper domain in any letter case', () => {
    expect(INTERNAL_EMAIL_DOMAIN).toBe('@internal.kasambahai.invalid');
    expect(normalizeOwnerEmail('helper-1@internal.kasambahai.invalid')).toEqual({ ok: false, reason: 'invalid' });
    expect(normalizeOwnerEmail(' X@Internal.KasambahAI.Invalid ')).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('emailChangePending', () => {
  const session = { access_token: 'a', refresh_token: 'r', expires_in: 3600, expires_at: 9_999_999_999, token_type: 'bearer' };
  const user = { id: '00000000-0000-0000-0000-000000000001', email: 'old@example.ph' };

  it('treats the first of two confirmations (no user, no session) as one more step', () => {
    // What the server sends after the first link of a double-confirmed email change.
    const { data } = _sessionResponse({ msg: 'Confirmation link accepted. Please proceed to confirm link sent to the other email', code: 200 });
    expect(data).toEqual({ session: null, user: null });
    expect(emailChangePending('email_change', data)).toBe(true);
  });

  it('treats a confirmation that still names a new address as one more step', () => {
    const { data } = _sessionResponse({ ...session, user: { ...user, new_email: 'new@example.ph' } });
    expect(emailChangePending('email_change', data)).toBe(true);
  });

  it('is finished when the last confirmation returns a session', () => {
    const { data } = _sessionResponse({ ...session, user: { ...user, email: 'new@example.ph', new_email: '' } });
    expect(data.session).not.toBeNull();
    expect(emailChangePending('email_change', data)).toBe(false);
  });

  it('never applies to sign-in links', () => {
    for (const type of ['email', 'magiclink', 'signup']) {
      expect(emailChangePending(type, _sessionResponse({ ...session, user }).data)).toBe(false);
      expect(emailChangePending(type, { session: null, user: null })).toBe(false);
    }
  });
});

describe('sessionEnded (helper revocation recovery)', () => {
  // What the profile read returns once the owner turns access off or the helper reconnects elsewhere.
  const revoked = toAppError({ message: 'not_found', code: 'PT404', details: '', hint: null }).code;
  const expired = toAppError({ message: 'JWT expired', code: 'PGRST303' }).code;

  it('maps the server answers to the codes the session check reads', () => {
    expect(revoked).toBe('not_found');
    expect(expired).toBe('not_signed_in');
  });

  it('drops a helper session the server no longer serves', () => {
    expect(sessionEnded('helper_qr', revoked)).toBe(true);
    expect(sessionEnded('helper_qr', expired)).toBe(true);
  });

  it('drops any dead token, owner or helper', () => {
    expect(sessionEnded('owner_email', expired)).toBe(true);
  });

  it('keeps an owner session on not_found and keeps every session on passing problems', () => {
    expect(sessionEnded('owner_email', revoked)).toBe(false);
    for (const code of ['network', 'temporarily_unavailable', 'unknown']) {
      expect(sessionEnded('helper_qr', code)).toBe(false);
      expect(sessionEnded('owner_email', code)).toBe(false);
    }
  });
});
