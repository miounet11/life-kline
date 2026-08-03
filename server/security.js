import crypto from 'node:crypto';

const DEFAULT_SECRETS = new Set([
  'dev-secret-change-me',
  'change-this-password',
  'change-this-to-secure-password',
  '',
]);

export const isDefaultSecret = (value) => DEFAULT_SECRETS.has(String(value ?? ''));

export const assertSecretsConfigured = ({ jwtSecret, adminPassword, isProduction }) => {
  const weak = [];
  if (isDefaultSecret(jwtSecret)) weak.push('JWT_SECRET');
  if (isDefaultSecret(adminPassword)) weak.push('ADMIN_PASSWORD');
  if (weak.length === 0) return;

  const message = `[security] ${weak.join(', ')} still use placeholder values.`;
  if (isProduction) {
    throw new Error(`${message} Refusing to start in production.`);
  }
  console.warn(`${message} Configure them before deployment.`);
};

export const safeEqual = (leftValue, rightValue) => {
  const hash = (value) => crypto.createHash('sha256').update(String(value ?? ''), 'utf8').digest();
  return crypto.timingSafeEqual(hash(leftValue), hash(rightValue));
};

export const requireAdmin = (adminPassword) => (req, res, next) => {
  if (isDefaultSecret(adminPassword)) {
    return res.status(503).json({
      error: 'ADMIN_NOT_CONFIGURED',
      message: '后台密码尚未配置。',
    });
  }

  const supplied = req.get('x-admin-password') || req.body?.password || '';
  if (!supplied || !safeEqual(supplied, adminPassword)) {
    return res.status(403).json({ error: 'INVALID_PASSWORD', message: '后台密码错误。' });
  }
  return next();
};

export const createRateLimiter = ({ windowMs, max, key, message }) => {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const id = key ? key(req) : req.ip;
    const current = hits.get(id);

    if (!current || current.resetAt <= now) {
      hits.set(id, { count: 1, resetAt: now + windowMs });
      return next();
    }

    current.count += 1;
    if (current.count > max) {
      const retryAfter = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'RATE_LIMITED',
        message: message || '请求过于频繁，请稍后再试。',
        retryAfter,
      });
    }
    return next();
  };
};

export const __testing = { DEFAULT_SECRETS };
