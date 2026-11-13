import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';

import { formatPhMobile } from '@/domain/phone';
import { clearPendingPhone, confirmCode, getPendingPhone, requestCode } from '@/features/auth/otp';
import { Gate } from '@/features/gate';
import { asApiError } from '@/lib/api';
import { Banner, Button, LinkButton, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

const RESEND_WAIT = 30;

function VerifyForm({ phone }: { phone: string }) {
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
      setCodeError('Enter the 6-digit code from the text message.');
      return;
    }
    setCodeError(null);
    setBusy('checking');
    try {
      // On success the session changes and the app routes on by itself.
      await confirmCode(phone, digits);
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
      await requestCode(phone);
      setWait(RESEND_WAIT);
      setNotice('A new code was requested. The older code no longer works.');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      title="Enter the code"
      back={() => {
        clearPendingPhone();
        router.replace('/phone');
      }}
      footer={<Button label="Verify" busyLabel={busy === 'checking' ? 'Checking code…' : null} onPress={() => void check()} />}>
      <Text variant="body" tone="muted">
        A 6-digit code was requested for {formatPhMobile(phone)}. It can take a minute to arrive.
      </Text>
      <Field
        label="Code"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        error={codeError}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={() => void check()}
      />
      {failure ? <Banner message={failure} /> : null}
      {notice ? <Banner tone="info" message={notice} /> : null}
      {wait > 0 ? (
        <Text variant="small" tone="muted">
          You can ask for a new code in {wait} seconds.
        </Text>
      ) : (
        <LinkButton label={busy === 'resending' ? 'Requesting a new code…' : 'Send a new code'} icon="refresh" onPress={() => (busy ? undefined : void resend())} />
      )}
    </Screen>
  );
}

export default function Verify() {
  const phone = getPendingPhone();
  return <Gate allow={['signedOut']}>{phone ? <VerifyForm phone={phone} /> : <Redirect href="/phone" />}</Gate>;
}
