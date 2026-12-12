import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db, products, sendJson } from './products-api.mjs';

const derive = promisify(scrypt);
const users = db.collection('storefront_users');
const sessions = db.collection('storefront_sessions');
const orders = db.collection('storefront_orders');
const sessionAge = 7 * 86400;
const sessionCookie = 'urban_sole_session';
const digest = (token) => createHash('sha256').update(token).digest('hex');
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const publicUser = (user) => ({ name: user.name, email: user._id });
const authAttempts = new Map();

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'Yêu cầu phải dùng JSON.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 16384) throw new RequestError(413, 'Dữ liệu gửi lên quá lớn.');
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch { /* Return a validation error below. */ }
  throw new RequestError(400, 'Dữ liệu JSON không hợp lệ.');
}

function setCookie(res, token, maxAge) {
  const secure = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${sessionCookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`);
}

function tokenId(req) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)urban_sole_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  return token ? digest(token) : null;
}

async function currentUser(req) {
  const id = tokenId(req);
  if (!id) return null;
  const session = await sessions.findOne({ _id: id, expiresAt: { $gt: new Date() } });
  return session ? users.findOne({ _id: session.userId }) : null;
}

async function signIn(req, res, body, register) {
  const now = Date.now();
  for (const [ip, attempt] of authAttempts) {
    if (attempt.until <= now) authAttempts.delete(ip);
  }
  const ip = req.socket.remoteAddress;
  const attempt = authAttempts.get(ip) ?? { count: 0, until: now + 60000 };
  if (attempt.count >= 15) throw new RequestError(429, 'Thử lại sau một phút.');
  attempt.count += 1;
  authAttempts.set(ip, attempt);
  const email = clean(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || password.length < 8 || password.length > 128) {
    throw new RequestError(400, 'Nhập email hợp lệ và mật khẩu từ 8 đến 128 ký tự.');
  }

  let user;
  if (register) {
    const name = clean(body.name);
    if (name.length < 2 || name.length > 80) throw new RequestError(400, 'Nhập tên từ 2 đến 80 ký tự.');
    const salt = randomBytes(16).toString('hex');
    const passwordHash = (await derive(password, salt, 64)).toString('hex');
    user = { _id: email, name, salt, passwordHash, createdAt: new Date() };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error.code === 11000) throw new RequestError(409, 'Email đã có tài khoản.');
      throw error;
    }
  } else {
    user = await users.findOne({ _id: email });
    const candidate = await derive(password, user?.salt ?? 'urban-sole-missing-account', 64);
    const hash = Buffer.from(user?.passwordHash ?? '', 'hex');
    if (hash.length !== candidate.length || !timingSafeEqual(hash, candidate)) {
      throw new RequestError(401, 'Email hoặc mật khẩu không đúng.');
    }
  }
  const oldToken = tokenId(req);
  if (oldToken) await sessions.deleteOne({ _id: oldToken });
  const token = randomBytes(32).toString('hex');
  await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  await sessions.insertOne({ _id: digest(token), userId: email, expiresAt: new Date(now + sessionAge * 1000) });
  setCookie(res, token, sessionAge);
  sendJson(res, register ? 201 : 200, { user: publicUser(user) });
}

async function placeOrder(user, body) {
  const name = clean(body.name);
  const phone = clean(body.phone);
  const address = clean(body.address);
  const key = clean(body.requestId);
  if (name.length < 2 || name.length > 80 || !/^(?:\+84|0)\d{9}$/.test(phone)
      || address.length < 8 || address.length > 300) {
    throw new RequestError(400, 'Kiểm tra họ tên, số điện thoại và địa chỉ giao hàng.');
  }
  if (!/^[a-f0-9-]{36}$/.test(key) || !Array.isArray(body.items) || !body.items.length || body.items.length > 50) {
    throw new RequestError(400, 'Túi hàng không hợp lệ.');
  }
  const lines = new Map();
  for (const item of body.items) {
    const id = clean(item?.id);
    const size = clean(item?.size);
    const quantity = item?.quantity;
    if (!/^[a-z0-9.-]{1,80}$/.test(id) || !size || size.length > 20
        || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10) {
      throw new RequestError(400, 'Sản phẩm, kích cỡ hoặc số lượng không hợp lệ.');
    }
    const lineKey = JSON.stringify([id, size]);
    if (lines.has(lineKey)) throw new RequestError(400, 'Túi hàng có mục bị trùng.');
    lines.set(lineKey, { id, size, quantity });
  }
  const orderId = digest(JSON.stringify([user._id, key]));
  const fingerprint = digest(JSON.stringify([name, phone, address, [...lines.keys()].sort().map((id) => lines.get(id))]));
  const prior = await orders.findOne({ _id: orderId });
  if (prior) {
    if (prior.fingerprint !== fingerprint) throw new RequestError(409, 'Yêu cầu đặt hàng đã được sử dụng.');
    return prior;
  }
  const catalog = await products.find({ _id: { $in: [...new Set([...lines.values()].map((item) => item.id))] } }).toArray();
  const byId = new Map(catalog.map((product) => [product._id, product]));
  const items = [...lines.values()].map((item) => {
    const product = byId.get(item.id);
    if (!product || product.soldOut || !product.sizes?.includes(item.size)
        || !Number.isSafeInteger(product.price) || product.price <= 0 || product.price > 1000000000) {
      throw new RequestError(409, 'Một sản phẩm hoặc kích cỡ không còn đặt được. Hãy kiểm tra túi hàng.');
    }
    return { ...item, name: product.name, brand: product.brand, sizeUnit: product.sizeUnit, price: product.price };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  if (body.expectedTotal !== total) throw new RequestError(409, 'Giá đã thay đổi. Tải lại trang để kiểm tra tổng tiền.');
  const order = {
    _id: orderId, fingerprint, userId: user._id, recipient: { name, phone, address },
    items, total, currency: 'VND', paymentMethod: 'cod', paymentStatus: 'unpaid',
    status: 'pending', createdAt: new Date(),
  };
  try {
    await orders.insertOne(order);
    return order;
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await orders.findOne({ _id: orderId });
    if (!existing || existing.fingerprint !== fingerprint) throw new RequestError(409, 'Yêu cầu đặt hàng đã được sử dụng.');
    return existing;
  }
}

export function handlesCheckout(path) {
  return ['/api/auth', '/api/login', '/api/register', '/api/logout', '/api/paymentcod'].includes(path);
}

export async function checkoutApi(req, res, path) {
  const method = path === '/api/auth' ? 'GET' : 'POST';
  if (req.method !== method) {
    res.setHeader('Allow', method);
    return sendJson(res, 405, { message: 'Phương thức không được hỗ trợ.' });
  }
  try {
    if (method === 'POST' && (req.headers['sec-fetch-site'] === 'cross-site'
      || (req.headers.origin && !['http://127.0.0.1:', 'http://localhost:'].some(
        (base) => req.headers.origin === base + req.socket.localPort,
      )))) throw new RequestError(403, 'Nguồn yêu cầu không hợp lệ.');
    if (path === '/api/auth') {
      const user = await currentUser(req);
      return sendJson(res, 200, { user: user ? publicUser(user) : null });
    }
    const body = await readJson(req);
    if (path === '/api/login' || path === '/api/register') {
      return await signIn(req, res, body, path === '/api/register');
    }
    if (path === '/api/logout') {
      const id = tokenId(req);
      if (id) await sessions.deleteOne({ _id: id });
      setCookie(res, '', 0);
      return sendJson(res, 200, { user: null });
    }
    const user = await currentUser(req);
    if (!user) throw new RequestError(401, 'Vui lòng đăng nhập để đặt hàng.');
    const order = await placeOrder(user, body);
    return sendJson(res, 201, {
      id: order._id, total: order.total, paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus, status: order.status,
    });
  } catch (error) {
    if (error instanceof RequestError) return sendJson(res, error.status, { message: error.message });
    return sendJson(res, 503, { message: 'Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại.' });
  }
}
