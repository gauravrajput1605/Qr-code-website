import { useEffect, useState } from 'react';
import { BarChart3, ScanLine, Award, Clock, Smartphone } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiRequest } from '../../api/client.js';

export default function ScanAnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/analytics/overview')
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const dailyScans = data?.dailyScans || [];
  const maxDaily = Math.max(1, ...dailyScans.map((d) => d.scans));

  return (
    <AdminLayout
      title="Scan Analytics"
      subtitle="Product-wise verification scans, daily trends, and recent customer scan activity"
    >
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Loading scan analytics...
        </div>
      ) : (
        <div className="space-y-6">
          {/* Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Lifetime Scans</p>
                <ScanLine className="w-5 h-5 text-sky-600" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">
                {data?.summary?.total_scans ?? 0}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Most Scanned Product</p>
                <Award className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="text-lg font-bold text-slate-900 mt-2 truncate">
                {data?.topScannedProducts?.[0]?.name || 'No scans yet'}
              </p>
              <p className="text-xs text-slate-500">
                {data?.topScannedProducts?.[0]
                  ? `${data.topScannedProducts[0].total_scans} scans (${data.topScannedProducts[0].qr_code_id})`
                  : '-'}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Active QR Products</p>
                <BarChart3 className="w-5 h-5 text-[#0f2b5b]" />
              </div>
              <p className="text-3xl font-extrabold text-slate-900 mt-2">
                {data?.summary?.total_qr_codes ?? 0}
              </p>
            </div>
          </div>

          {/* Date-wise 14-day Bar Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">
              Date-Wise Scan Activity (Last 14 Days)
            </h2>
            <div className="h-48 flex items-end gap-2 pt-6">
              {dailyScans.map((d) => {
                const heightPct = Math.round((d.scans / maxDaily) * 100);
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                    <span className="text-[11px] font-bold text-slate-700">{d.scans}</span>
                    <div className="w-full bg-slate-100 rounded-t-lg h-32 flex items-end overflow-hidden">
                      <div
                        className="w-full bg-gradient-to-t from-[#0f2b5b] to-cyan-500 rounded-t-lg transition-all"
                        style={{ height: `${Math.max(4, heightPct)}%` }}
                        title={`${d.date}: ${d.scans} scans`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 truncate w-full text-center">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Product-wise Scan Counts */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Product-Wise Scan Counts
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-4">QR ID</th>
                      <th className="py-2.5 px-4">Last Scanned</th>
                      <th className="py-2.5 px-4 text-right">Scans</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(data?.productWiseScans || []).map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 px-4 font-semibold text-slate-900">{row.name}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#0f2b5b]">{row.qr_code_id}</td>
                        <td className="py-3 px-4 text-xs text-slate-500">
                          {row.last_scanned_at ? new Date(row.last_scanned_at).toLocaleString() : 'Never'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          {row.total_scans}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recent Scan Activity */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Recent Scan Activity
                </h2>
                <Clock className="w-4 h-4 text-slate-400" />
              </div>
              <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
                {(data?.recentScans || []).length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No customer scans recorded yet. Scan or open a product verification URL to test!
                  </p>
                ) : (
                  data.recentScans.map((scan) => (
                    <div key={scan.id} className="px-5 py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {scan.product_name}{' '}
                          <span className="font-mono text-xs text-[#0f2b5b]">({scan.qr_code_id})</span>
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Smartphone className="w-3.5 h-3.5" />
                          {scan.device_type} • {scan.os_name} ({scan.browser_name}) • {scan.approx_location}
                        </p>
                      </div>
                      <span className="text-[11px] text-slate-500 shrink-0">
                        {new Date(scan.scanned_at).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
