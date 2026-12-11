import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { addDays, isLocalDate } from '@/domain/dates';
import { CATEGORY_LABEL, centavosToInput, EXPENSE_CATEGORIES, type ExpenseCategory, formatPeso, parsePesoInput } from '@/domain/money';
import { useRefreshHousehold } from '@/features/chores/data';
import { LocalPhotoStrip, PermissionNotice, STAGE_LABEL, usePhotoPick, usePhotoUploader } from '@/features/photos';
import { asApiError, type Expense, submitExpense } from '@/lib/api';
import type { LocalPhoto } from '@/lib/media';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, Chip, Screen, Text } from '@/ui/core';
import { Field, FormSection } from '@/ui/forms';

const { space } = theme;
const MAX_RECEIPTS = 4;
type Errors = Partial<Record<'amount' | 'category' | 'description' | 'date' | 'receipt', string>>;

/**
 * A new claim, or a corrected version of one the owner sent back (`fix`). A helper's
 * entry is always a reimbursement for themselves; the owner's is a household expense.
 */
export function ExpenseForm({ fix }: { fix?: Expense }) {
  const { workspaceId, today, isOwner } = useMember();
  const refresh = useRefreshHousehold();
  const was = fix?.current ?? null;

  const [amount, setAmount] = useState(was ? centavosToInput(was.amount_centavos) : '');
  const [category, setCategory] = useState<ExpenseCategory | null>(was?.category ?? null);
  const [description, setDescription] = useState(was?.description ?? '');
  const [merchant, setMerchant] = useState(was?.merchant ?? '');
  const [date, setDate] = useState(was?.purchase_date ?? today);
  const [otherDate, setOtherDate] = useState(was && was.purchase_date !== today && was.purchase_date !== addDays(today, -1) ? was.purchase_date : '');
  const [receipts, setReceipts] = useState<LocalPhoto[]>([]);
  const [noReceipt, setNoReceipt] = useState(was?.no_receipt_reason ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const { pick, denied } = usePhotoPick();
  const upload = usePhotoUploader({ workspaceId, purpose: 'receipt', parentId: null });
  const key = useRef(Crypto.randomUUID());
  const centavos = parsePesoInput(amount);

  const add = async (source: 'camera' | 'gallery') => {
    const photo = await pick(source);
    if (photo) {
      setReceipts((list) => (list.length >= MAX_RECEIPTS ? list : [...list, photo]));
      setErrors((e) => ({ ...e, receipt: undefined }));
    }
  };

  const save = async () => {
    const what = description.trim().replace(/\s+/g, ' ');
    const next: Errors = {};
    if (!centavos) next.amount = 'Enter the amount, like 850 or 1,250.50.';
    if (!category) next.category = 'Choose what kind of expense this is.';
    if (what.length < 1 || what.length > 300) next.description = 'Say what was bought, in up to 300 characters.';
    if (!isLocalDate(date) || date > today) next.date = 'Choose the day it was bought, not a future date.';
    if (receipts.length === 0 && noReceipt.trim() === '') next.receipt = 'Add a receipt photo, or say why there is none.';
    setErrors(next);
    const first = Object.values(next)[0];
    setFailure(first ? `Not sent yet. ${first}` : null);
    if (first || !centavos || !category) return;

    try {
      const ids = await upload(receipts, (stage, index) => setBusy(receipts.length > 1 ? `${STAGE_LABEL[stage]} ${index + 1} of ${receipts.length}` : STAGE_LABEL[stage]));
      setBusy('Sending…');
      const result = await submitExpense(
        workspaceId,
        { kind: fix?.kind ?? (isOwner ? 'household' : 'reimbursement'), amountCentavos: centavos, purchaseDate: date, category, description: what, merchant: merchant.trim(), noReceiptReason: receipts.length === 0 ? noReceipt.trim() : '' },
        ids,
        key.current,
        fix,
      );
      await refresh();
      router.replace({ pathname: '/expense/[id]', params: { id: result.expense_id } });
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') key.current = Crypto.randomUUID();
      setFailure(error.kind === 'network' ? `${error.message} We could not confirm the save. Retry the same details before starting another expense; your entries are kept here.` : error.message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen
      title={fix ? 'Correct this expense' : isOwner ? 'Record an expense' : 'Send a receipt'}
      back
      footer={
        <>
          {failure ? <Banner message={failure} actionLabel={failure.startsWith('Not sent yet.') ? undefined : 'Try again'} onAction={() => void save()} /> : null}
          <Button label={centavos ? `${fix ? 'Resend' : isOwner ? 'Record' : 'Send'} ${formatPeso(centavos)}` : fix ? 'Resend' : isOwner ? 'Record expense' : 'Send for review'} busyLabel={busy} onPress={() => void save()} />
        </>
      }>
      {fix?.decision_reason ? <Banner tone="waiting" message={`The owner asked for a correction: ${fix.decision_reason}`} /> : null}
      <FormSection title="How much">
        <Field
          label="Amount in pesos"
          hint="Exactly what the receipt says, like 850 or 1,250.50."
          value={amount}
          onChangeText={(t) => {
            setAmount(t);
            setErrors((e) => ({ ...e, amount: undefined }));
          }}
          error={errors.amount}
          keyboardType="decimal-pad"
          maxLength={14}
        />
      </FormSection>

      <FormSection title="What it was for">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Kind of expense">
          {EXPENSE_CATEGORIES.map((c) => (
            <Chip
              key={c}
              label={CATEGORY_LABEL[c]}
              selected={category === c}
              onPress={() => {
                setCategory(c);
                setErrors((e) => ({ ...e, category: undefined }));
              }}
            />
          ))}
        </View>
        {errors.category ? (
          <Text variant="small" tone="danger" accessibilityRole="alert">
            {errors.category}
          </Text>
        ) : null}
        <Field
          label="What was bought"
          hint="Like: Bigas 5 kg at mantika."
          value={description}
          onChangeText={(t) => {
            setDescription(t);
            setErrors((e) => ({ ...e, description: undefined }));
          }}
          error={errors.description}
          maxLength={300}
        />
        <Field label="Store" value={merchant} onChangeText={setMerchant} optional maxLength={120} autoCapitalize="words" />
      </FormSection>

      <FormSection title="When it was bought">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Purchase date">
          <Chip label="Today" selected={date === today && otherDate === ''} onPress={() => (setDate(today), setOtherDate(''))} />
          <Chip label="Yesterday" selected={date === addDays(today, -1) && otherDate === ''} onPress={() => (setDate(addDays(today, -1)), setOtherDate(''))} />
        </View>
        <Field
          label="Another date"
          hint="Year-month-day, like 2026-11-03."
          value={otherDate}
          onChangeText={(t) => {
            setOtherDate(t);
            setDate(t.trim() || today);
            setErrors((e) => ({ ...e, date: undefined }));
          }}
          error={errors.date}
          optional
          keyboardType="numbers-and-punctuation"
          maxLength={10}
        />
      </FormSection>

      <FormSection title="Receipt">
        <Text variant="small" tone="muted">
          {fix ? 'Add the receipt again if it needed to change. ' : ''}Only you and the owner can see receipt photos.
        </Text>
        <LocalPhotoStrip photos={receipts} label="Receipt photo" onRemove={busy ? undefined : (uri) => setReceipts((list) => list.filter((p) => p.uri !== uri))} />
        <PermissionNotice denied={denied} />
        {receipts.length < MAX_RECEIPTS ? (
          <View style={{ gap: space[2] }}>
            <Button label="Take a photo of the receipt" variant="secondary" icon="camera-outline" compact onPress={() => void add('camera')} />
            <Button label="Choose from gallery" variant="quiet" icon="image-outline" compact onPress={() => void add('gallery')} />
          </View>
        ) : null}
        {receipts.length === 0 ? (
          <Field
            label="No receipt? Say why"
            hint="Like: Walang resibo sa palengke. List what was bought above."
            value={noReceipt}
            onChangeText={(t) => {
              setNoReceipt(t);
              setErrors((e) => ({ ...e, receipt: undefined }));
            }}
            error={errors.receipt}
            maxLength={300}
          />
        ) : null}
      </FormSection>
    </Screen>
  );
}
