# Development and operations

Revision 2, updated 11 December 2026. The Expo web app and a local Supabase stack exist (see `AGENTS.md`); nothing is hosted or deployed. Delivery is a browser-only static web app (ADR-028). The "Platform and repository" layout below is the original October plan; the real layout is in `AGENTS.md`.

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

Configure public service URL/key separately from server-only admin/job secrets. There is no SMS or phone OTP provider (ADR-028); owner sign-in needs a production SMTP sender. Web Push is later scope. Sessions live in browser storage under the controls in [SECURITY_PRIVACY.md](SECURITY_PRIVACY.md) and "Web hosting requirements" below. Never expose service credentials in client-prefixed environment variables. AI secrets wait until Phase 5.

### Local QR integration tests and demo seed

The DB test helpers and demo seeder send a fixed `CF-Connecting-IP: 127.0.0.1` on QR requests. The Edge Functions accept that fixture only with the temporary `local-test` setting and the Supabase CLI's internal gateway URL (`SUPABASE_URL=http://kong:8000`). Use the following PowerShell setup on a trusted development machine with Docker Engine 28 or later, after approval to start the local stack. Keep the test network for Supabase containers only and keep port forwarding and tunnels off. A URL printed as localhost does not prove the gateway is bound to loopback. [Docker loopback port publishing](https://docs.docker.com/engine/network/port-publishing/) · [Supabase local Edge development](https://supabase.com/docs/guides/functions/development-environment)

1. If the local stack is already running, stop it with `npm run db:stop` after approval so the gateway can be recreated on the test network. Create the network once and start the stack on it.

   ```powershell
   docker network create --driver bridge --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 kasambahai-qr-test
   npm run db:start -- --network-id kasambahai-qr-test
   docker port supabase_kong_kasambahai
   docker port supabase_edge_runtime_kasambahai
   ```

   Before enabling test mode, confirm Kong lists only `8000/tcp -> 127.0.0.1:54321` and the Edge container lists no published ports. Stop if there is any other binding.

2. In one terminal, serve the functions using a temporary env file outside the repository. Keep this command running during testing or seeding.

   ```powershell
   $qrEnvFile = New-TemporaryFile
   try {
     Set-Content -LiteralPath $qrEnvFile.FullName -Encoding ascii -Value 'INVITATION_TRUST_CF_CONNECTING_IP=local-test'
     npx --no-install supabase functions serve --network-id kasambahai-qr-test --env-file $qrEnvFile.FullName
   } finally {
     Remove-Item -LiteralPath $qrEnvFile.FullName
   }
   ```

3. In another terminal, run `npm run test:db` with approval to reset a disposable local database. For an already migrated disposable test database, `$env:KASAMBAHAI_SKIP_RESET = '1'` skips the reset, but the tests still write fixtures and change local records. Use `npm run demo:seed` on the intended local demo database. Press Ctrl+C in the serving terminal when done to remove the test runtime. Keep the flag out of shared dotenv files, committed settings and hosted secrets.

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

No web host has been chosen; John has not named one. These are requirements for whichever static host is chosen, to be set in that host's own header and rewrite settings. Nothing here is configured or verified on a live site, and no provider config file is in the repository.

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

**Supabase settings for production.** Set Auth `site_url` and the allowed redirect URL `<EXPO_PUBLIC_APP_URL>/auth/confirm`, use a 900–1800 second access token lifetime with refresh token rotation, and set email `max_frequency` to 60s. Enable email confirmation and double confirmation of email changes, keep anonymous sign-ins off, use a production SMTP sender with SPF and DKIM, and set Edge Function `APP_WEB_ORIGINS` to the exact app origin.

**QR ingress release gate.** The limiter reads only `CF-Connecting-IP` when `INVITATION_TRUST_CF_CONNECTING_IP=true`. An unset flag or unusable client IP makes preview and redemption return HTTP 503 before rate-limit, invitation or Auth RPCs. Keep the hosted flag unset. Supabase's published `CF-Connecting-IP` guidance covers the Data API. Before any authorized hosted opt-in, establish that the gateway overwrites caller-supplied copies on every exposed Functions route, verify that bypass routes are closed, and confirm distinct external clients retain distinct buckets. Include the direct Functions URL and any custom domain or proxy. [Supabase Data API guidance](https://supabase.com/docs/guides/api/query-plans#production-use-with-pre-request-protection) · [Cloudflare visitor IP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/#trust-visitor-ip-headers)

**Release check for each web build:**

1. `npm run check` passes and `npx expo export --platform web` completes.
2. `dist/index.html` contains `<meta name="referrer" content="no-referrer" />`.
3. No service credentials in `dist/`: searching for `service_role`, `SERVICE_ROLE`, `SUPABASE_SECRET_KEY` and `sb_secret_` finds only the client library's key-prefix check, and the only key present is the publishable one for the intended project.
4. On the deployed site: response headers match the list above; `/join` and `/auth/confirm` return HTTP 200 HTML when opened directly; the browser console shows no CSP violations while signing in an owner, opening a QR link, joining as a helper, uploading a photo and viewing it.
