# Development and operations

Revision 2, updated 13 December 2026. The Expo web app and a local Supabase stack exist (see `AGENTS.md`). A hosted Supabase project exists (Auth custom SMTP configured, delivery untested) and Vercel project `kasambahai` is linked to GitHub `SneacoAI/KasambahAI` (`main`), but nothing is deployed. Delivery is a browser-only static web app (ADR-028). The "Platform and repository" layout below is the original October plan; the real layout is in `AGENTS.md`.

## Platform and repository

Resolve the recommended Expo/React Native client versus a web alternative before scaffolding. Domain contracts do not depend on that choice. Do not install both frontends merely because they were discussed.

Proposed layout:
```text
app/                         selected mobile/web routes and screens
src/components/              accessible UI
src/modules/identity/
src/modules/chores/
src/modules/expenses/
src/modules/pantry/
src/modules/kids/
src/modules/home/
src/lib/                     validation, session and provider adapters
server/                      authenticated commands and bounded workers
supabase/migrations/         reviewed reproducible schema
tests/unit/
tests/integration/
tests/e2e/
docs/                        specifications and source reference
memory/                      factual state/handoff
tools/build_client_offer.py  PDF artifact utility only
```

Use the selected framework's standard layout when scaffolding; above names describe boundaries, not installed files. Native UI cannot safely hold privileged server logic. Keep command authorization in backend and enforce database policies even if clients use Data API directly.

## Setup and environments

Verify current official framework/provider setup docs, pin versions and lockfiles. Add actual install/dev/build/test commands only once runnable. Development and staging contain synthetic household/child/receipt data. Production credentials and storage are separate; preview builds must not target production by default.

Configure public service URL/key separately from server-only admin/job secrets. There is no SMS or phone OTP provider (ADR-028); owner sign-in needs a production SMTP sender (configured through Resend on the hosted project, not yet live-delivery-tested; see "Hosted Auth email (Resend SMTP)"). Web Push is later scope. Sessions live in browser storage under the controls in [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md) and "Web hosting requirements" below. Never expose service credentials in client-prefixed environment variables. AI secrets wait until Phase 5.

### Hosted Auth email (Resend SMTP)

Status as of 13 December 2026: configured, not live-delivery-tested. The existing hosted Supabase project named SneacoAI/KasambahAI (region ap-south-1) has Supabase Auth custom SMTP enabled with Resend. The saved settings were reloaded and confirmed to persist. No email has been sent through it.

| Setting | Value |
|---|---|
| Sender | `KasambahAI <no-reply@ocpickleball.center>` |
| Host and port | `smtp.resend.com`, `465` |
| Username | `resend` |
| Password | A Resend API key named "KasambahAI Supabase SMTP", scoped to the `ocpickleball.center` domain with send-only access. The value lives only in the hosted Supabase Auth settings and in John's Resend account; never record it in the repository. |

`ocpickleball.center` is John's own Resend domain. Nothing in this setup depends on any other service or project.

**Still required before owners can sign in on production:** one controlled test email, triggered through the hosted sign-in flow to an address John controls, that confirms the 6-digit code arrives, the sender displays correctly, and the message is not filtered as spam. Until that passes, production OTP delivery is unverified. Also confirm the hosted Auth email templates match `supabase/templates/` (dashboard edits are not synced from the repository). Local testing is unchanged: the local stack still uses Mailpit.

### Local QR integration tests and demo seed

The DB test helpers and demo seeder send a fixed `CF-Connecting-IP: 127.0.0.1` on QR requests. The Edge Functions accept that fixture only with the temporary `local-test` setting and the Supabase CLI's internal gateway URL (`SUPABASE_URL=http://kong:8000`). Use the following PowerShell setup on a trusted development machine with Docker Engine 28 or later, after approval to start the local stack. Keep the test network for Supabase containers only and keep port forwarding and tunnels off. A URL printed as localhost does not prove the gateway is bound to loopback. [Docker loopback port publishing](https://docs.docker.com/engine/network/port-publishing/) · [Supabase local Edge development](https://supabase.com/docs/guides/functions/development-environment)

