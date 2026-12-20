import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalWorker } from './local.mjs';
import worker from './worker.js';

const URL = 'https://game.local/api/races';
const DEC_20 = Date.UTC(2026, 11, 20, 12);
const DAY = 86_400_000;
const request = (body, headers = {}) => new Request(URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
const first = crypto.randomUUID();
const second = crypto.randomUUID();
const third = crypto.randomUUID();
const quick = { seed: 'abc123', minutes: 3, solved: 2, guesses: 6, splits: [34000, 108700] };
const quick2 = { ...quick, seed: 'xy15sg' };
const match = (id, run) => ({ action: 'match', id, run });
const daily = (id, run = {}, day = 35) => ({ action: 'daily', day, id, run: { ...quick, seed: 'day' + day, ...run } });

function fixture(t, now = () => DEC_20) {
  const fetch = createLocalWorker({ now });
  t.after(() => fetch.close());
  return async (body, status = 200, headers) => {
    const res = await fetch(request(body, headers));
    assert.equal(res.status, status, JSON.stringify(body).slice(0, 120));
    assert.equal(res.headers.get('Cache-Control'), 'no-store');
    const data = await res.json();
    if (status !== 200) assert.equal(typeof data.error, 'string');
    return data;
  };
}

test('matching excludes this device, replaces its old replay and only returns race data', async t => {
  const post = fixture(t);
  assert.deepEqual(await post(match(first)), { opponent: null });
  assert.deepEqual(await post(match(first, quick)), { opponent: null });
  assert.deepEqual(await post(match(first)), { opponent: null });
  assert.deepEqual(await post(match(second)), { opponent: quick });
  assert.deepEqual(await post(match(first, quick2)), { opponent: null });
  assert.deepEqual(await post(match(second, quick)), { opponent: quick2 });
  assert.deepEqual(await post(match(first)), { opponent: quick });
});

test('same words are a fallback when another seed is unavailable', async t => {
  const post = fixture(t);
  await post(match(first, quick));
  await post(match(second, quick));
  assert.deepEqual(await post(match(first)), { opponent: quick });
  await post(match(third, quick2));
  assert.deepEqual(await post(match(first, quick)), { opponent: quick2 });
  assert.deepEqual(await post(match(first)), { opponent: quick2 });
});

test('daily rankings compare solves then guesses, share ranks and select the best other replay', async t => {
  const post = fixture(t);
  const slow = daily(first);
  const fast = daily(second, { guesses: 5 });
  const same = daily(third, { guesses: 5 });
  assert.deepEqual(await post(slow), { rank: 1, total: 1, opponent: null });
  assert.deepEqual(await post(fast), { rank: 1, total: 2, opponent: slow.run });
  assert.deepEqual(await post(same), { rank: 1, total: 3, opponent: fast.run });
  assert.deepEqual(await post(slow), { rank: 3, total: 3, opponent: fast.run });
  const better = daily(crypto.randomUUID(), { solved: 3, guesses: 15, splits: [22000, 130000, 180000] });
  assert.deepEqual(await post(better), { rank: 1, total: 4, opponent: fast.run });
  assert.deepEqual(await post(fast), { rank: 2, total: 4, opponent: better.run });
  assert.deepEqual(await post(match(first)), { opponent: null });
});

test('daily zero scores and parallel duplicate submissions count once', async t => {
  const post = fixture(t);
  const zero = daily(first, { solved: 0, guesses: 0, splits: [] });
  await Promise.all(Array.from({ length: 8 }, () => post(zero)));
  assert.deepEqual(await post(daily(second)), { rank: 1, total: 2, opponent: zero.run });
  assert.deepEqual(await post(zero), { rank: 2, total: 2, opponent: daily(second).run });
});

test('a changed daily finish gets a conflict without overwriting or borrowing the original rank', async t => {
  const post = fixture(t);
  await post(daily(first));
  for (const change of [{ solved: 1, splits: [34000] }, { guesses: 5 }, { splits: [34000, 108701] }]) {
    assert.deepEqual(await post(daily(first, change), 409), { error: 'Different race already posted' });
  }
  assert.deepEqual(await post(daily(second, { guesses: 5 })), { rank: 1, total: 2, opponent: daily(first).run });
  assert.deepEqual(await post(daily(first)), { rank: 2, total: 2, opponent: daily(second, { guesses: 5 }).run });
});

test('adjacent local day numbers are accepted but kept separate', async t => {
  const post = fixture(t);
  for (const day of [34, 35, 36]) {
    assert.deepEqual(await post(daily(first, {}, day)), { rank: 1, total: 1, opponent: null });
  }
  for (const day of [33, 37, 35.5, '35']) await post(daily(second, {}, day), 400);
  await post(daily(second, { seed: 'day36' }), 400);
});

test('expired runs are ignored even with a backlog larger than one cleanup batch', async t => {
  let now = DEC_20;
  const post = fixture(t, () => now);
  for (let i = 0; i < 40; i++) await post(match(crypto.randomUUID(), quick));
  now += 7 * DAY - 1;
  assert.deepEqual(await post(match(second)), { opponent: quick });
  now++;
  assert.deepEqual(await post(match(second)), { opponent: null });
  assert.deepEqual(await post(match(second, quick2)), { opponent: null });
});

test('invalid scores, unfinished data, extra fields and malformed requests never enter the pool', async t => {
  const post = fixture(t);
  for (const bad of [
    {}, [], null, '{', '!', { action: 'peek', id: first }, { ...match(first), day: 35 },
    match('device-name', quick), match(first, null), { ...match(first, quick), name: 'Sam' },
    ...[
      { seed: 'day100' }, { seed: 'day35' }, { seed: 'ABC123' }, { seed: null }, { minutes: 5 },
      { solved: 0, guesses: 0, splits: [] }, { solved: 181 }, { solved: 1.5 }, { guesses: 1 },
      { guesses: 15 }, { guesses: 3.5 }, { splits: [100, 100] }, { splits: [100, 99] },
      { splits: [0, 5] }, { splits: [1.5, 2] }, { splits: [1, 180001] }, { splits: [] },
      { name: 'Sam' }, { words: ['wrong'] },
    ].map(fields => match(first, { ...quick, ...fields })),
  ]) await post(bad, 400);
  await post('x'.repeat(4097), 413);
  await post(match(first), 413, { 'Content-Length': '4097' });
  await post(match(first), 415, { 'Content-Type': 'text/plain' });
  await post(match(first), 403, { 'Sec-Fetch-Site': 'cross-site' });
  assert.deepEqual(await post(match(second)), { opponent: null });
});

test('worker forwards static assets, requires POST and reports an unavailable database safely', async () => {
  const asset = new Request('https://game.local/index.html');
  const env = { ASSETS: { fetch: req => new Response(req.url) } };
  assert.equal(await (await worker.fetch(asset, env)).text(), asset.url);
  const get = await worker.fetch(new Request(URL), env);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('Allow'), 'POST');
  const down = await worker.fetch(request(match(first)), env);
  assert.equal(down.status, 503);
  assert.deepEqual(await down.json(), { error: 'Race service unavailable' });
});
