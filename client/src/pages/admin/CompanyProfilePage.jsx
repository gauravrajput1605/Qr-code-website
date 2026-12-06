import { useEffect, useState } from 'react';
import { Building2, Plus, Upload, CheckCircle2, Trash2, Edit2, Search, User } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import ConfirmModal from '../../components/ConfirmModal.jsx';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

const EMPTY_COMPANY = {
  owner_user_id: '',
  name: '',
  logo_url: '',
  address: '',
  manufacturer_details: '',
  marketing_company_details: '',
  licence_number: '',
  registration_number: '',
  gazette_notification_number: '',
  gazette_date: '',
  state_registration_number: '',
  cin_number: '',
  customer_care_phone: '',
  customer_care_email: '',
  website_url: '',
  qr_prefix: 'SAMF-143',
  is_default: false,
};

export default function CompanyProfilePage() {
  const { isAdmin } = useAuth();
  const [companies, setCompanies] = useState([]);
  const [users, setUsers] = useState([]);
  const [companySearch, setCompanySearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(EMPTY_COMPANY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCompanies = async (selectCompanyId = null) => {
    setLoading(true);
    try {
      const data = await apiRequest('/api/companies');
      const list = data.companies || [];
      setCompanies(list);
      if (isAdmin) {
        try {
          const uData = await apiRequest('/api/users');
          setUsers(uData.users || []);
        } catch {
          // ignore
        }
      }
      if (selectCompanyId) {
        const found = list.find((c) => c.id === selectCompanyId);
        if (found) {
          setSelectedId(found.id);
          setForm({ ...found, owner_user_id: found.owner_user_id ?? '', is_default: Boolean(found.is_default) });
        }
      } else if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
        setForm({ ...list[0], owner_user_id: list[0].owner_user_id ?? '', is_default: Boolean(list[0].is_default) });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, []);

  const handleSelectCompany = (company) => {
    setSelectedId(company.id);
    setForm({ ...company, owner_user_id: company.owner_user_id ?? '', is_default: Boolean(company.is_default) });
    setMessage('');
    setError('');
  };

  const handleNewCompany = () => {
    setSelectedId('new');
    setForm({ ...EMPTY_COMPANY, qr_prefix: `CO-${companies.length + 1}01` });
    setMessage('');
    setError('');
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest('/api/companies/upload-logo', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({ ...prev, logo_url: res.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      if (selectedId === 'new' || !selectedId) {
        const res = await apiRequest('/api/companies', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setMessage('New company registered successfully.');
        await loadCompanies(res.company.id);
      } else {
        const res = await apiRequest(`/api/companies/${selectedId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        setMessage('Company profile updated. All linked public product verification pages reflect the updated company header.');
        await loadCompanies(res.company.id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/api/companies/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSelectedId(null);
      await loadCompanies();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <AdminLayout
      title="Company Profile Management"
      subtitle="Register and manage one or multiple agricultural companies, logos, licences, and QR prefixes"
      actions={
        <button
          type="button"
          onClick={handleNewCompany}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
        >
          <Plus className="w-4 h-4" />
          Add New Company
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left List of Registered Companies */}
        <div className="lg:col-span-4 space-y-3">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Registered Companies ({companies.length})
            </h2>
            {isAdmin && (
              <div className="relative mb-3">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                  placeholder="Search company or owner..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
            )}
            {loading ? (
              <p className="text-sm text-slate-500 py-4">Loading companies...</p>
            ) : (
              <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                {companies
                  .filter((c) => {
                    if (!companySearch.trim()) return true;
                    const q = companySearch.trim().toLowerCase();
                    return (
                      c.name.toLowerCase().includes(q) ||
                      (c.owner_name || '').toLowerCase().includes(q) ||
                      (c.owner_email || '').toLowerCase().includes(q)
                    );
                  })
                  .map((c) => {
                  const active = selectedId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => handleSelectCompany(c)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#0f2b5b] bg-sky-50/60'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {c.logo_url ? (
                          <img
                            src={c.logo_url}
                            alt={c.name}
                            className="w-11 h-11 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                            <Building2 className="w-5 h-5" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-sm text-slate-900 truncate">{c.name}</p>
                            {Boolean(c.is_default) && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Prefix: <span className="font-mono font-semibold">{c.qr_prefix}</span> •{' '}
                            {c.product_count ?? 0} products
                          </p>
                          {isAdmin && (
                            <p className="text-[11px] text-sky-700 mt-1 flex items-center gap-1 truncate">
                              <User className="w-3 h-3 shrink-0" />
                              {c.owner_email ? `${c.owner_name} (${c.owner_email})` : 'System / Admin'}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-8">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2.5">
                <Edit2 className="w-5 h-5 text-[#0f2b5b]" />
                <h2 className="text-base font-bold text-slate-900">
                  {selectedId === 'new' ? 'Register New Company' : 'Edit Company Details'}
                </h2>
              </div>
              {selectedId && selectedId !== 'new' && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(companies.find((c) => c.id === selectedId))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 border border-rose-200 hover:bg-rose-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>

            {message && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {error}
              </div>
            )}

            {/* Logo Upload + Company Name */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-2">
                  Company Logo
                </label>
                <div className="flex items-center gap-3">
                  {form.logo_url ? (
                    <img
                      src={form.logo_url}
                      alt="Company Logo"
                      className="w-16 h-16 rounded-xl object-contain border border-slate-200 bg-slate-50 p-1"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                      <Building2 className="w-6 h-6" />
                    </div>
                  )}
                  <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Company Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="Starbiz Agrotech Micronutrient and Fertilizer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  QR ID Prefix *
                </label>
                <input
                  type="text"
                  required
                  value={form.qr_prefix}
                  onChange={(e) => updateField('qr_prefix', e.target.value.toUpperCase())}
                  placeholder="AGRO-101"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
                />
              </div>
            </div>

            {isAdmin && users.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Assigned Account Owner (Customer / Admin Login)
                </label>
                <select
                  value={form.owner_user_id ?? ''}
                  onChange={(e) => updateField('owner_user_id', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="">System / Admin Managed</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email}) — {u.role}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Company Registered Address
              </label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Manufacturer Details
                </label>
                <textarea
                  rows={2}
                  value={form.manufacturer_details}
                  onChange={(e) => updateField('manufacturer_details', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Marketing Company Details
                </label>
                <textarea
                  rows={2}
                  value={form.marketing_company_details}
                  onChange={(e) => updateField('marketing_company_details', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Licence Number
                </label>
                <input
                  type="text"
                  value={form.licence_number}
                  onChange={(e) => updateField('licence_number', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Registration Number
                </label>
                <input
                  type="text"
                  value={form.registration_number}
                  onChange={(e) => updateField('registration_number', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  State Registration Number
                </label>
                <input
                  type="text"
                  value={form.state_registration_number}
                  onChange={(e) => updateField('state_registration_number', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  CIN Number (Optional)
                </label>
                <input
                  type="text"
                  value={form.cin_number}
                  onChange={(e) => updateField('cin_number', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Customer Care Phone
                </label>
                <input
                  type="text"
                  value={form.customer_care_phone}
                  onChange={(e) => updateField('customer_care_phone', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Customer Care Email
                </label>
                <input
                  type="email"
                  value={form.customer_care_email}
                  onChange={(e) => updateField('customer_care_email', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Website URL
                </label>
                <input
                  type="text"
                  value={form.website_url}
                  onChange={(e) => updateField('website_url', e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_default}
                  onChange={(e) => updateField('is_default', e.target.checked)}
                  className="rounded border-slate-300"
                />
                Set as default company for new products
              </label>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a] disabled:opacity-60"
              >
                {saving ? 'Saving...' : selectedId === 'new' ? 'Register Company' : 'Save Company Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Company"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Companies with existing products cannot be deleted.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