Self-hosted Supabase Docker Compose can also use `http://kong:8000`. Reserve `local-test` for this disposable Supabase CLI session after verifying loopback isolation. Keep the flag out of shared dotenv files, committed settings, and hosted or self-hosted environments. [Self-hosted Supabase environment reference](https://github.com/supabase/supabase/blob/master/docker/CONFIG.md)

1. **Windows Docker Desktop preflight.** The bridge binding option alone allowed wildcard publications on Docker Desktop 4.82.0. In the approved shared-engine test window, confirm the local Linux-container context and record the previous Desktop port-binding setting and unrelated container mappings. Stop the existing KasambahAI stack with `npm run db:stop` if needed. Check that the test ports are free, apply **Localhost only** in Docker Desktop's Network settings, and create the bridge for the test session.

   ```powershell
   docker network create --driver bridge --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 kasambahai-qr-test
   ```

   In a network-isolated test window, use a cached disposable container on that bridge with no service listening inside it. Request one unused high TCP port with the host IP omitted, as the CLI does. Check that `docker port`, `docker inspect`'s `NetworkSettings.Ports`, and the Windows TCP listener all show only loopback. Remove the canary before starting Supabase. A missing Desktop setting, wildcard or non-loopback mapping, or disagreement between the checks blocks startup. [Docker Desktop port-binding settings](https://docs.docker.com/desktop/enterprise/hardened-desktop/settings-management/configure-json-file/#networking-settings)

2. **Start with QR trust unset and check every published port.** Use the direct CLI command so PowerShell passes `--network-id` through.

   ```powershell
   npx --no-install supabase start --network-id kasambahai-qr-test
   ```

   Confirm that the bridge contains only this stack and that all KasambahAI containers are attached to it. Check every project container with `docker port <container>` and `docker inspect --format '{{json .NetworkSettings.Ports}}' <container>`. On Windows, check `Get-NetTCPConnection -State Listen` and `Get-NetUDPEndpoint` for every observed host port plus `54320`–`54329` and `8083`. Expect TCP `54321` for Kong, `54322` for Postgres, `54323` for Studio, and `54324` for Mailpit, each on `127.0.0.1` with `::1` permitted as an additional loopback listener. Edge Runtime must have zero published ports and no inspector listener. If any required mapping is missing, any unexpected port is published, or any project port is bound to `0.0.0.0`, `[::]`, or another non-loopback address, stop the KasambahAI stack and keep the flag unset.

   With the gate passing, POST a token-free `{}` JSON body to both invitation functions through local Kong. Match the headers `edge()` sends for unauthenticated invitation requests. Set `apikey` to the local stack's anonymous key and include `Content-Type: application/json` and `CF-Connecting-IP: 127.0.0.1`. With trust unset, each must return HTTP 503 and `{"code":"temporarily_unavailable"}`. On PowerShell 7, `Invoke-WebRequest -SkipHttpErrorCheck -NoProxy` can capture the status and body. [DB Edge helper](../tests/db/helpers.ts)

3. In one terminal, serve the functions using a temporary env file outside the repository. Keep this command running during testing or seeding. Leave the inspector off and repeat the port check when serving is ready. If the gate fails at any point, stop serving and stop the KasambahAI stack.

   ```powershell
   $qrEnvFile = New-TemporaryFile
   try {
     Set-Content -LiteralPath $qrEnvFile.FullName -Encoding ascii -Value 'INVITATION_TRUST_CF_CONNECTING_IP=local-test'
     npx --no-install supabase functions serve --network-id kasambahai-qr-test --env-file $qrEnvFile.FullName
   } finally {
     Remove-Item -LiteralPath $qrEnvFile.FullName
   }
   ```

4. In another terminal, run `npm run test:db` with approval to reset the disposable local database. The setup detects the Docker network shared by Postgres and Kong and passes its name to `supabase db reset` when the stack uses a custom bridge. If the network is missing or ambiguous, follow the setup above before retrying. For an already migrated disposable test database, `$env:KASAMBAHAI_SKIP_RESET = '1'` skips the reset, but the tests still write fixtures and change local records. Recheck the bindings after any reset or container recreation and before running `npm run demo:seed` on the intended local demo database. Keep the loopback policy in force throughout the session.

   For the optional confirmation-page test, prefer an isolated static server for the local `dist/` export with SPA fallback and an explicit `127.0.0.1` bind on a free port. Expo's development server can listen on all interfaces. Before setting `KASAMBAHAI_TEST_WEB_ORIGIN`, run `Get-NetTCPConnection -State Listen -LocalPort 8082 | Select-Object LocalAddress, OwningProcess`, using the actual server port. Verify that the intended server listens on `127.0.0.1` and that all listeners on that port are bound only to `127.0.0.1` or `::1`. Keep the variable unset and skip the optional case if the bind is wildcard, non-loopback, IPv6-only, or uncertain.

   After verification, set the variable to the plain HTTP IPv4 loopback origin with an explicit non-default port and no trailing slash, for example `$env:KASAMBAHAI_TEST_WEB_ORIGIN = 'http://127.0.0.1:8082'`. The test requests `/auth/confirm` without a token and checks the KasambahAI title and Expo markup. Verify real one-time link opening and explicit confirmation during authenticated browser QA.

5. When done, press Ctrl+C in the serving terminal, verify the test Edge runtime stopped and the temporary env file was removed, and clear any `KASAMBAHAI_TEST_WEB_ORIGIN` and `KASAMBAHAI_SKIP_RESET` values set for the run. Stop the KasambahAI stack with `npm run db:stop`, remove the bridge created for the run with `docker network rm kasambahai-qr-test`, and confirm that no KasambahAI test listener remains. Restore the prior Desktop setting in the approved window after the stack is stopped. Check unrelated containers and mappings against the preflight inventory.

The fixture uses a single IP bucket and exercises the QR endpoints through local Kong. Browser QR requests do not carry this fixture header. Live browser QR verification needs a separately trusted local ingress that sets the header and keeps the gateway inaccessible through other routes.

## CI and release

Check lint/types, deterministic unit tests, policy/transaction tests and key end-to-end journeys. Test migration fresh apply and upgrade. Use additive compatible changes and forward corrections where rollback would lose data. Validate all reference modules, not only chores.

Record release build/version, configuration changes, test evidence and rollback plan. Distribution is the web app only (ADR-028). Public Google Play/Apple App Store submission is outside the quoted initial deliverable; it needs separate planning.

## Jobs and monitoring

| Job | Initial policy | Evidence |
| --- | --- | --- |
| Task/child occurrence generation | Hourly and on schedule edit, 14-day horizon | Last checkpoint, lag, counts and duplicate protection |
| Notification sender | Every five minutes | Pending age, retry/backoff, invalid destinations, stale cancellation |
| Media orphan cleanup | Daily after grace period | Link recheck, expiry and deleted bytes |
| Retention cleanup | Per confirmed data-class policy | Holds, policy version and deletion result |
| Backup and restore checks | Selected provider coverage | Database plus media restore results |

Use safe request/job IDs and error codes. No raw receipts, child/medicine notes, salary, contact numbers, OTPs or signed links in logs. Avoid leaking sensitive data through screenshot-based monitoring.

## Recovery and retention

Database snapshots may not include object bytes; verify separate media recovery. Restore into a restricted environment before production reliance. Proposed initial pilot recovery objectives: within 24 hours of data and one working day to restore, subject to selected service/client requirements. These are not measured guarantees; financial/child data may require stricter controls.

On uncertain expense/payment or stock command result, inspect saved idempotency result before retrying. Never create a fresh key merely to clear an error. For notification outage, repair and replay with catch-up digests. For access exposure, contain credentials/links, preserve relevant redacted evidence, assess privacy obligations and verify fixes before resuming.

## Operational costs

Monitor hosting/database/storage/egress/email/push and later AI consumption with alerts. These are running costs to confirm, not subscription or monetization features. Neither fee nor free service duration is promised in the offer. Apply record-specific retention; do not erase expense receipts or child records through generic chore cleanup.

## PDF offer utility

Use bundled Python/ReportLab via tools/build_client_offer.py. Source client wording is output/pdf/KasambahAI-Client-Offer.md. Render all output pages with Poppler and inspect them after any change. Archived v1 PDF is superseded and must not be sent as the current offer.

## Web hosting requirements (hosting-neutral)

On 13 December 2026, John chose Vercel on the personal Hobby plan for a personal project and connected Vercel project `kasambahai` (`prj_iGqdS4Zy0P6f5Cu4vKRJaijoIqQa`) to GitHub `SneacoAI/KasambahAI` on branch `main`. The local worktree has a Vercel configuration (`vercel.json`, `.vercelignore`), described in "Vercel" below, that is not yet committed or pushed to GitHub. These requirements still apply to any static host. Nothing is deployed yet, and none of this has been verified on a live site.

**Build.** `npx expo export --platform web` writes `dist/` (`web.output: "single"`): `index.html`, `favicon.ico`, hashed scripts under `/_expo/static/js/web/` and fonts and images under `/assets/`. Build with production values for `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_APP_URL`; the export bundles whatever is in the environment, so an export made with the local `.env` is never a release artifact.

**HTTPS and routing.**

- HTTPS only; plain HTTP redirects to HTTPS. QR links and email links must use the same HTTPS origin as `EXPO_PUBLIC_APP_URL`.
- Single-page fallback: any path that is not a real file returns `index.html` with HTTP 200, so `/join?t=…`, `/auth/confirm?token_hash=…`, `/sign-in` and signed-in routes open directly from a camera or email. Real files are served as they are; a missing hashed script should return 404, not `index.html`.
- Caching: `index.html` with `Cache-Control: no-cache`; hashed files under `/_expo/static/` may be cached long-term as immutable.

**Headers on every response** (replace `<project>` with the Supabase project host):

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://<project>.supabase.co; font-src 'self'; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

- `style-src 'unsafe-inline'` is needed because React Native Web and the font loader inject `<style>` elements at run time, and `index.html` has an inline reset style. Scripts stay `'self'` only: the production export loads route chunks with `<script src>` (Expo's `fetchThenEval.web.ts`); the two `eval` uses in the bundle are a Node-only UUID fallback and the development chunk loader. This was checked by reading the export on 11 December 2026, not by running the app under the header.
- `img-src` covers signed Storage photo links (Supabase host), photo previews (`blob:`) and resized images (`data:`). `connect-src` covers the REST, Auth, Storage and Edge Function calls; `wss:` is only needed if Realtime is used.
- Send HSTS only after HTTPS works on the final domain. Do not apply this CSP to the development server (`npm run web`), which loads code with `eval`.

**Supabase settings for production.** Set Auth `site_url` and the allowed redirect URL `<EXPO_PUBLIC_APP_URL>/auth/confirm`, use a 900–1800 second access token lifetime with refresh token rotation, and set email `max_frequency` to 60s. Enable email confirmation and double confirmation of email changes, keep anonymous sign-ins off, use a production SMTP sender with SPF and DKIM on a verified sender domain (custom SMTP through Resend on `ocpickleball.center` is configured on the hosted project as of 13 December 2026 but not yet live-delivery-tested; see "Hosted Auth email (Resend SMTP)" above; local testing reads Mailpit), and set Edge Function `APP_WEB_ORIGINS` to the exact app origin.

**QR ingress release gate.** The limiter reads only `CF-Connecting-IP` when `INVITATION_TRUST_CF_CONNECTING_IP=true`. An unset flag or unusable client IP makes preview and redemption return HTTP 503 before rate-limit, invitation or Auth RPCs. Keep the hosted flag unset. Supabase's published `CF-Connecting-IP` guidance covers the Data API. Before any authorized hosted opt-in, establish that the gateway overwrites caller-supplied copies on every exposed Functions route, verify that bypass routes are closed, and confirm distinct external clients retain distinct buckets. Include the direct Functions URL and any custom domain or proxy. [Supabase Data API guidance](https://supabase.com/docs/guides/api/query-plans#production-use-with-pre-request-protection) · [Cloudflare visitor IP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/#trust-visitor-ip-headers)

**Release check for each web build:**

1. `npm run check` passes and `npx expo export --platform web` completes.
2. `dist/index.html` contains `<meta name="referrer" content="no-referrer" />`.
3. No service credentials in `dist/`: searching for `service_role`, `SERVICE_ROLE`, `SUPABASE_SECRET_KEY` and `sb_secret_` finds only the client library's key-prefix check, and the only key present is the publishable one for the intended project.
4. On the deployed site: response headers match the list above; `/join` and `/auth/confirm` return HTTP 200 HTML when opened directly; the browser console shows no CSP violations while signing in an owner, opening a QR link, joining as a helper, uploading a photo and viewing it.

### Vercel

Status as of 13 December 2026 (verified in browser):

- **Plan:** Vercel personal **Hobby** plan, chosen by John for a personal project. No billing settings or other Vercel projects were changed.
- **Project:** `kasambahai` (project ID `prj_iGqdS4Zy0P6f5Cu4vKRJaijoIqQa`), Vercel dashboard project URL `https://vercel.com/sneaco-ai/kasambahai` (dashboard link only — not the public app URL).
- **Git linkage:** connected to GitHub `SneacoAI/KasambahAI` on branch `main`.
- **Production URL choice:** John chose the free Vercel-provided `*.vercel.app` URL, with no custom domain. Because the app is not deployed yet, the public app URL is not yet known; verify the exact assigned `*.vercel.app` hostname after the first deployment before setting `EXPO_PUBLIC_APP_URL`, Supabase Auth redirect settings, and Edge Function `APP_WEB_ORIGINS`.
- **Deployment and dashboard settings:** no production deployment exists; no environment variables, domains, or dashboard build settings are configured.
- **GitHub remote vs. local worktree:** GitHub `SneacoAI/KasambahAI` (`origin/main`) is at commit `567dd7bb5c5f8b32218f649fffd435fb47108a89` (`567dd7b`, "Initial KasambahAI web application implementation"). Both `vercel.json` and `.vercelignore` are untracked files in the local worktree, and subsequent app, auth, UI, email-template, test, and documentation edits are uncommitted local changes—none of them are on GitHub `main` yet. A Git-connected Vercel build only sees commits pushed to GitHub.

**Prerequisites before the first deployment**

1. **Commit and push intended local changes to GitHub `SneacoAI/KasambahAI` (`main`).** Review and verify the dirty local worktree, then commit and push `vercel.json`, `.vercelignore`, and the intended local app/auth/UI/template updates. Until pushed, Vercel's Git link only sees `567dd7b`, which lacks `vercel.json` and the uncommitted fixes.
2. **Configure initial Vercel project settings and Production Supabase client env vars.** Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Production (leave Preview unset until a separate staging Supabase project exists); confirm Node.js 22.x and build/output settings (provided by `vercel.json` once pushed, or confirmed in Vercel Project Settings); turn off Vercel Toolbar on previews so the CSP stays intact. Leave `EXPO_PUBLIC_APP_URL` unset until the exact `*.vercel.app` hostname is confirmed on the first deployment.
3. **Verify the assigned `*.vercel.app` hostname after the first deployment, then set `EXPO_PUBLIC_APP_URL` and redeploy.** Because John chose the free Vercel-provided `*.vercel.app` URL (no custom domain) and nothing is deployed yet, do not assume the public app URL ahead of time (`https://vercel.com/sneaco-ai/kasambahai` is only the Vercel dashboard project URL). After the first deployment succeeds, verify the exact assigned `https://<assigned>.vercel.app` origin (no trailing slash), set `EXPO_PUBLIC_APP_URL` to that origin in Vercel Production environment variables, and trigger a redeploy so Expo bundles it.
4. **Complete hosted Supabase production setup with the verified `*.vercel.app` origin.** Apply migrations and deploy the four Edge Functions with `APP_WEB_ORIGINS` set to that exact verified `*.vercel.app` origin (keep `INVITATION_TRUST_CF_CONNECTING_IP` unset pending hosted ingress verification); set Auth `site_url` to that origin and add `<origin>/auth/confirm` to allowed redirect URLs (plus token lifetime, `max_frequency`, and email-change confirmation settings); sync hosted Auth email templates with `supabase/templates/`; run one controlled test email to confirm Resend SMTP OTP delivery.
5. **Run release and first-deployment verification.** Pass the local release check above and then confirm the live response headers, HTTPS redirect, 404 on missing assets, 200 HTML on `/join` and `/auth/confirm`, and zero CSP violations in the browser console.

**What the local Vercel config files specify** (in the local worktree, reviewed as files only; not yet committed or pushed to GitHub `main`)

- `vercel.json`:
  - Uses the "Other" framework preset (`framework: null`), with `npm ci` as the install command.
  - Builds with `npx expo export --platform web` and serves `dist/`.
  - Adds the single-page fallback. Vercel serves real files before applying rewrites, so the fallback catches only paths that are not files. Paths under `/_expo/` and `/assets/` are excluded, so a missing hashed script or font returns 404 instead of `index.html`.
  - Sets the security headers listed above on every response.
  - Caches the hashed files under `/_expo/static/` and `/assets/` as immutable, and sends `Cache-Control: no-cache` on everything else, including `index.html`.
- `.vercelignore`: keeps `.env` files, local build output and other local folders out of CLI uploads. A Git-connected build only sees committed files, and `.env` is already git-ignored.
- The CSP in `vercel.json` names the hosted Supabase project `thgzhsxsicjttmkdguzw.supabase.co` directly, because header values in `vercel.json` cannot read environment variables. It leaves out `wss:` because the app does not use Supabase Realtime. If Realtime is added, add `wss://thgzhsxsicjttmkdguzw.supabase.co` to `connect-src`. If a build points at a different Supabase project, add that project's host to `img-src` and `connect-src` first, or every API call is blocked.

**Environment variables to set in the Vercel project.** Expo bundles these into the export when it builds, so they are public. Set only these three; never add a service-role or secret key.

| Name | Production value | Preview value |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | `https://thgzhsxsicjttmkdguzw.supabase.co` | Leave unset until a separate staging Supabase project exists. Previews must not target production by default. |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The hosted project's publishable key (from the Supabase dashboard; public, but still set it in Vercel, not in the repository) | As above |
| `EXPO_PUBLIC_APP_URL` | The verified production `https://<assigned>.vercel.app` origin (no trailing slash), set after the first deployment confirms the exact hostname, then redeployed | Leave unset; QR links then use the preview's own address |

Without the first two values, a preview deployment builds but shows "This build has no server address". That is the intended safe default. Letting previews use the production project is John's decision.

**Values still required, all depending on the assigned `*.vercel.app` URL (not yet known before first deployment)**

1. The production origin: John chose the free Vercel-provided `*.vercel.app` URL, with no custom domain. Because the app is not deployed yet, do not assume the hostname ahead of time (`https://vercel.com/sneaco-ai/kasambahai` is the Vercel dashboard project URL, not the public app URL). Verify the exact assigned `*.vercel.app` hostname after the first deployment, then set `EXPO_PUBLIC_APP_URL` to that exact HTTPS origin (no trailing slash) and redeploy.
2. Hosted Supabase Auth (not changed by this work):
   - `site_url` set to that verified `*.vercel.app` origin.
   - `<origin>/auth/confirm` added to the allowed redirect URLs.
   - The token lifetime, `max_frequency` and confirmation settings from "Supabase settings for production" above.
   - Sign-in emails redirect to the browser's current origin (`src/features/auth/email.ts`). Owners should use the primary production `*.vercel.app` origin configured in Supabase; if any other Vercel alias is used for sign-in, Supabase rejects the link unless that alias's `/auth/confirm` is also in the allowed list.
3. The Edge Function setting `APP_WEB_ORIGINS`, set to that exact verified `*.vercel.app` origin, and the four functions deployed. Keep `INVITATION_TRUST_CF_CONNECTING_IP` unset.
4. HSTS goes out on the Vercel `*.vercel.app` domain once the project is deployed; Vercel serves `*.vercel.app` over HTTPS by default.

**Open decisions for John**

- **Plan.** John chose Vercel's personal **Hobby** plan for a personal project on 13 December 2026. The 11 December 2026 host comparison (`output/release-readiness-qa/production-host-email-options.md`) noted that Vercel's Hobby plan does not permit commercial use, so re-check plan eligibility (e.g., Pro) before any commercial client use.
- **Node.js version.** Local development uses Node 22. Set the project's Node.js version to 22.x in Vercel's project settings, or confirm the export works on Vercel's default version.
- **Vercel Toolbar.** If the toolbar is enabled on preview deployments, its script comes from another origin and the CSP blocks it. Turn the toolbar off instead of loosening the CSP.

**Additional checks on the first deployment**, on top of the release check above:

- Plain HTTP redirects to HTTPS.
- `/_expo/static/js/web/missing.js` returns 404.
- `/join?t=x` and `/auth/confirm?token_hash=x&type=email` return HTTP 200 HTML.
- Each response carries the five security headers, and `index.html` carries `Cache-Control: no-cache`.
