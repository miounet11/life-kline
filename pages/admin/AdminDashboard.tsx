import React, { useEffect, useState } from 'react';
import { Users, Receipt, Activity, Zap, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface DashboardData {
  stats: {
    totalUsers: number;
    todayAnalyses: number;
    todayRevenue: number;
    active7Days: number;
  };
  recentSignups: Array<{
    id: string;
    email: string;
    createdAt: string;
  }>;
  apiHealth: 'healthy' | 'degraded' | 'down';
}

const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const password = sessionStorage.getItem('admin_password');
        const res = await fetch('/api/admin/dashboard', {
          headers: { 'X-Admin-Password': password || '' }
        });
        if (!res.ok) throw new Error('Failed to fetch dashboard data');
        const json = await res.json();
        setData(json);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div className="admin-error">{error}</div>;
  if (!data) return null;

  return (
    <div>
      <div className="admin-grid-4">
        <div className="admin-stat-card">
          <div className="admin-stat-label">总用户</div>
          <div className="admin-stat-value">{data.stats.totalUsers.toLocaleString()}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">今日分析</div>
          <div className="admin-stat-value">{data.stats.todayAnalyses.toLocaleString()}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">今日收入 (元)</div>
          <div className="admin-stat-value">{(data.stats.todayRevenue / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">7天活跃</div>
          <div className="admin-stat-value">{data.stats.active7Days.toLocaleString()}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '24px' }}>
        <div className="admin-card">
          <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '16px' }}>最近注册</h3>
          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户 ID</th>
                  <th>邮箱</th>
                  <th>注册时间</th>
                </tr>
              </thead>
              <tbody>
                {data.recentSignups.map(user => (
                  <tr key={user.id}>
                    <td><span className="admin-badge admin-badge-neutral">{user.id.substring(0, 8)}</span></td>
                    <td>{user.email}</td>
                    <td>{new Date(user.createdAt).toLocaleString('zh-CN', { hour12: false })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="admin-card">
          <h3 style={{ marginTop: 0, marginBottom: '20px', fontSize: '16px' }}>快捷操作</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button className="admin-btn admin-btn-primary" style={{ justifyContent: 'center' }}>生成优惠券</button>
            <button className="admin-btn" style={{ justifyContent: 'center' }}>调整定价</button>
            <button className="admin-btn" style={{ justifyContent: 'center' }}>查看日志</button>
          </div>

          <div style={{ marginTop: '32px', paddingTop: '20px', borderTop: '1px solid var(--admin-line)' }}>
            <h4 style={{ marginTop: 0, marginBottom: '12px', fontSize: '14px', color: '#687175' }}>系统状态</h4>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
              {data.apiHealth === 'healthy' ? (
                <><CheckCircle2 size={18} color="var(--admin-teal)" /> API 正常运行</>
              ) : (
                <><ShieldAlert size={18} color="var(--admin-red)" /> API 异常 ({data.apiHealth})</>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
