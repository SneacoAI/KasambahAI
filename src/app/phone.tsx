import { router } from 'expo-router';
import { useState } from 'react';

import { normalizePhMobile } from '@/domain/phone';
import { requestCode } from '@/features/auth/otp';
import { Gate } from '@/features/gate';
import { asApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { isLocalStack } from '@/lib/supabase';
import { Banner, Button, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

function PhoneForm() {
  const { pendingInvite, pendingName, setPendingName } = useSession();
  const joining = Boolean(pendingInvite);
  const [name, setName] = useState(pendingName);
  const [phone, setPhone] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const parsed = normalizePhMobile(phone);
    const nameProblem = joining && (cleanName.length < 1 || cleanName.length > 80) ? 'Enter your name, up to 80 characters.' : null;
    const phoneProblem = parsed.ok ? null : parsed.reason === 'empty' ? 'Enter your mobile number.' : 'Enter a Philippine mobile number, like 0917 123 4567.';
    setNameError(nameProblem);
    setPhoneError(phoneProblem);
    setFailure(null);
    if (nameProblem || !parsed.ok) return;

    setSending(true);
    try {
      if (joining) setPendingName(cleanName);
      await requestCode(parsed.e164);
      router.push('/verify');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen
      title={joining ? 'Your details' : 'Your mobile number'}
      back
      footer={<Button label="Text me a code" busyLabel={sending ? 'Sending code…' : null} onPress={() => void send()} />}>
      <Text variant="body" tone="muted">
        {joining
          ? 'The household will see this name. Your number is checked with a code, then you join.'
          : 'We text a 6-digit code to check the number is yours. New here? You can name your household next.'}
      </Text>
      {joining ? (
        <Field
          label="Your name"
          hint="What the household calls you, like Ate Lorna."
          value={name}
          onChangeText={setName}
          error={nameError}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={80}
          returnKeyType="next"
        />
      ) : null}
      <Field
        label="Mobile number"
        hint="Philippine mobile, like 0917 123 4567."
        value={phone}
        onChangeText={setPhone}
        error={phoneError}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={20}
        returnKeyType="send"
        onSubmitEditing={() => void send()}
      />
      {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void send()} /> : null}
      {isLocalStack ? <Banner tone="info" message="Local test stack: no text is sent. Use a test number from supabase/config.toml." /> : null}
    </Screen>
  );
}

export default function Phone() {
  return (
    <Gate allow={['signedOut']}>
      <PhoneForm />
    </Gate>
  );
}
