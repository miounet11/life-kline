import React, { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Edit2 } from 'lucide-react';

interface User {
  id: string;
  email: string;
  points: number;
  role: string;
  createdAt: string;
  loginCount: number;
  analysisCount: number;
}

const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [pointsDelta, setPointsDelta] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const password = sessionStorage.getItem('admin_password');
      const res = await fetch(`/api/admin/users?page=${page}&search=${encodeURIComponent(search)}`, {
        headers: { 'X-Admin-Password': password || '' }
      });
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setUsers(data.users || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleAdjustPoints = async () => {
    if (!selectedUser) return;
    const delta = Number(pointsDelta);
    if (!Number.isInteger(delta) || delta === 0 || !adjustReason.trim()) return;

    setSaving(true);
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const response = await fetch(`/api/admin/users/${selectedUser.id}/points`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': password,
        },
        body: JSON.stringify({ delta, reason: adjustReason.trim() }),
      });
      if (!response.ok) throw new Error('调整积分失败');
      setSelectedUser(null);
      setPointsDelta('');
      setAdjustReason('');
      await fetchUsers();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : '调整积分失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-card">
      <div className="admin-search">
        <form onSubmit={handleSearch} className="admin-search-input-wrapper">
          <Search size={18} />
          <input 
            type="text" 
            className="admin-input" 
            placeholder="搜索邮箱..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </form>
        <button className="admin-btn admin-btn-primary" onClick={handleSearch}>搜索</button>
      </div>

      <div className="admin-table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>邮箱</th>
              <th>积分</th>
              <th>角色</th>
              <th>注册时间</th>
              <th>登录次数</th>
              <th>分析次数</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="admin-empty">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="admin-empty">暂无数据</td></tr>
            ) : (
              users.map(user => (
                <tr key={user.id}>
                  <td>{user.email}</td>
                  <td><span className="admin-badge admin-badge-warning">{user.points}</span></td>
                  <td>
                    <span className={`admin-badge ${user.role === 'admin' ? 'admin-badge-danger' : 'admin-badge-neutral'}`}>
                      {user.role}
                    </span>
                  </td>
                  <td>{new Date(user.createdAt).toLocaleString('zh-CN', { hour12: false })}</td>
                  <td>{user.loginCount}</td>
                  <td>{user.analysisCount}</td>
                  <td>
                    <button className="admin-btn" onClick={() => setSelectedUser(user)}>
                      <Edit2 size={14} /> 调整
                    </button>
                  </td>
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

      {selectedUser && (
        <div className="admin-modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h3>调整用户积分</h3>
              <button className="admin-modal-close" onClick={() => setSelectedUser(null)}>×</button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-form-group">
                <label>邮箱</label>
                <input type="text" className="admin-input" value={selectedUser.email} disabled />
              </div>
              <div className="admin-form-group">
                <label>增减积分 (+/-)</label>
                <input type="number" className="admin-input" value={pointsDelta} onChange={(event) => setPointsDelta(event.target.value)} placeholder="例如: 100 或 -50" />
              </div>
              <div className="admin-form-group">
                <label>操作原因</label>
                <input type="text" className="admin-input" value={adjustReason} onChange={(event) => setAdjustReason(event.target.value)} placeholder="请输入原因" />
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="admin-btn" onClick={() => setSelectedUser(null)}>取消</button>
              <button className="admin-btn admin-btn-primary" disabled={saving || !pointsDelta || !adjustReason.trim()} onClick={handleAdjustPoints}>
                {saving ? '保存中…' : '确认修改'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersPage;
