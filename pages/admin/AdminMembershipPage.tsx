import React, { useState, useEffect } from 'react';
import { Crown, UserPlus } from 'lucide-react';

interface Membership {
  id: string;
  email: string;
  plan_type: 'monthly' | 'yearly';
  start_time: string;
  end_time: string;
  status: 'active' | 'expired' | 'cancelled';
}

interface Stats {
  active_members: number;
  new_this_month: number;
  expiring_soon: number;
}

export const AdminMembershipPage: React.FC = () => {
  const [members, setMembers] = useState<Membership[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantPlan, setGrantPlan] = useState<'monthly' | 'yearly'>('monthly');
  const [grantReason, setGrantReason] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch('/api/admin/membership', {
        headers: { 'X-Admin-Password': password }
      });
      if (!res.ok) throw new Error('Failed to fetch membership data');
      const data = await res.json();
      setMembers(data.members || []);
      setStats(data.stats || { active_members: 0, new_this_month: 0, expiring_soon: 0 });
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch('/api/admin/membership/grant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': password
        },
        body: JSON.stringify({ email: grantEmail, plan_type: grantPlan, reason: grantReason })
      });
      if (res.ok) {
        setShowModal(false);
        setGrantEmail('');
        setGrantReason('');
        fetchData();
      } else {
        alert('Failed to grant membership');
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="admin-page relative">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--experience-ink)' }}>
          <Crown className="w-6 h-6" /> 会员管理
        </h1>
        <button className="admin-btn flex items-center gap-2 bg-[var(--experience-teal)] text-white px-4 py-2 rounded hover:opacity-90 transition-opacity" onClick={() => setShowModal(true)}>
          <UserPlus className="w-4 h-4" /> 赠送会员
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="admin-card p-6 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">活跃会员</h3>
            <p className="text-3xl font-bold mt-2" style={{ color: 'var(--experience-teal)' }}>{stats.active_members}</p>
          </div>
          <div className="admin-card p-6 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">本月新增</h3>
            <p className="text-3xl font-bold mt-2" style={{ color: 'var(--experience-ink)' }}>{stats.new_this_month}</p>
          </div>
          <div className="admin-card p-6 border rounded shadow-sm bg-white">
            <h3 className="text-gray-500 text-sm font-medium">即将到期</h3>
            <p className="text-3xl font-bold mt-2" style={{ color: 'var(--experience-gold)' }}>{stats.expiring_soon}</p>
          </div>
        </div>
      )}

      <div className="admin-card overflow-x-auto bg-white rounded shadow-sm border">
        <table className="admin-table w-full text-left border-collapse">
          <thead>
            <tr className="border-b bg-gray-50">
              <th className="p-3">用户(Email)</th>
              <th className="p-3">套餐</th>
              <th className="p-3">开始时间</th>
              <th className="p-3">到期时间</th>
              <th className="p-3">状态</th>
            </tr>
          </thead>
          <tbody>
            {members.map(m => (
              <tr key={m.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="p-3 font-medium text-gray-800">{m.email}</td>
                <td className="p-3 capitalize">{m.plan_type}</td>
                <td className="p-3 text-gray-600">{new Date(m.start_time).toLocaleDateString()}</td>
                <td className="p-3 text-gray-600">{new Date(m.end_time).toLocaleDateString()}</td>
                <td className="p-3">
                  <span className={`admin-badge px-2 py-1 rounded text-xs font-medium ${
                    m.status === 'active' ? 'bg-[var(--experience-teal)] text-white' :
                    m.status === 'cancelled' ? 'bg-[var(--experience-red)] text-white' :
                    'bg-gray-200 text-gray-600'
                  }`}>
                    {m.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {members.length === 0 && !loading && (
          <div className="admin-empty p-8 text-center text-gray-500">暂无数据</div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-md">
            <h2 className="text-xl font-bold mb-4" style={{ color: 'var(--experience-ink)' }}>赠送会员</h2>
            <form onSubmit={handleGrant} className="space-y-4">
              <div>
                <label className="block text-sm mb-1 text-gray-700 font-medium">用户邮箱</label>
                <input required type="email" className="border border-gray-300 rounded p-2 w-full focus:outline-none focus:ring-1 focus:ring-[var(--experience-teal)]" value={grantEmail} onChange={e => setGrantEmail(e.target.value)} placeholder="user@example.com" />
              </div>
              <div>
                <label className="block text-sm mb-1 text-gray-700 font-medium">套餐类型</label>
                <select className="border border-gray-300 rounded p-2 w-full focus:outline-none focus:ring-1 focus:ring-[var(--experience-teal)]" value={grantPlan} onChange={e => setGrantPlan(e.target.value as any)}>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <div>
                <label className="block text-sm mb-1 text-gray-700 font-medium">赠送原因</label>
                <input required type="text" className="border border-gray-300 rounded p-2 w-full focus:outline-none focus:ring-1 focus:ring-[var(--experience-teal)]" value={grantReason} onChange={e => setGrantReason(e.target.value)} placeholder="e.g. Compensation for downtime" />
              </div>
              <div className="flex justify-end gap-3 mt-6 pt-2">
                <button type="button" className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-50 transition-colors" onClick={() => setShowModal(false)}>取消</button>
                <button type="submit" className="admin-btn bg-[var(--experience-teal)] text-white px-4 py-2 rounded hover:opacity-90 transition-opacity">确认赠送</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMembershipPage;
