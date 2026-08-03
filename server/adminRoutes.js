import { getDb } from './database.js';
import crypto from 'crypto';
import { healthCheck } from './apiGateway.js';
import { safeEqual } from './security.js';
import { applyCredits } from './billing.js';

export function registerAdminRoutes(app, adminPassword = process.env.ADMIN_PASSWORD || process.env.ADMIN_VOUCHER_PASSWORD || '') {
  // Middleware to check admin password
  const adminAuth = (req, res, next) => {
    const pwd = req.headers['x-admin-password'];
    if (!pwd || !safeEqual(pwd, adminPassword)) {
      return res.status(401).json({ error: 'Unauthorized: Invalid admin password' });
    }
    next();
  };

  // Dashboard
  app.get('/api/admin/dashboard', adminAuth, async (req, res) => {
    const db = getDb();
    try {
      const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
      const totalAnalyses = db.prepare('SELECT COUNT(*) as count FROM analyses').get().count;
      
      const todayStr = new Date().toISOString().split('T')[0];
      const todayUsers = db.prepare('SELECT COUNT(*) as count FROM users WHERE created_at LIKE ?').get(todayStr + '%').count;
      const todayAnalyses = db.prepare('SELECT COUNT(*) as count FROM analyses WHERE created_at LIKE ?').get(todayStr + '%').count;
      const todayRevenue = db.prepare('SELECT SUM(cost) as total FROM analyses WHERE created_at LIKE ?').get(todayStr + '%').total || 0;
      
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const activeUsers7d = db.prepare('SELECT COUNT(DISTINCT user_id) as count FROM system_logs WHERE created_at >= ? AND user_id IS NOT NULL').get(sevenDaysAgo).count;
      
      const recentSignups = db.prepare('SELECT id, email, created_at FROM users ORDER BY created_at DESC LIMIT 5').all();
      
      const health = typeof healthCheck === 'function' ? await healthCheck() : { status: 'unknown' };
      
      const apiHealth = health?.status === 'ok' || health?.status === 'healthy'
        ? 'healthy'
        : health?.status === 'down' ? 'down' : 'degraded';
      res.json({
        stats: {
          totalUsers,
          todayAnalyses,
          todayRevenue,
          active7Days: activeUsers7d,
        },
        recentSignups: recentSignups.map((user) => ({
          id: user.id,
          email: user.email,
          createdAt: user.created_at,
        })),
        apiHealth,
        total_users: totalUsers,
        total_analyses: totalAnalyses,
        today_users: todayUsers,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Users
  app.get('/api/admin/users', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    
    try {
      let query = `
        SELECT id, email, points, role, created_at, login_count, last_login_at,
        (SELECT COUNT(*) FROM analyses WHERE analyses.user_id = users.id) as analysis_count
        FROM users
      `;
      let countQuery = 'SELECT COUNT(*) as count FROM users';
      let params = [];
      
      if (search) {
        query += ' WHERE email LIKE ?';
        countQuery += ' WHERE email LIKE ?';
        params.push(`%${search}%`);
      }
      
      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      
      const items = db.prepare(query).all(...params, limit, offset);
      const total = db.prepare(countQuery).get(...params).count;
      
      const users = items.map((user) => ({
        id: user.id,
        email: user.email,
        points: user.points,
        role: user.role,
        createdAt: user.created_at,
        loginCount: user.login_count || 0,
        analysisCount: user.analysis_count || 0,
      }));
      res.json({ users, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/admin/users/:id/points', adminAuth, (req, res) => {
    const db = getDb();
    const { points, delta, reason } = req.body;
    try {
      const existing = db.prepare('SELECT points FROM users WHERE id = ?').get(req.params.id);
      if (!existing) return res.status(404).json({ error: 'User not found' });
      const parsedDelta = delta !== undefined ? Number(delta) : Number(points) - existing.points;
      const nextPoints = existing.points + parsedDelta;
      if (!Number.isInteger(nextPoints) || nextPoints < 0) {
        return res.status(400).json({ error: 'Invalid points balance' });
      }
      if (!Number.isInteger(parsedDelta) || parsedDelta === 0) {
        return res.status(400).json({ error: 'Points change must be a non-zero integer' });
      }
      const adjustment = applyCredits({
        userId: req.params.id,
        delta: parsedDelta,
        reason: `admin:${String(reason || 'manual').slice(0, 100)}`,
      });
      if (!adjustment.applied) return res.status(400).json({ error: 'Insufficient points' });
      db.prepare('INSERT INTO system_logs (level, message, details, user_id, created_at) VALUES (?, ?, ?, ?, ?)').run(
        'info', 'Admin updated user points', JSON.stringify({ before: existing.points, after: adjustment.balance, delta: parsedDelta, reason }), req.params.id, new Date().toISOString()
      );
      res.json({ success: true, points: adjustment.balance });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/admin/users/:id/role', adminAuth, (req, res) => {
    const db = getDb();
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    try {
      db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, new Date().toISOString(), req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Orders (Analyses)
  app.get('/api/admin/orders', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const type = req.query.type || 'all';
    
    try {
      let query = `
        SELECT a.id, a.cost, a.model_used as model_used, a.status, a.processing_time_ms, a.created_at, u.email
        FROM analyses a
        LEFT JOIN users u ON a.user_id = u.id
      `;
      let countQuery = 'SELECT COUNT(*) as count FROM analyses a';
      // The user wants type filter ('analysis', 'fortune', 'kline'), but analyses table doesn't have an explicit 'type' column.
      // We will skip type filtering for now or treat all as 'analysis'.
      
      query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
      
      const items = db.prepare(query).all(limit, offset);
      const total = db.prepare(countQuery).get().count;
      
      const orders = items.map((item) => ({
        id: item.id,
        userEmail: item.email || '游客',
        type: 'analysis',
        pointsCost: item.cost || 0,
        model: item.model_used || '-',
        durationMs: item.processing_time_ms || 0,
        status: item.status === 'completed' ? 'success' : item.status,
        createdAt: item.created_at,
      }));
      res.json({ orders, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/orders/stats', adminAuth, (req, res) => {
    const db = getDb();
    try {
      const today = new Date().toISOString().split('T')[0];
      const startOfWeek = new Date(Date.now() - new Date().getDay() * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const startOfMonth = new Date().toISOString().substring(0, 7) + '-01';
      
      const revenueToday = db.prepare('SELECT SUM(cost) as total FROM analyses WHERE created_at >= ?').get(today).total || 0;
      const revenueWeek = db.prepare('SELECT SUM(cost) as total FROM analyses WHERE created_at >= ?').get(startOfWeek).total || 0;
      const revenueMonth = db.prepare('SELECT SUM(cost) as total FROM analyses WHERE created_at >= ?').get(startOfMonth).total || 0;
      const revenueTotal = db.prepare('SELECT SUM(cost) as total FROM analyses').get().total || 0;
      
      const statusCounts = db.prepare('SELECT status, COUNT(*) as count FROM analyses GROUP BY status').all();
      
      res.json({
        today: revenueToday,
        week: revenueWeek,
        month: revenueMonth,
        this_week: revenueWeek,
        this_month: revenueMonth,
        total: revenueTotal,
        by_status: statusCounts
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Vouchers
  app.get('/api/admin/vouchers', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const status = req.query.status || 'all'; // 'unused' or 'used'
    
    try {
      let query = `
        SELECT v.id, v.points, v.created_at, v.used_at, u.email as used_by_email
        FROM vouchers v
        LEFT JOIN users u ON v.used_by = u.id
      `;
      let countQuery = 'SELECT COUNT(*) as count FROM vouchers v';
      let params = [];
      let countParams = [];
      
      if (status === 'unused') {
        query += ' WHERE v.used_at IS NULL';
        countQuery += ' WHERE v.used_at IS NULL';
      } else if (status === 'used') {
        query += ' WHERE v.used_at IS NOT NULL';
        countQuery += ' WHERE v.used_at IS NOT NULL';
      }
      
      query += ' ORDER BY v.created_at DESC LIMIT ? OFFSET ?';
      
      const items = db.prepare(query).all(...params, limit, offset);
      const total = db.prepare(countQuery).get(...countParams).count;
      
      const vouchers = items.map((voucher) => ({
        id: voucher.id,
        code: voucher.id,
        points: voucher.points,
        status: voucher.used_at ? 'used' : 'unused',
        used_by: voucher.used_by_email || null,
        used_at: voucher.used_at,
        created_at: voucher.created_at,
      }));
      res.json({ vouchers, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/admin/vouchers/:id', adminAuth, (req, res) => {
    const db = getDb();
    try {
      const voucher = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(req.params.id);
      if (!voucher) return res.status(404).json({ error: 'Voucher not found' });
      if (voucher.used_at) return res.status(400).json({ error: 'Cannot delete used voucher' });
      
      db.prepare('DELETE FROM vouchers WHERE id = ?').run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/vouchers/batch', adminAuth, (req, res) => {
    const db = getDb();
    const count = parseInt(req.body.count) || 1;
    const points = parseInt(req.body.points) || 100;
    
    try {
      const stmt = db.prepare('INSERT INTO vouchers (id, points, created_at) VALUES (?, ?, ?)');
      const now = new Date().toISOString();
      
      db.transaction(() => {
        for (let i = 0; i < count; i++) {
          const id = crypto.randomUUID().replace(/-/g, '').substring(0, 12).toUpperCase();
          stmt.run(id, points, now);
        }
      })();
      
      res.json({ success: true, count, points });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Membership
  app.get('/api/admin/membership', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    try {
      const items = db.prepare(`
        SELECT m.*, u.email
        FROM memberships m
        LEFT JOIN users u ON m.user_id = u.id
        ORDER BY m.created_at DESC
        LIMIT ? OFFSET ?
      `).all(limit, offset);
      
      const total = db.prepare('SELECT COUNT(*) as count FROM memberships').get().count;
      
      const now = new Date().toISOString();
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      const members = items.map((member) => ({
        ...member,
        start_time: member.started_at,
        end_time: member.expires_at,
      }));
      const stats = {
        active_members: db.prepare("SELECT COUNT(*) AS count FROM memberships WHERE status = 'active' AND expires_at > ?").get(now).count,
        new_this_month: db.prepare('SELECT COUNT(*) AS count FROM memberships WHERE created_at >= ?').get(monthStart.toISOString()).count,
        expiring_soon: db.prepare("SELECT COUNT(*) AS count FROM memberships WHERE status = 'active' AND expires_at > ? AND expires_at <= ?").get(now, soon).count,
      };
      res.json({ members, stats, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/admin/membership/grant', adminAuth, (req, res) => {
    const db = getDb();
    const { user_id, email, plan_type, reason } = req.body;
    
    if (!['monthly', 'yearly'].includes(plan_type)) {
      return res.status(400).json({ error: 'Invalid plan_type' });
    }
    
    try {
      const user = user_id
        ? db.prepare('SELECT id FROM users WHERE id = ?').get(user_id)
        : db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(String(email || '').trim());
      if (!user) return res.status(404).json({ error: 'User not found' });
      const now = new Date();
      const expiresAt = new Date(now);
      if (plan_type === 'monthly') expiresAt.setMonth(expiresAt.getMonth() + 1);
      else if (plan_type === 'yearly') expiresAt.setFullYear(expiresAt.getFullYear() + 1);
      
      db.prepare(`
        INSERT INTO memberships (id, user_id, plan_type, price_paid, started_at, expires_at, status, granted_by, reason, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(), user.id, plan_type, 0, now.toISOString(), expiresAt.toISOString(), 'active', 'admin', reason || null, now.toISOString()
      );
      
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Content
  app.get('/api/admin/content/articles', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    try {
      const items = db.prepare('SELECT id, slug, title, category, level, view_count, published, created_at FROM knowledge_articles ORDER BY created_at DESC LIMIT ? OFFSET ?').all(limit, offset);
      const total = db.prepare('SELECT COUNT(*) as count FROM knowledge_articles').get().count;
      res.json({ articles: items, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/admin/content/articles/:id/publish', adminAuth, (req, res) => {
    const db = getDb();
    try {
      const article = db.prepare('SELECT published FROM knowledge_articles WHERE id = ?').get(req.params.id);
      if (!article) return res.status(404).json({ error: 'Article not found' });
      
      const newStatus = article.published ? 0 : 1;
      db.prepare('UPDATE knowledge_articles SET published = ?, updated_at = ? WHERE id = ?').run(newStatus, new Date().toISOString(), req.params.id);
      res.json({ success: true, published: newStatus });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/content/cases', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    try {
      // Union both case types
      const query = `
        SELECT id, title, persona, curve_type, view_count, 'regular' as type, published, created_at FROM cases
        UNION ALL
        SELECT id, name as title, description as persona, category as curve_type, view_count, 'celebrity' as type, published, created_at FROM celebrity_cases
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `;
      const items = db.prepare(query).all(limit, offset);
      
      const totalReg = db.prepare('SELECT COUNT(*) as count FROM cases').get().count;
      const totalCel = db.prepare('SELECT COUNT(*) as count FROM celebrity_cases').get().count;
      
      const total = totalReg + totalCel;
      res.json({ cases: items, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/admin/content/cases/:id/publish', adminAuth, (req, res) => {
    const db = getDb();
    const published = req.body?.published ? 1 : 0;
    const regular = db.prepare('UPDATE cases SET published = ?, updated_at = ? WHERE id = ?')
      .run(published, new Date().toISOString(), req.params.id);
    if (regular.changes === 0) {
      const celebrity = db.prepare('UPDATE celebrity_cases SET published = ? WHERE id = ?')
        .run(published, req.params.id);
      if (celebrity.changes === 0) return res.status(404).json({ error: 'Case not found' });
    }
    return res.json({ success: true, published: Boolean(published) });
  });

  // Payments
  app.get('/api/admin/payments', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    
    try {
      const items = db.prepare(`
        SELECT p.*, u.email
        FROM payments p
        LEFT JOIN users u ON p.user_id = u.id
        ORDER BY p.created_at DESC
        LIMIT ? OFFSET ?
      `).all(limit, offset);
      
      const total = db.prepare('SELECT COUNT(*) as count FROM payments').get().count;
      
      const payments = items.map((payment) => ({
        id: payment.id,
        email: payment.email,
        type: payment.order_type,
        amount: payment.amount,
        method: payment.payment_method || '-',
        transaction_id: payment.transaction_id,
        status: payment.status,
        created_at: payment.created_at,
      }));
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const stats = {
        total_revenue: db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid'").get().total,
        monthly_revenue: db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'paid' AND paid_at >= ?").get(monthStart.toISOString()).total,
        pending_count: db.prepare("SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'").get().count,
        refunded_amount: db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE status = 'refunded'").get().total,
      };
      res.json({ payments, stats, items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.put('/api/admin/payments/:id/refund', adminAuth, (req, res) => {
    const db = getDb();
    try {
      db.prepare('UPDATE payments SET status = ? WHERE id = ?').run('refunded', req.params.id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // System
  app.get('/api/admin/system/stats', adminAuth, (req, res) => {
    const db = getDb();
    try {
      const tables = [
        'users', 'user_inputs', 'analyses', 'system_logs', 'knowledge_articles', 
        'cases', 'celebrity_cases', 'user_profiles', 'vouchers', 'memberships', 'payments'
      ];
      
      const counts = {};
      for (const table of tables) {
        try {
          counts[table] = db.prepare(`SELECT COUNT(*) as count FROM ${table}`).get().count;
        } catch(e) {
          counts[table] = 0; // table might not exist
        }
      }
      
      res.json({
        counts,
        sqlite_version: db.prepare('SELECT sqlite_version() as v').get().v
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/system/logs', adminAuth, (req, res) => {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const level = req.query.level || 'all';
    
    try {
      let query = 'SELECT * FROM system_logs';
      let countQuery = 'SELECT COUNT(*) as count FROM system_logs';
      let params = [];
      
      if (level !== 'all') {
        query += ' WHERE level = ?';
        countQuery += ' WHERE level = ?';
        params.push(level);
      }
      
      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      
      const items = db.prepare(query).all(...params, limit, offset);
      const total = db.prepare(countQuery).get(...(level !== 'all' ? [level] : [])).count;
      
      res.json({ items, total, page, limit });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/admin/system/api-health', adminAuth, async (req, res) => {
    try {
      const health = typeof healthCheck === 'function' ? await healthCheck() : { status: 'unknown' };
      res.json(health);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
}
