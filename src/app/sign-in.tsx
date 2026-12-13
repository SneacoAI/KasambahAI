import { useEffect, useState } from 'react';

import { normalizeOwnerEmail, requestOwnerSignInCode, verifyOwnerEmailCode } from '@/features/auth/email';
import { Gate } from '@/features/gate';
import { asApiError } from '@/lib/api';
import { isLocalStack, LOCAL_MAILPIT_URL } from '@/lib/supabase';
import { Banner, Button, LinkButton, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

const RESEND_WAIT = 30;

function LocalMailNotice() {
  return isLocalStack ? <Banner tone="info" message={`Local test stack: no real email is sent. Open the test inbox at ${LOCAL_MAILPIT_URL} to find the code.`} /> : null;
}

/** Second step: the code was sent. The email also holds a secondary link that works on the device that asked for it. */
function CheckEmail({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'checking' | 'resending' | null>(null);
  const [wait, setWait] = useState(RESEND_WAIT);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const check = async () => {
    const digits = code.replace(/\D/g, '');
    setFailure(null);
    setNotice(null);
    if (digits.length !== 6) {
      setCodeError('Enter the 6-digit code from the email.');
      return;
    }
    setCodeError(null);
    setBusy('checking');
    try {
      // On success the session changes and the app routes on by itself.
      await verifyOwnerEmailCode(email, digits);
    } catch (e) {
      setFailure(asApiError(e).app.message);
      setBusy(null);
    }
  };

  const resend = async () => {
    setFailure(null);
    setNotice(null);
    setBusy('resending');
    try {
      await requestOwnerSignInCode(email);
      setWait(RESEND_WAIT);
      setNotice('A new email was requested. Use the newest code; older ones stop working.');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      title="Check your email"
      back={onChangeEmail}
      footer={<Button label="Sign in" busyLabel={busy === 'checking' ? 'Checking code…' : null} onPress={() => void check()} />}>
      <Text variant="body" tone="muted">
        We sent a 6-digit code to {email}. Enter it below. It can take a minute to arrive and works on any device.
      </Text>
      <Field
        label="6-digit code"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        error={codeError}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        returnKeyType="done"
        onSubmitEditing={() => void check()}
      />
      {failure ? <Banner message={failure} /> : null}
      {notice ? <Banner tone="info" message={notice} /> : null}
      {wait > 0 ? (
        <Text variant="small" tone="muted" accessibilityLiveRegion="none">
          You can ask for a new email in {wait} seconds.
        </Text>
      ) : (
        <LinkButton label={busy === 'resending' ? 'Requesting a new email…' : 'Send a new email'} icon="refresh" onPress={() => (busy ? undefined : void resend())} />
      )}
      <LinkButton label="Use a different email" icon="pencil-outline" onPress={onChangeEmail} />
      <Text variant="small" tone="muted">
        The email also has a backup link. Open it and tap Continue to finish signing in.
      </Text>
      <LocalMailNotice />
    </Screen>
  );
}

function SignInForm() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    const parsed = normalizeOwnerEmail(email);
    setFailure(null);
    if (!parsed.ok) {
      setEmailError(parsed.reason === 'empty' ? 'Enter your email address.' : 'Enter a valid email address, like name@example.com.');
      return;
    }
    setEmailError(null);
    setSending(true);
    try {
      await requestOwnerSignInCode(parsed.email);
      setSentTo(parsed.email);
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSending(false);
    }
  };

  if (sentTo) return <CheckEmail email={sentTo} onChangeEmail={() => setSentTo(null)} />;

  return (
    <Screen title="Sign in as an owner" back footer={<Button label="Email me a sign-in code" busyLabel={sending ? 'Sending code…' : null} onPress={() => void send()} />}>
      <Text variant="body" tone="muted">
        We email you a 6-digit code. No password. New here? You can name your household next.
      </Text>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={emailError}
        keyboardType="email-address"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        maxLength={254}
        returnKeyType="send"
        onSubmitEditing={() => void send()}
      />
      {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void send()} /> : null}
      <Text variant="small" tone="muted">
        Helpers do not need an email. Ask the owner to show their QR code.
      </Text>
      <LocalMailNotice />
    </Screen>
  );
}

export default function SignIn() {
  return (
    <Gate allow={['signedOut']}>
      <SignInForm />
    </Gate>
  );
}
