// Standalone ES module for a web host with DB (D1) and ASSETS bindings.
const DAY = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 10, 16);
const LIMIT = 4096;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;

function reply(body, status = 200, headers = {}) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

// Check the stream as well as Content-Length. A race never needs a large request.
async function readBody(request) {
  if (Number(request.headers.get('Content-Length')) > LIMIT) return undefined;
  if (!request.body) return null;
  const reader = request.body.getReader();
  let size = 0;
  let text = '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMIT) {
        await reader.cancel();
        return undefined;
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

const only = (object, keys) =>
  object !== null && typeof object === 'object' && !Array.isArray(object) && Object.keys(object).every(key => keys.includes(key));

function validRun(run, day) {
  if (!only(run, ['seed', 'minutes', 'solved', 'guesses', 'splits'])) return false;
  const { seed, minutes, solved, guesses, splits } = run;
  if (typeof seed !== 'string' || minutes !== 3) return false;
  if (day === undefined ? !/^[a-z0-9]{6}$/.test(seed) || /^day\d+$/.test(seed) : seed !== 'day' + day) return false;
  if (!Number.isInteger(solved) || solved < (day === undefined ? 1 : 0) || solved > 180) return false;
  if (!Number.isInteger(guesses) || guesses < solved || guesses > solved * 7) return false;
  return Array.isArray(splits) && splits.length === solved &&
    splits.every((ms, i) => Number.isInteger(ms) && ms > (i ? splits[i - 1] : 0) && ms <= 180_000);
}

function validInput(body, now) {
  if (!only(body, ['action', 'id', 'run', 'day']) || typeof body.id !== 'string' || !UUID.test(body.id)) return false;
  if (body.action === 'match') return body.day === undefined && (body.run === undefined || validRun(body.run));
  const today = Math.floor((now - FIRST_DAY) / DAY) + 1;
  return body.action === 'daily' && Number.isInteger(body.day) && Math.abs(body.day - today) <= 1 && validRun(body.run, body.day);
}

// A new key for each daily board keeps the random installation ID out of storage.
async function playerKey(id, scope) {
  const bytes = new TextEncoder().encode(scope + '/' + id);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function race(row, seed = row?.seed) {
  if (!row) return null;
  return { seed, minutes: 3, solved: row.solved, guesses: row.guesses, splits: JSON.parse(row.splits) };
}

async function compete(db, { id, action, run, day }, now) {
  const player = await playerKey(id, day ?? 'match');
  const quickSince = now - 7 * DAY;
  const dailySince = now - 3 * DAY;
  // Purge in small batches on activity. Even after long downtime, stale runs
  // still waiting to be purged are never served by the SELECTs below.
  const sql = (query, ...values) => db.prepare(query).bind(...values);
  const batch = [
    sql('DELETE FROM quick_runs WHERE rowid IN (SELECT rowid FROM quick_runs WHERE posted <= ? LIMIT 32)', quickSince),
    sql('DELETE FROM daily_runs WHERE rowid IN (SELECT rowid FROM daily_runs WHERE posted <= ? LIMIT 32)', dailySince),
  ];

  if (action === 'match') {
    if (run) {
      batch.push(sql(
        `INSERT INTO quick_runs (player, seed, solved, guesses, splits, posted) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(player) DO UPDATE SET seed=excluded.seed, solved=excluded.solved,
           guesses=excluded.guesses, splits=excluded.splits, posted=excluded.posted`,
        player, run.seed, run.solved, run.guesses, JSON.stringify(run.splits), now,
      ));
    }
    // Prefer unfamiliar words. With a tiny pool, still allow a same-seed rematch.
    batch.push(sql(
      `SELECT seed, solved, guesses, splits FROM quick_runs WHERE player <> ? AND posted > ?
       ORDER BY (seed = (SELECT seed FROM quick_runs WHERE player = ? AND posted > ?)), random() LIMIT 1`,
      player, quickSince, player, quickSince,
    ));
    const results = await db.batch(batch);
    return { opponent: race(results[results.length - 1].results[0]) };
  }

  // First post sticks. After a save transfer, a different finish can reach the
  // same installation. Only return a rank if the replay also matches exactly.
  const splits = JSON.stringify(run.splits);
  batch.push(
    sql(
      `INSERT INTO daily_runs (day, player, solved, guesses, splits, posted) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(day, player) DO NOTHING`,
      day, player, run.solved, run.guesses, splits, now,
    ),
    sql(
      `SELECT COUNT(*) AS total, 1 + COUNT(CASE WHEN other.solved > me.solved OR
         (other.solved = me.solved AND other.guesses < me.guesses) THEN 1 END) AS rank
       FROM daily_runs me JOIN daily_runs other ON me.day = other.day
       WHERE me.day = ? AND me.player = ? AND me.solved = ? AND me.guesses = ? AND me.splits = ?
         AND other.posted > ?`,
      day, player, run.solved, run.guesses, splits, dailySince,
    ),
    sql(
      `SELECT solved, guesses, splits FROM daily_runs WHERE day = ? AND player <> ? AND posted > ?
       ORDER BY solved DESC, guesses, posted LIMIT 1`,
      day, player, dailySince,
    ),
  );
  const [, , , scores, leaders] = await db.batch(batch);
  // A matching score always includes the player in its own field.
  if (!scores.results[0].total) return null;
  return { ...scores.results[0], opponent: race(leaders.results[0], run.seed) };
}

export async function handle(request, env, now = Date.now()) {
  const { pathname } = new URL(request.url);
  if (pathname !== '/api/races') return env.ASSETS.fetch(request);
  if (request.method !== 'POST') return reply({ error: 'POST required' }, 405, { Allow: 'POST' });
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') return reply({ error: 'Same site required' }, 403);
  if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply({ error: 'JSON required' }, 415);
  }
  const body = await readBody(request);
  if (body === undefined) return reply({ error: 'Race too large' }, 413);
  if (!validInput(body, now)) return reply({ error: 'Invalid race' }, 400);
  try {
    const result = await compete(env.DB, body, now);
    return result === null ? reply({ error: 'Different race already posted' }, 409) : reply(result);
  } catch {
    return reply({ error: 'Race service unavailable' }, 503);
  }
}

export default { fetch: (request, env) => handle(request, env) };
