import crypto from 'node:crypto';
import { getDb } from './database.js';
import { getPointPackages } from './pricingManager.js';

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
});

const membershipProducts = () => [
  {
    id: 'monthly', kind: 'membership', name: '月度会员', credits: Number(process.env.MONTHLY_MEMBER_POINTS || 1000),
    membershipDays: 30, priceCents: Number(process.env.MONTHLY_MEMBER_PRICE_CENTS || 1990),
  },
  {
    id: 'yearly', kind: 'membership', name: '年度会员', credits: Number(process.env.YEARLY_MEMBER_POINTS || 15000),
    membershipDays: 365, priceCents: Number(process.env.YEARLY_MEMBER_PRICE_CENTS || 19900),
  },
];

export const listProducts = () => [
  ...getPointPackages().map((item) => ({
    id: item.id,
    kind: 'points',
    name: item.name,
    credits: Number(item.points) + Number(item.bonus || 0),
    membershipDays: 0,
    priceCents: Math.round(Number(item.price_cny) * 100),
  })),
  ...membershipProducts(),
].map((item) => ({ ...item, priceYuan: (item.priceCents / 100).toFixed(2) }));

export const getProduct = (id) => listProducts().find((product) => product.id === id) || null;

const ensureOpeningBalance = (db, user) => {
  const hasLedger = db.prepare('SELECT 1 FROM credit_ledger WHERE user_id = ? LIMIT 1').get(user.id);
  if (!hasLedger) {
    db.prepare(`
      INSERT INTO credit_ledger (user_id, delta, balance_after, reason, ref, created_at)
      VALUES (?, 0, ?, 'opening_balance', ?, ?)
    `).run(user.id, user.points, `opening:${user.id}`, new Date().toISOString());
  }
};

const applyCreditsCore = (db, { userId, delta, reason, ref = null, now = new Date() }) => {
  if (!Number.isInteger(delta) || delta === 0) throw new Error('delta must be a non-zero integer');
  const user = db.prepare('SELECT id, points FROM users WHERE id = ?').get(userId);
  if (!user) throw new Error('unknown user');
  ensureOpeningBalance(db, user);

  if (ref) {
    const existing = db.prepare('SELECT 1 FROM credit_ledger WHERE user_id = ? AND reason = ? AND ref = ?')
      .get(userId, reason, ref);
    if (existing) return { applied: false, duplicate: true, balance: user.points };
  }

  const balance = user.points + delta;
  if (balance < 0) return { applied: false, insufficient: true, balance: user.points };
  const stamp = now.toISOString();
  db.prepare('UPDATE users SET points = ?, updated_at = ? WHERE id = ?').run(balance, stamp, userId);
  db.prepare(`
    INSERT INTO credit_ledger (user_id, delta, balance_after, reason, ref, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, delta, balance, reason, ref, stamp);
  return { applied: true, balance };
};

export const applyCredits = (input) => getDb().transaction(() => applyCreditsCore(getDb(), input))();

export const listLedger = (userId, limit = 50) => getDb().prepare(
  'SELECT * FROM credit_ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?'
).all(userId, limit);

export const getMembership = (userId, now = new Date()) => {
  const membership = getDb().prepare(
    'SELECT * FROM memberships WHERE user_id = ? ORDER BY expires_at DESC LIMIT 1'
  ).get(userId);
  return membership ? { ...membership, active: membership.status === 'active' && new Date(membership.expires_at) > now } : null;
};

const extendMembershipCore = (db, { userId, planType, days, now = new Date(), reason = 'payment' }) => {
  const current = db.prepare(
    "SELECT * FROM memberships WHERE user_id = ? AND status = 'active' ORDER BY expires_at DESC LIMIT 1"
  ).get(userId);
  const base = current && new Date(current.expires_at) > now ? new Date(current.expires_at) : now;
  const expiresAt = new Date(base.getTime() + days * 86_400_000);
  const stamp = now.toISOString();

  if (current) {
    db.prepare('UPDATE memberships SET plan_type = ?, expires_at = ?, reason = ? WHERE id = ?')
      .run(planType, expiresAt.toISOString(), reason, current.id);
    return { id: current.id, expiresAt: expiresAt.toISOString() };
  }

  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO memberships
      (id, user_id, plan_type, price_paid, started_at, expires_at, status, granted_by, reason, created_at)
    VALUES (?, ?, ?, 0, ?, ?, 'active', 'payment', ?, ?)
  `).run(id, userId, planType, stamp, expiresAt.toISOString(), reason, stamp);
  return { id, expiresAt: expiresAt.toISOString() };
};

export const generateOutTradeNo = (now = new Date()) =>
  `LK${now.toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

export const createOrder = ({ userId, productId, now = new Date() }) => {
  const product = getProduct(productId);
  if (!product) throw new Error('unknown product');
  const id = generateOutTradeNo(now);
  const metadata = JSON.stringify({
    productId: product.id,
    productName: product.name,
    credits: product.credits,
    membershipDays: product.membershipDays,
  });
  getDb().prepare(`
    INSERT INTO payments
      (id, user_id, order_type, amount, currency, payment_method, status, metadata, created_at)
    VALUES (?, ?, ?, ?, 'CNY', 'alipay', 'pending', ?, ?)
  `).run(id, userId, product.kind === 'membership' ? 'membership' : 'points', product.priceCents / 100, metadata, now.toISOString());
  return getOrder(id);
};

const hydrateOrder = (row) => {
  if (!row) return null;
  let metadata = {};
  try { metadata = JSON.parse(row.metadata || '{}'); } catch { metadata = {}; }
  return { ...row, ...metadata, amount_cents: Math.round(Number(row.amount) * 100) };
};

export const getOrder = (id) => hydrateOrder(getDb().prepare('SELECT * FROM payments WHERE id = ?').get(id));
export const listOrdersByUser = (userId, limit = 20) => getDb().prepare(
  'SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC LIMIT ?'
).all(userId, limit).map(hydrateOrder);
export const closeOrder = (id) => getDb().prepare(
  "UPDATE payments SET status = 'failed' WHERE id = ? AND status = 'pending'"
).run(id).changes > 0;

export const fulfilOrder = ({ outTradeNo, tradeNo, now = new Date() }) => getDb().transaction(() => {
  const db = getDb();
  const claimed = db.prepare(`
    UPDATE payments SET status = 'paid', transaction_id = ?, paid_at = ?
    WHERE id = ? AND status = 'pending'
  `).run(tradeNo || null, now.toISOString(), outTradeNo);
  if (claimed.changes === 0) {
    const existing = getOrder(outTradeNo);
    return { fulfilled: false, alreadyPaid: existing?.status === ORDER_STATUS.PAID };
  }

  const order = getOrder(outTradeNo);
  if (order.credits > 0) {
    applyCreditsCore(db, {
      userId: order.user_id,
      delta: Number(order.credits),
      reason: order.order_type === 'membership' ? 'membership_grant' : 'purchase',
      ref: outTradeNo,
      now,
    });
  }
  if (order.membershipDays > 0) {
    extendMembershipCore(db, {
      userId: order.user_id,
      planType: order.productId,
      days: Number(order.membershipDays),
      now,
      reason: `order:${outTradeNo}`,
    });
  }
  return { fulfilled: true, order, creditsGranted: Number(order.credits || 0) };
})();
