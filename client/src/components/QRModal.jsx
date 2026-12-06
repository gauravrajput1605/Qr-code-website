import { useEffect, useState } from 'react';
import {
  X,
  Download,
  Printer,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { apiRequest, downloadBlob } from '../api/client.js';

export default function QRModal({ productId, onClose, onRegenerated }) {
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');
  const [qrData, setQrData] = useState(null);
  const [copied, setCopied] = useState(false);

  const loadPreview = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/api/qr/${productId}/preview`);
      setQrData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId) {
      loadPreview();
    }
  }, [productId]);

  if (!productId) return null;

  const handleCopy = async () => {
    if (!qrData?.qr?.public_url) return;
    await navigator.clipboard.writeText(qrData.qr.public_url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    setError('');
    try {
      const data = await apiRequest(`/api/qr/${productId}/regenerate`, { method: 'POST' });
      setQrData((prev) => ({ ...prev, qr: data.qr, dataUrl: data.dataUrl }));
      if (onRegenerated) onRegenerated();
    } catch (err) {
      setError(err.message);
    } finally {
      setRegenerating(false);
    }
  };

  const handlePrint = () => {
    if (!qrData) return;
    const win = window.open('', '_blank', 'width=520,height=680');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>Print QR Label - ${qrData.qr.qr_code_id}</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; padding: 32px; }
            .label { border: 2px solid #0f2b5b; border-radius: 12px; padding: 24px; width: 320px; text-align: center; }
            .co { background: #0f2b5b; color: #fff; padding: 10px; border-radius: 8px; font-weight: bold; font-size: 14px; margin-bottom: 14px; }
            .name { font-size: 20px; font-weight: bold; color: #0f172a; margin: 4px 0; }
            .tech { font-size: 12px; color: #475569; margin-bottom: 12px; }
            img { width: 220px; height: 220px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px; }
            .qrid { margin-top: 12px; font-size: 15px; font-weight: bold; color: #0f2b5b; letter-spacing: 1px; }
            .meta { margin-top: 6px; font-size: 11px; color: #64748b; }
            .url { margin-top: 8px; font-size: 10px; color: #64748b; word-break: break-all; }
          </style>
        </head>
        <body>
          <div class="label">
            <div class="co">${qrData.qr.company_name}</div>
            <div class="name">${qrData.qr.product_name}</div>
            <div class="tech">${qrData.qr.technical_name || ''}</div>
            <img src="${qrData.dataUrl}" alt="QR Code" />
            <div class="qrid">${qrData.qr.qr_code_id}</div>
            <div class="meta">${qrData.qr.category || ''} ${qrData.qr.packing_size ? '• ' + qrData.qr.packing_size : ''}</div>
            <div class="url">Scan to verify: ${qrData.qr.public_url}</div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden my-4">
        <div className="bg-[#0f2b5b] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">Permanent Product QR Code</h3>
            <p className="text-xs text-sky-200">Database-backed non-expiring verification URL</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Generating QR preview...</div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 text-rose-700 text-sm">{error}</div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center bg-slate-50 border border-slate-200 rounded-2xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {qrData.qr.company_name}
                </p>
                <h4 className="text-lg font-bold text-slate-900 mt-1">{qrData.qr.product_name}</h4>
                <div className="mt-3 p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                  <img src={qrData.dataUrl} alt={qrData.qr.qr_code_id} className="w-48 h-48" />
                </div>
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0f2b5b] font-mono text-sm font-bold">
                  {qrData.qr.qr_code_id}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Total Scans: <strong className="text-slate-800">{qrData.qr.total_scans}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Permanent Public Verification URL
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={qrData.qr.public_url}
                    className="flex-1 text-xs bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-slate-700 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50 flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={`/product/${qrData.qr.public_id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => downloadBlob(`/api/qr/${productId}/download?format=png`, `${qrData.qr.qr_code_id}.png`)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0f2b5b] text-white text-xs font-semibold hover:bg-[#173d7a]"
                >
                  <Download className="w-3.5 h-3.5" /> PNG
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlob(`/api/qr/${productId}/download?format=svg`, `${qrData.qr.qr_code_id}.svg`)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                >
                  <Download className="w-3.5 h-3.5" /> SVG
                </button>
                <button
                  type="button"
                  onClick={() => downloadBlob(`/api/qr/${productId}/download?format=pdf`, `${qrData.qr.qr_code_id}_Label.pdf`)}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
                >
                  <Download className="w-3.5 h-3.5" /> PDF Label
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Permanent URL never changes when editing product details.</span>
                </div>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerate}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                  Regenerate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
