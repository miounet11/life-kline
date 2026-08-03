import crypto from 'node:crypto';

export const ALIPAY_GATEWAY = 'https://openapi.alipay.com/gateway.do';
export const ALIPAY_SANDBOX_GATEWAY = 'https://openapi-sandbox.dl.alipaydev.com/gateway.do';

const toPem = (key, label) => {
  const value = String(key || '').trim();
  if (!value) throw new Error(`Alipay ${label} is not configured`);
  if (value.includes('-----BEGIN')) return value;
  const body = value.replace(/\s+/g, '').match(/.{1,64}/g)?.join('\n') || '';
  return `-----BEGIN ${label}-----\n${body}\n-----END ${label}-----`;
};

export const buildSignContent = (params) => Object.keys(params)
  .filter((key) => key !== 'sign' && key !== 'sign_type')
  .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== '')
  .sort()
  .map((key) => `${key}=${params[key]}`)
  .join('&');

export const signParams = (params, privateKey) => {
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(buildSignContent(params), 'utf8');
  return signer.sign(toPem(privateKey, 'PRIVATE KEY'), 'base64');
};

export const verifyParams = (params, publicKey) => {
  if (!params.sign || (params.sign_type && params.sign_type !== 'RSA2')) return false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(buildSignContent(params), 'utf8');
    return verifier.verify(toPem(publicKey, 'PUBLIC KEY'), params.sign, 'base64');
  } catch {
    return false;
  }
};

export const amountToCents = (amount) => Math.round(Number(amount) * 100);

export const formatAmount = (cents) => {
  if (!Number.isInteger(cents) || cents <= 0) throw new Error('Order amount must be positive integer cents');
  return (cents / 100).toFixed(2);
};

export const alipayTimestamp = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(date);
  const value = (type) => parts.find((part) => part.type === type)?.value || '00';
  return `${value('year')}-${value('month')}-${value('day')} ${value('hour')}:${value('minute')}:${value('second')}`;
};

export const buildPaymentUrl = ({ config, method, outTradeNo, amountCents, subject, timeExpire, now = new Date() }) => {
  const payMethod = method === 'alipay.trade.wap.pay' ? method : 'alipay.trade.page.pay';
  const bizContent = {
    out_trade_no: outTradeNo,
    total_amount: formatAmount(amountCents),
    subject,
    product_code: payMethod === 'alipay.trade.wap.pay' ? 'QUICK_WAP_WAY' : 'FAST_INSTANT_TRADE_PAY',
  };
  if (timeExpire) bizContent.time_expire = timeExpire;

  const params = {
    app_id: config.appId,
    method: payMethod,
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: alipayTimestamp(now),
    version: '1.0',
    notify_url: config.notifyUrl,
    return_url: config.returnUrl,
    biz_content: JSON.stringify(bizContent),
  };
  params.sign = signParams(params, config.privateKey);
  return `${config.gateway}?${Object.entries(params).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`;
};

export const validateNotify = ({ notify, order, config }) => {
  if (!verifyParams(notify, config.alipayPublicKey)) return { ok: false, reason: 'BAD_SIGNATURE' };
  if (notify.app_id !== config.appId) return { ok: false, reason: 'APP_ID_MISMATCH' };
  if (config.sellerId && notify.seller_id && notify.seller_id !== config.sellerId) return { ok: false, reason: 'SELLER_MISMATCH' };
  if (!order) return { ok: false, reason: 'ORDER_NOT_FOUND' };
  if (amountToCents(notify.total_amount) !== order.amount_cents) return { ok: false, reason: 'AMOUNT_MISMATCH' };
  if (!['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(notify.trade_status)) return { ok: false, reason: 'NOT_PAID' };
  return { ok: true };
};

export const loadAlipayConfig = (env = process.env) => ({
  appId: env.ALIPAY_APP_ID || '',
  privateKey: env.ALIPAY_PRIVATE_KEY || '',
  alipayPublicKey: env.ALIPAY_PUBLIC_KEY || '',
  sellerId: env.ALIPAY_SELLER_ID || '',
  gateway: env.ALIPAY_GATEWAY || (env.ALIPAY_SANDBOX === 'true' ? ALIPAY_SANDBOX_GATEWAY : ALIPAY_GATEWAY),
  notifyUrl: env.ALIPAY_NOTIFY_URL || '',
  returnUrl: env.ALIPAY_RETURN_URL || '',
});

export const isAlipayConfigured = (config) => Boolean(
  config.appId && config.privateKey && config.alipayPublicKey && config.notifyUrl
);
