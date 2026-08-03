import React, { useState, useEffect } from 'react';
import { Ticket, Plus, Trash2, Copy } from 'lucide-react';

interface Voucher {
  id: string;
  code: string;
  points: number;
  status: 'unused' | 'used' | 'voided';
  used_by?: string;
  used_at?: string;
  created_at: string;
}

export const AdminVouchersPage: React.FC = () => {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  
  const [genPoints, setGenPoints] = useState(10);
  const [genCount, setGenCount] = useState(1);

  useEffect(() => {
    fetchVouchers(page);
  }, [page]);

  const fetchVouchers = async (p: number) => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch(`/api/admin/vouchers?page=${p}`, {
        headers: { 'X-Admin-Password': password }
      });
      if (!res.ok) throw new Error('Failed to fetch vouchers');
      const data = await res.json();
      setVouchers(data.vouchers || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const generateVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch('/api/admin/vouchers/batch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': password
        },
        body: JSON.stringify({ points: genPoints, count: genCount })
      });
      if (res.ok) {
        fetchVouchers(1);
        setPage(1);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const voidVoucher = async (id: string) => {
    if (!window.confirm('确认作废?')) return;
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch(`/api/admin/vouchers/${id}`, {
        method: 'DELETE',
        headers: { 'X-Admin-Password': password }
      });
      if (res.ok) {
        fetchVouchers(page);
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="admin-page">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--experience-ink)' }}>
          <Ticket className="w-6 h-6" /> 优惠券管理
        </h1>
      </div>

      <div className="admin-card p-4 mb-6 flex gap-4 items-end bg-white rounded shadow-sm border">
        <div>
          <label className="block text-sm mb-1 text-gray-600">点数</label>
          <input type="number" className="border rounded p-2 w-24" value={genPoints} onChange={e => setGenPoints(Number(e.target.value))} />
        </div>
        <div>
          <label className="block text-sm mb-1 text-gray-600">数量</label>
          <input type="number" className="border rounded p-2 w-24" value={genCount} onChange={e => setGenCount(Number(e.target.value))} />
        </div>
        <button className="admin-btn flex items-center gap-2 bg-[var(--experience-teal)] text-white px-4 py-2 rounded hover:opacity-90 transition-opacity" onClick={generateVouchers}>
          <Plus className="w-4 h-4" /> 生成兑换码
        </button>
      </div>

      <div className="admin-card overflow-x-auto bg-white rounded shadow-sm border">
        <table className="admin-table w-full text-left border-collapse">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="p-3">兑换码</th>
              <th className="p-3">点数</th>
              <th className="p-3">状态</th>
              <th className="p-3">使用者</th>
              <th className="p-3">使用时间</th>
              <th className="p-3">创建时间</th>
              <th className="p-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map(v => (
              <tr key={v.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="p-3 font-mono flex items-center gap-2">
                  {v.code}
                  <button onClick={() => navigator.clipboard.writeText(v.code)} className="text-gray-400 hover:text-gray-700 transition-colors" title="Copy code">
                    <Copy className="w-4 h-4" />
                  </button>
                </td>
                <td className="p-3 font-medium">{v.points}</td>
                <td className="p-3">
                  <span className={`admin-badge px-2 py-1 rounded text-xs font-medium ${
                    v.status === 'unused' ? 'bg-[var(--experience-teal)] text-white' :
                    v.status === 'voided' ? 'bg-[var(--experience-red)] text-white' :
                    'bg-gray-200 text-gray-600'
                  }`}>
                    {v.status === 'unused' ? '未使用' : v.status === 'used' ? '已使用' : '已作废'}
                  </span>
                </td>
                <td className="p-3 text-gray-600">{v.used_by || '-'}</td>
                <td className="p-3 text-gray-600">{v.used_at ? new Date(v.used_at).toLocaleString() : '-'}</td>
                <td className="p-3 text-gray-600">{new Date(v.created_at).toLocaleString()}</td>
                <td className="p-3">
                  {v.status === 'unused' && (
                    <button className="text-[var(--experience-red)] hover:opacity-75 transition-opacity" onClick={() => voidVoucher(v.id)} title="Void Voucher">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {vouchers.length === 0 && !loading && (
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

export default AdminVouchersPage;
