import test from 'node:test';
import assert from 'node:assert/strict';
import { assertSecretsConfigured, createRateLimiter, requireAdmin, safeEqual } from '../server/security.js';

const response = () => ({
  statusCode: 200,
  headers: {},
  status(code) { this.statusCode = code; return this; },
  json(payload) { this.payload = payload; return this; },
  setHeader(key, value) { this.headers[key] = value; },
});

test('production refuses placeholder secrets', () => {
  assert.throws(() => assertSecretsConfigured({
    jwtSecret: 'dev-secret-change-me',
    adminPassword: 'change-this-password',
    isProduction: true,
  }), /JWT_SECRET, ADMIN_PASSWORD/);
});

test('admin password comparison and middleware work', () => {
  assert.equal(safeEqual('correct', 'correct'), true);
  assert.equal(safeEqual('correct', 'wrong'), false);

  const denied = response();
  let called = false;
  requireAdmin('correct')({ get: () => 'wrong', body: {} }, denied, () => { called = true; });
  assert.equal(called, false);
  assert.equal(denied.statusCode, 403);

  requireAdmin('correct')({ get: () => 'correct', body: {} }, response(), () => { called = true; });
  assert.equal(called, true);
});

test('rate limiter blocks requests beyond the configured maximum', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
  let calls = 0;
  limiter({ ip: 'client-a' }, response(), () => { calls += 1; });
  const blocked = response();
  limiter({ ip: 'client-a' }, blocked, () => { calls += 1; });
  assert.equal(calls, 1);
  assert.equal(blocked.statusCode, 429);
});
