import { CODE, CODE_LETTERS } from './protocol.ts';
import { Table } from './table.ts';

export { Table };

export interface Env {
  TABLES: DurableObjectNamespace<Table>;
  CONNECTS: RateLimit;
  NEW_TABLES: RateLimit;
  /** Tests only: forget everything in memory after each message, as hibernation would. */
  FORGET?: string;
  /** Tests only: how long an empty table is kept. */
  KEEP_SECONDS?: string;
  /** Tests only: report rows written, and allow scripted players to be fast. */
  STATS?: string;
}

function newCode(): string {
  const out: string[] = [];
  while (out.length < 6) {
    for (const b of crypto.getRandomValues(new Uint8Array(12))) {
      // Drop values that would favour the first letters.
      if (b < 248 && out.length < 6) out.push(CODE_LETTERS[b % CODE_LETTERS.length]!);
    }
  }
  return out.join('');
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    const name = url.pathname.slice('/ws/'.length);
    if (request.method !== 'GET' || !url.pathname.startsWith('/ws/')) return new Response('not found', { status: 404 });
    // Other websites may not spend this server's daily quota.
    const origin = request.headers.get('Origin');
    if (origin && new URL(origin).host !== url.host) return new Response('wrong origin', { status: 403 });
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
    const limits = name === 'new' ? [env.CONNECTS, env.NEW_TABLES] : [env.CONNECTS];
    const allowed = env.STATS || (await Promise.all(limits.map((l) => l.limit({ key: ip })))).every((x) => x.success);
    if (!allowed) return new Response('slow down', { status: 403 });

    const code = name === 'new' ? newCode() : name;
    if (!CODE.test(code)) return new Response('not found', { status: 404 });
    const headers = new Headers({ 'X-Code': code });
    if (name === 'new') headers.set('X-New', '1');
    if (request.headers.get('Upgrade') === 'websocket') headers.set('Upgrade', 'websocket');
    try {
      return await env.TABLES.getByName(code).fetch(url.href, { headers });
    } catch {
      // Tables cannot start once the free daily quota is used up.
      return new Response('full for today', { status: 503 });
    }
  },
} satisfies ExportedHandler<Env>;
