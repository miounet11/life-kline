import React, { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';

interface PricingFeature {
  feature_key: string;
  display_name: string;
  points: number;
  price_cny: number;
  price_usd: number;
  is_active: boolean;
}

interface PricingPackage {
  id: string;
  name: string;
  points: number;
  price_cny: number;
  price_usd: number;
  bonus: number;
  is_recommended: boolean;
  display_order: number;
}

export const AdminPricingPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'features' | 'packages'>('features');
  const [features, setFeatures] = useState<PricingFeature[]>([]);
  const [packages, setPackages] = useState<PricingPackage[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPricing();
  }, []);

  const fetchPricing = async () => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const res = await fetch('/api/admin/pricing', {
        headers: { 'X-Admin-Password': password }
      });
      if (!res.ok) throw new Error('Failed to fetch pricing');
      const data = await res.json();
      setFeatures(data.features || []);
      setPackages(data.packages || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const password = sessionStorage.getItem('admin_password') || '';
      const headers = {
        'Content-Type': 'application/json',
        'X-Admin-Password': password
      };
      const [pricingResponse, packageResponse] = await Promise.all([
        fetch('/api/admin/pricing', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ features })
        }),
        fetch('/api/admin/packages', {
          method: 'PUT',
          headers,
          body: JSON.stringify({ packages })
        })
      ]);
      if (pricingResponse.ok && packageResponse.ok) {
        alert('Saved successfully');
      } else {
        throw new Error('保存失败');
      }
    } catch (err) {
      console.error(err);
      alert('Error saving pricing');
    }
  };

  if (loading) return <div className="admin-empty">Loading...</div>;

  return (
    <div className="admin-page">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold flex items-center gap-2" style={{ color: 'var(--experience-ink)' }}>
          <Settings className="w-6 h-6" /> 定价管理
        </h1>
        <button className="admin-btn flex items-center gap-2" onClick={handleSave}>
          <Save className="w-4 h-4" /> 保存所有更改
        </button>
      </div>

      <div className="flex gap-4 mb-6">
        <button 
          className={`px-4 py-2 rounded ${activeTab === 'features' ? 'bg-[var(--experience-teal)] text-white' : 'bg-[var(--experience-paper)] text-gray-800'}`}
          onClick={() => setActiveTab('features')}
        >
          功能定价
        </button>
        <button 
          className={`px-4 py-2 rounded ${activeTab === 'packages' ? 'bg-[var(--experience-teal)] text-white' : 'bg-[var(--experience-paper)] text-gray-800'}`}
          onClick={() => setActiveTab('packages')}
        >
          积分套餐
        </button>
      </div>

      {activeTab === 'features' ? (
        <div className="admin-card overflow-x-auto">
          <table className="admin-table w-full text-left border-collapse">
            <thead>
              <tr className="border-b">
                <th className="p-3">功能标识</th>
                <th className="p-3">显示名称</th>
                <th className="p-3">所需点数</th>
                <th className="p-3">CNY价格</th>
                <th className="p-3">USD价格</th>
                <th className="p-3">状态</th>
              </tr>
            </thead>
            <tbody>
              {features.map((f, i) => (
                <tr key={f.feature_key} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="p-3">{f.feature_key}</td>
                  <td className="p-3">
                    <input type="text" className="border rounded p-1 w-full" value={f.display_name} onChange={e => {
                      const newF = [...features];
                      newF[i].display_name = e.target.value;
                      setFeatures(newF);
                    }} />
                  </td>
                  <td className="p-3">
                    <input type="number" className="border rounded p-1 w-20" value={f.points} onChange={e => {
                      const newF = [...features];
                      newF[i].points = parseInt(e.target.value);
                      setFeatures(newF);
                    }} />
                  </td>
                  <td className="p-3">
                    <input type="number" step="0.01" className="border rounded p-1 w-24" value={f.price_cny} onChange={e => {
                      const newF = [...features];
                      newF[i].price_cny = parseFloat(e.target.value);
                      setFeatures(newF);
                    }} />
                  </td>
                  <td className="p-3">
                    <input type="number" step="0.01" className="border rounded p-1 w-24" value={f.price_usd} onChange={e => {
                      const newF = [...features];
                      newF[i].price_usd = parseFloat(e.target.value);
                      setFeatures(newF);
                    }} />
                  </td>
                  <td className="p-3">
                    <input type="checkbox" checked={f.is_active} onChange={e => {
                      const newF = [...features];
                      newF[i].is_active = e.target.checked;
                      setFeatures(newF);
                    }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {packages.map((p, i) => (
            <div key={p.id} className="admin-card p-6 border relative rounded shadow-sm bg-white">
              {p.is_recommended && (
                <span className="admin-badge absolute top-2 right-2 bg-[var(--experience-gold)] text-white text-xs px-2 py-1 rounded">Recommended</span>
              )}
              <h3 className="font-bold mb-4 text-lg">{p.name}</h3>
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-gray-600 mb-1">点数</label>
                  <input type="number" className="border rounded p-2 w-full" value={p.points} onChange={e => {
                    const newP = [...packages];
                    newP[i].points = parseInt(e.target.value);
                    setPackages(newP);
                  }} />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">价格</label>
                  <input type="number" step="0.01" className="border rounded p-2 w-full" value={p.price_cny} onChange={e => {
                    const newP = [...packages];
                    newP[i].price_cny = parseFloat(e.target.value);
                    setPackages(newP);
                  }} />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-1">赠送点数</label>
                  <input type="number" className="border rounded p-2 w-full" value={p.bonus} onChange={e => {
                    const newP = [...packages];
                    newP[i].bonus = parseInt(e.target.value);
                    setPackages(newP);
                  }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminPricingPage;
