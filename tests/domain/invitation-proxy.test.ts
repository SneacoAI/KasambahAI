import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import proxy from '../../api/invitations/[action]';
import { ApiError, previewInvitation, redeemInvitation } from '@/lib/api';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke } } }));

const fetchMock = vi.fn<typeof fetch>();
const fixtureSecret = 'a1'.repeat(32);
const origin = 'https://kasambahai.vercel.app';
const upstream = 'https://thgzhsxsicjttmkdguzw.supabase.co/functions/v1';
const ip = '192.0.2.12';
const spoofedIp = '198.51.100.18';
const notFound = { status: 'not_found', kind: null, household_name: null, expires_at: null };

beforeEach(() => {
  vi.stubEnv('INVITATION_PROXY_SECRET', fixtureSecret);
  vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubGlobal('fetch', fetchMock.mockReset().mockImplementation(async () => Response.json(notFound)));
  invoke.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function post(action = 'preview', init?: RequestInit) {
  return proxy.fetch(new Request(`${origin}/api/invitations/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': ip },
    body: JSON.stringify({ token: 'invalid' }),
    ...init,
  }));
}

describe('Vercel invitation ingress', () => {
  it.each([undefined, '', 'unknown', `${ip}, ${spoofedIp}`, `${ip}, ${ip}`, `${ip}:4000`, 'fe80::1%1'])(
    'fails closed with an unusable Vercel header (%s) even when other IP headers are present', async (value) => {
      const headers = new Headers({
        'Content-Type': 'application/json', 'X-Forwarded-For': ip, 'CF-Connecting-IP': ip, 'X-Real-IP': ip,
        'X-Invitation-Client-IP': ip,
      });
      if (value !== undefined) headers.set('X-Vercel-Forwarded-For', value);
      expect((await post('preview', { headers })).status).toBe(503);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('uses the canonical Vercel address and replaces every caller-supplied upstream credential', async () => {
    const response = await post('preview', { headers: {
      'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': `::ffff:${ip}`,
      'X-Forwarded-For': spoofedIp, 'CF-Connecting-IP': spoofedIp, 'X-Real-IP': spoofedIp,
      'X-Invitation-Client-IP': spoofedIp, 'X-Invitation-Proxy-Secret': 'caller-secret',
      Authorization: 'Bearer caller', Cookie: 'session=caller', apikey: 'caller-key',
      Origin: origin, 'X-Region': 'us-east-1',
    } });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(notFound);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${upstream}/preview-invitation`, {
      method: 'POST', redirect: 'error',
      headers: {
        'Content-Type': 'application/json', 'x-invitation-client-ip': ip, 'x-invitation-proxy-secret': fixtureSecret,
      },
      body: JSON.stringify({ token: 'invalid' }),
    });
  });

  it.each([undefined, '', 'weak-secret'])('requires a configured server credential', async (secret) => {
    vi.stubEnv('INVITATION_PROXY_SECRET', secret);
    const response = await post('preview', { headers: {
      'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': ip, 'X-Invitation-Proxy-Secret': fixtureSecret,
    } });
    expect(response.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['__proto__', 'manage-helper-access', '%70review', 'redeem/extra'])('rejects unknown action %s', async (action) => {
    expect((await post(action)).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('pins redemption to the fixed project and only relays JSON with safe response headers', async () => {
    const payload = { token: 'abc', display_name: 'Test Person', contact_phone: null };
    fetchMock.mockResolvedValueOnce(Response.json({ code: 'too_many_attempts' }, {
      status: 429, headers: { 'Set-Cookie': 'untrusted=1', 'Access-Control-Allow-Origin': '*' },
    }));
    const response = await post('redeem?target=https://example.invalid&forceFunctionRegion=us-east-1', {
      body: JSON.stringify(payload),
    });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(`${upstream}/redeem-invitation`, expect.objectContaining({
      redirect: 'error', body: JSON.stringify(payload),
    }));
    expect(response.status).toBe(429);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await response.json()).toEqual({ code: 'too_many_attempts' });
  });

  it('does not relay redirects and non-JSON upstream responses', async () => {
    fetchMock.mockResolvedValueOnce(Response.redirect('https://example.invalid'))
      .mockResolvedValueOnce(new Response('error', { status: 503 }));
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await post();
      expect(response.status).toBe(503);
      expect(response.headers.get('location')).toBeNull();
      expect(await response.json()).toEqual({ code: 'temporarily_unavailable' });
    }
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects unsupported methods and content types', async () => {
    const response = await proxy.fetch(new Request(`${origin}/api/invitations/preview`));
    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toBe('POST');
    expect((await post('preview', { headers: { 'Content-Type': 'text/plain' } })).status).toBe(415);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['{', 'null', '[]', '{}', '{"token":123}', '{"token":"x","display_name":"x"}', '{"token":"x","action":"redeem"}'])(
    'rejects invalid preview payload %s', async (body) => {
      expect((await post('preview', { body })).status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('rejects invalid redemption fields', async () => {
    expect((await post('redeem', { body: JSON.stringify({ token: 'abc', display_name: {} }) })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([undefined, '48', '4097'])('caps UTF-8 bytes with content length %s', async (declaredSize) => {
    const headers = new Headers({ 'Content-Type': 'application/json', 'X-Vercel-Forwarded-For': ip });
    if (declaredSize) headers.set('Content-Length', declaredSize);
    const response = await post('preview', { headers, body: JSON.stringify({ token: 'é'.repeat(2100) }) });
    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('browser invitation API', () => {
  it('posts to the same origin for preview, join and reconnect with no ambient credentials', async () => {
    const profile = { display_name: 'Test Person', contact_phone: null, job_label: null };
    const joined = { ok: true, kind: 'join', session: { access_token: 'test', refresh_token: 'test', expires_at: 1 } };
    fetchMock.mockImplementationOnce(async () => Response.json(notFound))
      .mockResolvedValueOnce(Response.json(joined))
      .mockResolvedValueOnce(Response.json({ ...joined, kind: 'rebind' }));
    expect(await previewInvitation('abc')).toEqual(notFound);
    expect(await redeemInvitation('abc', profile)).toEqual(joined);
    expect(await redeemInvitation('abc')).toMatchObject({ kind: 'rebind' });
    expect(fetchMock.mock.calls).toEqual([
      ['preview', { token: 'abc' }], ['redeem', { token: 'abc', ...profile }], ['redeem', { token: 'abc' }],
    ].map(([action, body]) => [`/api/invitations/${action}`, {
      method: 'POST', credentials: 'omit', redirect: 'error',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }]));
    expect(invoke).not.toHaveBeenCalled();
  });

  it('preserves application errors from the proxy', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ code: 'too_many_attempts' }, { status: 429 }));
    await expect(previewInvitation('abc')).rejects.toBeInstanceOf(ApiError);
    fetchMock.mockResolvedValueOnce(Response.json({ code: 'too_many_attempts' }, { status: 429 }));
    await expect(previewInvitation('abc')).rejects.toMatchObject({ app: { kind: 'rate_limit' } });
  });

  it.each(['http://localhost:54321', 'http://127.0.0.1:54321'])('retains the local CLI function route for %s', async (url) => {
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', url);
    invoke.mockResolvedValue({ data: notFound });
    expect(await previewInvitation('abc')).toEqual(notFound);
    expect(invoke).toHaveBeenCalledExactlyOnceWith('preview-invitation', { body: { token: 'abc' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['http://127.0.0.1.example.invalid:54321', 'https://localhost.example.invalid', undefined])(
    'uses the hosted path for a non-loopback configuration (%s)', async (url) => {
      vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', url);
      await previewInvitation('abc');
      expect(fetchMock).toHaveBeenCalledWith('/api/invitations/preview', expect.anything());
      expect(invoke).not.toHaveBeenCalled();
    },
  );
});
