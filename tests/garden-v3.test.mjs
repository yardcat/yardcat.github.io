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

  async function request(operation, path = '/api/garden?with=barrage') {
    const options = operation && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operation),
    };
    const response = await worker.fetch(new Request(new URL(path, 'https://example.test'), options), { DB: binding });
    return { status: response.status, data: await response.json() };
  }
  return { database, request };
}

test('treasure imports once, refills on the server, and commits concurrent actions once', async t => {
  const { request } = gardenDatabase(t);
  const ownerKey = randomUUID();
  const call = operation => request({ ownerKey, ...operation }, '/api/garden/treasure');
  const legacy = { coins: 19, items: { glass: 1 }, digs: 0, digRefilledAt: Date.now() - 3600200 };
  const first = await call({ action: 'sync', legacy });
  assert.equal(first.status, 200);
  assert.equal(first.data.treasure.digs, 1);
  assert.equal(first.data.treasure.digRefilledAt, legacy.digRefilledAt + 3600000);
  const sell = { action: 'sell', item: 'glass', revision: 0 };
  const sales = await Promise.all([call(sell), call(sell)]);
  assert.deepEqual(sales.map(result => result.status).sort(), [200, 409]);
  const dug = await call({ action: 'dig', revision: 1 });
  assert.equal(dug.status, 200);
  const saved = dug.data.treasure;
  assert.deepEqual(saved.items, { [dug.data.found]: 1 });
  assert.equal(saved.coins, 31);
  assert.equal(saved.digs, 0);
  assert.equal((await call({ action: 'dig', revision: 2 })).status, 409);
  assert.deepEqual((await call({ action: 'sync', legacy })).data.treasure, saved);
  const other = await call({ action: 'sync', ownerKey: randomUUID() });
  assert.equal(other.data.treasure.digs, 6);
  assert.deepEqual(other.data.treasure.items, {});
  assert.equal(other.data.treasure.coins, 0);
});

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

test('watering is unavailable and the response omits saved watering data', async t => {
  const { database, request } = gardenDatabase(t);
  database.prepare('UPDATE garden SET waters = 2 WHERE id = 1').run();
  assert.equal((await request({ action: 'water', expectedWaters: 2 })).status, 400);
  assert.equal((await request({ action: 'water', id: randomUUID() })).status, 400);
  const reopened = await request();
  assert.equal(reopened.status, 200);
  assert.equal(database.prepare('SELECT waters FROM garden').get().waters, 2);
  assert.equal(Object.hasOwn(reopened.data, 'waters'), false);
  assert.equal(Object.hasOwn(reopened.data, 'lastWateredAt'), false);
  assert.equal(database.prepare("SELECT name FROM sqlite_schema WHERE name = 'garden_watering'").get(), undefined);
  assert.deepEqual(reopened.data.messages, []);
});

test('the totals-only migration preserves the shared count and removes watering history', t => {
  const database = new DatabaseSync(':memory:');
  t.after(() => database.close());
  const files = readdirSync(migrations).filter(file => file.endsWith('.sql')).sort();
  const index = files.indexOf('0006_water_totals_only.sql');
  for (const file of files.slice(0, index)) database.exec(readFileSync(new URL(file, migrations), 'utf8'));
  const previousWatering = database.prepare('INSERT INTO garden_watering (id) VALUES (?)');
  previousWatering.run(randomUUID());
  previousWatering.run(randomUUID());
  database.exec(readFileSync(new URL(files[index], migrations), 'utf8'));
  assert.equal(database.prepare('SELECT waters FROM garden').get().waters, 2);
  assert.equal(database.prepare('PRAGMA table_info(garden)').all().some(column => column.name === 'last_watered_at'), false);
  assert.equal(database.prepare("SELECT name FROM sqlite_schema WHERE name = 'garden_watering'").get(), undefined);
});
