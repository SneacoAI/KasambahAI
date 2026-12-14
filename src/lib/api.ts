import type { OccurrenceStatus } from '@/domain/chores';
import type { ExpenseCategory, ExpenseStatus } from '@/domain/money';
import type { PantryCategory, Unit } from '@/domain/quantity';
import { toAppError, type AppError } from '@/domain/errors';

import { supabase } from './supabase';

/** Thrown by every API helper, already worded for the person using the app. */
export class ApiError extends Error {
  readonly app: AppError;
  constructor(app: AppError) {
    super(app.message);
    this.app = app;
  }
}

export function asApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError(toAppError(error));
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  let res;
  try {
    res = await supabase.rpc(fn, args);
  } catch (e) {
    throw asApiError(e);
  }
  if (res.error) throw asApiError(res.error);
  return res.data as T;
}

/**
 * Calls an Edge Function. Failures come back as `{ code }` JSON; the code is mapped to
 * the same wording as database errors.
 */
async function invoke<T>(fn: string, body: Record<string, unknown>): Promise<T> {
  let res;
  try {
    res = await supabase.functions.invoke(fn, { body });
  } catch (e) {
    throw asApiError(e);
  }
  if (res.error) {
    let payload: { code?: string } | null = null;
    try {
      payload = await (res.error as { context?: Response }).context?.json();
    } catch {
      payload = null;
    }
    throw new ApiError(toAppError(payload?.code ? { code: payload.code } : { message: res.error.message }));
  }
  return res.data as T;
}

async function rows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  let res;
  try {
    res = await query;
  } catch (e) {
    throw asApiError(e);
  }
  if (res.error) throw asApiError(res.error);
  return res.data as T;
}

// --- identity ----------------------------------------------------------------

export type Role = 'owner' | 'helper';

export type Membership = {
  id: string;
  workspace_id: string;
  role: Role;
  status: 'active' | 'inactive';
  workspace: { name: string; timezone: string } | null;
};

export type Profile = { user_id: string; display_name: string; job_label: string | null; contact_phone: string | null };

export type Member = {
  membership_id: string;
  user_id: string;
  role: Role;
  status: 'active' | 'inactive';
  display_name: string | null;
  job_label: string | null;
  phone: string | null;
  joined_at: string;
  deactivated_at: string | null;
};

export async function fetchMyMemberships(userId: string): Promise<Membership[]> {
  const data = await rows<any[]>(
    supabase.from('memberships').select('id, workspace_id, role, status, workspaces(name, timezone)').eq('user_id', userId),
  );
  return data.map((m) => ({
    id: m.id,
    workspace_id: m.workspace_id,
    role: m.role,
    status: m.status,
    workspace: Array.isArray(m.workspaces) ? (m.workspaces[0] ?? null) : (m.workspaces ?? null),
  }));
}

/** Own profile, including the optional contact number that other members cannot read. */
export async function fetchMyProfile(): Promise<Profile | null> {
  const data = await rpc<Profile | Profile[] | null>('get_my_profile');
  return Array.isArray(data) ? (data[0] ?? null) : data;
}

export const createWorkspace = (householdName: string, displayName: string) =>
  rpc<{ workspace_id: string; membership_id: string; created: boolean }>('create_workspace', {
    p_household_name: householdName,
    p_display_name: displayName,
  });

export const updateProfile = (displayName: string, jobLabel: string | null, contactPhone: string | null) =>
  rpc<{ display_name: string; job_label: string | null; contact_phone: string | null }>('update_profile', {
    p_display_name: displayName,
    p_job_label: jobLabel,
    p_contact_phone: contactPhone,
  });

export const listMembers = (workspaceId: string) => rpc<Member[]>('list_members', { p_workspace: workspaceId });

export type MemberAccessResult = {
  membership_id: string;
  active: boolean;
  unresolved_assignments: number;
  sessions_revoked: boolean;
  reconnect_required: boolean;
};
/** Turning access off also signs the helper out on every browser; restoring needs a Reconnect QR. */
export const setMemberStatus = (membershipId: string, active: boolean) =>
  invoke<MemberAccessResult>('manage-helper-access', { membership_id: membershipId, active });

// --- invitations ---------------------------------------------------------------

