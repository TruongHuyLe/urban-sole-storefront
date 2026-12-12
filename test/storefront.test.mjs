import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { MongoClient } from 'mongodb';
import { products } from '../public/catalog.js';
import { productMedia } from '../public/product-media.js';
import { shoeEditorial } from '../public/shoe-details.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const loopback = '127.0.0.1';
const runFile = promisify(execFile);

async function freePort() {
  const listener = createServer();
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, loopback, resolve);
  });
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

function start(command, args, options = {}) {
  const child = spawn(command, args, { cwd: root, windowsHide: true, ...options });
  let logs = '';
  let startup = '';
  let failure;
  const exited = new Promise(resolve => child.once('close', resolve));
  child.once('error', error => { failure = error; });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', chunk => {
      startup = (startup + chunk).slice(0, 4000);
      logs = (logs + chunk).slice(-3000);
    });
  }
  return {
    async ready(probe) {
      const deadline = Date.now() + 12000;
      let probeError;
      while (Date.now() < deadline) {
        if (failure) throw failure;
        if (child.exitCode !== null) break;
        try {
          if (await probe()) return;
        } catch (error) {
          probeError = error;
        }
        await delay(150);
      }
      throw new Error(`${command} did not become ready.\n${probeError ?? ''}\n${startup}\n${logs}`);
    },
    async stop() {
      child.kill();
      await exited;
    },
  };
}

