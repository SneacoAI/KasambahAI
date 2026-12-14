# Development and operations

Revision 2, updated 14 December 2026. The Expo web app and same-origin QR invitation proxy are deployed on Vercel at `https://kasambahai.vercel.app` (`dpl_9EgLTBdsKcTSiLeY71Tc694mczEF`, `c8e7fb3`, `READY`); `https://project-k11e4.vercel.app` stays attached. The local Supabase stack remains available for development (see `AGENTS.md`). The hosted database (`thgzhsxsicjttmkdguzw`) has all 12 migrations, `preview-invitation` and `redeem-invitation` v3 are live behind `INVITATION_PROXY_SECRET` (`INVITATION_TRUST_CF_CONNECTING_IP` unset), and production QR ingress integration QA passed on single-IP rate limiting and disposable join/reconnect/concurrency/isolation flows (`output/release-readiness-qa/production-qr-proxy-integration-qa.md`). A second-IP rate-limit check, `manage-helper-access`, `finalize-attachment`, live owner email sign-in, and interactive browser/phone QA remain unverified. The "Platform and repository" layout below is the original October plan; the real layout is in `AGENTS.md`.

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

On 13 December 2026, the static web app was deployed to Vercel (personal Hobby plan for a personal project, free `*.vercel.app` URL, no custom domain) at `https://kasambahai.vercel.app` (the first address `https://project-k11e4.vercel.app` stays attached) from commit `864bda9` on GitHub `SneacoAI/KasambahAI` `main` (deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL`, `READY`), using committed `vercel.json` and `.vercelignore`. Unauthenticated routes, HTTPS redirect, 404 asset exclusions, security headers, and CSP loaded cleanly in headless Chromium (`output/vercel-deploy/REPORT.md`); authenticated flows, Edge Functions, live email delivery, and device/phone QA remain unverified. These requirements still apply to any static host.

**Build.** `npx expo export --platform web` writes `dist/` (`web.output: "single"`): `index.html`, `favicon.ico`, hashed scripts under `/_expo/static/js/web/` and fonts and images under `/assets/`. Build with production values for `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_APP_URL`; the export bundles whatever is in the environment, so an export made with the local `.env` is never a release artifact.

**HTTPS and routing.**

- HTTPS only; plain HTTP redirects to HTTPS. QR links and email links must use the same HTTPS origin as `EXPO_PUBLIC_APP_URL`.
- Single-page fallback serves `index.html` for app routes such as `/join?t=…`, `/auth/confirm?token_hash=…`, `/sign-in` and signed-in routes. Serve real files directly. Missing assets and unknown `/api/` routes return HTTP 404.
- Caching: `index.html` with `Cache-Control: no-cache`; hashed files under `/_expo/static/` may be cached long-term as immutable.

**Headers on every response** (replace `<project>` with the Supabase project host):

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://<project>.supabase.co; font-src 'self'; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

- `style-src 'unsafe-inline'` is needed because React Native Web and the font loader inject `<style>` elements at run time, and `index.html` has an inline reset style. Scripts stay `'self'` only: the production export loads route chunks with `<script src>` (Expo's `fetchThenEval.web.ts`); the two `eval` uses in the bundle are a Node-only UUID fallback and the development chunk loader. On 13 December 2026, unauthenticated routes (`/`, `/sign-in`, `/join`, `/auth/confirm`) loaded under this CSP on `https://project-k11e4.vercel.app` with 0 CSP violations; authenticated flows and photo upload/view remain untested under the header.
- `img-src` covers signed Storage photo links (Supabase host), photo previews (`blob:`) and resized images (`data:`). `connect-src` covers the REST, Auth, Storage and Edge Function calls; `wss:` is only needed if Realtime is used.
- Send HSTS only after HTTPS works on the final domain. Do not apply this CSP to the development server (`npm run web`), which loads code with `eval`.
- The `/join` QR scanner (ADR-028 addendum) needs no CSP change: `jsqr` is bundled same-origin, with no WASM, `eval` or workers. The camera stream is in memory, not a URL. No `Permissions-Policy` header is set, so the app's own origin may use the camera; if one is added, it must allow `camera=(self)` or the scanner stops working.

**Supabase settings for production.** Set Auth `site_url` and the allowed redirect URL `<EXPO_PUBLIC_APP_URL>/auth/confirm` (site URL `https://kasambahai.vercel.app`; `/auth/confirm` allowed on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app`; set 13 December 2026), use a 900–1800 second access token lifetime with refresh token rotation, and set email `max_frequency` to 60s. Enable email confirmation and double confirmation of email changes, keep anonymous sign-ins off, use a production SMTP sender with SPF and DKIM on a verified sender domain (custom SMTP through Resend on `ocpickleball.center` is configured on the hosted project as of 13 December 2026, but no live email has been sent and hosted Auth templates/settings such as OTP expiry are not yet synced; see "Hosted Auth email (Resend SMTP)" above; local testing reads Mailpit), and set Edge Function `APP_WEB_ORIGINS` to `https://kasambahai.vercel.app,https://project-k11e4.vercel.app` when deploying the four Edge Functions.

### Production QR ingress rollout

The browser posts JSON to `/api/invitations/preview` and `/api/invitations/redeem` on its own origin. The Vercel Function uses the IP from the `x-vercel-forwarded-for` header that Vercel sets at ingress. It accepts a single canonical IPv4 or IPv6 address and sends it as `X-Invitation-Client-IP` with `X-Invitation-Proxy-Secret` to one of the two fixed Supabase invitation URLs. The Edge Functions authenticate the proxy before reading the IP or request body. Missing or invalid proxy credentials return HTTP 403. Missing or invalid trusted IPs return HTTP 503 before the rate-limit, invitation or Auth RPCs. The CSP and existing Postgres IP and token buckets still apply. Keep `INVITATION_TRUST_CF_CONNECTING_IP` unset in production. The `local-test` setting is reserved for the [loopback-only CLI session](#local-qr-integration-tests-and-demo-seed). [Vercel request headers](https://vercel.com/docs/headers/request-headers#x-vercel-forwarded-for) · [Supabase function configuration](https://supabase.com/docs/guides/functions/function-configuration)

1. **Preview build and routing.** Before provisioning production or pushing to `main`, deploy the candidate to Vercel **Preview** with `INVITATION_PROXY_SECRET` intentionally unset and no production Supabase configuration. On that deployment's own URL, send `POST /api/invitations/preview` with `Content-Type: application/json` and a synthetic body such as `{"token":"preview-smoke-test"}`. Require HTTP 503 with an `application/json` response body of `{"code":"temporarily_unavailable"}`. This confirms Vercel built and routed `api/invitations/[action].ts` and the proxy failed closed without contacting Supabase. A build failure, HTTP 404 or an HTML response fails this check. Continue to Production only after the Preview check passes.
2. **Production secret.** Generate 32 cryptographically random bytes and encode them as 64 lowercase hex characters. Generate and hold the value in a secure tool with output hidden. Enter the same `INVITATION_PROXY_SECRET` as a sensitive server-side variable in Vercel **Production** and as an Edge Function secret in Supabase project `thgzhsxsicjttmkdguzw`. Keep it out of terminal output, command arguments, logs, repository files, Vercel Preview and all `EXPO_PUBLIC_*` variables.
3. Deploy `preview-invitation` and `redeem-invitation` with JWT verification disabled for these two functions as specified in `supabase/config.toml`. Supabase CLI 3.1.0 accepts `npx --no-install supabase functions deploy preview-invitation redeem-invitation --remote=thgzhsxsicjttmkdguzw --use-api` for a deployment without Docker. The proxy supplies the function credential. Then deploy the Vercel app and API together to **Production**. A push to `main` starts a production build.
4. Verify that direct unauthenticated POST requests to both invitation functions return HTTP 403 on `https://thgzhsxsicjttmkdguzw.supabase.co/functions/v1/` and `https://thgzhsxsicjttmkdguzw.functions.supabase.co/`. Include requests with forged IP headers. Confirm denied calls do not consume a rate-limit bucket.
5. **Production rate limit.** With the shared secret configured, send 11 sequential JSON `POST /api/invitations/preview` requests with synthetic invalid tokens in a fresh rate-limit window from one test client on a fixed public IP. On every request, including request 11, rotate the forged address values in `X-Vercel-Forwarded-For`, `X-Forwarded-For`, `X-Real-IP` and `X-Invitation-Client-IP`. Require HTTP 200 with `status: not_found` for requests 1–10 and HTTP 429 with `code: too_many_attempts` for request 11. The forged headers must leave the client in the same IP bucket. A request with a synthetic invalid token from a second test network with a different public IP and a fresh bucket should still return HTTP 200 with `status: not_found`.
6. Verify both same-origin POST routes in Production. Verify a valid preview, join and reconnect, expired and replayed token rejection, one winner for concurrent redemption, and helper permissions using disposable records. The existing [production QR receipt](../output/release-readiness-qa/production-qr-backend.md) lists the fixture checks.

**Release check for each web build:**

1. `npm run check` passes and `npx expo export --platform web` completes.
2. `dist/index.html` contains `<meta name="referrer" content="no-referrer" />`.
3. Check `dist/` for service credential values and proxy-only code, headers and credential names, including `INVITATION_PROXY_SECRET`. The only client credential is the publishable key for the intended project. The Supabase client library may contain a key-prefix check.
4. Camera teardown for the `/join` QR scanner: after the export, `npm run qa:scanner` serves `dist/` locally with the CSP from `vercel.json` and drives an installed Chrome or Edge (`CHROME_PATH` to choose) with a fake camera. It checks: no camera before the tap; video only, rear first; the camera stays on after a wrong QR; the camera turns off on Stop camera, page hide, an unexpected track end, Back, and a request that answers after Stop; a valid scan reaches `/join-confirm` with no redeem request; the token is not logged or sent before then; and there are no CSP errors. It exits 1 on any failure. It does not replace a check on a real phone.
5. On the deployed site: response headers match the list above; `/join` and `/auth/confirm` return HTTP 200 HTML when opened directly; the browser console shows no CSP violations while signing in an owner, opening a QR link, joining as a helper, uploading a photo and viewing it.

### Vercel

Status as of 13 December 2026 (deployment evidence: `output/vercel-deploy/REPORT.md`):

- **Plan & domain:** Vercel personal **Hobby** plan for a personal project, using the free Vercel-provided `*.vercel.app` URL with no custom domain and no paid features. No billing, protection, domain, or other-project settings were changed.
- **Project & dashboard:** `kasambahai` (project ID `prj_iGqdS4Zy0P6f5Cu4vKRJaijoIqQa`), Vercel dashboard URL `https://vercel.com/sneaco-ai/kasambahai` (dashboard link only — not the public app URL).
- **Public app URL:** `https://kasambahai.vercel.app` (free `*.vercel.app` domain attached to project `kasambahai` on 13 December 2026). The first assigned address `https://project-k11e4.vercel.app` stays attached and serves the same deployment.
- **Production deployment:** `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`READY`, 14 December 2026, commit `c8e7fb3b3c00a6479be65c667f1e8a1349d13378` / `c8e7fb3` on GitHub `SneacoAI/KasambahAI` `main`, adding `λ api/invitations/[action]`; supersedes the initial 13 December deployment `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL` from `864bda9`). Pushing any new commit to `main` (including docs-only commits) triggers another Vercel production build. [Release report](../output/vercel-deploy/production-qr-proxy-release-REPORT.md)
- **Vercel configuration applied:**
  - Production environment variable keys set (Production only; Preview left unset; values never recorded in repository): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_APP_URL`, `INVITATION_PROXY_SECRET`.
  - Project Node.js version set to `22.x` (changed from `26.x`, matching local Node 22).
- **Hosted Supabase Auth updated (`thgzhsxsicjttmkdguzw`):** `site_url` set to `https://kasambahai.vercel.app` and `additional_redirect_urls` set to `["https://kasambahai.vercel.app/auth/confirm","https://project-k11e4.vercel.app/auth/confirm"]` (re-diff confirmed 0 differences on both fields; 15 other remote Auth properties left unchanged).
- **Verified live on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app` (unauthenticated web only):**
  - `GET /`, `/welcome`, `/sign-in`, `/join`, and `/auth/confirm` return HTTP 200 HTML; `http://` redirects 308 to HTTPS; missing `/_expo/static/js/web/missing.js` and `/assets/missing.ttf` return 404.
  - All five security headers (CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`) and `Cache-Control: no-cache` on HTML match `vercel.json`.
  - Served bundles include the hosted Supabase URL, publishable key, and app URL, with no `service_role` secret and no local `127.0.0.1:54321`.
  - Headless Chromium rendered `/`, `/sign-in`, `/join`, and `/auth/confirm` with 0 console errors, 0 failed requests, 0 CSP violations, and no "no server address" error. No form was submitted and no email was sent.

**Incomplete production functions and remaining verification gaps**

1. **Hosted QR joining ingress is live and integration-verified (second-IP and browser/phone UI checks open).** On 14 December 2026, `INVITATION_PROXY_SECRET` was provisioned on Vercel Production and hosted Supabase `thgzhsxsicjttmkdguzw` (with `INVITATION_TRUST_CF_CONNECTING_IP` unset), `preview-invitation` and `redeem-invitation` v3 were deployed, and `api/invitations/[action].ts` shipped in `dpl_9EgLTBdsKcTSiLeY71Tc694mczEF` (`c8e7fb3`). Integration QA passed direct-endpoint 403 refusal, 11-request single-IP forged-header rate limiting (`200 not_found` x10, `429 too_many_attempts` on #11, single bucket), valid preview/join/reconnect, expired/used/unknown rejection, single-winner concurrent redemption, bound helper isolation, and full disposable cleanup. A second-IP rate-limit check and interactive browser/real-phone QR UI QA remain open. [Release report](../output/vercel-deploy/production-qr-proxy-release-REPORT.md) · [Integration QA receipt](../output/release-readiness-qa/production-qr-proxy-integration-qa.md)
2. **Helper access management and attachment finalization are pending.** Their `manage-helper-access` and `finalize-attachment` functions remain outside the QR proxy rollout.
3. **Hosted Auth templates/settings and live sign-in email are unverified.** Hosted OTP expiry (`3600` s vs. local `900` s) and email-change subject differ, and hosted magic-link/confirmation templates were not compared with `supabase/templates/` (if `{{ .Token }}` is absent, owners receive only a link and no 6-digit code). Resend SMTP is configured, but **no live email has been sent**, so **owner sign-in end-to-end is unverified**.
4. **Authenticated live-site and device/phone QA are not run.** Only unauthenticated web headless-browser checks ran; signed-in owner/helper flows, photo upload/view under production CSP, real-device/phone QA, and M1–M12 acceptance remain unverified.

**What the committed Vercel config files specify** (`vercel.json` and `.vercelignore`, committed in `864bda9`)

- `vercel.json`:
  - Uses the "Other" framework preset (`framework: null`), with `npm ci` as the install command.
  - Builds with `npx expo export --platform web` and serves `dist/`.
  - Adds the single-page fallback and reserves `/api/` for the invitation Function. `/_expo/` and `/assets/` also bypass the fallback so missing scripts and fonts return HTTP 404.
  - Sets the security headers listed above on every response.
  - Caches the hashed files under `/_expo/static/` and `/assets/` as immutable, and sends `Cache-Control: no-cache` on app routes, including `index.html`. The invitation Function sends `Cache-Control: no-store` on API responses.
- `.vercelignore`: keeps `.env` files, local build output and other local folders out of CLI uploads. A Git-connected build only sees committed files, and `.env` is already git-ignored.
- The CSP in `vercel.json` names the hosted Supabase project `thgzhsxsicjttmkdguzw.supabase.co` directly, because header values in `vercel.json` cannot read environment variables. It leaves out `wss:` because the app does not use Supabase Realtime. If Realtime is added, add `wss://thgzhsxsicjttmkdguzw.supabase.co` to `connect-src`. If a build points at a different Supabase project, add that project's host to `img-src` and `connect-src` first, or every API call is blocked.

**Environment variables in the Vercel project** (names only; Expo bundles `EXPO_PUBLIC_*` at build time—never add a service-role or secret key)

| Name | Production status | Preview status |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Set in Vercel Production (hosted project URL) | Left unset until a separate staging Supabase project exists. Previews must not target production by default. |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Set in Vercel Production (hosted publishable key; never stored in repository) | As above |
| `EXPO_PUBLIC_APP_URL` | Set in Vercel Production (`https://kasambahai.vercel.app`) | Leave unset; QR links then use the preview's own address |
| `INVITATION_PROXY_SECRET` | Set in Vercel Production (sensitive server-only variable; matched in hosted Supabase `thgzhsxsicjttmkdguzw`) | Leave unset |

Without the first two values, a preview deployment builds but shows "This build has no server address". That is the intended safe default. Letting previews use the production project is John's decision.

**Open decisions and operational notes for John**

- **Plan.** John chose Vercel's personal **Hobby** plan for a personal project on 13 December 2026. The 11 December 2026 host comparison (`output/release-readiness-qa/production-host-email-options.md`) noted that Vercel's Hobby plan does not permit commercial use, so re-check plan eligibility (e.g., Pro) before any commercial client use.
- **Public hostname (`kasambahai.vercel.app`).** Sign-in emails redirect to the browser's current origin (`src/features/auth/email.ts`). Supabase Auth allows `/auth/confirm` on `https://kasambahai.vercel.app` and `https://project-k11e4.vercel.app` only; any other Vercel alias is rejected unless its `/auth/confirm` is also allow-listed. QR links use `EXPO_PUBLIC_APP_URL` (`https://kasambahai.vercel.app`). `https://project-k11e4.vercel.app` can be removed later from the project domains, Supabase redirects and `APP_WEB_ORIGINS` once nothing uses it. A custom domain would need the same three updates plus a redeploy.
- **Vercel Toolbar.** If the toolbar is enabled on preview deployments, its script comes from another origin and the CSP blocks it. Turn the toolbar off instead of loosening the CSP.

**Ongoing checks for future deployments** (verified for `dpl_HdqqV8wnDdZ6xAARU7ukREX4Q8mL` on unauthenticated routes; repeat after backend/auth changes):

- Plain HTTP redirects to HTTPS (`308`).
- `/_expo/static/js/web/missing.js` and `/assets/missing.ttf` return 404.
- `/join?t=x` and `/auth/confirm?token_hash=x&type=email` return HTTP 200 HTML.
- Each response carries the five security headers, and `index.html` carries `Cache-Control: no-cache`.
- Once Edge Functions, migrations, and live SMTP are ready: verify authenticated owner sign-in, QR join, helper access management, and photo upload/view with zero CSP violations.
