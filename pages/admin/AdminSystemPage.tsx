import React, { useState, useEffect } from 'react';
import { Activity, Database, Server, RefreshCw, AlertCircle, CheckCircle2, Filter } from 'lucide-react';
import '../../styles/admin.css';

interface ApiHealth {
  status: string;
  mode: string;
  configured: boolean;
  timestamp: string;
}

interface SystemLog {
  id: number;
  level: string;
  message: string;
  user_id: number | null;
  ip_address: string | null;
  created_at: string;
}

interface SystemStats {
  users_count: number;
  analyses_count: number;
  vouchers_count: number;
  memberships_count: number;
  payments_count: number;
  knowledge_articles_count: number;
  cases_count: number;
  db_size_bytes?: number;
}

const AdminSystemPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'api' | 'logs' | 'stats'>('api');
  
  const [apiHealth, setApiHealth] = useState<ApiHealth | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);
  
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logLevel, setLogLevel] = useState<string>('all');
  
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const adminPassword = sessionStorage.getItem('admin_password') || '';

  const fetchApiHealth = async () => {
    setIsCheckingHealth(true);
    try {
      const response = await fetch('/api/admin/system/api-health', {
        headers: { 'X-Admin-Password': adminPassword }
      });
      if (response.ok) {
        const data = await response.json();
        setApiHealth(data);
      }
    } catch (error) {
      console.error('Failed to fetch API health', error);
    } finally {
      setIsCheckingHealth(false);
    }
  };

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      const url = new URL(window.location.origin + '/api/admin/system/logs');
      if (logLevel !== 'all') {
        url.searchParams.append('level', logLevel);
      }
      const response = await fetch(url.toString(), {
        headers: { 'X-Admin-Password': adminPassword }
      });
      if (response.ok) {
        const data = await response.json();
        setLogs(data.logs || data.items || []);
      }
    } catch (error) {
      console.error('Failed to fetch logs', error);
    } finally {
      setLogsLoading(false);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const response = await fetch('/api/admin/system/stats', {
        headers: { 'X-Admin-Password': adminPassword }
      });
      if (response.ok) {
        const data = await response.json();
        const counts = data.counts || {};
        setStats({
          users_count: counts.users || data.users_count || 0,
          analyses_count: counts.analyses || data.analyses_count || 0,
          vouchers_count: counts.vouchers || data.vouchers_count || 0,
          memberships_count: counts.memberships || data.memberships_count || 0,
          payments_count: counts.payments || data.payments_count || 0,
          knowledge_articles_count: counts.knowledge_articles || data.knowledge_articles_count || 0,
          cases_count: (counts.cases || 0) + (counts.celebrity_cases || 0) || data.cases_count || 0,
          db_size_bytes: data.db_size_bytes,
        });
      }
    } catch (error) {
      console.error('Failed to fetch stats', error);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'api') {
      fetchApiHealth();
    } else if (activeTab === 'logs') {
      fetchLogs();
    } else if (activeTab === 'stats') {
      fetchStats();
    }
  }, [activeTab, logLevel]);

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '未知';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getLevelBadge = (level: string) => {
    switch (level.toLowerCase()) {
      case 'info':
        return <span className="px-2 py-1 bg-teal-100 text-teal-800 rounded-full text-xs font-medium">INFO</span>;
      case 'warn':
      case 'warning':
        return <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs font-medium">WARN</span>;
      case 'error':
        return <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">ERROR</span>;
      default:
        return <span className="px-2 py-1 bg-gray-100 text-gray-800 rounded-full text-xs font-medium">{level.toUpperCase()}</span>;
    }
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Server className="w-6 h-6 text-indigo-600" />
          系统设置
        </h1>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden mb-6">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('api')}
            className={`flex-1 py-4 text-center font-medium ${
              activeTab === 'api' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            API 配置
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`flex-1 py-4 text-center font-medium ${
              activeTab === 'logs' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            系统日志
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`flex-1 py-4 text-center font-medium ${
              activeTab === 'stats' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            数据统计
          </button>
        </div>
      </div>

      {activeTab === 'api' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Activity className="w-5 h-5" /> API 健康状态
            </h2>
            <button
              onClick={fetchApiHealth}
              disabled={isCheckingHealth}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isCheckingHealth ? 'animate-spin' : ''}`} />
              重新检查
            </button>
          </div>

          {apiHealth ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
                <div className="text-sm text-gray-500 mb-1">状态</div>
                <div className="flex items-center gap-2 font-medium text-lg">
                  {apiHealth.status === 'ok' ? (
                    <><CheckCircle2 className="w-5 h-5 text-green-500" /> 正常 (OK)</>
                  ) : (
                    <><AlertCircle className="w-5 h-5 text-red-500" /> 异常 ({apiHealth.status})</>
                  )}
                </div>
              </div>
              <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
                <div className="text-sm text-gray-500 mb-1">工作模式</div>
                <div className="font-medium text-lg">{apiHealth.mode || '未知'}</div>
              </div>
              <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
                <div className="text-sm text-gray-500 mb-1">配置状态</div>
                <div className="font-medium text-lg">{apiHealth.configured ? '已配置' : '未配置'}</div>
              </div>
              <div className="p-4 rounded-lg border border-gray-100 bg-gray-50">
                <div className="text-sm text-gray-500 mb-1">最后检查时间</div>
                <div className="font-medium text-lg">{new Date(apiHealth.timestamp).toLocaleString()}</div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              {isCheckingHealth ? '正在检查 API 状态...' : '暂无 API 状态数据，请点击重新检查'}
            </div>
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <AlertCircle className="w-5 h-5" /> 系统日志
            </h2>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select
                value={logLevel}
                onChange={(e) => setLogLevel(e.target.value)}
                className="border-gray-300 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500"
              >
                <option value="all">所有级别</option>
                <option value="info">INFO</option>
                <option value="warn">WARN</option>
                <option value="error">ERROR</option>
              </select>
              <button
                onClick={fetchLogs}
                className="p-2 text-gray-500 hover:text-indigo-600 bg-gray-50 hover:bg-indigo-50 rounded-lg ml-2"
              >
                <RefreshCw className={`w-4 h-4 ${logsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>级别</th>
                  <th>消息</th>
                  <th>用户 ID</th>
                  <th>IP 地址</th>
                  <th>时间</th>
                </tr>
              </thead>
              <tbody>
                {logsLoading ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-500">
                      加载中...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-8 text-gray-500">
                      暂无日志记录
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id}>
                      <td>{getLevelBadge(log.level)}</td>
                      <td className="max-w-md truncate" title={log.message}>{log.message}</td>
                      <td>{log.user_id || '-'}</td>
                      <td>{log.ip_address || '-'}</td>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Database className="w-5 h-5" /> 数据库统计
            </h2>
            <button
              onClick={fetchStats}
              className="p-2 text-gray-500 hover:text-indigo-600 bg-gray-50 hover:bg-indigo-50 rounded-lg"
            >
              <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {statsLoading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : stats ? (
            <div>
              {stats.db_size_bytes && (
                <div className="mb-6 p-4 bg-indigo-50 border border-indigo-100 rounded-lg flex justify-between items-center">
                  <div className="font-medium text-indigo-900">数据库总大小</div>
                  <div className="text-xl font-bold text-indigo-700">{formatBytes(stats.db_size_bytes)}</div>
                </div>
              )}
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">用户总数</div>
                  <div className="text-2xl font-bold">{stats.users_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">分析记录数</div>
                  <div className="text-2xl font-bold">{stats.analyses_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">激活码数量</div>
                  <div className="text-2xl font-bold">{stats.vouchers_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">会员记录数</div>
                  <div className="text-2xl font-bold">{stats.memberships_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">支付记录数</div>
                  <div className="text-2xl font-bold">{stats.payments_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">知识库文章</div>
                  <div className="text-2xl font-bold">{stats.knowledge_articles_count.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-white shadow-sm">
                  <div className="text-sm text-gray-500 mb-1">案例库案例</div>
                  <div className="text-2xl font-bold">{stats.cases_count.toLocaleString()}</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              暂无统计数据，请点击刷新
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminSystemPage;
