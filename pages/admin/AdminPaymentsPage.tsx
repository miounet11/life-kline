import React, { useState, useEffect } from 'react';
import { CreditCard, RotateCcw } from 'lucide-react';

interface Payment {
  id: string;
  email: string;
  type: string;
  amount: number;
  method: string;
  transaction_id: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  created_at: string;
}

interface PaymentStats {
  total_revenue: number;
  monthly_revenue: number;
  pending_count: number;
  refunded_amount: number;
}

export const AdminPaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchPayments(page);
  }, [page]);

  const fetchPayments = async (p: number) => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch(`/api/admin/payments?page=${p}`, {
        headers: { 'X-Admin-Password': password }
      });
      if (!res.ok) throw new Error('Failed to fetch payments');
      const data = await res.json();
      setPayments(data.payments || []);
      setStats(data.stats || null);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRefund = async (id: string) => {
    if (!window.confirm('请先在线下或支付宝后台完成退款。这里只把记录标记为“已退款”，确认继续吗？')) return;
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch(`/api/admin/payments/${id}/refund`, {
        method: 'PUT',
        headers: { 'X-Admin-Password': password }
      });
      if (res.ok) {
        fetchPayments(page);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid': return <span className="admin-badge bg-[var(--experience-teal)] text-white px-2 py-1 rounded text-xs font-medium">Paid</span>;
      case 'pending': return <span className="admin-badge bg-[var(--experience-gold)] text-white px-2 py-1 rounded text-xs font-medium">Pending</span>;
      case 'failed': return <span className="admin-badge bg-[var(--experience-red)] text-white px-2 py-1 rounded text-xs font-medium">Failed</span>;
      case 'refunded': return <span className="admin-badge bg-gray-400 text-white px-2 py-1 rounded text-xs font-medium">Refunded</span>;
      default: return <span className="admin-badge bg-gray-200 text-gray-700 px-2 py-1 rounded text-xs font-medium">{status}</span>;
    }
  };

  return (
    <div className="admin-page">
      <div className="flex items-center gap-2 mb-6">
        <CreditCard className="w-6 h-6" style={{ color: 'var(--experience-ink)' }} />
        <h1 className="text-2xl font-bold" style={{ color: 'var(--experience-ink)' }}>支付管理</h1>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="admin-card p-5 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">总收入</h3>
            <p className="text-2xl font-bold mt-2">¥{stats.total_revenue.toLocaleString()}</p>
          </div>
          <div className="admin-card p-5 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">本月收入</h3>
            <p className="text-2xl font-bold mt-2 text-[var(--experience-teal)]">¥{stats.monthly_revenue.toLocaleString()}</p>
          </div>
          <div className="admin-card p-5 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">待处理</h3>
            <p className="text-2xl font-bold mt-2 text-[var(--experience-gold)]">{stats.pending_count}</p>
          </div>
          <div className="admin-card p-5 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">已退款金额</h3>
            <p className="text-2xl font-bold mt-2 text-gray-600">¥{stats.refunded_amount.toLocaleString()}</p>
          </div>
        </div>
      )}

      <div className="admin-card overflow-x-auto bg-white rounded shadow-sm border">
        <table className="admin-table w-full text-left border-collapse">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="p-3">用户</th>
              <th className="p-3">类型</th>
              <th className="p-3">金额</th>
              <th className="p-3">支付方式</th>
              <th className="p-3">交易号</th>
              <th className="p-3">状态</th>
              <th className="p-3">时间</th>
              <th className="p-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {payments.map(p => (
              <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="p-3 text-gray-800">{p.email}</td>
                <td className="p-3"><span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs font-medium">{p.type}</span></td>
                <td className="p-3 font-medium">¥{p.amount.toFixed(2)}</td>
                <td className="p-3 text-gray-600">{p.method}</td>
                <td className="p-3 font-mono text-xs text-gray-500">{p.transaction_id || '-'}</td>
                <td className="p-3">{getStatusBadge(p.status)}</td>
                <td className="p-3 text-gray-600 text-sm">{new Date(p.created_at).toLocaleString()}</td>
                <td className="p-3">
                  {p.status === 'paid' && (
                    <button 
                      onClick={() => handleRefund(p.id)}
                      className="text-gray-500 hover:text-[var(--experience-red)] flex items-center gap-1 text-sm font-medium transition-colors"
                      title="Mark this payment as refunded"
                    >
                      <RotateCcw className="w-4 h-4" /> 标记已退款
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {payments.length === 0 && !loading && (
          <div className="admin-empty p-8 text-center text-gray-500">暂无数据</div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-4 py-2 border rounded bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors">上页</button>
          <span className="px-4 py-2 border rounded bg-gray-50 text-gray-700">{page} / {totalPages}</span>
          <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="px-4 py-2 border rounded bg-white disabled:opacity-50 hover:bg-gray-50 transition-colors">下页</button>
        </div>
      )}
    </div>
  );
};

export default AdminPaymentsPage;
