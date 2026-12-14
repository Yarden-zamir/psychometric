// Run against a local Worker with the reviewed banks. Use a fresh room for each check.
import assert from 'node:assert/strict';
import { on, once } from 'node:events';
import { readFileSync } from 'node:fs';

const origin = new URL('http://127.0.0.1');
origin.port = process.argv[2] ?? '8795';
const { banks } = JSON.parse(readFileSync('site/banks/manifest.json'));
const signal = AbortSignal.timeout(15000);
const request = (path, options) => fetch(new URL(path, origin), { signal, ...options });
const sockets = [];

async function join(room, token) {
  const ws = new WebSocket(`ws://${origin.host}${room}/ws`);
  sockets.push(ws);
  const events = on(ws, 'message', { signal });
  await once(ws, 'open', { signal });
  const send = message => ws.send(JSON.stringify(message));
  send({ t: 'hello', token });
  async function next(matches) {
    while (true) {
      const [event] = (await events.next()).value;
      const state = JSON.parse(event.data);
      if (state.t === 'error') throw new Error(state.error);
      if (state.t === 'state' && matches(state)) return state;
    }
  }
  return { send, next };
}

try {
  assert.equal((await request('/')).status, 200);
  assert.equal((await request('/banks/manifest.json')).status, 404);
  const { code } = await (await request('/api/rooms', { method: 'POST' })).json();
  assert.ok(code);
  const room = `/api/rooms/${code}`;
  const host = await join(room, 'host000000000001');
  const { bank } = await host.next(s => s.you === 'a');
  assert.equal(bank.set, 'nite:all');
  assert.equal(bank.count, banks.reduce((count, b) => count + b.questions.length, 0));
  const guest = await join(room, 'guest00000000001');
  await guest.next(s => s.you === 'b');
  host.send({ t: 'settings', sections: ['quantitative'], target: 1 });
  host.send({ t: 'start' });
  await host.next(s => s.phase === 'countdown');
  const image = `${room}/image?round=1`;
  assert.equal((await request(image)).status, 404);
  const { round } = await host.next(s => s.phase === 'question');
  assert.equal(round.question.image, true);
  assert.equal(round.result, null);
  assert.ok(!('answer' in round.question));
  const [id, key] = round.question.id.split('/');
  const q = banks.find(b => b.id === id).questions.find(q => q.id === key);
  const file = `/banks/${id}/${q.file}`;
  assert.equal((await request(file)).status, 404);
  const response = await request(image);
  assert.equal(response.status, 200);
  assert.ok(Buffer.from(await response.arrayBuffer()).equals(readFileSync('site' + file)));
  host.send({ t: 'answer', choice: q.answer });
  const first = await guest.next(s => s.round?.first === 'a');
  assert.equal(first.round.choices, null);
  assert.equal(first.round.result, null);
  guest.send({ t: 'answer', choice: (q.answer + 1) % 4 });
  const reveal = await host.next(s => s.phase === 'reveal');
  assert.equal(reveal.round.result.correct, q.answer);
  assert.deepEqual(reveal.scores, { a: 1, b: 0 });
  assert.equal(reveal.winner, 'a');
  console.log('Passed the local duel, asset privacy, round image and score checks.');
} finally {
  for (const ws of sockets) ws.close();
}
