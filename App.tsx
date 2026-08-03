import React, { useState, useEffect, lazy, Suspense, useCallback } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Loader2, X, LogIn, UserPlus } from 'lucide-react';
import AppShell from './components/layout/AppShell';
import { SidebarProvider } from './contexts/SidebarContext';
import { LifeDestinyResult, UserInput } from './types';

// Lazy load page components
const HomePage = lazy(() => import('./pages/HomePage'));
const ExperienceChartPage = lazy(() => import('./pages/ExperienceChartPage'));
const KnowledgeHub = lazy(() => import('./pages/KnowledgeHub'));
const KnowledgeArticle = lazy(() => import('./pages/KnowledgeArticle'));
const CasesLibrary = lazy(() => import('./pages/CasesLibrary'));
const CaseDetail = lazy(() => import('./pages/CaseDetail'));
const CelebrityCaseDetail = lazy(() => import('./pages/CelebrityCaseDetail'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const DailyFortunePage = lazy(() => import('./pages/DailyFortunePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const AdminVoucherPage = lazy(() => import('./pages/AdminVoucherPage'));
const AdminPricingPage = lazy(() => import('./pages/AdminPricingPage'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminPricingPageNew = lazy(() => import('./pages/admin/AdminPricingPage'));
const AdminVouchersPage = lazy(() => import('./pages/admin/AdminVouchersPage'));
const AdminMembershipPage = lazy(() => import('./pages/admin/AdminMembershipPage'));
const AdminContentPage = lazy(() => import('./pages/admin/AdminContentPage'));
const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'));
const AdminSystemPage = lazy(() => import('./pages/admin/AdminSystemPage'));

// Loading fallback
const PageLoadingFallback = () => (
  <div className="min-h-screen flex items-center justify-center">
    <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
  </div>
);

// Auth Modal Component
const AuthModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialMode?: 'login' | 'register';
}> = ({ isOpen, onClose, onSuccess, initialMode = 'register' }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password.trim()) {
      setError('请填写邮箱和密码');
      return;
    }
    if (password.length < 6) {
      setError('密码至少6位');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password }),
        });

        const data = await response.json();

        if (!response.ok) {
          if (data.error === 'INVALID_CREDENTIALS') {
            setError('邮箱或密码错误');
          } else {
            setError(data.error || '登录失败');
          }
          return;
        }

        onSuccess();
        onClose();
      } else {
        // Register mode - try login first, then register
        let response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password }),
        });

        if (!response.ok) {
          response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ email, password }),
          });
        }

        const data = await response.json();

        if (!response.ok) {
          if (data.error === 'EMAIL_EXISTS') {
            setError('该邮箱已注册，请检查密码是否正确');
          } else if (data.error === 'INVALID_CREDENTIALS') {
            setError('密码错误');
          } else {
            setError(data.error || '注册失败，请重试');
          }
          return;
        }

        onSuccess();
        onClose();
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-fade-in">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            {mode === 'login' ? <LogIn className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            <h3 className="font-bold text-lg">{mode === 'login' ? '登录账号' : '注册/登录'}</h3>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-gray-600 text-sm">
            {mode === 'login'
              ? '登录后可以查看历史记录和点数余额'
              : '注册后可以：保存分析结果、查看历史记录、获得更多测算次数'}
          </p>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">邮箱</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">密码</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少6位"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
            />
          </div>

          {error && (
            <div className="text-red-600 text-sm bg-red-50 px-3 py-2 rounded-lg">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                处理中...
              </>
            ) : mode === 'login' ? (
              <>
                <LogIn className="w-4 h-4" />
                登录
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4" />
                注册/登录
              </>
            )}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="text-sm text-indigo-600 hover:text-indigo-800"
            >
              {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const routerBasename = import.meta.env.BASE_URL === '/'
    ? undefined
    : import.meta.env.BASE_URL.replace(/\/$/, '');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userInfo, setUserInfo] = useState<{ email: string; points: number } | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('register');
  const [showUserMenu, setShowUserMenu] = useState(false);

  // History selection state (for LeftNav → HomePage communication)
  const [historyResult, setHistoryResult] = useState<LifeDestinyResult | null>(null);
  const [historyInput, setHistoryInput] = useState<UserInput | null>(null);

  // Analysis panel state (for HomePage → RightSidebar communication)
  const [isAnalysisPanelOpen, setIsAnalysisPanelOpen] = useState(false);

  // History handlers
  const handleHistorySelect = useCallback((result: LifeDestinyResult, input: UserInput) => {
    setHistoryResult(result);
    setHistoryInput(input);
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistoryResult(null);
    setHistoryInput(null);
  }, []);

  const handleNewCalculation = useCallback(() => {
    setHistoryResult(null);
    setHistoryInput(null);
  }, []);

  // Check auth status
  useEffect(() => {
    // The repaired experience-chart homepage is fully local and does not need
    // an account probe. Legacy/member routes keep the existing auth behavior.
    if (window.location.pathname === import.meta.env.BASE_URL) return;

    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'include' });
        if (response.ok) {
          const data = await response.json();
          if (data.user) {
            setIsLoggedIn(true);
            setUserInfo({ email: data.user.email, points: data.user.points });
            console.log('User authenticated:', data.user);
          } else {
            setIsLoggedIn(false);
            setUserInfo(null);
            console.log('No user data found');
          }
        } else {
          setIsLoggedIn(false);
          setUserInfo(null);
          console.log('Auth check failed:', response.status);
        }
      } catch (error) {
        setIsLoggedIn(false);
        setUserInfo(null);
        console.error('Auth check error:', error);
      }
    };
    checkAuth();
  }, []);

  // Refresh user info
  const refreshUserInfo = async () => {
    try {
      const response = await fetch('/api/auth/me', { credentials: 'include' });
      if (response.ok) {
        const data = await response.json();
        if (data.user) {
          setUserInfo({ email: data.user.email, points: data.user.points });
        }
      }
    } catch {
      // Ignore errors
    }
  };

  // Auth success handler
  const handleAuthSuccess = () => {
    setIsLoggedIn(true);
    setIsGuest(false);
    refreshUserInfo();
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore errors
    }
    setIsLoggedIn(false);
    setUserInfo(null);
    setShowUserMenu(false);
  };

  // Open login modal
  const openLoginModal = () => {
    setAuthModalMode('login');
    setShowAuthModal(true);
  };

  // Open register modal
  const openRegisterModal = () => {
    setAuthModalMode('register');
    setShowAuthModal(true);
  };

  return (
    <BrowserRouter basename={routerBasename}>
      <SidebarProvider>
      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={handleAuthSuccess}
        initialMode={authModalMode}
      />

      <Routes>
        <Route
          element={
            <AppShell
              isLoggedIn={isLoggedIn}
              userInfo={userInfo}
              onLoginClick={openLoginModal}
              onLogout={handleLogout}
              onHistorySelect={handleHistorySelect}
              onNewCalculation={handleNewCalculation}
              isAnalysisPanelOpen={isAnalysisPanelOpen}
            />
          }
        >
          <Route
            path="/"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <ExperienceChartPage />
              </Suspense>
            }
          />
          <Route
            path="/legacy"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <HomePage
                  isLoggedIn={isLoggedIn}
                  isGuest={isGuest}
                  setIsGuest={setIsGuest}
                  setIsLoggedIn={setIsLoggedIn}
                  setUserInfo={setUserInfo}
                  openRegisterModal={openRegisterModal}
                  refreshUserInfo={refreshUserInfo}
                  historyResult={historyResult}
                  historyInput={historyInput}
                  onClearHistory={handleClearHistory}
                  onAnalysisPanelChange={setIsAnalysisPanelOpen}
                />
              </Suspense>
            }
          />
          <Route
            path="/knowledge"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <KnowledgeHub />
              </Suspense>
            }
          />
          <Route
            path="/knowledge/:slug"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <KnowledgeArticle />
              </Suspense>
            }
          />
          <Route
            path="/cases"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <CasesLibrary />
              </Suspense>
            }
          />
          <Route
            path="/cases/:id"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <CaseDetail />
              </Suspense>
            }
          />
          <Route
            path="/celebrity-cases/:id"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <CelebrityCaseDetail />
              </Suspense>
            }
          />
          {/* Dashboard Routes */}
          <Route
            path="/dashboard"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <DashboardPage
                  isLoggedIn={isLoggedIn}
                  userInfo={userInfo}
                  onLoginClick={openLoginModal}
                  onLogout={handleLogout}
                />
              </Suspense>
            }
          />
          <Route
            path="/dashboard/:tab"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <DashboardPage
                  isLoggedIn={isLoggedIn}
                  userInfo={userInfo}
                  onLoginClick={openLoginModal}
                  onLogout={handleLogout}
                />
              </Suspense>
            }
          />
          {/* Fortune Routes */}
          <Route
            path="/fortune/daily"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <DailyFortunePage />
              </Suspense>
            }
          />
          <Route
            path="/fortune/daily/:date"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <DailyFortunePage />
              </Suspense>
            }
          />
          {/* Profile Route */}
          <Route
            path="/profile"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <ProfilePage />
              </Suspense>
            }
          />
          {/* Search Route */}
          <Route
            path="/search"
            element={
              <Suspense fallback={<PageLoadingFallback />}>
                <SearchPage />
              </Suspense>
            }
          />
          {/* Admin Routes */}
          <Route path="/admin" element={<Suspense fallback={<PageLoadingFallback />}><AdminLayout /></Suspense>}>
            <Route index element={<Suspense fallback={<PageLoadingFallback />}><AdminDashboard /></Suspense>} />
            <Route path="users" element={<Suspense fallback={<PageLoadingFallback />}><AdminUsersPage /></Suspense>} />
            <Route path="orders" element={<Suspense fallback={<PageLoadingFallback />}><AdminOrdersPage /></Suspense>} />
            <Route path="pricing" element={<Suspense fallback={<PageLoadingFallback />}><AdminPricingPageNew /></Suspense>} />
            <Route path="vouchers" element={<Suspense fallback={<PageLoadingFallback />}><AdminVouchersPage /></Suspense>} />
            <Route path="membership" element={<Suspense fallback={<PageLoadingFallback />}><AdminMembershipPage /></Suspense>} />
            <Route path="content" element={<Suspense fallback={<PageLoadingFallback />}><AdminContentPage /></Suspense>} />
            <Route path="payments" element={<Suspense fallback={<PageLoadingFallback />}><AdminPaymentsPage /></Suspense>} />
            <Route path="system" element={<Suspense fallback={<PageLoadingFallback />}><AdminSystemPage /></Suspense>} />
          </Route>
        </Route>
      </Routes>
      </SidebarProvider>
    </BrowserRouter>
  );
};

export default App;
