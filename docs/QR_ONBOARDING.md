# QR helper onboarding

User-defined flow: **owner QR -> helper enters name (and optionally role and mobile number) -> helper dashboard -> helper appears on owner dashboard**. Updated 11 December 2026 for the browser-only web app (ADR-028): helpers have no user-facing account, and there is no SMS or phone verification. The owner does not need to type the helper's details first.

Revision 2 context: the joined helper has their own dashboard and expense-submission access. Pantry items and child records require explicit grants/assignments; joining does not unlock household financial totals or all child information.

## Screens and behavior

1. Owner opens **Helpers -> Add helper**. The screen shows a one-use QR code with a copy-link action; the code expires after 10 minutes, and leaving the screen while it is unused cancels it.
2. Helper points the phone's own camera at the QR and opens the HTTPS link (`/join?t=…`). The app never asks for camera permission to scan. If the camera does not work, the helper types or pastes the code on **Join a household** (`/join`).
3. `/join` takes the code out of the address bar at once, keeps it for this tab only (`sessionStorage`) and opens **Join this household?**, which shows only the household name.
4. Helper enters a display name (required), a role in the house and a Philippine mobile number (both optional; the number is normalized to E.164 and is contact information only, never a login), then taps **Join**.
5. The `redeem-invitation` Edge Function checks the code again, consumes it atomically, creates the helper membership and profile, and returns a restricted helper session for this browser. The helper lands on **My tasks / Today**. If no chores exist yet, show "Wala pang naka-assign. Makikita mo rito ang mga gawain mo."
6. Owner's helper list updates with name, optional contact number and **Active** status. The helper becomes selectable when assigning a chore. An in-app "Helper joined" notification is sent.

No separate owner approval is required: the owner intentionally presents an invitation that grants helper membership. The name is self-entered; nothing verifies legal identity or employment. Scanning or previewing alone grants nothing.

## Invitation defaults

The server generates a cryptographically random opaque token in an HTTPS join link built from `EXPO_PUBLIC_APP_URL` (or the browser's origin locally). Only the token hash is stored. Defaults: valid for 10 minutes, one successful redemption, revocable, issued only by an active owner, at most five open invitations per household.

Owner generates a fresh QR for each helper. After redemption, show the new member and an explicit **Add another helper** action. There is no permanent reusable joining credential. An expired, used or revoked invitation shows "Ask the owner for a new QR."

Previewing (`preview-invitation`) never consumes the code. Membership creation, token consumption, audit event and owner notification are committed together; expiry and issuer authority are rechecked at redemption.

## Reconnect QR and revocation

- Helpers cannot sign in again on their own. If the browser lost its session (cleared site data, browser privacy eviction, a new phone), the owner opens Helpers and taps **Reconnect device**, which shows a one-use **Reconnect QR** bound to that one helper membership. Redeeming it signs the helper back in to their own tasks and history, and signs out any other browser they used.
- Turning a helper off ends their session on the server at once, and revokes any open invitations they could use. A turned-off helper cannot restore themselves with a QR; the owner restores access first, then shows a Reconnect QR.
- On the helper's browser, a session the server refuses is dropped, cached data is cleared and **Access ended on this phone** explains what to ask the owner for. A QR scanned while the session is broken is kept for the tab and used after the start screen re-checks the session.

## Identity, replay, and privacy

- Each helper has an internal identity (`actor_type = helper_qr` in server-set app metadata, an address on the reserved `@internal.kasambahai.invalid` domain that is never shown). Owner sign-in refuses that domain, and only owner email accounts can create a household.
- One user has at most one membership per workspace. Concurrent redemption has one winner; a consumed token cannot be reused.
- Invitations grant helper role only. Client-supplied role/owner/workspace values are ignored.
- The production browser submits preview and redemption to the same-origin invitation API. The proxy uses Vercel's client IP and authenticates to the Supabase functions with a server-only credential. The existing 10-minute Postgres windows allow 30 previews per hashed IP, including at most 10 failed previews, and 10 redemptions per hashed IP, including an IP-independent limit of 5 failed redemptions per hashed token. Join tokens and contact details stay out of logs and analytics. Pages carry no third-party scripts and send no referrer. [Production rollout and checks](OPERATIONS.md#production-qr-ingress-rollout)
- The QR is a temporary bearer invitation: someone who sees it can redeem it first. Short expiry, single use, in-person presentation, owner visibility and revocation reduce this risk.
- Before joining, disclose only the household name: no member list, chores, photos or other private data.
- The owner and the helper themself can see the optional contact number; other helpers cannot.

## Dashboard synchronization

After a successful join, the owner's member query is invalidated. While the owner is on the Add helper screen, authorized polling every five seconds is the fallback, stopping when the screen closes. On reconnect/focus, refetch from the server. The database is authoritative; an optimistic UI event cannot create membership.

Target the owner list updating within five seconds under normal connectivity. Treat this as a test target, not a delivery guarantee.

## Acceptance cases

Two helpers join from two fresh QR invitations without owner data entry; the optional number may be omitted or given; scan alone consumes nothing; duplicate join produces one membership; expired/used/revoked token fails; concurrent redemption has one winner; rate limit returns "too many attempts"; turned-off helper loses access at once and sees the access-ended screen; Reconnect QR restores only its own helper and fails for anyone else; owner list refreshes without manual page reload; camera-opened link and manual code both work. Status on 11 December 2026: local unit and unauthenticated browser checks only; fresh-database tests and authenticated browser flows are still to run.
