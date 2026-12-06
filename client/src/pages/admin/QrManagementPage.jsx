import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  QrCode,
  Download,
  FileDown,
  Printer,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Search,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import QRModal from '../../components/QRModal.jsx';
import { apiRequest, downloadBlob } from '../../api/client.js';

export default function QrManagementPage() {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');

  const [qrList, setQrList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [modalProductId, setModalProductId] = useState(highlightId ? Number(highlightId) : null);

  const loadQrCodes = async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/qr');
      setQrList(data.qrCodes || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQrCodes();
  }, []);

  const filtered = qrList.filter((item) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.qr_code_id.toLowerCase().includes(q) ||
      item.product_name.toLowerCase().includes(q) ||
      item.company_name.toLowerCase().includes(q)
    );
  });

  const handleBulk = async (format) => {
    const ids = selectedIds.length > 0 ? selectedIds : filtered.map((q) => q.product_id);
    if (ids.length === 0) return;
    const filename =
      format === 'pdf'
        ? 'Bulk_QR_Labels.pdf'
        : format === 'svg-zip'
        ? 'Bulk_QR_SVG.zip'
        : 'Bulk_QR_PNG.zip';
    await downloadBlob('/api/qr/bulk-download', filename, {
      method: 'POST',
      body: JSON.stringify({ productIds: ids, format }),
    });
  };

  return (
    <AdminLayout
      title="QR Code Management"
      subtitle="Generate, download (PNG, SVG, Printable PDF), and bulk-export permanent product QR codes"
      actions={
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => handleBulk('pdf')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f2b5b] text-white text-xs font-semibold hover:bg-[#173d7a] disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            Bulk Printable PDF ({selectedIds.length || 'All'})
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => handleBulk('png-zip')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-sky-600" />
            Bulk PNG ZIP
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => handleBulk('svg-zip')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-teal-600" />
            Bulk SVG ZIP
          </button>
        </div>
      }
    >
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 mb-6 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm text-emerald-950">
          <strong>Permanent QR Architecture:</strong> Every QR code encodes your own permanent database-backed URL (e.g.{' '}
          <code className="bg-white px-1.5 py-0.5 rounded border border-emerald-200">
            /product/SAMF-143-0001
          </code>
          ). No third-party QR shortener or expiring redirect service is used. Editing product details never alters the QR code.
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by QR code ID, product, or company..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <span className="text-xs text-slate-500">
            {filtered.length} permanent QR codes registered
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={() =>
                      setSelectedIds(
                        selectedIds.length === filtered.length
                          ? []
                          : filtered.map((q) => q.product_id)
                      )
                    }
                  />
                </th>
                <th className="py-3 px-4">QR Code ID</th>
                <th className="py-3 px-4">Product &amp; Company</th>
                <th className="py-3 px-4">Permanent Public URL</th>
                <th className="py-3 px-4">Scans</th>
                <th className="py-3 px-4 text-right">Downloads &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading QR records...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No QR codes found.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.product_id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(item.product_id)
                              ? prev.filter((x) => x !== item.product_id)
                              : [...prev, item.product_id]
                          )
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-sky-50 text-[#0f2b5b] border border-sky-200">
                        {item.qr_code_id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-slate-900">{item.product_name}</p>
                      <p className="text-xs text-slate-500">{item.company_name}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <a
                        href={`/product/${item.public_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-sky-700 hover:underline max-w-[260px] truncate"
                      >
                        {item.public_url}
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{item.total_scans}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setModalProductId(item.product_id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0f2b5b] text-white text-xs font-semibold hover:bg-[#173d7a]"
                        >
                          <QrCode className="w-3.5 h-3.5" /> Preview / Print
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(`/api/qr/${item.product_id}/download?format=png`, `${item.qr_code_id}.png`)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                        >
                          PNG
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(`/api/qr/${item.product_id}/download?format=svg`, `${item.qr_code_id}.svg`)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                        >
                          SVG
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadBlob(`/api/qr/${item.product_id}/download?format=pdf`, `${item.qr_code_id}_Label.pdf`)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                        >
                          PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <QRModal
        productId={modalProductId}
        onClose={() => setModalProductId(null)}
        onRegenerated={loadQrCodes}
      />
    </AdminLayout>
  );
}
