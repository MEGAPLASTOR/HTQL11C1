import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  clearSwrCaches,
  DEFAULT_GAS_API_URL,
  getGasApiUrl,
  hasGasApiUrl,
  isUsingCustomGasApiUrl,
  setCustomGasApiUrl,
  testGasConnection,
} from '../services/api';
import { verifyScriptLockPassword } from '../utils/scriptLock';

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
  const [unlocked, setUnlocked] = useState(false);
  const [lockPass, setLockPass] = useState('');
  const [showLockPass, setShowLockPass] = useState(false);
  const [lockErr, setLockErr] = useState('');

  const [url, setUrl] = useState(getGasApiUrl());
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    if (open) {
      setUnlocked(false);
      setLockPass('');
      setShowLockPass(false);
      setLockErr('');
      setUrl(getGasApiUrl());
      setStatusMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const envUrl = (import.meta.env.VITE_GAS_API_URL || '').trim();

  function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyScriptLockPassword(lockPass)) {
      setLockErr('Mật khẩu mở khóa không chính xác. Vui lòng thử lại.');
      return;
    }
    setLockErr('');
    setUnlocked(true);
  }

  async function handleTestAndSave(e: React.FormEvent) {
    e.preventDefault();
    if (!unlocked || !verifyScriptLockPassword(lockPass)) {
      setUnlocked(false);
      setLockErr('Vui lòng nhập mật khẩu mở khóa trước khi lưu cấu hình Apps Script.');
      return;
    }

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
      setCustomGasApiUrl(cleaned, lockPass);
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

  function handleResetDefaultUrl() {
    if (!unlocked || !verifyScriptLockPassword(lockPass)) return;
    setCustomGasApiUrl('', lockPass);
    setUrl(DEFAULT_GAS_API_URL);
    setStatusMsg({
      type: 'ok',
      text: 'Đã khôi phục về URL Apps Script mặc định của lớp 11C1.',
    });
    onChanged();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                unlocked
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-amber-50 text-amber-600'
              }`}
            >
              {unlocked ? <Database className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Kết nối Google Sheets API
              </h3>
              <p className="truncate text-xs text-slate-500">
                Trạng thái:{' '}
                <span
                  className={
                    hasGasApiUrl()
                      ? 'font-semibold text-emerald-600'
                      : 'font-semibold text-rose-600'
                  }
                >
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

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">Khu vực cấu hình Apps Script đang được khóa cứng</p>
                <p className="mt-0.5 text-amber-800/90">
                  Vui lòng nhập <strong>mật khẩu bảo mật kỹ thuật</strong> để được phép xem hoặc nhập đường dẫn Google Apps Script (<code>/exec</code>).
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Mật khẩu mở khóa cấu hình Apps Script *
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showLockPass ? 'text' : 'password'}
                  required
                  autoFocus
                  autoComplete="off"
                  value={lockPass}
                  onChange={(e) => {
                    setLockPass(e.target.value);
                    if (lockErr) setLockErr('');
                  }}
                  placeholder="Nhập mật khẩu mở khóa..."
                  className="glass-input min-h-[44px] w-full rounded-xl py-2.5 pl-10 pr-10 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowLockPass((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  title={showLockPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showLockPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {lockErr && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{lockErr}</span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Đóng
              </button>
              <button
                type="submit"
                className="btn-glass-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold"
              >
                <Unlock className="h-4 w-4" />
                Mở khóa cấu hình
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleTestAndSave} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/80 px-3.5 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/80">
              <span className="inline-flex items-center gap-1.5">
                <Unlock className="h-3.5 w-3.5" /> Đã mở khóa quyền cấu hình Apps Script
              </span>
              <button
                type="button"
                onClick={() => {
                  setUnlocked(false);
                  setLockPass('');
                }}
                className="rounded-lg bg-white/80 px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200 hover:bg-white"
              >
                Khóa lại
              </button>
            </div>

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
                Ứng dụng đã gắn sẵn URL Apps Script mặc định của lớp 11C1 (không cần dán lại mỗi lần mở web). Chỉ thay đổi ô trên khi bạn deploy bản Apps Script mới.
              </p>
              {isUsingCustomGasApiUrl() && (
                <button
                  type="button"
                  onClick={handleResetDefaultUrl}
                  className="mt-1.5 text-xs font-bold text-indigo-600 hover:underline"
                >
                  Khôi phục về URL mặc định đã gắn sẵn
                </button>
              )}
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
        )}
      </div>
    </div>
  );
};
