import { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation, Link } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Upload,
  Save,
  ArrowLeft,
  Package,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiRequest } from '../../api/client.js';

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

const EMPTY_FORM = {
  company_id: '',
  name: '',
  image_url: '',
  category: 'Biostimulant',
  technical_name: '',
  packing_size: '',
  description: '',
  specifications_text: '',
  manufacturing_date: '',
  batch_number: '',
  status: 'active',
  manufactured_by: '',
  manufacturer_address: '',
  marketed_by: '',
  marketing_address: '',
  licence_number: '',
  registration_number: '',
  gazette_notification_number: '',
  gazette_date: '',
  state_registration_number: '',
  cin_number: '',
  customer_care_phone: '',
  customer_care_email: '',
  website_url: '',
  compositions: [],
  crop_recommendations: [],
  safety_information: {
    directions_of_use: '',
    standard_instructions: '',
    precautions: '',
    antidote_first_aid: '',
    storage_instructions: '',
  },
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/customer') ? '/customer' : '/admin';

  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [qrInfo, setQrInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState('');

  const applyCompanyDefaults = (company, currentForm) => ({
    ...currentForm,
    company_id: company.id,
    manufactured_by: company.name || '',
    manufacturer_address: company.address || '',
    marketed_by: company.marketing_company_details || company.name || '',
    marketing_address: company.address || '',
    licence_number: company.licence_number || '',
    registration_number: company.registration_number || '',
    gazette_notification_number: company.gazette_notification_number || '',
    gazette_date: company.gazette_date || '',
    state_registration_number: company.state_registration_number || '',
    cin_number: company.cin_number || '',
    customer_care_phone: company.customer_care_phone || '',
    customer_care_email: company.customer_care_email || '',
    website_url: company.website_url || '',
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const coRes = await apiRequest('/api/companies');
        const coList = coRes.companies || [];
        setCompanies(coList);

        if (isEdit) {
          const prodRes = await apiRequest(`/api/products/${id}`);
          const p = prodRes.product;
          setQrInfo(p.qr_code);
          setForm({
            company_id: p.company_id,
            name: p.name || '',
            image_url: p.image_url || '',
            category: p.category || 'Biostimulant',
            technical_name: p.technical_name || '',
            packing_size: p.packing_size || '',
            description: p.description || '',
            specifications_text: p.specifications_text || '',
            manufacturing_date: p.manufacturing_date || '',
            batch_number: p.batch_number || '',
            status: p.status || 'active',
            manufactured_by: p.manufactured_by || '',
            manufacturer_address: p.manufacturer_address || '',
            marketed_by: p.marketed_by || '',
            marketing_address: p.marketing_address || '',
            licence_number: p.licence_number || '',
            registration_number: p.registration_number || '',
            gazette_notification_number: p.gazette_notification_number || '',
            gazette_date: p.gazette_date || '',
            state_registration_number: p.state_registration_number || '',
            cin_number: p.cin_number || '',
            customer_care_phone: p.customer_care_phone || '',
            customer_care_email: p.customer_care_email || '',
            website_url: p.website_url || '',
            compositions:
              p.compositions?.length > 0
                ? p.compositions
                : [{ ingredient_name: '', percentage: '', measurement_unit: '%', additional_details: '' }],
            crop_recommendations:
              p.crop_recommendations?.length > 0
                ? p.crop_recommendations
                : [
                    {
                      crop_name: '',
                      recommended_dosage: '',
                      application_method: '',
                      number_of_applications: '',
                      application_timing: '',
                      water_quantity: '',
                      additional_instructions: '',
                    },
                  ],
            safety_information: {
              directions_of_use: p.safety_information?.directions_of_use || '',
              standard_instructions: p.safety_information?.standard_instructions || '',
              precautions: p.safety_information?.precautions || '',
              antidote_first_aid: p.safety_information?.antidote_first_aid || '',
              storage_instructions: p.safety_information?.storage_instructions || '',
            },
          });
        } else if (coList.length > 0) {
          const defaultCo = coList.find((c) => c.is_default) || coList[0];
          setForm(applyCompanyDefaults(defaultCo, EMPTY_FORM));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isEdit]);

  const handleCompanyChange = (companyId) => {
    const found = companies.find((c) => String(c.id) === String(companyId));
    if (!found) {
      setForm((prev) => ({ ...prev, company_id: companyId }));
      return;
    }
    if (!isEdit) {
      setForm((prev) => applyCompanyDefaults(found, prev));
    } else {
      setForm((prev) => ({ ...prev, company_id: found.id }));
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest('/api/products/upload-image', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, image_url: res.url }));
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const updateArrayItem = (arrayKey, idx, field, value) => {
    setForm((prev) => {
      const copy = [...prev[arrayKey]];
      copy[idx] = { ...copy[idx], [field]: value };
      return { ...prev, [arrayKey]: copy };
    });
  };

  const addArrayItem = (arrayKey, template) => {
    setForm((prev) => ({ ...prev, [arrayKey]: [...prev[arrayKey], template] }));
  };

  const removeArrayItem = (arrayKey, idx) => {
    setForm((prev) => {
      const next = prev[arrayKey].filter((_, i) => i !== idx);
      return { ...prev, [arrayKey]: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (isEdit) {
        await apiRequest(`/api/products/${id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        navigate(`${basePath}/products`);
      } else {
        const res = await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        navigate(`${basePath}/qr-codes?highlight=${res.product.id}`);
      }
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout title={isEdit ? 'Edit Product' : 'Add New Product'}>
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Loading product form...
        </div>
      </AdminLayout>
    );
  }

  if (!isEdit && companies.length === 0) {
    return (
      <AdminLayout
        title="Add New Product"
        subtitle="A company profile is required before creating sub-products and QR codes"
      >
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-xl mx-auto text-center space-y-4">
          <Package className="w-10 h-10 text-[#0f2b5b] mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Create Your Company Profile First</h2>
          <p className="text-sm text-slate-600">
            Please register your company name, logo, and compliance details first. Your company name and logo will appear automatically on every product verification page.
          </p>
          <Link
            to={`${basePath}/companies`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
          >
            Go to Company Profile →
          </Link>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title={isEdit ? `Edit Product: ${form.name}` : 'Add New Product'}
      subtitle={
        isEdit
          ? `Permanent QR Code ${qrInfo?.qr_code_id || ''} remains unchanged on update`
          : 'Complete agricultural product registration — generates a permanent QR code automatically'
      }
      actions={
        <Link
          to={`${basePath}/products`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Products
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {isEdit && qrInfo && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-emerald-900 text-sm">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>
                Permanent QR Code <strong>{qrInfo.qr_code_id}</strong> &amp; URL{' '}
                <code className="text-xs bg-white px-2 py-0.5 rounded border border-emerald-200">
                  {qrInfo.public_url}
                </code>{' '}
                will remain identical after saving edits.
              </span>
            </div>
            <a
              href={`/product/${qrInfo.qr_code_id}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-emerald-800 underline"
            >
              Preview Public Page →
            </a>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        {/* Section A: Basic Product Information */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">A. Basic Product Information</h2>
              <p className="text-xs text-slate-500">Core identity, image, category, and batch details</p>
            </div>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${
                form.status === 'discontinued'
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800'
              }`}
            >
              <option value="active">Status: Active</option>
              <option value="discontinued">Status: Discontinued</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Company Profile *
              </label>
              <select
                required
                value={form.company_id}
                onChange={(e) => handleCompanyChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Select Company</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.qr_prefix})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. BIO 330"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Product Category *
              </label>
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Technical Name
              </label>
              <input
                type="text"
                value={form.technical_name}
                onChange={(e) => setForm({ ...form, technical_name: e.target.value })}
                placeholder="e.g. Basil Oil (Eugenol) 2% (Liquid)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Packing Size
              </label>
              <input
                type="text"
                value={form.packing_size}
                onChange={(e) => setForm({ ...form, packing_size: e.target.value })}
                placeholder="e.g. 1 Litre / 500 ml"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Batch Number (Optional)
              </label>
              <input
                type="text"
                value={form.batch_number}
                onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
                placeholder="e.g. SB-BIO330-2601"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Manufacturing Date (Optional)
              </label>
              <input
                type="date"
                value={form.manufacturing_date}
                onChange={(e) => setForm({ ...form, manufacturing_date: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Product Image
              </label>
              <div className="flex flex-wrap items-center gap-4">
                {form.image_url ? (
                  <img
                    src={form.image_url}
                    alt="Product Preview"
                    className="w-16 h-16 rounded-xl object-contain border border-slate-200 bg-slate-50 p-1"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-slate-400">
                    <Package className="w-6 h-6" />
                  </div>
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <Upload className="w-4 h-4" />
                  {uploadingImage ? 'Uploading...' : 'Upload Product Photo'}
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <input
                  type="text"
                  value={form.image_url}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                  placeholder="Or paste image URL"
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section B: Product Description (Description + Gazette + Composition + Crop & Application) */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-bold text-slate-900">B. Product Description</h2>
            <p className="text-xs text-slate-500">
              Product description and gazette notification details
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-1.5">
                Product Description
              </label>
              <textarea
                rows={5}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter complete product overview, details, specifications, and agronomic benefits..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f2b5b]/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Gazette Notification Number
                </label>
                <input
                  type="text"
                  value={form.gazette_notification_number}
                  onChange={(e) => setForm({ ...form, gazette_notification_number: e.target.value })}
                  placeholder="Enter Gazette Notification No. (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Gazette Date
                </label>
                <input
                  type="date"
                  value={form.gazette_date}
                  onChange={(e) => setForm({ ...form, gazette_date: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Section C: Manufacturer & Compliance */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">C. Manufacturer &amp; Compliance</h2>
              <p className="text-xs text-slate-500">Statutory registration, licence, and manufacturing/marketing entities</p>
            </div>
            {form.company_id && (
              <button
                type="button"
                onClick={() => {
                  const co = companies.find((c) => String(c.id) === String(form.company_id));
                  if (co) setForm((prev) => applyCompanyDefaults(co, prev));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                Copy from Company Profile
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Manufactured By</label>
              <input
                type="text"
                value={form.manufactured_by}
                onChange={(e) => setForm({ ...form, manufactured_by: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Marketed By</label>
              <input
                type="text"
                value={form.marketed_by}
                onChange={(e) => setForm({ ...form, marketed_by: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Manufacturer Address</label>
              <textarea
                rows={2}
                value={form.manufacturer_address}
                onChange={(e) => setForm({ ...form, manufacturer_address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Marketing Address</label>
              <textarea
                rows={2}
                value={form.marketing_address}
                onChange={(e) => setForm({ ...form, marketing_address: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Licence Number</label>
              <input
                type="text"
                value={form.licence_number}
                onChange={(e) => setForm({ ...form, licence_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Registration Number</label>
              <input
                type="text"
                value={form.registration_number}
                onChange={(e) => setForm({ ...form, registration_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">State Registration Number</label>
              <input
                type="text"
                value={form.state_registration_number}
                onChange={(e) => setForm({ ...form, state_registration_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">CIN Number</label>
              <input
                type="text"
                value={form.cin_number}
                onChange={(e) => setForm({ ...form, cin_number: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Section F: Usage and Safety Information */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-bold text-slate-900">D. Usage &amp; Safety Information</h2>
            <p className="text-xs text-slate-500">Color-coded safety &amp; handling cards displayed on the public verification page</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-amber-800 mb-1">Directions of Use</label>
              <textarea
                rows={3}
                value={form.safety_information.directions_of_use}
                onChange={(e) =>
                  setForm({
                    ...form,
                    safety_information: { ...form.safety_information, directions_of_use: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-sky-800 mb-1">Standard Instructions</label>
              <textarea
                rows={3}
                value={form.safety_information.standard_instructions}
                onChange={(e) =>
                  setForm({
                    ...form,
                    safety_information: { ...form.safety_information, standard_instructions: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-sky-200 bg-sky-50/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-orange-800 mb-1">Precautions</label>
              <textarea
                rows={3}
                value={form.safety_information.precautions}
                onChange={(e) =>
                  setForm({
                    ...form,
                    safety_information: { ...form.safety_information, precautions: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-orange-200 bg-orange-50/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-rose-800 mb-1">Antidote / First Aid</label>
              <textarea
                rows={3}
                value={form.safety_information.antidote_first_aid}
                onChange={(e) =>
                  setForm({
                    ...form,
                    safety_information: { ...form.safety_information, antidote_first_aid: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/40 text-sm"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-teal-800 mb-1">Storage Instructions</label>
              <textarea
                rows={2}
                value={form.safety_information.storage_instructions}
                onChange={(e) =>
                  setForm({
                    ...form,
                    safety_information: { ...form.safety_information, storage_instructions: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50/40 text-sm"
              />
            </div>
          </div>
        </section>

        {/* Section G: Customer Support */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h2 className="text-base font-bold text-slate-900">E. Customer Support</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Contact Phone Number</label>
              <input
                type="text"
                value={form.customer_care_phone}
                onChange={(e) => setForm({ ...form, customer_care_phone: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email Address</label>
              <input
                type="email"
                value={form.customer_care_email}
                onChange={(e) => setForm({ ...form, customer_care_email: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Website</label>
              <input
                type="text"
                value={form.website_url}
                onChange={(e) => setForm({ ...form, website_url: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3 pb-6">
          <Link
            to={`${basePath}/products`}
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-bold hover:bg-[#173d7a] disabled:opacity-60 shadow-sm"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : isEdit ? 'Save Changes (Keep Same QR)' : 'Save Product & Generate QR'}
          </button>
        </div>
      </form>
    </AdminLayout>
  );
}
