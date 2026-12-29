/**
 * Company lookup for the add-in, as a Cloudflare Worker.
 *
 *   GET https://<worker>/831902088  ->  { "company": { name, address, representatives, ... } }
 *
 * The task pane is a web page, and the portal of the Trade Register does not let pages from other
 * sites read its answers (no CORS headers). This Worker asks the portal on the add-in's behalf,
 * keeps only the few facts needed, and remembers each answer for a while, because the portal
 * refuses callers that ask too often (HTTP 429 after a handful of requests).
 *
 * Deploy: see worker/README.md.
 */
import { isValidEik } from '../src/core/eik.ts';
import { parseCompany, type Company } from '../src/core/registry.ts';

export interface Env {
  /** Comma-separated origins allowed to call the Worker. */
  ALLOWED_ORIGINS?: string;
}

export type LookupError = 'invalid' | 'not_found' | 'busy' | 'unavailable';
export type LookupResponse = { company: Company } | { error: LookupError };

const PORTAL = 'https://portal.registryagency.bg/CR/api/Deeds/';
const DEFAULT_ORIGINS = 'https://spasoff.github.io,https://localhost:3000';
/** How long an answer is reused: register entries rarely change within a day. */
const FOUND_TTL = 12 * 60 * 60;
const NOT_FOUND_TTL = 60 * 60;

interface Context { waitUntil(promise: Promise<unknown>): void }
interface EdgeCache { match(key: Request): Promise<Response | undefined>; put(key: Request, value: Response): Promise<void> }

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS ?? DEFAULT_ORIGINS).split(',').map((o) => o.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') ?? '';
  const headers: Record<string, string> = { Vary: 'Origin' };
  if (allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, OPTIONS';
    headers['Access-Control-Max-Age'] = '86400';
  }
  return headers;
}

function json(body: LookupResponse, status: number, maxAge: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
    },
  });
}

/** Asks the portal about one company. Exported for tests, with the network passed in. */
export async function lookup(eik: string, fetcher: typeof fetch = fetch): Promise<Response> {
  if (!isValidEik(eik)) return json({ error: 'invalid' }, 400, 0);
  let upstream: Response;
  try {
    upstream = await fetcher(PORTAL + eik, { headers: { Accept: 'application/json' } });
  } catch {
    return json({ error: 'unavailable' }, 502, 0);
  }
  if (upstream.status === 429) return json({ error: 'busy' }, 503, 0);
  if (upstream.status === 404 || upstream.status === 400) return json({ error: 'not_found' }, 404, NOT_FOUND_TTL);
  if (!upstream.ok) return json({ error: 'unavailable' }, 502, 0);
  // For a number that no company has, the portal answers 200 with an empty body.
  const body = await upstream.text().catch(() => null);
  if (body === null) return json({ error: 'unavailable' }, 502, 0);
  if (!body.trim()) return json({ error: 'not_found' }, 404, NOT_FOUND_TTL);
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return json({ error: 'unavailable' }, 502, 0);
  }
  const company = parseCompany(data);
  return company ? json({ company }, 200, FOUND_TTL) : json({ error: 'not_found' }, 404, NOT_FOUND_TTL);
}

function withHeaders(response: Response, extra: Record<string, string>): Response {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(response.body, { status: response.status, headers });
}

export default {
  async fetch(request: Request, env: Env, ctx: Context): Promise<Response> {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: cors });

    const url = new URL(request.url);
    const eik = url.pathname.replace(/^\/+|\/+$/g, '');
    const cache = (caches as unknown as { default: EdgeCache }).default;
    const key = new Request(`${url.origin}/${eik}`);
    const cached = await cache.match(key);
    if (cached) return withHeaders(cached, cors);

    const fresh = await lookup(eik);
    if (fresh.headers.get('Cache-Control') !== 'no-store') ctx.waitUntil(cache.put(key, fresh.clone()));
    return withHeaders(fresh, cors);
  },
};
