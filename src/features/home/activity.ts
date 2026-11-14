import type { ActivityEvent } from '@/lib/api';

/** Audit actions in the owner's words. Unknown actions are left out rather than shown raw. */
export function describeActivity(event: ActivityEvent, actorName: string | null): string | null {
  const who = actorName ?? 'Someone';
  const title = event.metadata?.title ? `“${event.metadata.title}”` : 'a chore';
  switch (event.action) {
    case 'workspace.created':
      return 'Household created';
    case 'member.joined':
      return `${who} joined the household`;
    case 'member.deactivated':
      return 'A helper’s access was turned off';
    case 'member.restored':
      return 'A helper’s access was restored';
    case 'invitation.created':
      return 'QR code created for a new helper';
    case 'invitation.revoked':
      return 'QR code cancelled';
    case 'task.created':
      return `Chore added: ${title}`;
    case 'task.updated':
      return `Chore changed: ${title}`;
    case 'task.archived':
      return `Chore archived: ${title}`;
    case 'chore.submitted':
      return `${who} sent ${title}`;
    case 'chore.blocked':
      return `${who} reported a problem on ${title}`;
    case 'chore.approved':
      return `Approved ${title}`;
    case 'chore.redo_requested':
      return `Redo requested on ${title}`;
    case 'chore.skip':
      return `Skipped ${title}`;
    case 'chore.restore':
      return `Restored ${title}`;
    case 'chore.resolve':
      return `Problem resolved on ${title}`;
    case 'chore.reassign':
      return `Reassigned ${title}`;
    case 'expense.submitted':
      return `${who} sent an expense for review`;
    case 'expense.approve':
      return 'Expense approved';
    case 'expense.request_correction':
      return 'Expense sent back for a correction';
    case 'expense.decline':
      return 'Expense declined';
    case 'expense.paid':
      return 'Expense marked paid';
    case 'expense.void':
      return 'Expense voided';
    case 'pantry.item_added':
      return `Pantry item added: ${event.metadata?.name ?? 'an item'}`;
    case 'pantry.adjusted':
      return `${who} updated ${event.metadata?.name ?? 'a pantry item'}`;
    case 'shopping.purchased':
      return `${who} bought ${event.metadata?.name ?? 'something on the list'}`;
    case 'kids.event_done':
      return `${who} finished a Kids task`;
    case 'kids.event_acknowledged':
      return `${who} acknowledged a Kids reminder`;
    default:
      return null;
  }
}
