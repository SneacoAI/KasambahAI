# QR helper onboarding

User-defined flow: **owner QR -> helper enters name and mobile number -> helper dashboard -> helper appears on owner dashboard**. This replaces the earlier contact-addressed invitation flow. The owner does not need to type the helper's details first.

Revision 2 context: the joined helper has their own dashboard and expense-submission access. Pantry items and child records require explicit grants/assignments; joining does not unlock household financial totals or all child information.

## Screens and behavior

1. Owner opens **Helpers -> Add helper -> Show QR**. The screen shows the invitation QR and its expiry.
2. Helper scans with the phone camera or the app's scanner. A join link opens the onboarding screen. If app installation is required, explain installation and rescanning; do not assume the invitation survives an app-store redirect.
3. Helper enters display name and mobile number. Normalize Philippine numbers to E.164; verify the number through SMS OTP. This verification step is a proposed authentication default, not an extra requirement stated by the user.
4. Once verified, the helper taps **Join household**. The server links the authenticated account to the QR's household as a helper.
5. Helper lands on **My tasks / Today**. If no chores exist yet, show "Wala pang naka-assign. Makikita mo rito ang mga gawain mo."
6. Owner's helper list updates with name, verified number, and **Active** status. The helper becomes selectable when assigning a chore. Send an in-app "Helper joined" notification.

No separate owner approval is required in the default flow: the owner intentionally presents an invitation that grants helper membership. A displayed name remains self-entered; OTP verifies control of the number, not legal identity or employment. Scan/name/number alone must not grant access before verification and membership commit.

## Invitation defaults

Use a server-generated cryptographically random opaque token in an HTTPS join link, not an owner ID, phone number, workspace ID, or credential encoded as authorization. Store only the token hash. Proposed initial defaults: valid for ten minutes, single successful new-member redemption, revocable, and issued only by an active owner. These defaults are design choices and can be adjusted after the onboarding demo.

Owner generates a fresh QR for each helper. After redemption, show the new member and an explicit **Add another helper** action. Do not silently create a permanent reusable joining credential. An expired or revoked invitation shows "Ask the owner for a new QR."

Previewing/scanning the link must not consume it. Membership creation, token consumption, audit event, and owner notification commit in one transaction. Recheck expiry and issuer authority at redemption, not just at scan time. When OTP takes longer than expiry, keep the verified session and allow scanning a fresh QR without re-entering all details.

## Identity, replay, and privacy

- Use the authentication provider's verified phone identity. Return sign-ins use the same phone/identity; scanning a QR is for household enrollment, not everyday login.
- An existing signed-in helper confirms joining using their verified phone; do not silently bind a different typed number without verifying that number.
- One user has at most one membership per workspace. Retried redemption by the successful joining user returns the same membership. Another user cannot reuse the consumed token.
- An already active member scanning a fresh invitation for the same household returns to their dashboard without consuming a new-member slot. An inactive member cannot reactivate themselves with a QR; the owner must explicitly restore access.
- Invitations grant helper role only. Ignore client-supplied role/owner/workspace authority.
- Rate-limit token checks, OTP requests, verification attempts, and redemption. Redact join tokens and contact details from logs and analytics; avoid third-party scripts on join pages and prevent token leakage through referrers.
- The QR is a temporary bearer invitation: someone who obtains it and verifies their own number could redeem it first. Expiry, single use, in-person presentation, owner visibility, and revocation reduce this risk. Phone verification alone does not bind the invitation to a specific employee.
- Before joining, disclose only the minimum context needed to recognize the household; no member list, chores, photos, or other private data.
- Owner may see the helper's verified contact. Other helpers cannot see it. Do not store a second editable phone field that can disagree with the authentication identity.

## Dashboard synchronization

After a successful join, publish a workspace-scoped membership-change event or invalidate the owner's member query. While the owner is on the Add helper screen, use authorized polling every five seconds as a fallback, stopping when the screen closes. On reconnect/focus, refetch from the server. The database is authoritative; an optimistic UI event cannot create membership.

Target the owner list updating within five seconds under normal connectivity. Treat this as a test target, not a delivery guarantee. The owner sees the helper even if the helper closes the app after the transaction commits.

## Acceptance cases

Two helpers join from two fresh QR invitations without owner data entry; OTP failure grants no access; scan alone consumes nothing; duplicate join produces one membership; expired/revoked token fails; concurrent redemption has one winner; returning member gets the same account; inactive member cannot self-restore; owner list refreshes without manual page reload; installed-app and phone-camera link flows behave correctly.
