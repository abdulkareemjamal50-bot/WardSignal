import React, { useEffect, useState } from 'react';
import { AgencyLayout } from '../components/AgencyLayout';
import { Card, Badge } from '@design-system/react';
import { api } from '../api/client';

export default function AgencyAdminPage() {
  const [departments, setDepartments] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.meta.getDepartments().catch(() => ({ departments: [] })),
      api.meta.getCategories().catch(() => ({ categories: [] }))
    ]).then(([dData, cData]) => {
      setDepartments(dData.departments || []);
      setCategories(cData.categories || []);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <AgencyLayout title="System Administration & Taxonomy — WardSignal Agency">
      <div className="space-y-6 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">🔐</span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Agency Administration & Taxonomies
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Configure municipal dispatch departments, public defect categories, and inspectorate credentials.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Departments */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                <span>🏢</span>
                <span>Active Municipal Departments</span>
              </h2>
              <span className="text-[10px] text-slate-400 font-mono">{departments.length} units</span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading units...</div>
            ) : (
              <div className="space-y-3">
                {departments.map((dept) => (
                  <div key={dept.id} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <strong className="text-slate-900 block font-bold">{dept.name}</strong>
                      <span className="font-mono text-[10px] text-slate-400">ID: {dept.id}</span>
                    </div>
                    <Badge status="RESOLVED" className="text-[10px]">Active Unit</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Categories */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center space-x-2">
                <span>🏷️</span>
                <span>Defect Taxonomies & Routing</span>
              </h2>
              <span className="text-[10px] text-slate-400 font-mono">{categories.length} categories</span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading categories...</div>
            ) : (
              <div className="space-y-3">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-3.5 bg-slate-50 border border-slate-100 rounded-xl text-xs">
                    <strong className="text-slate-900 block font-bold">{cat.name}</strong>
                    <p className="text-slate-500 text-[11px] mt-0.5">{cat.description}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </AgencyLayout>
  );
}
