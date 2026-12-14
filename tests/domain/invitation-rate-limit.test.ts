import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import proxy from '../../api/invitations/[action]';

const { rpc, asService } = vi.hoisted(() => ({ rpc: vi.fn(), asService: vi.fn() }));
vi.mock('../../supabase/functions/_shared/supabase.ts', () => ({ asService }));

type Handler = (request: Request) => Promise<Response>;
const handlers: Handler[] = [];
let trustHeader: string | undefined;
let supabaseUrl: string | undefined;
let proxySecret: string | undefined;
const fixtureSecret = 'a1'.repeat(32);
const hostedUrl = 'https://example.supabase.co';
const localUrl = 'http://kong:8000';
const firstClient = '192.0.2.12';
const secondClient = '198.51.100.18';

beforeAll(async () => {
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => ({
      INVITATION_TRUST_CF_CONNECTING_IP: trustHeader,
      INVITATION_PROXY_SECRET: proxySecret,
      SUPABASE_URL: supabaseUrl,
    } as Record<string, string | undefined>)[name] },
    serve: (handler: Handler) => handlers.push(handler),
  });
  await vi.importActual('../../supabase/functions/preview-invitation/index.ts');
  await vi.importActual('../../supabase/functions/redeem-invitation/index.ts');
});

afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  trustHeader = undefined;
  supabaseUrl = hostedUrl;
  proxySecret = fixtureSecret;
  asService.mockReset().mockReturnValue({ rpc });
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
});

it('leaves ingress trust unset in tracked Supabase config and package scripts', () => {
  for (const file of ['supabase/config.toml', 'package.json']) {
    const config = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    expect(config).not.toContain('INVITATION_TRUST_CF_CONNECTING_IP');
  }
});

it('runs both proxy actions through the Edge handlers and retains the IP and token buckets', async () => {
  const token = '01'.repeat(32);
  const preview = { status: 'not_found', kind: null, household_name: null, expires_at: null };
  rpc.mockImplementation(async (name) => ({ data: name === 'internal_preview_invitation' ? preview : true, error: null }));
  vi.stubEnv('INVITATION_PROXY_SECRET', fixtureSecret);
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (target, init) => {
    const handler = String(target).endsWith('/preview-invitation') ? handlers[0] : handlers[1];
    return handler(new Request(target, init));
  });

  try {
    for (const action of ['preview', 'redeem']) {
      const response = await proxy.fetch(new Request(`https://kasambahai.vercel.app/api/invitations/${action}`, {
        method: 'POST', headers: {
          'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': firstClient, 'CF-Connecting-IP': secondClient,
        },
        body: JSON.stringify({ token }),
      }));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(action === 'preview' ? preview : { ok: false, reason: 'not_found' });
    }
    expect(rpc.mock.calls.filter(([name]) => name === 'internal_check_rate_limit').map(([, args]) => args)).toEqual([
      { p_bucket: 'preview_ip', p_subject: firstClient, p_charge: true },
      { p_bucket: 'preview_failed_ip', p_subject: firstClient, p_charge: false },
      { p_bucket: 'preview_failed_ip', p_subject: firstClient, p_charge: true },
      { p_bucket: 'redeem_ip', p_subject: firstClient, p_charge: true },
      { p_bucket: 'redeem_failed_token', p_subject: token, p_charge: false },
      { p_bucket: 'redeem_failed_token', p_subject: token, p_charge: true },
    ]);
  } finally {
    fetchMock.mockRestore();
    vi.unstubAllEnvs();
  }
});

