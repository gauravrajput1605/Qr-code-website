import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Package,
  QrCode,
  ScanLine,
  Plus,
  Search,
  Download,
  Edit,
  Trash2,
  Eye,
  FileDown,
  Building2,
  Users,
} from 'lucide-react';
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

export default function DashboardPage() {
  const location = useLocation();
  const isCustomerPortal = location.pathname.startsWith('/customer');
  const basePath = isCustomerPortal ? '/customer' : '/admin';

  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [companiesCount, setCompaniesCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [qrModalProductId, setQrModalProductId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'all') params.set('category', category);

      const [ovData, prodData, coData] = await Promise.all([
        apiRequest('/api/analytics/overview'),
        apiRequest(`/api/products?${params.toString()}`),
        apiRequest('/api/companies'),
      ]);
      setOverview(ovData);
      setProducts(prodData.products || []);
      setCompaniesCount((coData.companies || []).length);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === products.length && products.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const handleBulkDownload = async (format) => {
    const ids = selectedIds.length > 0 ? selectedIds : products.map((p) => p.id);
    if (ids.length === 0) return;
    const filename =
      format === 'pdf'
        ? 'Bulk_Product_QR_Labels.pdf'
        : 'Bulk_Product_QR_Codes.zip';
    await downloadBlob('/api/qr/bulk-download', filename, {
      method: 'POST',
      body: JSON.stringify({ productIds: ids, format }),
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/products/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      await loadData();
    } catch (err) {
      alert(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const summary = overview?.summary || {
    total_companies: 0,
    total_accounts: 0,
    total_customers: 0,
    active_customers: 0,
    suspended_accounts: 0,
    total_products: 0,
    total_qr_codes: 0,
    total_scans: 0,
    active_products: 0,
    discontinued_products: 0,
  };

  return (
    <AdminLayout
      title={isCustomerPortal ? 'Customer Dashboard' : 'Admin Dashboard'}
      subtitle={
        isCustomerPortal
          ? 'Manage your company profile, sub-products, permanent QR codes, and scan analytics'
          : 'Overview of registered agricultural products, permanent QR codes, and customer scans'
      }
      actions={
        <>
          {!isCustomerPortal && (
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              <Users className="w-4 h-4" />
              Registered Logins
            </Link>
          )}
          <Link
            to={`${basePath}/companies`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <Building2 className="w-4 h-4" />
            {isCustomerPortal ? 'My Company' : 'Manage Companies'}
          </Link>
          <Link
            to={`${basePath}/products/new`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </Link>
        </>
      }
    >
      {/* First-Time Customer Onboarding Banner */}
      {companiesCount === 0 && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0f2b5b]">
              Get Started: Create Your Company Profile First
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Step 1: Register your company name, logo, and compliance details → Step 2: Add your sub-products → Step 3: Generate &amp; download permanent QR codes.
            </p>
          </div>
          <Link
            to={`${basePath}/companies`}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
          >
            <Building2 className="w-4 h-4" />
            Create Company Profile
          </Link>
        </div>
      )}

      {/* KPI Stat Cards */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          isCustomerPortal ? 'lg:grid-cols-3' : 'lg:grid-cols-5'
        } gap-4 mb-6`}
      >
        {!isCustomerPortal && (
          <Link
            to="/admin/companies"
            className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between hover:border-[#0f2b5b] transition-colors"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Registered Companies
              </p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.total_companies}</p>
              <p className="text-xs text-[#0f2b5b] font-medium mt-1">Manage Companies →</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </Link>
        )}

        {!isCustomerPortal && (
          <Link
            to="/admin/users"
            className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between hover:border-[#0f2b5b] transition-colors"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Registered Logins
              </p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.total_customers}</p>
              <p className="text-xs text-slate-500 mt-1">
                {summary.active_customers} Active • {summary.suspended_accounts} Suspended
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </Link>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Registered Products
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.total_products}</p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.active_products} Active • {summary.discontinued_products} Discontinued
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0f2b5b] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Generated QR Codes
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.total_qr_codes}</p>
            <p className="text-xs text-emerald-600 font-medium mt-1">100% Permanent URLs</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total QR Scans
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{summary.total_scans}</p>
            <Link to={`${basePath}/analytics`} className="text-xs text-sky-600 hover:underline mt-1 inline-block">
              View Scan Analytics →
            </Link>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <ScanLine className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Admin Registered Companies Overview */}
      {!isCustomerPortal && overview?.recentCompanies?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Registered Companies ({summary.total_companies})
            </h2>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link to="/admin/users" className="text-slate-600 hover:text-[#0f2b5b] hover:underline">
                View All Logins ({summary.total_accounts})
              </Link>
              <Link to="/admin/companies" className="text-[#0f2b5b] hover:underline">
                Manage All Companies →
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {overview.recentCompanies.map((rc) => (
              <div
                key={rc.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100/70 text-[#0f2b5b]">
                      {rc.qr_prefix}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {rc.product_count} products • {rc.total_scans} scans
                    </span>
                  </div>
                  <p className="font-bold text-sm text-slate-900 mt-1.5 truncate">{rc.name}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    Owner: {rc.owner_email ? `${rc.owner_name} (${rc.owner_email})` : 'System / Admin'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recently Added Products Strip */}
      {overview?.recentProducts?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Recently Added Products
            </h2>
            <Link to={`${basePath}/products`} className="text-xs font-semibold text-[#0f2b5b] hover:underline">
              View All Products
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {overview.recentProducts.map((rp) => (
              <div
                key={rp.id}
                className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block text-[11px] font-mono font-bold text-[#0f2b5b] bg-sky-100/70 px-2 py-0.5 rounded">
                    {rp.qr_code_id}
                  </span>
                  <p className="font-bold text-sm text-slate-900 mt-1.5 truncate">{rp.name}</p>
                  <p className="text-xs text-slate-500 truncate">{rp.category}</p>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600 font-medium">{rp.total_scans ?? 0} scans</span>
                  <button
                    type="button"
                    onClick={() => setQrModalProductId(rp.id)}
                    className="text-[#0f2b5b] font-semibold hover:underline"
                  >
                    QR Code
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search, Filter & Bulk Actions + Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name or QR code (e.g. SAMF-143-0001)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
            >
              <option value="all">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={products.length === 0}
              onClick={() => handleBulkDownload('pdf')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4 text-teal-600" />
              Bulk QR PDF ({selectedIds.length > 0 ? selectedIds.length : 'All'})
            </button>
            <button
              type="button"
              disabled={products.length === 0}
              onClick={() => handleBulkDownload('png-zip')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-sky-600" />
              Bulk PNG ZIP ({selectedIds.length > 0 ? selectedIds.length : 'All'})
            </button>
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
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">QR Code ID</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Status</th>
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
                    No products matched your search criteria.
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleSelect(product.id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <Package className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{product.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {product.technical_name || product.company_name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-sky-50 text-[#0f2b5b] border border-sky-200">
                        {product.qr_code_id}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{product.category}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          product.status === 'discontinued'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {product.status === 'discontinued' ? 'Discontinued' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">
                      {product.total_scans ?? 0}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`/product/${product.public_id}`}
                          target="_blank"
                          rel="noreferrer"
                          title="View Public Verification Page"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Eye className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setQrModalProductId(product.id)}
                          title="Download / Print QR Code"
                          className="p-2 rounded-lg border border-sky-200 bg-sky-50 text-[#0f2b5b] hover:bg-sky-100"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                        <Link
                          to={`${basePath}/products/${product.id}/edit`}
                          title="Edit Product"
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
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

      <QRModal
        productId={qrModalProductId}
        onClose={() => setQrModalProductId(null)}
        onRegenerated={loadData}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.qr_code_id})? If this product is simply discontinued, editing its status to "Discontinued" preserves the QR link for customers.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
