import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Search, Eye, QrCode, Edit, Trash2, Package, FileDown, Download } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import QRModal from '../../components/QRModal.jsx';
import { apiRequest, downloadBlob } from '../../api/client.js';

const CATEGORIES = [
  'Biostimulant',
  'Micronutrient',
  'Fertilizer',
  'Organic Fertilizer',
  'Bio-Fertilizer',
  'Plant Growth Regulator',
  'Soil Conditioner',
  'Other',
];

export default function ProductListPage() {
  const location = useLocation();
  const basePath = location.pathname.startsWith('/customer') ? '/customer' : '/admin';
  const [products, setProducts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [companyId, setCompanyId] = useState('all');
  const [status, setStatus] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [qrModalProductId, setQrModalProductId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);
      if (companyId !== 'all') params.set('companyId', companyId);
      if (status !== 'all') params.set('status', status);

      const [prodRes, coRes] = await Promise.all([
        apiRequest(`/api/products?${params.toString()}`),
        apiRequest('/api/companies'),
      ]);
      setProducts(prodRes.products || []);
      setCompanies(coRes.companies || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [category, companyId, status]);

  const handleBulk = async (format) => {
    const ids = selectedIds.length > 0 ? selectedIds : products.map((p) => p.id);
    if (ids.length === 0) return;
    await downloadBlob(
      '/api/qr/bulk-download',
      format === 'pdf' ? 'Bulk_Product_QR_Labels.pdf' : 'Bulk_Product_QR_Codes.zip',
      { method: 'POST', body: JSON.stringify({ productIds: ids, format }) }
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/products/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      await loadProducts();
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout
      title="All Registered Products"
      subtitle="Search, filter, edit, or download permanent QR codes for your product catalog"
      actions={
        <Link
          to={`${basePath}/products/new`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </Link>
      }
    >
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadProducts();
            }}
            className="flex flex-wrap items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product name, technical name, or QR ID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <select
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="discontinued">Discontinued</option>
            </select>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              Apply
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-slate-500">
              Showing <strong>{products.length}</strong> products
              {selectedIds.length > 0 ? ` • ${selectedIds.length} selected` : ''}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={products.length === 0}
                onClick={() => handleBulk('pdf')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5 text-teal-600" />
                Bulk PDF Labels
              </button>
              <button
                type="button"
                disabled={products.length === 0}
                onClick={() => handleBulk('png-zip')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-sky-600" />
                Bulk PNG ZIP
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={products.length > 0 && selectedIds.length === products.length}
                    onChange={() =>
                      setSelectedIds(
                        selectedIds.length === products.length ? [] : products.map((p) => p.id)
                      )
                    }
                  />
                </th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Company</th>
                <th className="py-3 px-4">QR Code</th>
                <th className="py-3 px-4">Category / Pack</th>
                <th className="py-3 px-4">Scans</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No products found.
                  </td>
                </tr>
              ) : (
                products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                          )
                        }
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="w-10 h-10 rounded-lg object-contain border border-slate-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-900 truncate">{p.name}</p>
                            {p.status === 'discontinued' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                                Discontinued
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 truncate">{p.technical_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[180px] truncate">
                      {p.company_name}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-sky-50 text-[#0f2b5b] border border-sky-200">
                        {p.qr_code_id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      <p className="font-semibold">{p.category}</p>
                      <p className="text-slate-500">{p.packing_size || '-'}</p>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{p.total_scans ?? 0}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`/product/${p.public_id}`}
                          target="_blank"
                          rel="noreferrer"
                          title="View Public Page"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          <Eye className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setQrModalProductId(p.id)}
                          title="Manage & Download QR"
                          className="p-2 rounded-lg border border-sky-200 bg-sky-50 text-[#0f2b5b] hover:bg-sky-100"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <Link
                          to={`${basePath}/products/${p.id}/edit`}
                          title="Edit Product"
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(p)}
                          title="Delete Product"
                          className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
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

      <QRModal productId={qrModalProductId} onClose={() => setQrModalProductId(null)} onRegenerated={loadProducts} />
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Delete "${deleteTarget?.name}" (${deleteTarget?.qr_code_id}) permanently?`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
