import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import worker from '../worker/comments.js';

const migrations = new URL('../migrations/', import.meta.url);

function gardenDatabase(t) {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  const files = readdirSync(migrations).filter(file => file.endsWith('.sql')).sort();
  for (const file of files) database.exec(readFileSync(new URL(file, migrations), 'utf8'));

  const binding = {
    prepare(statement) {
      function bind(...args) {
        return {
          bind,
          all() {
            const query = database.prepare(statement);
            if (query.columns().length) return { results: query.all(...args) };
            return { results: [], meta: query.run(...args) };
          },
        };
      }
      return bind();
    },
    async batch(entries) {
      database.exec('BEGIN');
      try {
        const results = entries.map(entry => entry.all());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };

  async function request(operation) {
    const options = operation && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operation),
    };
    const response = await worker.fetch(new Request('https://example.test/api/garden?with=barrage', options), { DB: binding });
    return { status: response.status, data: await response.json() };
  }
  return { database, request };
}

test('a full branch archives once and never exposes or transfers ownership', async t => {
  const { database, request } = gardenDatabase(t);
  const oldIds = Array.from({ length: 6 }, () => randomUUID());
  const seed = database.prepare('INSERT INTO garden_chimes (id, slot, text) VALUES (?, ?, ?)');
  oldIds.forEach((id, slot) => seed.run(id, slot, '旧寄语'));

  const id = randomUUID();
  const ownerKey = randomUUID();
  const hang = { action: 'hang', id, ownerKey, text: '新寄语', shape: 'moon' };
  const [first, retry] = await Promise.all([request(hang), request(hang)]);
  assert.equal(first.status, 200);
  assert.equal(retry.status, 200);
  assert.equal(retry.data.chimes.length, 6);
  assert.deepEqual(retry.data.archive.map(chime => chime.id), [oldIds[0]]);
  assert.equal(retry.data.chimes.find(chime => chime.id === id).protected, true);
  assert.equal(JSON.stringify(retry.data).includes(ownerKey), false);

  const edit = { action: 'edit', id, text: '今夜有风', shape: 'ginkgo' };
  const replay = await request({ ...hang, ownerKey: randomUUID() });
  assert.equal(replay.data.archive.length, 1);
  assert.equal((await request(edit)).status, 403);
  assert.equal((await request({ ...edit, ownerKey: randomUUID() })).status, 403);
  assert.equal((await request({ action: 'remove', id })).status, 403);
  const saved = await request({ ...edit, ownerKey });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.chimes.find(chime => chime.id === id).shape, 'ginkgo');
  assert.equal((await request({ action: 'remove', id, ownerKey })).status, 200);
  assert.equal((await request()).data.chimes.length, 5);
});

test('the shared tree records a single watering and retains its last watering time', async t => {
  const { request } = gardenDatabase(t);
  const water = { action: 'water', id: randomUUID() };
  const first = await request(water);
  await request(water);
  const reopened = await request();
  assert.equal(first.status, 200);
  assert.equal(reopened.data.waters, 1);
  assert.ok(first.data.lastWateredAt > Date.now() - 10000);
  assert.equal(reopened.data.lastWateredAt, first.data.lastWateredAt);
  assert.deepEqual(reopened.data.messages, []);
});
