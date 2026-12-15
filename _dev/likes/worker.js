/* Shatharat: likes + admin edits + anonymous visit counts + reader reports on Cloudflare Workers + D1.
   Visit counts keep no IP address: only the day, a random device id, the country code, the referrer family and totals.
   Needs a D1 binding named DB and a Secret named ADMIN_KEY (the admin password). No personal data is stored. */
const ORIGINS = ['https://shatharaat.com', 'https://www.shatharaat.com'];
const SID = /^[a-z][a-z0-9]{1,24}$/, DEV = /^[a-z0-9]{16,40}$/;
const DAILY_LIMIT = 300;
const KINDS = ['hikma', 'mathal', 'tarfa', 'ghazal'];

function cors(req) {
  const o = req.headers.get('Origin') || '';
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return {
    'Access-Control-Allow-Origin': ok ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}
const json = (req, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(req), ...extra } });

function same(a, b) {
  a = String(a || ''); b = String(b || '');
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
const dayOf = (ms) => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10); // Kuwait day
const REFS = [['whatsapp', /whatsapp|wa\.me/], ['instagram', /instagram/], ['google', /google\./], ['x', /(^|\.)t\.co$|twitter|(^|\.)x\.com$/], ['telegram', /t\.me|telegram/], ['facebook', /facebook|fb\./], ['snapchat', /snapchat/], ['tiktok', /tiktok/], ['bing', /bing\./]];
function refOf(h) {
  h = String(h || '').toLowerCase().slice(0, 80);
  if (!h || /shatharaat\.com$/.test(h)) return 'direct';
  for (const [n, re] of REFS) if (re.test(h)) return n;
  return 'other';
}
const EVK = ['say', 'topic', 'share', 'q', 'q0'];
const RKINDS = ['typo', 'dup', 'topic', 'bad', 'other'];
const str = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