async function postInvitation<T>(action: 'preview' | 'redeem', body: Record<string, unknown>): Promise<T> {
  // Local Supabase CLI testing still uses the direct loopback function with its separate fixture gate.
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(supabaseUrl)) {
    return invoke<T>(`${action}-invitation`, body);
  }

  let response;
  try {
    response = await fetch(`/api/invitations/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      redirect: 'error',
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw asApiError(error);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload == null) {
    const code = typeof payload?.code === 'string' ? payload.code : 'temporarily_unavailable';
    throw new ApiError(toAppError({ code }));
  }
  return payload as T;
}

export type InviteKind = 'join' | 'rebind';
export type Invitation = { invitation_id: string; token: string; expires_at: string; kind: InviteKind; target_membership_id: string | null };
export type InvitationRow = {
  id: string;
  kind: InviteKind;
  target_membership_id: string | null;
  expires_at: string;
  revoked_at: string | null;
  redeemed_at: string | null;
  result_membership_id: string | null;
};

export const createInvitation = (workspaceId: string) => rpc<Invitation>('create_invitation', { p_workspace: workspaceId });
export const createRebindInvitation = (membershipId: string) => rpc<Invitation>('create_rebind_invitation', { p_membership: membershipId });
export const revokeInvitation = (invitationId: string) => rpc('revoke_invitation', { p_invitation: invitationId });

export const fetchInvitation = (invitationId: string) =>
  rows<InvitationRow | null>(
    supabase
      .from('invitations')
      .select('id, kind, target_membership_id, expires_at, revoked_at, redeemed_at, result_membership_id')
      .eq('id', invitationId)
      .maybeSingle(),
  );

export type InvitePreview = {
  status: 'valid' | 'expired' | 'revoked' | 'used' | 'not_found';
  kind: InviteKind | null;
  household_name: string | null;
  expires_at: string | null;
};
/** Unauthenticated: looks at a QR code without using it up. */
export const previewInvitation = (token: string) => postInvitation<InvitePreview>('preview', { token });

export type HelperDetails = { display_name: string; job_label: string | null; contact_phone: string | null };
export type RedeemResult =
  | {
      ok: true;
      kind: InviteKind;
      workspace_id: string;
      membership_id: string;
      session: { access_token: string; refresh_token: string; expires_at: number };
    }
  | { ok: false; reason: 'not_found' | 'expired' | 'revoked' | 'used' };
/** Unauthenticated: uses up the QR code and returns a restricted helper session. A Reconnect QR takes no details. */
export const redeemInvitation = (token: string, details?: HelperDetails) =>
  postInvitation<RedeemResult>('redeem', details ? { token, ...details } : { token });

// --- chores ----------------------------------------------------------------------

export type Occurrence = {
  id: string;
  workspace_id: string;
  task_id: string;
  local_date: string;
  due_local_time: string;
  due_at: string;
  assignee_membership_id: string;
  status: OccurrenceStatus;
  row_version: number;
  current_submission_id: string | null;
  title: string;
  instructions: string;
  photo_required: boolean;
  review_required: boolean;
  skip_reason: string | null;
  redo_reason: string | null;
  completed_at: string | null;
  updated_at: string;
};

const OCCURRENCE_COLUMNS =
  'id, workspace_id, task_id, local_date, due_local_time, due_at, assignee_membership_id, status, row_version, current_submission_id, title, instructions, photo_required, review_required, skip_reason, redo_reason, completed_at, updated_at';

/** RLS decides what comes back: an owner gets the household's list, a helper only their own. */
export const listOccurrences = (workspaceId: string, from: string, to: string) =>
  rows<Occurrence[]>(
    supabase
      .from('occurrences')
      .select(OCCURRENCE_COLUMNS)
      .eq('workspace_id', workspaceId)
      .gte('local_date', from)
      .lte('local_date', to)
      .order('local_date')
      .order('due_at')
      .limit(500),
  );

/** How many still-open chores from before the listed window are fetched. */
export const OLDER_OPEN_LIMIT = 200;

/**
 * Chores dated before `before` that are still open (to do, blocked, waiting for review or
 * sent back), newest first and capped at OLDER_OPEN_LIMIT. Same table and RLS as listOccurrences.
 */
export const listOpenOccurrencesBefore = (workspaceId: string, before: string) =>
  rows<Occurrence[]>(
    supabase
      .from('occurrences')
      .select(OCCURRENCE_COLUMNS)
      .eq('workspace_id', workspaceId)
      .lt('local_date', before)
      .in('status', ['pending', 'blocked', 'needs_review', 'redo_requested'])
      .order('local_date', { ascending: false })
      .order('due_at')
      .limit(OLDER_OPEN_LIMIT),
  );

export type AttachmentRef = { id: string; object_path: string };
export type Submission = {
  id: string;
  author_membership_id: string;
  submitted_at: string;
  note: string;
  resulting_status: OccurrenceStatus;
  photos: AttachmentRef[];
};
export type Review = { id: string; submission_id: string; decision: 'approve' | 'redo'; comment: string; decided_at: string };
export type Issue = { id: string; reason: string; created_at: string; resolved_at: string | null; resolution_note: string | null; photo: AttachmentRef | null };

export type OccurrenceDetail = {
  occurrence: Occurrence;
  references: AttachmentRef[];
  submissions: Submission[];
  reviews: Review[];
  issues: Issue[];
};

const one = <T,>(value: T | T[] | null | undefined): T | null => (Array.isArray(value) ? (value[0] ?? null) : (value ?? null));

export async function fetchOccurrenceDetail(occurrenceId: string): Promise<OccurrenceDetail | null> {
  const occurrence = await rows<Occurrence | null>(
    supabase.from('occurrences').select(OCCURRENCE_COLUMNS).eq('id', occurrenceId).maybeSingle(),
  );
  if (!occurrence) return null;

  const [references, submissions, reviews, issues] = await Promise.all([
    rows<any[]>(supabase.from('occurrence_references').select('attachments(id, object_path)').eq('occurrence_id', occurrenceId)),
    rows<any[]>(
      supabase
        .from('submissions')
        .select('id, author_membership_id, submitted_at, note, resulting_status, submission_attachments(attachments(id, object_path))')
        .eq('occurrence_id', occurrenceId)
        .order('submitted_at', { ascending: false }),
    ),
    rows<Review[]>(
      supabase.from('task_reviews').select('id, submission_id, decision, comment, decided_at').eq('occurrence_id', occurrenceId).order('decided_at', { ascending: false }),
    ),
    rows<any[]>(
      supabase
        .from('issues')
        .select('id, reason, created_at, resolved_at, resolution_note, attachments(id, object_path)')
        .eq('occurrence_id', occurrenceId)
        .order('created_at', { ascending: false }),
    ),
  ]);

  return {
    occurrence,
    references: references.map((r) => one<AttachmentRef>(r.attachments)).filter((a): a is AttachmentRef => Boolean(a)),
    submissions: submissions.map((s) => ({
      id: s.id,
      author_membership_id: s.author_membership_id,
      submitted_at: s.submitted_at,
      note: s.note,
      resulting_status: s.resulting_status,
      photos: (s.submission_attachments ?? []).map((l: any) => one<AttachmentRef>(l.attachments)).filter(Boolean) as AttachmentRef[],
    })),
    reviews,
    issues: issues.map((i) => ({
      id: i.id,
      reason: i.reason,
      created_at: i.created_at,
      resolved_at: i.resolved_at,
      resolution_note: i.resolution_note,
      photo: one<AttachmentRef>(i.attachments),
    })),
  };
}

export type RecurrenceKind = 'once' | 'daily' | 'weekly' | 'monthly';

export type TaskInput = {
  title: string;
  instructions: string;
  assignee: string;
  recurrence: RecurrenceKind;
  dueTime: string;
  onceDate: string | null;
  weekdays: number[] | null;
  monthDay: number | null;
  photoRequired: boolean;
  reviewRequired: boolean;
};

const taskArgs = (input: TaskInput) => ({
  p_title: input.title,
  p_instructions: input.instructions,
  p_assignee: input.assignee,
  p_recurrence: input.recurrence,
  p_due_time: input.dueTime,
  p_once_date: input.recurrence === 'once' ? input.onceDate : null,
  p_weekdays: input.recurrence === 'weekly' ? input.weekdays : null,
  p_month_day: input.recurrence === 'monthly' ? input.monthDay : null,
  p_photo_required: input.photoRequired,
  p_review_required: input.reviewRequired,
});

export const createTask = (workspaceId: string, input: TaskInput, referenceIds: string[], idempotencyKey: string) =>
  rpc<{ task_id: string; occurrences_created: number }>('create_task', {
    p_workspace: workspaceId,
    ...taskArgs(input),
    p_reference_ids: referenceIds,
    p_idempotency_key: idempotencyKey,
  });

export type TaskWithSchedule = {
  id: string;
  title: string;
  instructions: string;
  row_version: number;
  archived_at: string | null;
  schedule: {
    assignee_membership_id: string;
    recurrence: RecurrenceKind;
    once_date: string | null;
    weekdays: number[] | null;
    month_day: number | null;
    due_local_time: string;
    photo_required: boolean;
    review_required: boolean;
    version_no: number;
  } | null;
};

export async function fetchTask(taskId: string): Promise<TaskWithSchedule | null> {
  const task = await rows<any | null>(
    supabase.from('tasks').select('id, title, instructions, row_version, archived_at').eq('id', taskId).maybeSingle(),
  );
  if (!task) return null;
  const versions = await rows<any[]>(
    supabase
      .from('schedule_versions')
      .select('assignee_membership_id, recurrence, once_date, weekdays, month_day, due_local_time, photo_required, review_required, version_no')
      .eq('task_id', taskId)
      .order('version_no', { ascending: false })
      .limit(1),
  );
  return { ...task, schedule: versions[0] ?? null };
}

export const updateTask = (taskId: string, expectedVersion: number, input: TaskInput, newReferenceIds: string[], effectiveFrom: string) =>
  rpc<{ effective_from: string; occurrences_updated: number; occurrences_skipped: number; occurrences_created: number }>('update_task', {
    p_task: taskId,
    p_expected_version: expectedVersion,
    ...taskArgs(input),
    p_new_reference_ids: newReferenceIds,
    p_keep_references: true,
    p_effective_from: effectiveFrom,
  });

export const archiveTask = (taskId: string, expectedVersion: number) =>
  rpc<{ archived: boolean; occurrences_cancelled?: number }>('archive_task', { p_task: taskId, p_expected_version: expectedVersion });

export type CommandResult = { status: OccurrenceStatus; row_version: number; replayed?: boolean };

export const submitOccurrence = (
  occurrence: Pick<Occurrence, 'id' | 'row_version'>, attachmentIds: string[], note: string, idempotencyKey: string,
) =>
  rpc<CommandResult & { submission_id: string }>('submit_occurrence', {
    p_occurrence: occurrence.id,
    p_expected_version: occurrence.row_version,
    p_attachment_ids: attachmentIds,
    p_note: note,
    p_client_captured_at: new Date().toISOString(),
    p_idempotency_key: idempotencyKey,
  });

export const reportIssue = (
  occurrence: Pick<Occurrence, 'id' | 'row_version'>, reason: string, attachmentId: string | null, idempotencyKey: string,
) =>
  rpc<CommandResult>('report_issue', {
    p_occurrence: occurrence.id,
    p_expected_version: occurrence.row_version,
    p_reason: reason,
    p_attachment_id: attachmentId,
    p_idempotency_key: idempotencyKey,
  });

export const reviewOccurrence = (
  occurrence: Pick<Occurrence, 'id' | 'row_version'>, submissionId: string, decision: 'approve' | 'redo', comment: string,
) =>
  rpc<CommandResult>('review_occurrence', {
    p_occurrence: occurrence.id,
    p_submission: submissionId,
    p_expected_version: occurrence.row_version,
    p_decision: decision,
    p_comment: comment,
  });

export type OwnerAction = 'resolve' | 'skip' | 'restore' | 'reassign';
export const occurrenceAction = (
  occurrence: Pick<Occurrence, 'id' | 'row_version'>, action: OwnerAction, reason: string, newAssignee: string | null = null,
) =>
  rpc<CommandResult>('occurrence_action', {
    p_occurrence: occurrence.id,
    p_expected_version: occurrence.row_version,
    p_action: action,
    p_reason: reason,
    p_new_assignee: newAssignee,
  });

// --- home, activity, inbox -----------------------------------------------------

export type HomeSummary = {
  today: string;
  chores_due_today: number;
  chores_completed_today: number;
  chores_needs_review: number;
  chores_blocked: number;
  unread_notifications: number;
};
export const fetchHomeSummary = (workspaceId: string) => rpc<HomeSummary>('home_summary', { p_workspace: workspaceId });

export type ActivityEvent = {
  id: number;
  actor_membership_id: string | null;
  action: string;
  object_type: string;
  object_id: string | null;
  metadata: { title?: string; name?: string; status?: string } | null;
  created_at: string;
};
export const listActivity = (workspaceId: string, limit = 20) =>
  rows<ActivityEvent[]>(
    supabase
      .from('audit_events')
      .select('id, actor_membership_id, action, object_type, object_id, metadata, created_at')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit),
  );

export type Notification = { id: string; kind: string; summary: string; source_type: string; source_id: string | null; read_at: string | null; created_at: string };
export const listNotifications = (workspaceId: string) =>
  rows<Notification[]>(
    supabase
      .from('notifications')
      .select('id, kind, summary, source_type, source_id, read_at, created_at')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false })
      .limit(50),
  );
export const markNotificationsRead = (workspaceId: string, ids: string[] | null = null) =>
  rpc<number>('mark_notifications_read', { p_workspace: workspaceId, p_ids: ids });

// --- expenses -----------------------------------------------------------------------

export type ExpenseKind = 'reimbursement' | 'household';
export type ExpenseRevision = {
  id: string;
  revision_no: number;
  /** Integer centavos. */
  amount_centavos: number;
  purchase_date: string;
  category: ExpenseCategory;
  description: string;
  merchant: string | null;
  no_receipt_reason: string | null;
  created_at: string;
};
export type Expense = {
  id: string;
  workspace_id: string;
  kind: ExpenseKind;
  status: ExpenseStatus;
  row_version: number;
  submitter_membership_id: string;
  decision_reason: string | null;
  created_at: string;
  updated_at: string;
  current: ExpenseRevision | null;
};

const REVISION_COLUMNS = 'id, revision_no, amount_centavos, purchase_date, category, description, merchant, no_receipt_reason, created_at';
const EXPENSE_COLUMNS = `id, workspace_id, kind, status, row_version, submitter_membership_id, decision_reason, created_at, updated_at, current:expense_revisions!expenses_current_revision_fk(${REVISION_COLUMNS})`;
const asExpense = (row: any): Expense => ({ ...row, current: one<ExpenseRevision>(row.current) });

/** The server decides what comes back: an owner gets the household's expenses, a helper only their own claims. */
export async function listExpenses(workspaceId: string): Promise<Expense[]> {
  const data = await rows<any[]>(
    supabase.from('expenses').select(EXPENSE_COLUMNS).eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(200),
  );
  return data.map(asExpense);
}

export type ExpenseDecision = { id: string; revision_id: string; decision: 'approve' | 'request_correction' | 'decline' | 'void'; reason: string; created_at: string };
export type ExpenseSettlement = { id: string; kind: 'payment' | 'reversal'; amount_centavos: number; paid_on: string; method: string; reference: string | null; created_at: string };
export type ExpenseDetail = {
  expense: Expense;
  revisions: (ExpenseRevision & { receipts: AttachmentRef[] })[];
  decisions: ExpenseDecision[];
  settlements: ExpenseSettlement[];
};

export async function fetchExpenseDetail(expenseId: string): Promise<ExpenseDetail | null> {
  const row = await rows<any | null>(supabase.from('expenses').select(EXPENSE_COLUMNS).eq('id', expenseId).maybeSingle());
  if (!row) return null;
  const [revisions, decisions, settlements] = await Promise.all([
    rows<any[]>(
      supabase
        .from('expense_revisions')
        .select(`${REVISION_COLUMNS}, expense_revision_receipts(attachments(id, object_path))`)
        .eq('expense_id', expenseId)
        .order('revision_no', { ascending: false }),
    ),
    rows<ExpenseDecision[]>(supabase.from('expense_decisions').select('id, revision_id, decision, reason, created_at').eq('expense_id', expenseId).order('created_at', { ascending: false })),
    rows<ExpenseSettlement[]>(supabase.from('expense_settlements').select('id, kind, amount_centavos, paid_on, method, reference, created_at').eq('expense_id', expenseId).order('created_at')),
  ]);
  return {
    expense: asExpense(row),
    revisions: revisions.map((r) => ({ ...r, receipts: (r.expense_revision_receipts ?? []).map((l: any) => one<AttachmentRef>(l.attachments)).filter(Boolean) as AttachmentRef[] })),
    decisions,
    settlements,
  };
}

export type ExpenseInput = {
  kind: ExpenseKind;
  amountCentavos: number;
  purchaseDate: string;
  category: ExpenseCategory;
  description: string;
  merchant: string;
  noReceiptReason: string;
};

/** New claim when `fix` is absent; a corrected revision of an existing one when it is given. */
export const submitExpense = (workspaceId: string, input: ExpenseInput, receiptIds: string[], idempotencyKey: string, fix?: Pick<Expense, 'id' | 'row_version'>) =>
  rpc<{ expense_id: string; revision_id: string; status: ExpenseStatus; row_version: number; replayed: boolean }>('submit_expense', {
    p_workspace: workspaceId,
    p_expense: fix?.id ?? null,
    p_expected_version: fix?.row_version ?? null,
    p_kind: input.kind,
    p_amount_centavos: input.amountCentavos,
    p_purchase_date: input.purchaseDate,
    p_category: input.category,
    p_description: input.description,
    p_merchant: input.merchant || null,
    p_receipt_ids: receiptIds,
    p_no_receipt_reason: input.noReceiptReason || null,
    p_idempotency_key: idempotencyKey,
  });

export const reviewExpense = (expense: Expense, decision: 'approve' | 'request_correction' | 'decline', reason: string) =>
  rpc<{ status: ExpenseStatus; row_version: number }>('review_expense', {
    p_expense: expense.id,
    p_revision: expense.current?.id ?? null,
    p_expected_version: expense.row_version,
    p_decision: decision,
    p_reason: reason,
  });

export type PaymentMethod = 'cash' | 'gcash' | 'bank' | 'other';
export const settleExpense = (expense: Pick<Expense, 'id' | 'row_version'>, paidOn: string, method: PaymentMethod, reference: string, idempotencyKey: string) =>
  rpc<{ status: ExpenseStatus; row_version: number }>('settle_expense', {
    p_expense: expense.id,
    p_expected_version: expense.row_version,
    p_paid_on: paidOn,
    p_method: method,
    p_reference: reference || null,
    p_idempotency_key: idempotencyKey,
  });

export const voidExpense = (expense: Pick<Expense, 'id' | 'row_version'>, reason: string) =>
  rpc<{ status: ExpenseStatus; row_version: number }>('void_expense', { p_expense: expense.id, p_expected_version: expense.row_version, p_reason: reason });

/** Owner only. Money values are centavos as text. */
export type ExpenseSummary = {
  month_start: string;
  month_end: string;
  compared_through: string;
  previous_through: string;
  pending_count: number;
  pending_total: string;
  unpaid_count: number;
  unpaid_total: string;
  month_total: string;
  month_to_date_total: string;
  previous_same_days_total: string;
  weeks: { start: string; end: string; total: string }[];
};
export const fetchExpenseSummary = (workspaceId: string) => rpc<ExpenseSummary>('expense_summary', { p_workspace: workspaceId });

// --- pantry and shopping ---------------------------------------------------------------

/** Quantities travel as text ("0.500") so nothing rounds them on the way. */
export type PantryItem = {
  id: string;
  name: string;
  category: PantryCategory;
  unit: Unit;
  quantity: string;
  low_threshold: string;
  row_version: number;
  updated_at: string;
};
const ITEM_COLUMNS = 'id, name, category, unit, quantity::text, low_threshold::text, row_version, updated_at';

/** The server decides what comes back: every item for the owner, only shared ones for a helper. */
export const listPantryItems = (workspaceId: string) =>
  rows<PantryItem[]>(supabase.from('pantry_items').select(ITEM_COLUMNS).eq('workspace_id', workspaceId).is('archived_at', null).order('name').limit(500));

export const fetchPantryItem = (itemId: string) =>
  rows<PantryItem | null>(supabase.from('pantry_items').select(ITEM_COLUMNS).eq('id', itemId).is('archived_at', null).maybeSingle());

export type PantryAdjustment = { id: string; quantity_before: string; quantity_after: string; reason: 'initial' | 'used' | 'restock' | 'correction' | 'spoiled'; note: string; actor_membership_id: string; created_at: string };
export const listPantryAdjustments = (itemId: string) =>
  rows<PantryAdjustment[]>(
    supabase
      .from('pantry_adjustments')
      .select('id, quantity_before::text, quantity_after::text, reason, note, actor_membership_id, created_at')
      .eq('item_id', itemId)
      .order('created_at', { ascending: false })
      .limit(30),
  );

export type PantryGrant = { id: string; membership_id: string; item_id: string | null; category: PantryCategory | null; can_update: boolean; can_create: boolean };
/** Owner: every grant in the household. Helper: only their own. */
export const listPantryGrants = (workspaceId: string) =>
  rows<PantryGrant[]>(supabase.from('pantry_grants').select('id, membership_id, item_id, category, can_update, can_create').eq('workspace_id', workspaceId));

export type PantryItemInput = { name: string; category: PantryCategory; unit: Unit; quantity: string; lowThreshold: string };
export const savePantryItem = (workspaceId: string, input: PantryItemInput, idempotencyKey: string, existing?: Pick<PantryItem, 'id' | 'row_version'>) =>
  rpc<{ item_id: string; row_version: number; replayed: boolean }>('save_pantry_item', {
    p_workspace: workspaceId,
    p_item: existing?.id ?? null,
    p_expected_version: existing?.row_version ?? null,
    p_name: input.name,
    p_category: input.category,
    p_unit: input.unit,
    p_quantity: input.quantity,
    p_low_threshold: input.lowThreshold,
    p_idempotency_key: idempotencyKey,
  });

export type AdjustReason = 'used' | 'restock' | 'correction' | 'spoiled';
export const adjustPantryItem = (item: Pick<PantryItem, 'id' | 'row_version'>, newQuantity: string, reason: AdjustReason, note: string, idempotencyKey: string) =>
  rpc<{ quantity: string; row_version: number }>('adjust_pantry_item', {
    p_item: item.id,
    p_expected_version: item.row_version,
    p_new_quantity: newQuantity,
    p_reason: reason,
    p_note: note,
    p_idempotency_key: idempotencyKey,
  });

export const archivePantryItem = (item: Pick<PantryItem, 'id' | 'row_version'>) =>
  rpc<{ archived: boolean }>('archive_pantry_item', { p_item: item.id, p_expected_version: item.row_version });

export const setPantryGrant = (workspaceId: string, membershipId: string, target: { itemId: string } | { category: PantryCategory }, access: 'none' | 'view' | 'update') =>
  rpc<{ granted: boolean; can_update: boolean }>('set_pantry_grant', {
    p_workspace: workspaceId,
    p_membership: membershipId,
    p_item: 'itemId' in target ? target.itemId : null,
    p_category: 'category' in target ? target.category : null,
    p_can_update: access === 'update',
    p_granted: access !== 'none',
  });

export const setPantryCategoryGrant = (workspaceId: string, membershipId: string, category: PantryCategory, access: 'none' | 'view' | 'update', canCreate: boolean) =>
  rpc<{ granted: boolean; can_update: boolean; can_create: boolean }>('set_pantry_category_grant', {
    p_workspace: workspaceId,
    p_membership: membershipId,
    p_category: category,
    p_can_update: access === 'update',
    p_can_create: access !== 'none' && canCreate,
    p_granted: access !== 'none',
  });

export type ShoppingLine = {
  id: string;
  pantry_item_id: string | null;
  label: string;
  requested_quantity: string | null;
  unit: string | null;
  assigned_membership_id: string | null;
  note: string;
  status: 'open' | 'purchased' | 'removed';
  purchased_quantity: string | null;
  purchased_at: string | null;
  restocked: boolean;
  row_version: number;
  created_by_membership: string;
  created_at: string;
};
export const listShoppingLines = (workspaceId: string) =>
  rows<ShoppingLine[]>(
    supabase
      .from('shopping_lines')
      .select('id, pantry_item_id, label, requested_quantity::text, unit, assigned_membership_id, note, status, purchased_quantity::text, purchased_at, restocked, row_version, created_by_membership, created_at')
      .eq('workspace_id', workspaceId)
      .in('status', ['open', 'purchased'])
      .order('created_at', { ascending: false })
      .limit(150),
  );

export const saveShoppingLine = (workspaceId: string, input: { itemId: string | null; label: string; quantity: string | null; assignee: string | null; note: string }, existing?: Pick<ShoppingLine, 'id' | 'row_version'>) =>
  rpc<{ line_id: string; existing: boolean }>('save_shopping_line', {
    p_workspace: workspaceId,
    p_line: existing?.id ?? null,
    p_expected_version: existing?.row_version ?? null,
    p_item: input.itemId,
    p_label: input.label,
    p_quantity: input.quantity,
    p_unit: null,
    p_assignee: input.assignee,
    p_note: input.note,
  });

export const purchaseShoppingLine = (line: Pick<ShoppingLine, 'id' | 'row_version'>, quantity: string, restock: boolean, idempotencyKey: string) =>
  rpc<{ status: string; restocked: boolean }>('purchase_shopping_line', {
    p_line: line.id,
    p_expected_version: line.row_version,
    p_quantity: quantity,
    p_restock: restock,
    p_idempotency_key: idempotencyKey,
  });

export const removeShoppingLine = (line: Pick<ShoppingLine, 'id' | 'row_version'>) =>
  rpc<{ status: string }>('remove_shopping_line', { p_line: line.id, p_expected_version: line.row_version });

export type PantrySummary = { items: number; low_stock: number; shopping_open: number };
export const fetchPantrySummary = (workspaceId: string) => rpc<PantrySummary>('pantry_summary', { p_workspace: workspaceId });

// --- kids ---------------------------------------------------------------------------------

export type Child = { id: string; name: string; grade: string | null; school: string | null; row_version: number };
/** Owner only: the server returns nothing to helpers. */
export const listChildren = (workspaceId: string) =>
  rows<Child[]>(supabase.from('children').select('id, name, grade, school, row_version').eq('workspace_id', workspaceId).is('archived_at', null).order('created_at'));

export const saveChild = (workspaceId: string, input: { name: string; grade: string; school: string }, existing?: Pick<Child, 'id' | 'row_version'>) =>
  rpc<{ child_id: string; row_version: number }>('save_child', {
    p_workspace: workspaceId,
    p_child: existing?.id ?? null,
    p_expected_version: existing?.row_version ?? null,
    p_name: input.name,
    p_grade: input.grade || null,
    p_school: input.school || null,
  });
export const archiveChild = (child: Pick<Child, 'id' | 'row_version'>) => rpc<{ archived: boolean }>('archive_child', { p_child: child.id, p_expected_version: child.row_version });

export type ChildTab = 'school' | 'meals' | 'medicine' | 'notes';
export type ChildRecord = {
  id: string;
  child_id: string;
  tab: ChildTab;
  title: string;
  body: string;
  time_of_day: string | null;
  row_version: number;
  updated_at: string;
  /** Membership ids this record is shared with. Empty for a helper's own view. */
  shared: string[];
};
const RECORD_COLUMNS = 'id, child_id, tab, title, body, time_of_day, row_version, updated_at, child_record_shares(membership_id)';
const asRecord = (row: any): ChildRecord => ({ ...row, shared: (row.child_record_shares ?? []).map((s: any) => s.membership_id) });

/** Owner: every record of a child. */
export async function listChildRecords(childId: string): Promise<ChildRecord[]> {
  const data = await rows<any[]>(supabase.from('child_records').select(RECORD_COLUMNS).eq('child_id', childId).is('archived_at', null).order('created_at', { ascending: false }));
  return data.map(asRecord);
}
/** Helper: only what the owner explicitly shared with them. */
export async function listSharedChildRecords(workspaceId: string): Promise<ChildRecord[]> {
  const data = await rows<any[]>(supabase.from('child_records').select(RECORD_COLUMNS).eq('workspace_id', workspaceId).is('archived_at', null).order('updated_at', { ascending: false }).limit(50));
  return data.map(asRecord);
}

export const saveChildRecord = (childId: string, input: { tab: ChildTab; title: string; body: string; time: string | null; sharedWith: string[] }, existing?: Pick<ChildRecord, 'id' | 'row_version'>) =>
  rpc<{ record_id: string; row_version: number }>('save_child_record', {
    p_child: childId,
    p_record: existing?.id ?? null,
    p_expected_version: existing?.row_version ?? null,
    p_tab: input.tab,
    p_title: input.title,
    p_body: input.body,
    p_time: input.time,
    p_shared_with: input.sharedWith,
  });
export const archiveChildRecord = (record: Pick<ChildRecord, 'id' | 'row_version'>) =>
  rpc<{ archived: boolean }>('archive_child_record', { p_record: record.id, p_expected_version: record.row_version });

export type ChildEventKind = 'activity' | 'school' | 'meal' | 'medicine';
export type ChildSeries = {
  id: string;
  child_id: string;
  kind: ChildEventKind;
  title: string;
  instructions: string;
  recurrence: 'once' | 'daily' | 'weekly';
  once_date: string | null;
  weekdays: number[] | null;
  start_time: string;
  assignee_membership_id: string | null;
  linked_record_id: string | null;
  row_version: number;
};
export const fetchChildSeries = (seriesId: string) =>
  rows<ChildSeries | null>(
    supabase
      .from('child_event_series')
      .select('id, child_id, kind, title, instructions, recurrence, once_date, weekdays, start_time, assignee_membership_id, linked_record_id, row_version')
      .eq('id', seriesId)
      .is('archived_at', null)
      .maybeSingle(),
  );

export type ChildOccurrence = {
  id: string;
  series_id: string;
  child_id: string;
  local_date: string;
  start_time: string;
  starts_at: string;
  child_name: string;
  kind: ChildEventKind;
  title: string;
  instructions: string;
  assignee_membership_id: string | null;
  status: 'scheduled' | 'done' | 'acknowledged' | 'cancelled';
  completed_at: string | null;
  note: string;
  row_version: number;
};
const CHILD_OCCURRENCE_COLUMNS = 'id, series_id, child_id, local_date, start_time, starts_at, child_name, kind, title, instructions, assignee_membership_id, status, completed_at, note, row_version';

/** Owner: the household's Kids timeline. Helper: only events assigned to them. */
export const listChildOccurrences = (workspaceId: string, from: string, to: string) =>
  rows<ChildOccurrence[]>(
    supabase
      .from('child_event_occurrences')
      .select(CHILD_OCCURRENCE_COLUMNS)
      .eq('workspace_id', workspaceId)
      .neq('status', 'cancelled')
      .gte('local_date', from)
      .lte('local_date', to)
      .order('starts_at')
      .limit(400),
  );
export const fetchChildOccurrence = (id: string) =>
  rows<ChildOccurrence | null>(supabase.from('child_event_occurrences').select(CHILD_OCCURRENCE_COLUMNS).eq('id', id).maybeSingle());

export type ChildEventInput = {
  kind: ChildEventKind;
  title: string;
  instructions: string;
  recurrence: 'once' | 'daily' | 'weekly';
  onceDate: string | null;
  weekdays: number[] | null;
  time: string;
  assignee: string | null;
};
export const saveChildEvent = (childId: string, input: ChildEventInput, idempotencyKey: string, existing?: Pick<ChildSeries, 'id' | 'row_version' | 'linked_record_id'>) =>
  rpc<{ series_id: string; row_version: number }>('save_child_event', {
    p_child: childId,
    p_series: existing?.id ?? null,
    p_expected_version: existing?.row_version ?? null,
    p_kind: input.kind,
    p_title: input.title,
    p_instructions: input.instructions,
    p_recurrence: input.recurrence,
    p_once_date: input.recurrence === 'once' ? input.onceDate : null,
    p_weekdays: input.recurrence === 'weekly' ? input.weekdays : null,
    p_time: input.time,
    p_assignee: input.assignee,
    p_linked_record: existing?.linked_record_id ?? null,
    p_idempotency_key: idempotencyKey,
  });
export const archiveChildEvent = (series: Pick<ChildSeries, 'id' | 'row_version'>) =>
  rpc<{ archived: boolean }>('archive_child_event', { p_series: series.id, p_expected_version: series.row_version });
export const completeChildEvent = (occurrence: Pick<ChildOccurrence, 'id' | 'row_version'>, note: string) =>
  rpc<{ status: ChildOccurrence['status']; row_version: number }>('complete_child_event', { p_occurrence: occurrence.id, p_expected_version: occurrence.row_version, p_note: note });
export const reopenChildEvent = (occurrence: Pick<ChildOccurrence, 'id' | 'row_version'>, reason: string) =>
  rpc<{ status: string }>('reopen_child_event', { p_occurrence: occurrence.id, p_expected_version: occurrence.row_version, p_reason: reason });

export type KidsSummary = { children: number; events_today: number; events_open_today: number };
export const fetchKidsSummary = (workspaceId: string) => rpc<KidsSummary>('kids_summary', { p_workspace: workspaceId });

// --- integrated home ------------------------------------------------------------------------

/** Owner only. The same counts the module screens show. Money is centavos as text. */
export type HouseholdOverview = {
  expenses_pending_count: number;
  expenses_pending_total: string;
  expenses_unpaid_count: number;
  expenses_month_total: string;
  items: number;
  low_stock: number;
  shopping_open: number;
  children: number;
  events_today: number;
  events_open_today: number;
};
export const fetchHouseholdOverview = (workspaceId: string) => rpc<HouseholdOverview>('household_overview', { p_workspace: workspaceId });