test('Urban Sole storefront and COD API', { timeout: 45000 }, async t => {
  const mongoPort = await freePort();
  const databaseDir = await mkdtemp(join(tmpdir(), 'urban-sole-test-'));
  const uri = `mongodb://${loopback}:${mongoPort}/urban_sole_test`;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 400 });
  let mongo;
  let app;
  t.after(async () => {
    try {
      await app?.stop();
      await client.close();
    } finally {
      await mongo?.stop();
      assert.equal(dirname(databaseDir), tmpdir());
      await rm(databaseDir, { recursive: true, force: true, maxRetries: 3 });
    }
  });

  mongo = start(process.env.MONGOD_BIN || 'mongod', ['--dbpath', databaseDir, '--bind_ip', loopback, '--port', String(mongoPort)]);
  await mongo.ready(async () => {
    const probeClient = new MongoClient(uri, { serverSelectionTimeoutMS: 400 });
    try {
      await probeClient.db().command({ ping: 1 });
      return true;
    } finally {
      await probeClient.close();
    }
  });
  await t.test('seeds a new database without overwriting existing product data', async () => {
    const collection = client.db().collection('storefront_products');
    const seed = (...args) => runFile(process.execPath, ['scripts/seed-catalog.mjs', ...args], {
      cwd: root, env: { ...process.env, CONNECT_DB: uri }, windowsHide: true, timeout: 8000,
    });
    const product = products.find(item => item.id === 'cw2288-111');
    await seed();
    assert.equal(await collection.countDocuments(), products.length);
    await collection.updateOne({ _id: product.id }, { $set: { price: product.price + 1 } });
    await seed();
    assert.equal(await collection.countDocuments(), products.length);
    assert.equal((await collection.findOne({ _id: product.id })).price, product.price + 1);
    await collection.updateOne({ _id: product.id }, { $set: { sizes: [], soldOut: true } });
    await seed('--sync-availability');
    const synced = await collection.findOne({ _id: product.id });
    assert.equal(synced.price, product.price + 1);
    assert.equal(synced.soldOut, false);
    assert.deepEqual(synced.sizes, product.sizes);
    assert.equal(await collection.countDocuments({ soldOut: false, 'sizes.0': { $exists: true } }), products.length);
    await collection.updateOne({ _id: product.id }, { $set: { price: product.price } });
  });
  const httpPort = await freePort();
  const origin = `http://${loopback}:${httpPort}`;
  app = start(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: String(httpPort), CONNECT_DB: uri, COOKIE_SECURE: '0' },
  });

  const request = (path, options = {}) => fetch(origin + path, { signal: AbortSignal.timeout(5000), ...options });
  const post = (path, body, cookie) => request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  await app.ready(async () => (await request('/')).ok);

  await t.test('serves the storefront and all seeded catalog images', async () => {
    const homepage = await request('/');
    assert.equal(homepage.status, 200);
    assert.match(await homepage.text(), /Urban Sole/i);
    const catalog = await request('/api/products');
    assert.equal(catalog.status, 200);
    const rows = await catalog.json();
    assert.equal(rows.length, products.length);
    assert.equal(rows.some(product => '_id' in product), false);
    for (const { image } of rows) {
      assert.match(image, /^\/images\//);
      assert.equal((await request(image, { method: 'HEAD' })).status, 200, image);
    }
  });

  await t.test('looks up a product and distinguishes invalid and missing IDs', async () => {
    const response = await request('/api/product?id=cw2288-111');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, 'cw2288-111');
    assert.equal((await request('/api/product')).status, 400);
    assert.equal((await request('/api/product?id=missing-product')).status, 404);
  });

  await t.test('includes a product description for every SKU and serves its gallery images', async () => {
    for (const { id } of products) {
      assert.ok(shoeEditorial[id]?.description || productMedia[id]?.description, id);
      assert.ok(productMedia[id]?.photos?.length > 1, id);
      for (const photo of productMedia[id].photos) {
        const response = await request(photo, { method: 'HEAD' });
        assert.equal(response.status, 200, photo);
        assert.match(response.headers.get('content-type'), /^image\//, photo);
      }
    }
    assert.equal(productMedia['hq2325-100'].photos.length, 8);
  });

  await t.test('paginates across the catalog in ID order without gaps', async () => {
    const ids = [];
    let cursor = null;
    for (let page = 0; page <= Math.ceil(products.length / 7); page++) {
      const query = new URLSearchParams({ limit: '7' });
      if (cursor) query.set('cursor', cursor);
      const response = await request('/api/v1/products?' + query);
      assert.equal(response.status, 200);
      const { items, nextCursor } = await response.json();
      assert.ok(items.length > 0 && items.length <= 7);
      assert.equal(items.some(item => '_id' in item), false);
      ids.push(...items.map(item => item.id));
      cursor = nextCursor;
      if (cursor === null) break;
    }
    assert.equal(cursor, null);
    assert.deepEqual(ids, products.map(item => item.id).sort());
  });

  await t.test('filters v1 results using available sizes and returns the public product', async () => {
    const collection = client.db().collection('storefront_products');
    const id = 'cw2288-111';
    const query = new URLSearchParams({
      q: 'air force', brand: 'Nike', category: 'sneakers', audience: 'nam',
      size: '40', minPrice: '2800000', maxPrice: '3000000',
    });
    const response = await request('/api/v1/products?' + query);
    assert.equal(response.status, 200);
    const { items } = await response.json();
    assert.deepEqual(items.map(item => item.id), [id]);
    assert.equal('priceUrl' in items[0], false);
    const literal = await request('/api/v1/products?' + new URLSearchParams({ q: '.*' }));
    assert.equal(literal.status, 200);
    assert.deepEqual(await literal.json(), { items: [], nextCursor: null });
    const detail = await request('/api/v1/products/' + id);
    assert.equal(detail.status, 200);
    assert.deepEqual(await detail.json(), items[0]);
    assert.equal((await request('/api/v1/products/missing-product')).status, 404);
    await collection.updateOne({ _id: id }, { $set: { soldOut: true } });
    try {
      const soldOut = await request('/api/v1/products?' + query);
      assert.equal(soldOut.status, 200);
      assert.deepEqual(await soldOut.json(), { items: [], nextCursor: null });
    } finally {
      await collection.updateOne({ _id: id }, { $unset: { soldOut: '' } });
    }
  });

  await t.test('rejects malformed v1 queries and cursors with a stable error shape', async () => {
    const firstPage = await request('/api/v1/products?limit=1');
    const { nextCursor } = await firstPage.json();
    assert.ok(nextCursor);
    for (const query of ['limit=0', 'limit=51', 'limit=2&limit=3', 'minPrice=20&maxPrice=19',
      'unknown=1', 'cursor=invalid', 'cursor=' + encodeURIComponent(nextCursor + '!')]) {
      const result = await request('/api/v1/products?' + query);
      assert.equal(result.status, 400, query);
      const { error } = await result.json();
      assert.equal(error.code, 'BAD_REQUEST');
      assert.equal(typeof error.message, 'string');
    }
  });

  await t.test('requires a session, checks prices, and records one COD order per request ID', async () => {
    const account = { name: 'Urban Sole Test', email: 'storefront-test@example.test', password: 'test-password-only' };
    const registration = await post('/api/register', account);
    assert.equal(registration.status, 201);
    const credentials = { email: account.email, password: account.password };
    assert.equal((await post('/api/login', { ...credentials, password: 'wrong-test-password' })).status, 401);
    const login = await post('/api/login', credentials, registration.headers.get('set-cookie').split(';')[0]);
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const auth = await request('/api/auth', { headers: { Cookie: cookie } });
    assert.equal(auth.status, 200);
    assert.deepEqual(await auth.json(), { user: { name: account.name, email: account.email } });

    const product = products.find(item => item.id === 'cw2288-111');
    const order = {
      name: account.name, phone: '0900000000', address: '123 Test Street',
      requestId: randomUUID(), items: [{ id: product.id, size: '40', quantity: 2 }],
      expectedTotal: product.price * 2,
    };
    assert.equal((await post('/api/paymentcod', order)).status, 401);
    assert.equal((await post('/api/paymentcod', { ...order, expectedTotal: 1 }, cookie)).status, 409);
    const [first, retry] = await Promise.all([
      post('/api/paymentcod', order, cookie),
      post('/api/paymentcod', order, cookie),
    ]);
    assert.equal(first.status, 201);
    assert.equal(retry.status, 201);
    const result = await first.json();
    assert.deepEqual(await retry.json(), result);
    assert.equal(result.total, order.expectedTotal);
    assert.equal(result.paymentMethod, 'cod');
    assert.equal(await client.db().collection('storefront_orders').countDocuments(), 1);
    assert.equal((await post('/api/logout', {}, cookie)).status, 200);
    const loggedOut = await request('/api/auth', { headers: { Cookie: cookie } });
    assert.deepEqual(await loggedOut.json(), { user: null });
  });
});
