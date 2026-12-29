import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Link2,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearSwrCaches,
  getGasApiUrl,
  hasGasApiUrl,
  setCustomGasApiUrl,
  testGasConnection,
} from '../services/api';

interface ApiConnectionModalProps {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}

export const ApiConnectionModal: React.FC<ApiConnectionModalProps> = ({
  open,
  onClose,
  onChanged,
}) => {
  const [url, setUrl] = useState(getGasApiUrl());
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    if (open) {
      setUrl(getGasApiUrl());
      setStatusMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const envUrl = (import.meta.env.VITE_GAS_API_URL || '').trim();

  async function handleTestAndSave(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setStatusMsg({
        type: 'err',
        text: 'Vui lòng dán đường link Web App Google Apps Script (/exec).',
      });
      return;
    }

    if (!cleaned.startsWith('https://script.google.com/macros/s/')) {
      setStatusMsg({
        type: 'err',
        text: 'URL phải bắt đầu bằng https://script.google.com/macros/s/... và kết thúc bằng /exec',
      });
      return;
    }

    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await testGasConnection(cleaned);
      setCustomGasApiUrl(cleaned);
      setStatusMsg({
        type: 'ok',
        text: `Kết nối Google Sheets thành công! (${res.time})`,
      });
      onChanged();
      setTimeout(onClose, 500);
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể kết nối URL Apps Script.',
      });
    } finally {
      setTesting(false);
    }
  }

  function handleClearCache() {
    clearSwrCaches();
    onChanged();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Database className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Kết nối Google Sheets API
              </h3>
              <p className="truncate text-xs text-slate-500">
                Trạng thái:{' '}
                <span className={hasGasApiUrl() ? 'font-semibold text-emerald-600' : 'font-semibold text-rose-600'}>
                  {hasGasApiUrl() ? 'Đang kết nối dữ liệu thật' : 'Chưa kết nối Google Sheets'}
                </span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleTestAndSave} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              URL Web App Google Apps Script (<code className="text-xs text-indigo-600">/exec</code>)
            </label>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="url"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                className="glass-input w-full rounded-xl py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Khi deploy lên Vercel, dán URL này vào biến môi trường{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-700">VITE_GAS_API_URL</code> để mọi người mở web tự kết nối sẵn.
            </p>
            {envUrl && (
              <p className="mt-1 text-xs text-emerald-600">
                Biến môi trường đang cấu hình: <code className="break-all">{envUrl}</code>
              </p>
            )}
          </div>

          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
              }`}
            >
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleClearCache}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:w-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa bộ nhớ đệm cục bộ
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] flex-1 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:flex-none"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={testing}
                className="btn-glass-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold disabled:opacity-60 sm:flex-none"
              >
                {testing && <Loader2 className="h-4 w-4 animate-spin" />}
                Kiểm tra & Lưu
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
