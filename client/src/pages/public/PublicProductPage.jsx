import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  ScanLine,
  Clock,
  Phone,
  Mail,
  Globe,
  BookOpen,
  ClipboardList,
  ShieldAlert,
  HeartPulse,
  Archive,
  Factory,
  Store,
  Sprout,
  Package,
} from 'lucide-react';
import { apiRequest } from '../../api/client.js';

function formatDateTime(val) {
  if (!val) return 'First scan recorded just now';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(val) {
  if (!val) return '-';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function PublicProductPage() {
  const { publicId } = useParams();
  const [product, setProduct] = useState(null);
  const [platformName, setPlatformName] = useState('Starbiz Agrotech Verification');
  const [scanStats, setScanStats] = useState({ total_scans: 0, last_scanned_at: null });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const scanTriggeredRef = useRef(false);

  useEffect(() => {
    let active = true;
    scanTriggeredRef.current = false;

    const loadProductAndTrackScan = async () => {
      setLoading(true);
      setNotFound(false);
      setError('');

      try {
        const res = await apiRequest(`/api/public/products/${encodeURIComponent(publicId)}`);
        if (!active) return;

        const prod = res.product;
        setProduct(prod);
        setPlatformName(res.platform_name || prod.company?.name || 'Product Verification');
        setScanStats({
          total_scans: Number(prod.qr_code?.total_scans || 0),
          last_scanned_at: prod.qr_code?.last_scanned_at || null,
        });

        // Avoid counting ordinary browser page reloads as new scans
        const navEntry = performance.getEntriesByType?.('navigation')?.[0];
        const isPageReload = navEntry?.type === 'reload';
        const sessionKey = `agri_qr_scanned_${prod.public_id}`;
        const alreadyScannedInTab = sessionStorage.getItem(sessionKey) === '1';

        if (!scanTriggeredRef.current && !(isPageReload && alreadyScannedInTab)) {
          scanTriggeredRef.current = true;
          try {
            const scanRes = await apiRequest(
              `/api/public/products/${encodeURIComponent(prod.public_id)}/scan`,
              { method: 'POST' }
            );
            if (!active) return;
            sessionStorage.setItem(sessionKey, '1');
            setScanStats({
              total_scans: Number(scanRes.total_scans ?? prod.qr_code?.total_scans ?? 0),
              last_scanned_at: scanRes.last_scanned_at || prod.qr_code?.last_scanned_at || null,
            });
          } catch {
            // Non-fatal if scan logging fails
          }
        }
      } catch (err) {
        if (!active) return;
        if (err.status === 404) {
          setNotFound(true);
        } else {
          setError(err.message || 'Unable to load product verification record.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProductAndTrackScan();
    return () => {
      active = false;
    };
  }, [publicId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center shadow-sm">
          <div className="w-10 h-10 border-4 border-[#0f2b5b] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-700">Verifying Product Authenticity...</p>
          <p className="text-xs text-slate-500 mt-1 font-mono">{publicId}</p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-rose-200 shadow-md max-w-md w-full overflow-hidden text-center">
          <div className="bg-rose-700 text-white p-6">
            <AlertTriangle className="w-12 h-12 mx-auto mb-2 text-rose-100" />
            <h1 className="text-lg font-bold">Product Record Not Found</h1>
            <p className="text-xs text-rose-100 mt-1">Verification Code: {publicId}</p>
          </div>
          <div className="p-6 space-y-4">
            <p className="text-sm text-slate-600">
              We could not find an authentic registered product matching this QR code ID. Please check the code on the packaging or contact customer care.
            </p>
            <Link
              to="/"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
            >
              Try Another QR Code
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-md w-full text-center">
          <p className="text-sm text-rose-600 font-semibold">{error || 'Unable to load product.'}</p>
        </div>
      </div>
    );
  }

  const company = product.company || {};
  const safety = product.safety_information || {};
  const isDiscontinued = product.status === 'discontinued';
  const qrNumber = product.qr_code?.qr_code_id || product.public_id;

  const phone = product.customer_care_phone || company.customer_care_phone;
  const email = product.customer_care_email || company.customer_care_email;
  const website = product.website_url || company.website_url;

  return (
    <div className="min-h-screen bg-slate-100 sm:py-6 sm:px-4">
      <div className="max-w-2xl mx-auto bg-white sm:rounded-2xl sm:shadow-lg sm:border sm:border-slate-200 overflow-hidden">
        {/* 1. DARK BLUE COMPANY HEADER */}
        <header className="bg-[#0f2b5b] text-white px-4 sm:px-6 py-5">
          <div className="flex items-start gap-3.5 sm:gap-4">
            {company.logo_url ? (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white p-1.5 shrink-0 flex items-center justify-center shadow-sm">
                <img
                  src={company.logo_url}
                  alt={company.name}
                  className="w-full h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-white/10 border border-white/20 shrink-0 flex items-center justify-center">
                <ShieldCheck className="w-8 h-8 text-emerald-400" />
              </div>
            )}

            <div className="flex-1 min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold leading-tight tracking-tight text-white">
                {company.name || product.manufactured_by}
              </h1>
              <p className="text-[11px] sm:text-xs font-semibold tracking-widest uppercase text-sky-200 mt-1">
                PRODUCT VERIFICATION PORTAL
              </p>

              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold tracking-wide text-emerald-200">
                  GENUINE PRODUCT • VERIFIED &amp; AUTHENTICATED
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Discontinued Notice if Applicable */}
        {isDiscontinued && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3 flex items-start gap-2.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <strong>DISCONTINUED PRODUCT:</strong> This product batch is authentic in our registry, but the product has been marked as discontinued by the manufacturer.
            </div>
          </div>
        )}

        {/* 2. BLUE-TO-TURQUOISE SCAN INFORMATION BAR */}
        <div className="bg-gradient-to-r from-[#1d4ed8] to-[#0891b2] text-white px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                <ScanLine className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-sky-100 font-semibold">
                  Total Scans
                </p>
                <p className="text-base sm:text-lg font-extrabold leading-none">
                  {scanStats.total_scans.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-right">
              <Clock className="w-4 h-4 text-sky-100 hidden sm:block" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-sky-100 font-semibold">
                  Last Scanned
                </p>
                <p className="text-xs sm:text-sm font-semibold">
                  {formatDateTime(scanStats.last_scanned_at)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* MAIN WHITE CONTENT BODY */}
        <div className="p-4 sm:p-6 space-y-6 bg-white">
          {/* 3. PRODUCT INFORMATION */}
          <section className="border border-slate-200 rounded-2xl p-4 sm:p-5 bg-white shadow-2xs">
            <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex-1 min-w-0 space-y-3">
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0f2b5b] border border-sky-200 mb-1.5">
                    {product.category}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {product.name}
                  </h2>
                  {product.technical_name && (
                    <p className="text-sm font-medium text-slate-600 mt-0.5">
                      {product.technical_name}
                    </p>
                  )}
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 pt-2 border-t border-slate-100 text-sm">
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Unique QR Code Number
                    </dt>
                    <dd className="font-mono font-bold text-[#0f2b5b] text-sm mt-0.5">{qrNumber}</dd>
                  </div>

                  {product.packing_size && (
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Packing / Size
                      </dt>
                      <dd className="font-semibold text-slate-800 mt-0.5">{product.packing_size}</dd>
                    </div>
                  )}

                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Category
                    </dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{product.category}</dd>
                  </div>

                  {product.batch_number && (
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Batch Number
                      </dt>
                      <dd className="font-semibold text-slate-800 mt-0.5">{product.batch_number}</dd>
                    </div>
                  )}

                  {product.manufacturing_date && (
                    <div>
                      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Manufacturing Date
                      </dt>
                      <dd className="font-semibold text-slate-800 mt-0.5">
                        {formatDate(product.manufacturing_date)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Product Photograph on the right */}
              <div className="sm:w-36 md:w-44 shrink-0 self-center sm:self-start">
                {product.image_url ? (
                  <div className="w-36 h-40 sm:w-full sm:h-44 rounded-xl border border-slate-200 bg-slate-50 p-2 flex items-center justify-center">
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="w-36 h-36 sm:w-full sm:h-40 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-300">
                    <Package className="w-12 h-12" />
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 4. PRODUCT DESCRIPTION & GAZETTE NOTIFICATION */}
          {(product.description ||
            product.gazette_notification_number ||
            product.gazette_date) && (
            <section className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
                Product Description
              </h3>

              {product.description && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {product.description}
                </div>
              )}

              {(product.gazette_notification_number || product.gazette_date) && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="text-slate-600 font-semibold">Gazette Notification No.</span>
                  <span className="font-bold text-slate-900 text-right">
                    {[
                      product.gazette_notification_number,
                      product.gazette_date ? `(${formatDate(product.gazette_date)})` : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* 5. MANUFACTURER & COMPLIANCE SECTION */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
              Manufacturer &amp; Compliance
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {product.manufactured_by && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0f2b5b] mb-1">
                    <Factory className="w-4 h-4" />
                    Manufactured By
                  </div>
                  <p className="text-sm font-bold text-slate-900">{product.manufactured_by}</p>
                  {product.manufacturer_address && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {product.manufacturer_address}
                    </p>
                  )}
                </div>
              )}

              {product.marketed_by && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0f2b5b] mb-1">
                    <Store className="w-4 h-4" />
                    Marketed By
                  </div>
                  <p className="text-sm font-bold text-slate-900">{product.marketed_by}</p>
                  {product.marketing_address && (
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {product.marketing_address}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 text-xs sm:text-sm">
              {product.licence_number && (
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="text-slate-500 font-medium">Licence Number</span>
                  <span className="font-semibold text-slate-900 text-right">{product.licence_number}</span>
                </div>
              )}
              {product.registration_number && (
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="text-slate-500 font-medium">Registration Number</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {product.registration_number}
                  </span>
                </div>
              )}
              {product.state_registration_number && (
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="text-slate-500 font-medium">State Registration Number</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {product.state_registration_number}
                  </span>
                </div>
              )}
              {product.cin_number && (
                <div className="flex justify-between gap-3 px-4 py-2.5">
                  <span className="text-slate-500 font-medium">CIN Number</span>
                  <span className="font-semibold text-slate-900 text-right">{product.cin_number}</span>
                </div>
              )}
            </div>
          </section>

          {/* 6. CUSTOMER CARE SECTION */}
          {(phone || email || website) && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
                Customer Care
              </h3>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 space-y-2.5">
                {phone && (
                  <a
                    href={`tel:${phone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-3 text-sm font-semibold text-[#0f2b5b] hover:underline"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white border border-sky-200 flex items-center justify-center shrink-0">
                      <Phone className="w-4 h-4 text-sky-700" />
                    </span>
                    <span>{phone}</span>
                  </a>
                )}
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="flex items-center gap-3 text-sm font-semibold text-[#0f2b5b] hover:underline break-all"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white border border-sky-200 flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4 text-sky-700" />
                    </span>
                    <span>{email}</span>
                  </a>
                )}
                {website && (
                  <a
                    href={website.startsWith('http') ? website : `https://${website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 text-sm font-semibold text-[#0f2b5b] hover:underline break-all"
                  >
                    <span className="w-8 h-8 rounded-lg bg-white border border-sky-200 flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4 text-sky-700" />
                    </span>
                    <span>{website}</span>
                  </a>
                )}
              </div>
            </section>
          )}

          {/* 7. USAGE & SAFETY INFORMATION */}
          {(safety.directions_of_use ||
            safety.standard_instructions ||
            safety.precautions ||
            safety.antidote_first_aid ||
            safety.storage_instructions) && (
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg">
                Usage &amp; Safety Information
              </h3>

              {safety.directions_of_use && (
                <div className="rounded-xl bg-yellow-50 border border-yellow-200 border-l-4 border-l-yellow-500 p-4">
                  <div className="flex items-center gap-2 text-yellow-900 font-bold text-sm mb-1">
                    <BookOpen className="w-4 h-4 text-yellow-700" />
                    Directions of Use
                  </div>
                  <p className="text-xs sm:text-sm text-yellow-950/90 leading-relaxed whitespace-pre-line">
                    {safety.directions_of_use}
                  </p>
                </div>
              )}

              {safety.standard_instructions && (
                <div className="rounded-xl bg-blue-50 border border-blue-200 border-l-4 border-l-blue-500 p-4">
                  <div className="flex items-center gap-2 text-blue-900 font-bold text-sm mb-1">
                    <ClipboardList className="w-4 h-4 text-blue-700" />
                    Standard Instructions
                  </div>
                  <p className="text-xs sm:text-sm text-blue-950/90 leading-relaxed whitespace-pre-line">
                    {safety.standard_instructions}
                  </p>
                </div>
              )}

              {safety.precautions && (
                <div className="rounded-xl bg-orange-50 border border-orange-200 border-l-4 border-l-orange-500 p-4">
                  <div className="flex items-center gap-2 text-orange-900 font-bold text-sm mb-1">
                    <ShieldAlert className="w-4 h-4 text-orange-700" />
                    Precaution
                  </div>
                  <p className="text-xs sm:text-sm text-orange-950/90 leading-relaxed whitespace-pre-line">
                    {safety.precautions}
                  </p>
                </div>
              )}

              {safety.antidote_first_aid && (
                <div className="rounded-xl bg-red-50 border border-red-200 border-l-4 border-l-red-500 p-4">
                  <div className="flex items-center gap-2 text-red-900 font-bold text-sm mb-1">
                    <HeartPulse className="w-4 h-4 text-red-700" />
                    Antidote / First Aid
                  </div>
                  <p className="text-xs sm:text-sm text-red-950/90 leading-relaxed whitespace-pre-line">
                    {safety.antidote_first_aid}
                  </p>
                </div>
              )}

              {safety.storage_instructions && (
                <div className="rounded-xl bg-teal-50 border border-teal-200 border-l-4 border-l-teal-500 p-4">
                  <div className="flex items-center gap-2 text-teal-900 font-bold text-sm mb-1">
                    <Archive className="w-4 h-4 text-teal-700" />
                    Storage Instructions
                  </div>
                  <p className="text-xs sm:text-sm text-teal-950/90 leading-relaxed whitespace-pre-line">
                    {safety.storage_instructions}
                  </p>
                </div>
              )}
            </section>
          )}
        </div>

        {/* 8. CLEAN FOOTER */}
        <footer className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-4 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-700">
            Powered by {platformName}
          </p>
          <p className="text-[11px] text-slate-500">
            Last updated: {formatDate(product.updated_at)}
          </p>
        </footer>
      </div>
    </div>
  );
}
