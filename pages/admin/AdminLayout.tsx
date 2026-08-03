import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, Users, Receipt, DollarSign, 
  Ticket, Crown, FileText, CreditCard, Settings, Menu
} from 'lucide-react';
import '../../styles/admin.css';

const AdminLayout: React.FC = () => {
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const savedPassword = sessionStorage.getItem('admin_password');
    if (!savedPassword) {
      setIsChecking(false);
      return;
    }

    fetch('/api/admin/session', {
      headers: { 'X-Admin-Password': savedPassword },
    }).then((response) => {
      if (response.ok) {
        setIsAuthenticated(true);
      } else {
        sessionStorage.removeItem('admin_password');
      }
    }).finally(() => setIsChecking(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    setIsChecking(true);
    setLoginError('');
    try {
      const response = await fetch('/api/admin/session', {
        headers: { 'X-Admin-Password': password },
      });
      if (!response.ok) {
        setLoginError(response.status === 503 ? '请先在服务器配置后台密码' : '后台密码错误');
        return;
      }
      sessionStorage.setItem('admin_password', password);
      setIsAuthenticated(true);
    } catch {
      setLoginError('暂时无法连接后台服务');
    } finally {
      setIsChecking(false);
    }
  };

  const menuItems = [
    { path: '/admin', label: '仪表盘', icon: LayoutDashboard },
    { path: '/admin/users', label: '用户管理', icon: Users },
    { path: '/admin/orders', label: '分析记录', icon: Receipt },
    { path: '/admin/pricing', label: '定价管理', icon: DollarSign },
    { path: '/admin/vouchers', label: '优惠券', icon: Ticket },
    { path: '/admin/membership', label: '会员管理', icon: Crown },
    { path: '/admin/content', label: '内容管理', icon: FileText },
    { path: '/admin/payments', label: '支付管理', icon: CreditCard },
    { path: '/admin/system', label: '系统设置', icon: Settings },
  ];

  const currentMenu = menuItems.find(item => item.path === location.pathname);
  const pageTitle = currentMenu?.label || '管理后台';

  if (isChecking && !isAuthenticated) {
    return <div className="admin-login-wrapper"><div className="admin-card admin-login-card">正在验证后台身份…</div></div>;
  }

  if (!isAuthenticated) {
    return (
      <div className="admin-login-wrapper">
        <div className="admin-card admin-login-card">
          <h2 style={{ textAlign: 'center', marginBottom: '24px' }}>Admin Portal</h2>
          <form onSubmit={handleLogin}>
            <div className="admin-form-group">
              <label>Admin Password</label>
              <input 
                type="password" 
                className="admin-input" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password..."
                autoFocus
              />
            </div>
            {loginError && <p className="admin-error" role="alert">{loginError}</p>}
            <button type="submit" disabled={isChecking} className="admin-btn admin-btn-primary" style={{ width: '100%', marginTop: '8px' }}>
              Login
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-layout">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }}
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`admin-sidebar ${isSidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          Life-Kline Admin
        </div>
        <nav className="admin-sidebar-nav">
          {menuItems.map((item) => (
            <NavLink 
              key={item.path} 
              to={item.path} 
              end={item.path === '/admin'}
              className={({ isActive }) => isActive ? 'active' : ''}
              onClick={() => setIsSidebarOpen(false)}
            >
              <item.icon size={18} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <header className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button 
              className="admin-hamburger"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu size={24} />
            </button>
            <h1 className="admin-topbar-title">{pageTitle}</h1>
          </div>
          <div className="admin-topbar-actions">
            <button 
              className="admin-btn"
              onClick={() => {
                sessionStorage.removeItem('admin_password');
                setIsAuthenticated(false);
              }}
            >
              退出
            </button>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AdminLayout;
