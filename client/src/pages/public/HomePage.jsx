import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Building2, UserPlus, ArrowRight } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="bg-[#0f2b5b] text-white py-4 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold text-sm sm:text-base tracking-tight">
                Agricultural Product Verification Portal
              </p>
              <p className="text-[11px] text-sky-200 uppercase tracking-wider">
                Permanent QR Code Authentication System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/customer/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              Customer Login
            </Link>
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              Admin Login
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-3xl w-full grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Customer Portal Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden flex flex-col justify-between">
            <div>
              <div className="bg-gradient-to-r from-[#1d4ed8] to-[#0891b2] px-6 py-5 text-white">
                <Building2 className="w-8 h-8 mb-2 text-white/90" />
                <h1 className="text-lg font-extrabold">Customer Portal</h1>
                <p className="text-xs text-sky-100 mt-1">
                  Register your company, add your sub-products, fill product details, and generate permanent QR codes.
                </p>
              </div>
              <div className="p-6 text-sm text-slate-600 space-y-2">
                <p>• Create and manage your company profile &amp; logo</p>
                <p>• Add products &amp; custom specifications</p>
                <p>• Download PNG, SVG &amp; printable PDF QR labels</p>
              </div>
            </div>

            <div className="px-6 pb-6 flex flex-wrap gap-2.5">
              <Link
                to="/customer/login"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
              >
                Customer Login
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/customer/register"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50"
              >
                <UserPlus className="w-4 h-4" />
                Register
              </Link>
            </div>
          </div>

          {/* Admin Portal Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden flex flex-col justify-between">
            <div>
              <div className="bg-[#0f2b5b] px-6 py-5 text-white">
                <Lock className="w-8 h-8 mb-2 text-emerald-400" />
                <h2 className="text-lg font-extrabold">Admin Portal</h2>
                <p className="text-xs text-sky-200 mt-1">
                  System administration for managing all companies, products, QR codes, scan analytics, and domain settings.
                </p>
              </div>
              <div className="p-6 text-sm text-slate-600 space-y-2">
                <p>• Manage all registered companies &amp; products</p>
                <p>• View global scan analytics &amp; activity logs</p>
                <p>• Configure portal domain &amp; security settings</p>
              </div>
            </div>

            <div className="px-6 pb-6">
              <Link
                to="/admin/login"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Admin Login
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
