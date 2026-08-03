import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  amountToCents,
  buildPaymentUrl,
  buildSignContent,
  signParams,
  validateNotify,
  verifyParams,
} from '../server/payment/alipay.js';

const merchant = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
const alipay = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const config = {
  appId: '2021000000000000',
  privateKey: merchant.privateKey,
  alipayPublicKey: alipay.publicKey,
  sellerId: '2088000000000000',
  gateway: 'https://openapi.alipay.com/gateway.do',
  notifyUrl: 'https://example.com/api/payment/alipay/notify',
  returnUrl: 'https://example.com/profile',
};

test('Alipay canonical content is stable', () => {
  assert.equal(buildSignContent({ b: '2', a: '1', sign: 'x', sign_type: 'RSA2' }), 'a=1&b=2');
  assert.equal(amountToCents('39.90'), 3990);
});

test('payment URL carries a verifiable merchant signature', () => {
  const url = new URL(buildPaymentUrl({
    config,
    outTradeNo: 'LK20260803TEST',
    amountCents: 3990,
    subject: '人生经验图套餐',
    now: new Date('2026-08-03T00:00:00Z'),
  }));
  const params = Object.fromEntries(url.searchParams.entries());
  assert.equal(verifyParams(params, merchant.publicKey), true);
});

test('notify validation rejects forged or mismatched payments', () => {
  const base = {
    app_id: config.appId,
    seller_id: config.sellerId,
    out_trade_no: 'LK20260803TEST',
    trade_no: 'TRADE-1',
    trade_status: 'TRADE_SUCCESS',
    total_amount: '39.90',
    sign_type: 'RSA2',
  };
  const notify = { ...base, sign: signParams(base, alipay.privateKey) };
  const order = { amount_cents: 3990 };
  assert.deepEqual(validateNotify({ notify, order, config }), { ok: true });
  assert.equal(validateNotify({ notify: { ...notify, total_amount: '0.01' }, order, config }).reason, 'BAD_SIGNATURE');

  const cheap = { ...base, total_amount: '0.01' };
  cheap.sign = signParams(cheap, alipay.privateKey);
  assert.equal(validateNotify({ notify: cheap, order, config }).reason, 'AMOUNT_MISMATCH');
});
