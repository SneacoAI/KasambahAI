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
    default:
      return null;
  }
}