describe.each([
  { endpoint: 'preview-invitation', bucket: 'preview_ip', handlerIndex: 0 },
  { endpoint: 'redeem-invitation', bucket: 'redeem_ip', handlerIndex: 1 },
])('$endpoint IP rate limit', ({ endpoint, bucket, handlerIndex }) => {
  function post(headers: HeadersInit, token = 'invalid') {
    return handlers[handlerIndex](new Request(`https://example.invalid/functions/v1/${endpoint}`, {
      method: 'POST', headers, body: JSON.stringify({ token }),
    }));
  }

  function viaProxy(address: string, headers?: HeadersInit) {
    return post({ 'X-Invitation-Proxy-Secret': fixtureSecret, 'X-Invitation-Client-IP': address, ...headers });
  }

  it('keeps two client buckets distinct and ignores either end of a forwarded chain', async () => {
    rpc.mockImplementation(async (_name, args) => ({
      data: args.p_bucket !== bucket || args.p_subject !== firstClient,
      error: null,
    }));
    for (const forwarded of [`${secondClient}, 10.0.0.1`, `10.0.0.1, ${secondClient}`]) {
      const blocked = await viaProxy(firstClient, { 'CF-Connecting-IP': secondClient, 'X-Forwarded-For': forwarded });
      expect(blocked.status).toBe(429);
      expect(await blocked.json()).toEqual({ code: 'too_many_attempts' });
    }
    expect((await viaProxy(secondClient, { 'X-Forwarded-For': '10.0.0.1' })).status).toBe(200);
    expect(rpc.mock.calls.filter(([, args]) => args.p_bucket === bucket).map(([, args]) => args.p_subject))
      .toEqual([firstClient, firstClient, secondClient]);
  });

  it('uses one bucket for equivalent IPv6 addresses', async () => {
    for (const address of ['2001:0DB8:0000:0000:0000:0000:0000:0001', '2001:db8::1']) {
      expect((await viaProxy(address)).status).toBe(200);
    }
    expect(rpc.mock.calls.filter(([, args]) => args.p_bucket === bucket).map(([, args]) => args.p_subject))
      .toEqual(['2001:db8::1', '2001:db8::1']);
  });

  it.each([
    ['::ffff:1', '::ffff:1'],
    ['::ffff:1:2:3', '::ffff:1:2:3'],
    ['::ffff:1:2:4', '::ffff:1:2:4'],
    ['::ffff:0:192.0.2.12', '::ffff:0:c000:20c'],
    ['::ffff:0:192.0.2.99', '::ffff:0:c000:263'],
    ['::ffff:0:0:0', '::ffff:0:0:0'],
    ['::ffff:f000:1:2', '::ffff:f000:1:2'],
  ])('uses the canonical IPv6 bucket for non-mapped address %s', async (address, canonical) => {
    expect((await viaProxy(address)).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('internal_check_rate_limit', expect.objectContaining({
      p_bucket: bucket, p_subject: canonical,
    }));
  });

  it.each([
    { ipv4: firstClient, mapped: [`::ffff:${firstClient}`, '::ffff:c000:20c', '0:0:0:0:0:FFFF:C000:020C'] },
    { ipv4: '0.0.0.1', mapped: ['::ffff:0:1'] },
    { ipv4: '192.0.0.0', mapped: ['::ffff:c000:0'] },
  ])('uses the native IPv4 bucket for mapped forms of $ipv4', async ({ ipv4, mapped }) => {
    const addresses = [ipv4, ...mapped];
    for (const address of addresses) {
      expect((await viaProxy(address)).status).toBe(200);
    }
    expect(rpc.mock.calls.filter(([, args]) => args.p_bucket === bucket).map(([, args]) => args.p_subject))
      .toEqual(addresses.map(() => ipv4));
  });

  it.each([undefined, 'false', 'true', 'TRUE', '1', 'local-test'])('rejects caller headers with ingress trust set to %s', async (trust) => {
    trustHeader = trust;
    const response = await post({ 'CF-Connecting-IP': '127.0.0.1', 'X-Invitation-Client-IP': firstClient }, 'a'.repeat(64));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ code: 'invalid_request' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([undefined, '', 'too-short', 'b2'.repeat(32), `${fixtureSecret}, ${fixtureSecret}`, fixtureSecret.toUpperCase()])(
    'rejects missing, malformed, repeated and different proxy credentials before parsing', async (supplied) => {
      const headers = new Headers({ 'X-Invitation-Client-IP': firstClient });
      if (supplied !== undefined) headers.set('X-Invitation-Proxy-Secret', supplied);
      const response = await handlers[handlerIndex](new Request(`https://example.invalid/${endpoint}`, {
        method: 'POST', headers, body: '{',
      }));
      expect(response.status).toBe(403);
      expect(asService).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, '', 'too-short'])('rejects an absent or malformed configured secret', async (configured) => {
    proxySecret = configured;
    expect((await viaProxy(firstClient)).status).toBe(403);
    expect(asService).not.toHaveBeenCalled();
  });

  it('authenticates an equal proxy credential and charges the requested IP', async () => {
    expect((await viaProxy(firstClient)).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('internal_check_rate_limit', expect.objectContaining({
      p_bucket: bucket, p_subject: firstClient,
    }));
  });

  it('opts in to the fixed loopback test address on the CLI runtime', async () => {
    trustHeader = 'local-test';
    supabaseUrl = localUrl;
    expect((await post({ 'CF-Connecting-IP': '127.0.0.1' })).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith('internal_check_rate_limit', expect.objectContaining({
      p_bucket: bucket, p_subject: '127.0.0.1',
    }));
  });

  it('requires the exact local-test setting on the CLI runtime', async () => {
    supabaseUrl = localUrl;
    for (const trust of [undefined, 'true']) {
      trustHeader = trust;
      expect((await post({ 'CF-Connecting-IP': '127.0.0.1' })).status).toBe(503);
    }
    expect(asService).not.toHaveBeenCalled();
  });

  it.each([
    { url: hostedUrl, address: '127.0.0.1' },
    { url: undefined, address: '127.0.0.1' },
    { url: 'http://kong.example.invalid:8000', address: '127.0.0.1' },
    { url: localUrl, address: firstClient },
    { url: localUrl, address: '127.0.0.1, 127.0.0.1' },
    { url: localUrl, address: '' },
  ])('rejects the test opt-in for runtime $url with address $address', async ({ url, address }) => {
    trustHeader = 'local-test';
    supabaseUrl = url;
    const response = await post({ 'CF-Connecting-IP': address }, 'a'.repeat(64));
    expect(response.status).toBe(url === localUrl ? 503 : 403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    undefined, '', 'unknown', '192.0.2.256', '192.0.2.12:1234', '192.0.2.12, 198.51.100.18',
    '2001:::1', '[2001:db8::1]:1234', 'fe80::1%eth0', '2a06:98c0:3600:0:0:0:0:0103', '240.1.2.3', '::', '0.0.0.0',
    '::ffff:0.0.0.0', '::FFFF:0000:0000', '0:0:0:0:0:ffff:0:0',
    '::ffff:240.1.2.3', '::ffff:f001:203', '0:0:0:0:0:FFFF:F000:0000', '::ffff:255.255.255.255',
  ])('fails closed without a usable trusted address (%s)', async (address) => {
    const headers = new Headers({
      'X-Forwarded-For': firstClient, 'X-Real-IP': secondClient, 'CF-Connecting-IP': firstClient,
      'X-Invitation-Proxy-Secret': fixtureSecret,
    });
    if (address !== undefined) headers.set('X-Invitation-Client-IP', address);
    const response = await post(headers, 'a'.repeat(64));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: 'temporarily_unavailable' });
    expect(rpc).not.toHaveBeenCalled();
  });
});
