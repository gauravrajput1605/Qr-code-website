import { useEffect, useState } from 'react';
import { ShieldCheck, Globe, KeyRound, CheckCircle2 } from 'lucide-react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { apiRequest } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function SettingsPage() {
  const { isAdmin } = useAuth();
  const [settings, setSettings] = useState({
    public_app_url: 'http://localhost:5173',
    platform_name: 'Starbiz Agrotech Verification',
    dedup_window_seconds: '15',
  });
  const [syncUrls, setSyncUrls] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [settingsErr, setSettingsErr] = useState('');

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    apiRequest('/api/settings')
      .then((res) => {
        if (res.settings) {
          setSettings((prev) => ({ ...prev, ...res.settings }));
        }
      })
      .catch(console.error);
  }, [isAdmin]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsMsg('');
    setSettingsErr('');
    try {
      await apiRequest('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          dedup_window_seconds: Number(settings.dedup_window_seconds),
          sync_existing_qr_urls: syncUrls,
        }),
      });
      setSettingsMsg('Portal & permanent QR domain settings saved successfully.');
    } catch (err) {
      setSettingsErr(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg('');
    setPwdErr('');
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdErr('New password and confirmation do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: pwdForm.currentPassword,
          newPassword: pwdForm.newPassword,
        }),
      });
      setPwdMsg('Admin password updated successfully.');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwdErr(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <AdminLayout
      title={isAdmin ? 'Portal Settings & Security' : 'Account Settings'}
      subtitle={
        isAdmin
          ? 'Configure permanent domain URLs, duplicate-scan filtering, and admin security'
          : 'Update your account password and review permanent QR code guarantees'
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Domain & QR Settings (Admin only) */}
        {isAdmin && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
            <Globe className="w-5 h-5 text-[#0f2b5b]" />
            <h2 className="text-base font-bold text-slate-900">Public Verification Domain &amp; Tracking</h2>
          </div>

          {settingsMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{settingsMsg}</span>
            </div>
          )}
          {settingsErr && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {settingsErr}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Permanent Public Base URL (used in QR codes)
            </label>
            <input
              type="url"
              required
              value={settings.public_app_url}
              onChange={(e) => setSettings({ ...settings, public_app_url: e.target.value })}
              placeholder="https://verify.yourdomain.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              For production deployment, set this to your permanent public HTTPS domain before printing packaging labels.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Footer Platform Name
            </label>
            <input
              type="text"
              required
              value={settings.platform_name}
              onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Duplicate Scan Filter Window (Seconds)
            </label>
            <input
              type="number"
              min="0"
              max="3600"
              value={settings.dedup_window_seconds}
              onChange={(e) => setSettings({ ...settings, dedup_window_seconds: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Prevents rapid page refreshes from inflating scan counts.
            </p>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={syncUrls}
              onChange={(e) => setSyncUrls(e.target.checked)}
            />
            Update stored public URLs for existing QR codes to match the base domain above (keeps QR IDs identical)
          </label>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-sm font-semibold hover:bg-[#173d7a] disabled:opacity-60"
          >
            {savingSettings ? 'Saving...' : 'Save Settings'}
          </button>
        </form>
        )}

        {/* Account Password Update */}
        <div className="space-y-6">
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
              <KeyRound className="w-5 h-5 text-[#0f2b5b]" />
              <h2 className="text-base font-bold text-slate-900">Change Password</h2>
            </div>

            {pwdMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
                {pwdMsg}
              </div>
            )}
            {pwdErr && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {pwdErr}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Current Password</label>
              <input
                type="password"
                required
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingPwd}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPwd ? 'Updating...' : 'Update Password'}
            </button>
          </form>

          {/* Permanent QR Longevity Explanation */}
          <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2 text-[#0f2b5b] font-bold text-sm">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              Why Your QR Codes Never Expire
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Every QR code generated by this system encodes a direct link to your own application route (
              <code>/product/&lt;unique-id&gt;</code>) backed by your own SQL database. Because there is no third-party QR
              SaaS subscription or external URL shortener in the middle, your printed packaging QR codes remain scannable
              and functional for as long as your website, domain, hosting, and database remain active.
            </p>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
