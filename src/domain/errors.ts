/**
 * Server error codes -> words a person can act on. The server sends a stable code in
 * `message` (and sometimes a ready sentence in `details`); the client owns the wording.
 * Errors say what happened and what to do next. They never apologise.
 */
export type AppError = {
  code: string;
  message: string;
  /** True when trying the same action again can succeed without changing anything. */
  retryable: boolean;
  kind: 'validation' | 'permission' | 'conflict' | 'not_found' | 'rate_limit' | 'network' | 'unknown';
};

const COPY: Record<string, { message: string; kind: AppError['kind']; retryable?: boolean }> = {
  not_signed_in: { message: 'Your session ended. Sign in again to continue.', kind: 'permission' },
  email_not_verified: { message: 'Confirm your email link first to sign in.', kind: 'permission' },
  owner_account_required: { message: 'Only a household owner account can do this. Sign in with an owner email.', kind: 'permission' },
  owner_only: { message: 'Only the household owner can do this.', kind: 'permission' },
  not_assigned: { message: 'This chore is assigned to someone else.', kind: 'permission' },
  upload_not_allowed: { message: 'You can no longer add photos here. Reload to see the latest.', kind: 'permission' },
  not_found: { message: 'This is no longer available to you. It may have been removed or reassigned.', kind: 'not_found' },
  stale_version: { message: 'Someone changed this just now. Reload to see the latest, then try again.', kind: 'conflict' },
  invalid_transition: { message: 'This chore has already moved on. Reload to see where it stands.', kind: 'conflict' },
  not_current_submission: { message: 'A newer submission arrived. Reload and review that one.', kind: 'conflict' },
  idempotency_key_reused: { message: 'That was already sent with different details. Reload and check before trying again.', kind: 'conflict' },
  already_in_household: { message: 'This account already belongs to a household.', kind: 'conflict' },
  helper_inactive: { message: "Restore this helper's access before making a reconnect QR code.", kind: 'conflict' },
  invalid_target: { message: 'A reconnect QR code can only be made for an active helper.', kind: 'conflict' },
  email_exists: { message: 'That email already belongs to another account. Use a different email.', kind: 'conflict' },
  email_address_invalid: { message: 'Enter a valid email address, like name@example.com.', kind: 'validation' },
  final_owner: { message: 'A household must keep one active owner.', kind: 'conflict' },
  same_assignee: { message: 'This person already has the chore.', kind: 'conflict' },
  task_archived: { message: 'This chore was archived and can no longer be changed.', kind: 'conflict' },
  invitation_already_used: { message: 'This QR code was already used, so it cannot be revoked.', kind: 'conflict' },
  invalid_amount: { message: 'Enter an amount above zero, like 850 or 1,250.50.', kind: 'validation' },
  invalid_purchase_date: { message: 'Choose a purchase date within the last year, not in the future.', kind: 'validation' },
  invalid_category: { message: 'Choose what kind of expense this is.', kind: 'validation' },
  invalid_description: { message: 'Say what was bought, in up to 300 characters.', kind: 'validation' },
  invalid_merchant: { message: 'Keep the store name to 120 characters or fewer.', kind: 'validation' },
  invalid_reference: { message: 'Keep the reference to 80 characters or fewer.', kind: 'validation' },
  invalid_paid_on: { message: 'Choose a payment date that is not in the future.', kind: 'validation' },
  invalid_method: { message: 'Choose how it was paid.', kind: 'validation' },
  receipt_or_reason_required: { message: 'Add a receipt photo, or say why there is none.', kind: 'validation' },
  not_submitter: { message: 'Only the person who submitted this can correct it.', kind: 'permission' },
  not_current_revision: { message: 'A corrected version arrived. Reload and review that one.', kind: 'conflict' },
  already_paid: { message: 'A payment is already recorded for this expense. Reload to see it.', kind: 'conflict' },
  invalid_quantity: { message: 'Enter a quantity that is not below zero, with at most three decimals.', kind: 'validation' },
  whole_units_only: { message: 'This unit is counted in whole numbers.', kind: 'validation' },
  invalid_unit: { message: 'Choose a unit.', kind: 'validation' },
  invalid_name: { message: 'Enter a name of up to 80 characters.', kind: 'validation' },
  invalid_label: { message: 'Say what to buy, in up to 80 characters.', kind: 'validation' },
  no_change: { message: 'The quantity is already that. Enter what is on the shelf now.', kind: 'validation' },
  item_exists: { message: 'An item with this name is already in the pantry.', kind: 'conflict' },
  pantry_save_conflict: { message: 'This item could not be added. Check with the household owner before trying again.', kind: 'conflict' },
  unit_locked: { message: 'The unit cannot be changed. Archive this item and add it again with the new unit.', kind: 'conflict' },
  unit_mismatch: { message: 'The line and the pantry item use different units, so the pantry was not changed.', kind: 'conflict' },
  no_linked_item: { message: 'This line is not linked to a pantry item, so there is nothing to restock.', kind: 'validation' },
  no_update_permission: { message: 'You can see this item but not change it. Ask the owner to allow updates.', kind: 'permission' },
  no_create_permission: { message: 'Ask the household owner to allow you to add items in this category.', kind: 'permission' },
  invalid_grant: { message: 'Share one item or one category at a time.', kind: 'validation' },
  invalid_body: { message: 'Keep it to 2,000 characters or fewer.', kind: 'validation' },
  invalid_instructions: { message: 'Keep the instructions to 1,000 characters or fewer.', kind: 'validation' },
  invalid_kind: { message: 'Choose what kind of activity this is.', kind: 'validation' },
  invalid_tab: { message: 'Choose where this record belongs.', kind: 'validation' },
  invalid_grade: { message: 'Keep the grade to 40 characters or fewer.', kind: 'validation' },
  invalid_school: { message: 'Keep the school name to 80 characters or fewer.', kind: 'validation' },
  too_many_children: { message: 'Up to 12 children can be added.', kind: 'conflict' },
  photo_required: { message: 'Add a photo of the finished chore before sending.', kind: 'validation' },
  photo_not_ready: { message: 'A photo did not finish uploading. Add it again, then send.', kind: 'validation' },
  too_many_photos: { message: 'Attach up to 6 photos.', kind: 'validation' },
  reason_required: { message: 'Add a short reason.', kind: 'validation' },
  assignee_not_available: { message: 'Choose an active member of this household.', kind: 'validation' },
  date_in_past: { message: 'Choose today or a later date.', kind: 'validation' },
  invalid_schedule: { message: 'Check the schedule: something is missing.', kind: 'validation' },
  invalid_due_time: { message: 'Enter a due time, like 7:30 AM.', kind: 'validation' },
  invalid_title: { message: 'Enter a name of up to 120 characters.', kind: 'validation' },
  invalid_display_name: { message: 'Enter a name of up to 80 characters.', kind: 'validation' },
  invalid_job_label: { message: 'Keep the role in the house to 60 characters or fewer.', kind: 'validation' },
  invalid_contact_phone: { message: 'Enter a Philippine mobile number like 0917 123 4567, or leave it blank.', kind: 'validation' },
  invalid_household_name: { message: 'Enter a household name of up to 80 characters.', kind: 'validation' },
  invalid_reason: { message: 'Keep the reason to 500 characters or fewer.', kind: 'validation' },
  invalid_note: { message: 'Keep the note to 500 characters or fewer.', kind: 'validation' },
  unsupported_media_type: { message: 'Use a JPEG, PNG or WebP photo.', kind: 'validation' },
  file_too_large: { message: 'That photo is larger than 8 MB. Choose a smaller one.', kind: 'validation' },
  not_an_image: { message: 'That file is not a photo. Choose a JPEG, PNG or WebP photo.', kind: 'validation' },
  type_mismatch: { message: 'That photo could not be read. Take it again or choose another.', kind: 'validation' },
  empty_file: { message: 'That photo is empty. Take it again or choose another.', kind: 'validation' },
  upload_expired: { message: 'That photo upload timed out. Choose the photo and try again.', kind: 'validation' },
  upload_missing: { message: 'The photo did not reach the server. Check your connection and try again.', kind: 'network', retryable: true },
  too_many_open_invitations: { message: 'Five QR codes are still open. Revoke one or wait for it to expire.', kind: 'rate_limit' },
  too_many_attempts: { message: 'Too many tries. Wait ten minutes, then scan a fresh QR code.', kind: 'rate_limit' },
  too_many_uploads: { message: 'Too many photos in the last hour. Wait a while, then try again.', kind: 'rate_limit' },
  temporarily_unavailable: { message: 'The server is not responding. Try again in a moment.', kind: 'network', retryable: true },
  session_issue_failed: {
    message: 'You joined the household, but this browser could not finish signing in. Ask the owner for a reconnect QR.',
    kind: 'network',
  },
  invalid_request: { message: 'That request was not understood. Reload the page and try again.', kind: 'validation' },
  method_not_allowed: { message: 'That request was not understood. Reload the page and try again.', kind: 'validation' },
};

