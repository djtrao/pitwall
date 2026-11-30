/**
 * Pit Wall game server on Cloudflare Workers.
 * Every game code (e.g. "KYEU") gets its own Durable Object: one authoritative room per game,
 * running the same Room code as the Node server (src/server/room.ts).
 *
 *   wss://<your-worker>.workers.dev/room/KYEU
 */
import { Room } from '../src/server/room';
import { validCode, type ClientMsg, type ServerMsg } from '../src/net/protocol';
import { CORS, goldenPost } from '../src/server/golden';

interface Env {
  ROOMS: DurableObjectNamespace;
  /** Secret for the admin page (golden car), set with: wrangler secret put ADMIN_PIN */
  ADMIN_PIN?: string;
}

/** The golden car number lives in one Durable Object of its own (named "config"). */
const CONFIG = 'config';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/golden') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
      return env.ROOMS.get(env.ROOMS.idFromName(CONFIG)).fetch(req);
    }
    const m = /^\/room\/([A-Z]{4})$/.exec(url.pathname);
    if (m && validCode(m[1])) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    }
    return new Response('Pit Wall game server', { headers: { 'access-control-allow-origin': '*' } });
  },
};

export class GameRoom {
  private room: Room | null = null;
  private sockets = new Map<string, WebSocket>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private state: DurableObjectState,
    private env: Env,
  ) {}

  async fetch(req: Request): Promise<Response> {
    if (new URL(req.url).pathname === '/golden') return this.golden(req);
    const code = /\/room\/([A-Z]{4})/.exec(new URL(req.url).pathname)?.[1] ?? 'XXXX';
    if (!this.room) {
      this.room = new Room(code, {
        send: (id: string, msg: ServerMsg) => {
          const ws = this.sockets.get(id);
          if (!ws) return;
          try {
            ws.send(JSON.stringify(msg));
          } catch {
            /* socket already closed */
          }
        },
        now: () => Date.now(),
        random: () => Math.random(),
      });
    }
    const room = this.room;
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    let playerId: string | null = null;

    server.addEventListener('message', (ev) => {
      let msg: ClientMsg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.t === 'hello') {
        if (typeof msg.playerId !== 'string' || msg.playerId.length > 64) return;
        this.sockets.set(msg.playerId, server);
        const err = room.hello(msg.playerId, msg);
        if (err) {
          server.send(JSON.stringify({ t: 'error', code: err } satisfies ServerMsg));
          this.sockets.delete(msg.playerId);
          return;
        }
        playerId = msg.playerId;
      } else if (playerId) room.message(playerId, msg);
    });
    const closed = () => {
      if (playerId && this.sockets.get(playerId) === server) {
        this.sockets.delete(playerId);
        room.disconnect(playerId);
      }
    };
    server.addEventListener('close', closed);
    server.addEventListener('error', closed);

    // 10 ticks per second while somebody is around
    if (!this.timer) {
      this.timer = setInterval(() => {
        room.tick(0.1);
        if (room.connectedCount === 0 && Date.now() - room.lastActivity > 10 * 60 * 1000) {
          clearInterval(this.timer!);
          this.timer = null;
        }
      }, 100);
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Golden car number (only in the "config" object). */
  private async golden(req: Request): Promise<Response> {
    const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'content-type': 'application/json' } });
    if (req.method === 'POST') {
      const [status, msg, num] = goldenPost(await req.text(), this.env.ADMIN_PIN);
      if (status !== 200) {
        if (status === 403) await new Promise((r) => setTimeout(r, 800)); // slow down guessing
        return json(status, { error: msg });
      }
      await this.state.storage.put('golden', num);
      return json(200, { num });
    }
    return json(200, { num: (await this.state.storage.get<number | null>('golden')) ?? null });
  }
}
