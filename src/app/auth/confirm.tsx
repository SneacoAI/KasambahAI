import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { confirmAuthPkceCode, confirmAuthTokenHash, CONFIRM_TYPES, type ConfirmType } from '@/features/auth/email';
import { asApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Banner, Button, Screen, Text } from '@/ui/core';

type LinkParams = { tokenHash: string | null; type: ConfirmType | null; code: string | null; error: string | null };

function readLink(): LinkParams {
  const q = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const type = q.get('type');
  return {
    tokenHash: q.get('token_hash'),
    type: (CONFIRM_TYPES as readonly string[]).includes(type ?? '') ? (type as ConfirmType) : null,
    code: q.get('code'),
    error: q.get('error_description') ?? q.get('error_code') ?? q.get('error'),
  };
}

/**
 * Where the email link lands. Loading this page never signs anyone in: email security
 * scanners that open the link only get this page. The one-time token is used only when the
 * person taps Continue, and it is wiped from the address bar straight away.
 */
export default function ConfirmEmail() {
  const { refresh } = useSession();
  const [link] = useState(readLink);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [halfway, setHalfway] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) window.history.replaceState({}, '', '/auth/confirm');
  }, []);

  const usable = Boolean((link.tokenHash && link.type) || link.code);

  const confirm = async () => {
    setBusy(true);
    setFailure(null);
    try {
      if (link.tokenHash && link.type) {
        const { emailChangePending } = await confirmAuthTokenHash(link.tokenHash, link.type);
        if (emailChangePending) {
          setHalfway(true);
          return;
        }
      } else if (link.code) {
        await confirmAuthPkceCode(link.code);
      }
      await refresh();
      router.replace('/');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(false);
    }
  };

  if (halfway) {
    return (
      <Screen title="One more step" footer={<Button label="Back to KasambahAI" onPress={() => router.replace('/')} />}>
        <Banner tone="info" message="Confirmed. Open the link sent to your other email address to finish updating your email." />
      </Screen>
    );
  }

  if (!usable || failure) {
    return (
      <Screen
        title="This link cannot be used"
        footer={
          <>
            <Button label="Sign in with a code" onPress={() => router.replace('/sign-in')} />
            <Button label="Back to start" variant="quiet" onPress={() => router.replace('/')} />
          </>
        }>
        <Banner message={failure ?? (link.error ? 'That link is wrong or expired. Request a new sign-in code.' : 'This page needs the link from your KasambahAI email.')} />
        <Text variant="body" tone="muted">
          Links work once and expire after 15 minutes. To sign in, request a new code and type the 6-digit code from the email on the sign-in screen.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen title="Continue to KasambahAI" footer={<Button label="Continue to KasambahAI" busyLabel={busy ? 'Signing in…' : null} onPress={() => void confirm()} />}>
      <Text variant="body" tone="muted">
        {link.type === 'email_change' ? 'Tap Continue to confirm this email address for your account.' : 'Tap Continue to finish signing in on this browser.'}
      </Text>
    </Screen>
  );
}
