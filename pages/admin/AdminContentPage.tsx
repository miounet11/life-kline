import React, { useState, useEffect } from 'react';
import { BookOpen, FileText } from 'lucide-react';

interface Article {
  id: string;
  title: string;
  category: string;
  level: string;
  view_count: number;
  published: boolean;
}

interface CaseStudy {
  id: string;
  title: string;
  persona: string;
  curve_type: string;
  view_count: number;
  published: boolean;
}

export const AdminContentPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'articles' | 'cases'>('articles');
  const [articles, setArticles] = useState<Article[]>([]);
  const [cases, setCases] = useState<CaseStudy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchContent();
  }, []);

  const fetchContent = async () => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      
      const [artRes, caseRes] = await Promise.all([
        fetch('/api/admin/content/articles', { headers: { 'X-Admin-Password': password } }),
        fetch('/api/admin/content/cases', { headers: { 'X-Admin-Password': password } })
      ]);
      
      if (artRes.ok) {
        const artData = await artRes.json();
        setArticles(artData.articles?.sort((a: any, b: any) => b.view_count - a.view_count) || []);
      }
      if (caseRes.ok) {
        const caseData = await caseRes.json();
        setCases(caseData.cases?.sort((a: any, b: any) => b.view_count - a.view_count) || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const togglePublish = async (id: string, type: 'articles' | 'cases', currentStatus: boolean) => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const endpoint = type === 'articles' ? `/api/admin/content/articles/${id}/publish` : `/api/admin/content/cases/${id}/publish`;
      
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': password
        },
        body: JSON.stringify({ published: !currentStatus })
      });
      
      if (res.ok) {
        if (type === 'articles') {
          setArticles(articles.map(a => a.id === id ? { ...a, published: !a.published } : a));
        } else {
          setCases(cases.map(c => c.id === id ? { ...c, published: !c.published } : c));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="admin-page">
      <div className="flex items-center gap-2 mb-6">
        <BookOpen className="w-6 h-6" style={{ color: 'var(--experience-ink)' }} />
        <h1 className="text-2xl font-bold" style={{ color: 'var(--experience-ink)' }}>内容管理</h1>
      </div>

      <div className="flex gap-4 mb-6">
        <button 
          className={`px-4 py-2 rounded flex items-center gap-2 transition-colors ${activeTab === 'articles' ? 'bg-[var(--experience-teal)] text-white shadow-sm' : 'bg-[var(--experience-paper)] text-gray-700 hover:bg-gray-200'}`}
          onClick={() => setActiveTab('articles')}
        >
          <FileText className="w-4 h-4" /> 知识文章
        </button>
        <button 
          className={`px-4 py-2 rounded flex items-center gap-2 transition-colors ${activeTab === 'cases' ? 'bg-[var(--experience-teal)] text-white shadow-sm' : 'bg-[var(--experience-paper)] text-gray-700 hover:bg-gray-200'}`}
          onClick={() => setActiveTab('cases')}
        >
          <BookOpen className="w-4 h-4" /> 案例库
        </button>
      </div>

      <div className="admin-card overflow-x-auto bg-white rounded shadow-sm border">
        <table className="admin-table w-full text-left border-collapse">
          <thead>
            {activeTab === 'articles' ? (
              <tr className="border-b bg-gray-50">
                <th className="p-3">标题</th>
                <th className="p-3">分类</th>
                <th className="p-3">等级</th>
                <th className="p-3 cursor-pointer hover:text-[var(--experience-teal)]">浏览量 ▼</th>
                <th className="p-3">发布状态</th>
              </tr>
            ) : (
              <tr className="border-b bg-gray-50">
                <th className="p-3">标题</th>
                <th className="p-3">人物/画像</th>
                <th className="p-3">曲线分类</th>
                <th className="p-3 cursor-pointer hover:text-[var(--experience-teal)]">浏览量 ▼</th>
                <th className="p-3">发布状态</th>
              </tr>
            )}
          </thead>
          <tbody>
            {activeTab === 'articles' ? (
              articles.map(a => (
                <tr key={a.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="p-3 font-medium text-gray-900">{a.title}</td>
                  <td className="p-3 text-gray-600">{a.category}</td>
                  <td className="p-3 text-gray-600">{a.level}</td>
                  <td className="p-3 font-mono">{a.view_count.toLocaleString()}</td>
                  <td className="p-3">
                    <button 
                      onClick={() => togglePublish(a.id, 'articles', a.published)}
                      className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${a.published ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                    >
                      {a.published ? '已发布' : '未发布'}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              cases.map(c => (
                <tr key={c.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="p-3 font-medium text-gray-900">{c.title}</td>
                  <td className="p-3 text-gray-600">{c.persona}</td>
                  <td className="p-3 text-gray-600">{c.curve_type}</td>
                  <td className="p-3 font-mono">{c.view_count.toLocaleString()}</td>
                  <td className="p-3">
                    <button 
                      onClick={() => togglePublish(c.id, 'cases', c.published)}
                      className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${c.published ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                    >
                      {c.published ? '已发布' : '未发布'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        
        {((activeTab === 'articles' && articles.length === 0) || (activeTab === 'cases' && cases.length === 0)) && !loading && (
          <div className="admin-empty p-8 text-center text-gray-500">暂无数据</div>
        )}
      </div>
    </div>
  );
};

export default AdminContentPage;