/** Reasons returned (not raised) by preview-invitation / redeem-invitation. */
export const INVITE_REASON: Record<string, string> = {
  not_found: 'This is not a KasambahAI household code. Ask the owner to show their QR code again.',
  expired: 'This QR code expired. Ask the owner for a new QR.',
  revoked: 'This QR code was cancelled. Ask the owner for a new QR.',
  used: 'This QR code was already used. Ask the owner for a new QR.',
};

type ErrorLike = { message?: unknown; details?: unknown; code?: unknown; status?: unknown; name?: unknown } | null | undefined;

export function toAppError(error: unknown): AppError {
  const e = (error ?? {}) as ErrorLike & Record<string, unknown>;
  const raw = typeof e?.message === 'string' ? e.message : '';
  const bodyCode = typeof e?.code === 'string' ? e.code : '';

  // Connectivity: fetch failures never carry a server code.
  if (/network request failed|failed to fetch|load failed|networkerror|timed? ?out/i.test(raw)) {
    return {
      code: 'network',
      message: 'No connection. Nothing was saved. Check your internet and try again.',
      retryable: true,
      kind: 'network',
    };
  }

  const known = COPY[raw] ?? COPY[bodyCode];
  if (known) {
    return { code: COPY[raw] ? raw : bodyCode, message: known.message, retryable: known.retryable ?? false, kind: known.kind };
  }

  // The session was revoked, banned or expired server-side: treat it as signed out.
  if (/jwt expired|invalid jwt|session.*not.*found|user is banned/i.test(raw) || ['PGRST301', 'PGRST303', 'session_not_found', 'user_banned', 'bad_jwt'].includes(bodyCode)) {
    return { code: 'not_signed_in', message: COPY.not_signed_in.message, retryable: false, kind: 'permission' };
  }

  // Supabase Auth errors (email link / code and rate limits).
  if (/otp.*expired|token has expired|invalid.*(otp|token)|email link is invalid/i.test(raw) || bodyCode === 'otp_expired') {
    return { code: 'otp_invalid', message: 'That sign-in link or code is wrong or expired. Request a new email link.', retryable: false, kind: 'validation' };
  }
  if (/rate limit|too many requests|security purposes/i.test(raw) || bodyCode === 'over_email_send_rate_limit' || bodyCode === 'over_request_rate_limit') {
    return { code: 'email_rate_limited', message: 'Too many email requests. Wait a minute, then try again.', retryable: true, kind: 'rate_limit' };
  }

  return { code: raw || 'unknown', message: 'That did not work, and nothing was saved. Try again.', retryable: true, kind: 'unknown' };
}