async function isAdmin(req, env, key) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x', now = Math.floor(Date.now() / 1000);
  const f = await env.DB.prepare('SELECT COUNT(*) AS n FROM attempts WHERE ip = ? AND ts >= ?').bind(ip, now - 600).first();
  if (f && f.n >= 8) return 'limit';
  if (env.ADMIN_KEY && key && same(key, env.ADMIN_KEY)) return 'ok';
  await env.DB.prepare('INSERT INTO attempts (ip, ts) VALUES (?, ?)').bind(ip, now).run();
  return 'no';
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors(req) });
    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, '');
    try {
      if (req.method === 'GET' && path === '/counts') {
        const r = await env.DB.prepare('SELECT sid, COUNT(*) AS n FROM likes GROUP BY sid').all();
        const counts = {};
        for (const row of r.results) counts[row.sid] = row.n;
        return json(req, { counts }, 200, { 'Cache-Control': 'public, max-age=20' });
      }
      if (req.method === 'GET' && path === '/top') {
        const days = Math.min(Math.max(parseInt(url.searchParams.get('days') || '7', 10) || 7, 1), 365);
        const limit = Math.min(Math.max(parseInt(url.searchParams.get('limit') || '6', 10) || 6, 1), 20);
        const since = Math.floor(Date.now() / 1000) - days * 86400;
        const r = await env.DB.prepare('SELECT sid, COUNT(*) AS n FROM likes WHERE ts >= ? GROUP BY sid ORDER BY n DESC, MAX(ts) DESC LIMIT ?').bind(since, limit).all();
        return json(req, { top: r.results }, 200, { 'Cache-Control': 'public, max-age=60' });
      }
      if (req.method === 'POST' && path === '/like') {
        const b = await req.json().catch(() => ({}));
        const sid = String(b.sid || ''), dev = String(b.dev || ''), on = !!b.on;
        if (!SID.test(sid) || !DEV.test(dev)) return json(req, { error: 'bad input' }, 400);
        const now = Math.floor(Date.now() / 1000);
        if (on) {
          const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE dev = ? AND ts >= ?').bind(dev, now - 86400).first();
          if (c && c.n >= DAILY_LIMIT) return json(req, { error: 'limit' }, 429);
          await env.DB.prepare('INSERT OR IGNORE INTO likes (sid, dev, ts) VALUES (?, ?, ?)').bind(sid, dev, now).run();
        } else {
          await env.DB.prepare('DELETE FROM likes WHERE sid = ? AND dev = ?').bind(sid, dev).run();
        }
        const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM likes WHERE sid = ?').bind(sid).first();
        return json(req, { sid, n: r ? r.n : 0, on });
      }
      if (req.method === 'GET' && path === '/content') {
        const e = await env.DB.prepare('SELECT id, op, data FROM edits').all();
        const s = await env.DB.prepare('SELECT k, v FROM settings').all();
        const settings = {};
        for (const row of s.results) settings[row.k] = row.v;
        const edits = e.results.map(row => ({ id: row.id, op: row.op, data: row.op === 'set' && row.data ? JSON.parse(row.data) : null }));
        return json(req, { edits, settings }, 200, { 'Cache-Control': 'no-cache' });
      }
      if (req.method === 'POST' && path === '/hit') {
        const b = await req.json().catch(() => ({}));
        const vid = String(b.dev || '');
        if (!DEV.test(vid)) return json(req, { error: 'bad input' }, 400);
        const nowMs = Date.now(), day = dayOf(nowMs), now = Math.floor(nowMs / 1000);
        const cc = str((req.cf && req.cf.country) || '', 2).toUpperCase() || 'XX';
        const views = Math.min(Math.max(parseInt(b.views, 10) || 0, 0), 200), secs = Math.min(Math.max(parseInt(b.secs, 10) || 0, 0), 3600);
        const stmts = [
          env.DB.prepare('INSERT INTO hits (day, vid, cc, ref, dev, pwa, views, secs, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(day, vid) DO UPDATE SET views = views + excluded.views, secs = MIN(secs + excluded.secs, 14400), pwa = MAX(pwa, excluded.pwa), ts = excluded.ts')
            .bind(day, vid, cc, refOf(b.ref), b.d === 'd' ? 'd' : 'm', b.pwa ? 1 : 0, views, secs, now),
          env.DB.prepare('INSERT OR IGNORE INTO seen (vid, day) VALUES (?, ?)').bind(vid, day),
        ];
        const ev = Array.isArray(b.ev) ? b.ev.slice(0, 30) : [];
        for (const e of ev) {
          const k = String((e && e[0]) || ''), v = str(e && e[1], 60);
          if (!EVK.includes(k) || !v) continue;
          stmts.push(env.DB.prepare('INSERT INTO events (day, k, v, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, k, v) DO UPDATE SET n = n + 1').bind(day, k, v));
        }
        await env.DB.batch(stmts);
        return json(req, { ok: true });
      }
      if (req.method === 'POST' && path === '/report') {
        const b = await req.json().catch(() => ({}));
        const sid = String(b.sid || ''), kind = String(b.kind || '');
        if (!SID.test(sid) || !RKINDS.includes(kind)) return json(req, { error: 'bad input' }, 400);
        const now = Math.floor(Date.now() / 1000);
        const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE ts >= ?').bind(now - 86400).first();
        if (c && c.n >= 300) return json(req, { error: 'limit' }, 429);
        await env.DB.prepare('INSERT INTO reports (sid, kind, note, ts) VALUES (?, ?, ?, ?)').bind(sid, kind, str(b.note, 300), now).run();
        return json(req, { ok: true });
      }
      if (req.method === 'POST' && path.startsWith('/admin/')) {
        const b = await req.json().catch(() => ({}));
        const auth = await isAdmin(req, env, b.key);
        if (auth === 'limit') return json(req, { error: 'limit' }, 429);
        if (auth !== 'ok') return json(req, { error: 'auth' }, 401);
        const now = Math.floor(Date.now() / 1000);
        if (path === '/admin/login') return json(req, { ok: true });
        const log = (act, sid, txt) => env.DB.prepare('INSERT INTO log (ts, act, sid, txt) VALUES (?, ?, ?, ?)').bind(now, act, str(sid, 30), str(txt, 140));
        if (path === '/admin/save') {
          const items = Array.isArray(b.items) ? b.items.slice(0, 500) : [];
          const stmts = [];
          for (const x of items) {
            const id = str(x.id, 30), text = str(x.text, 4000);
            if (!SID.test(id) || !text) return json(req, { error: 'bad item' }, 400);
            const d = { id, text, kind: KINDS.includes(x.kind) ? x.kind : 'hikma', topic: str(x.topic, 100), note: str(x.note, 1500), created: +x.created || now * 1000 };
            stmts.push(env.DB.prepare('INSERT OR REPLACE INTO edits (id, op, data, ts) VALUES (?, ?, ?, ?)').bind(id, 'set', JSON.stringify(d), now));
          }
          if (stmts.length) {
            if (items.length <= 5) for (const x of items) stmts.push(log(b.isNew ? 'add' : 'set', x.id, x.text));
            else stmts.push(log('batch', '', String(items.length)));
            await env.DB.batch(stmts);
          }
          return json(req, { ok: true, saved: stmts.length });
        }
        if (path === '/admin/delete') {
          const id = str(b.id, 30);
          if (!SID.test(id)) return json(req, { error: 'bad id' }, 400);
          const it = b.item && typeof b.item === 'object' ? b.item : null;
          const d = it && str(it.text, 4000) ? JSON.stringify({ id, text: str(it.text, 4000), kind: KINDS.includes(it.kind) ? it.kind : 'hikma', topic: str(it.topic, 100), note: str(it.note, 1500), created: +it.created || now * 1000 }) : null;
          await env.DB.batch([
            env.DB.prepare('INSERT OR REPLACE INTO edits (id, op, data, ts) VALUES (?, ?, ?, ?)').bind(id, 'del', d, now),
            log('del', id, it ? it.text : ''),
          ]);
          return json(req, { ok: true });
        }
        if (path === '/admin/trash') {
          const r = await env.DB.prepare("SELECT id, data, ts FROM edits WHERE op = 'del' ORDER BY ts DESC LIMIT 300").all();
          return json(req, { trash: r.results.map(row => ({ id: row.id, ts: row.ts, data: row.data ? JSON.parse(row.data) : null })) });
        }
        if (path === '/admin/restore') {
          const id = str(b.id, 30);
          if (!SID.test(id)) return json(req, { error: 'bad id' }, 400);
          const row = await env.DB.prepare("SELECT data FROM edits WHERE id = ? AND op = 'del'").bind(id).first();
          if (!row) return json(req, { error: 'not found' }, 404);
          const st = row.data ? env.DB.prepare("UPDATE edits SET op = 'set', ts = ? WHERE id = ?").bind(now, id) : env.DB.prepare('DELETE FROM edits WHERE id = ?').bind(id);
          await env.DB.batch([st, log('restore', id, row.data ? JSON.parse(row.data).text : '')]);
          return json(req, { ok: true, data: row.data ? JSON.parse(row.data) : null });
        }
        if (path === '/admin/log') {
          const r = await env.DB.prepare('SELECT id, ts, act, sid, txt FROM log ORDER BY id DESC LIMIT 120').all();
          return json(req, { log: r.results });
        }
        if (path === '/admin/export') {
          const e = await env.DB.prepare('SELECT id, op, data, ts FROM edits').all();
          const s2 = await env.DB.prepare('SELECT k, v FROM settings').all();
          const rv = await env.DB.prepare('SELECT i, v FROM revs').all();
          return json(req, { edits: e.results, settings: s2.results, revs: rv.results, at: now });
        }
        if (path === '/admin/stats') {
          const nowMs = Date.now(), d0 = dayOf(nowMs), d7 = dayOf(nowMs - 6 * 864e5), d30 = dayOf(nowMs - 29 * 864e5), d14 = dayOf(nowMs - 13 * 864e5);
          const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
          const tot = 'SELECT COUNT(*) AS v, COALESCE(SUM(views),0) AS p, COALESCE(SUM(secs),0) AS s FROM hits WHERE day >= ?';
          const r = await env.DB.batch([
            q(tot, d0), q(tot, d7), q(tot, d30),
            q(tot + ' AND day < ?', d14, d7),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'say' GROUP BY v ORDER BY n DESC LIMIT 1", d7),
            q('SELECT day, COUNT(*) AS v, COALESCE(SUM(views),0) AS p FROM hits WHERE day >= ? GROUP BY day ORDER BY day', d14),
            q('SELECT cc AS k, COUNT(*) AS n FROM hits WHERE day >= ? GROUP BY cc ORDER BY n DESC LIMIT 8', d30),
            q('SELECT ref AS k, COUNT(*) AS n FROM hits WHERE day >= ? GROUP BY ref ORDER BY n DESC LIMIT 8', d30),
            q('SELECT dev AS k, COUNT(*) AS n FROM hits WHERE day >= ? GROUP BY dev', d30),
            q('SELECT COUNT(DISTINCT vid) AS n FROM hits WHERE day >= ? AND pwa = 1', d30),
            q('SELECT COUNT(DISTINCT h.vid) AS u, COUNT(DISTINCT CASE WHEN s.day < ? THEN h.vid END) AS back FROM hits h LEFT JOIN seen s ON s.vid = h.vid WHERE h.day >= ?', d30, d30),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'say' GROUP BY v ORDER BY n DESC LIMIT 8", d30),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'topic' GROUP BY v ORDER BY n DESC LIMIT 6", d30),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'share' GROUP BY v ORDER BY n DESC", d30),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'q' GROUP BY v ORDER BY n DESC LIMIT 8", d30),
            q("SELECT v AS k, SUM(n) AS n FROM events WHERE day >= ? AND k = 'q0' GROUP BY v ORDER BY n DESC LIMIT 8", d30),
            q("SELECT COUNT(*) AS n FROM reports WHERE st = 'new'"),
            q('SELECT MIN(day) AS d FROM hits'),
          ]);
          const R = (i) => r[i].results, F = (i) => r[i].results[0] || {};
          return json(req, { today: F(0), week: F(1), month: F(2), prev: F(3), say7: F(4), days: R(5), cc: R(6), ref: R(7), dev: R(8), pwa: F(9).n || 0, users: F(10).u || 0, back: F(10).back || 0, say: R(11), topic: R(12), share: R(13), q: R(14), q0: R(15), reports: F(16).n || 0, since: F(17).d || null });
        }
        if (path === '/admin/reports') {
          const r = await env.DB.prepare("SELECT id, sid, kind, note, ts, st FROM reports WHERE st = 'new' ORDER BY ts DESC LIMIT 200").all();
          const d = await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE st != 'new'").first();
          return json(req, { reports: r.results, done: d ? d.n : 0 });
        }
        if (path === '/admin/report-done') {
          const sid = str(b.sid, 30);
          if (sid) await env.DB.prepare("UPDATE reports SET st = 'done' WHERE sid = ? AND st = 'new'").bind(sid).run();
          else await env.DB.prepare("UPDATE reports SET st = 'done' WHERE id = ?").bind(parseInt(b.id, 10) || 0).run();
          return json(req, { ok: true });
        }
        if (path === '/admin/revs') {
          const r = await env.DB.prepare('SELECT i, v FROM revs').all();
          const revs = {};
          for (const row of r.results) revs[row.i] = row.v;
          return json(req, { revs });
        }
        if (path === '/admin/rev') {
          const i = parseInt(b.i, 10), v = str(b.v, 1);
          if (!(i >= 0 && i < 100000)) return json(req, { error: 'bad input' }, 400);
          if (v) await env.DB.prepare('INSERT OR REPLACE INTO revs (i, v, ts) VALUES (?, ?, ?)').bind(i, v, now).run();
          else await env.DB.prepare('DELETE FROM revs WHERE i = ?').bind(i).run();
          return json(req, { ok: true });
        }
        if (path === '/admin/settings') {
          const st = b.settings || {};
          for (const k of ['site', 'father', 'tagline', 'votd']) {
            if (st[k] !== undefined) await env.DB.prepare('INSERT OR REPLACE INTO settings (k, v) VALUES (?, ?)').bind(k, str(st[k], k === 'votd' ? 6000 : 200)).run();
          }
          await log('settings', '', Object.keys(st).join(' ')).run();
          return json(req, { ok: true });
        }
      }
      return json(req, { ok: true, name: 'shatharat-likes' });
    } catch (e) {
      return json(req, { error: 'server' }, 500);
    }
  },
};
