import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">404 — Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The page or product verification link you requested does not exist.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            to="/"
            className="px-4 py-2 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a]"
          >
            Verification Home
          </Link>
          <Link
            to="/admin"
            className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50"
          >
            Admin Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
