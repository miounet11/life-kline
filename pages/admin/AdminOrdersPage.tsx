import React, { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';

interface OrderStats {
  today: number;
  week: number;
  month: number;
  total: number;
}

interface Order {
  id: string;
  userEmail: string;
  type: string;
  pointsCost: number;
  model: string;
  durationMs: number;
  status: string;
  createdAt: string;
}

const AdminOrdersPage: React.FC = () => {
  const [stats, setStats] = useState<OrderStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const password = sessionStorage.getItem('admin_password');
        const res = await fetch('/api/admin/orders/stats', {
          headers: { 'X-Admin-Password': password || '' }
        });
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchStats();
  }, []);

  useEffect(() => {
    const fetchOrders = async () => {
      setLoading(true);
      try {
        const password = sessionStorage.getItem('admin_password');
        const res = await fetch(`/api/admin/orders?page=${page}&type=${activeTab}`, {
          headers: { 'X-Admin-Password': password || '' }
        });
        if (res.ok) {
          const data = await res.json();
          setOrders(data.orders || []);
          setTotalPages(data.totalPages || 1);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [page, activeTab]);

  return (
    <div>
      <div className="admin-grid-4">
        <div className="admin-stat-card">
          <div className="admin-stat-label">今日收入 (元)</div>
          <div className="admin-stat-value">{((stats?.today || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">本周收入 (元)</div>
          <div className="admin-stat-value">{((stats?.week || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">本月收入 (元)</div>
          <div className="admin-stat-value">{((stats?.month || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-label">总计收入 (元)</div>
          <div className="admin-stat-value">{((stats?.total || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-tabs">
          <button className={activeTab === 'all' ? 'active' : ''} onClick={() => { setActiveTab('all'); setPage(1); }}>全部</button>
          <button className={activeTab === 'analysis' ? 'active' : ''} onClick={() => { setActiveTab('analysis'); setPage(1); }}>分析</button>
          <button className={activeTab === 'fortune' ? 'active' : ''} onClick={() => { setActiveTab('fortune'); setPage(1); }}>运势</button>
          <button className={activeTab === 'kline' ? 'active' : ''} onClick={() => { setActiveTab('kline'); setPage(1); }}>K线</button>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>用户</th>
                <th>类型</th>
                <th>消耗积分</th>
                <th>模型</th>
                <th>耗时</th>
                <th>状态</th>
                <th>时间</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="admin-empty">加载中...</td></tr>
              ) : orders.length === 0 ? (
                <tr><td colSpan={7} className="admin-empty">暂无数据</td></tr>
              ) : (
                orders.map(order => (
                  <tr key={order.id}>
                    <td>{order.userEmail}</td>
                    <td>{order.type}</td>
                    <td><span className="admin-badge admin-badge-warning">{order.pointsCost}</span></td>
                    <td><span className="admin-badge admin-badge-neutral">{order.model}</span></td>
                    <td>{(order.durationMs / 1000).toFixed(1)}s</td>
                    <td>
                      <span className={`admin-badge ${order.status === 'success' ? 'admin-badge-success' : 'admin-badge-danger'}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>{new Date(order.createdAt).toLocaleString('zh-CN', { hour12: false })}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="admin-pagination">
          <button 
            className="admin-btn" 
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
          >
            <ChevronLeft size={16} /> 上一页
          </button>
          <span style={{ fontSize: '14px', color: '#687175' }}>
            {page} / {totalPages}
          </span>
          <button 
            className="admin-btn" 
            disabled={page >= totalPages}
            onClick={() => setPage(p => p + 1)}
          >
            下一页 <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminOrdersPage;
