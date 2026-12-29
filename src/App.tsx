import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { ApiConnectionModal } from './components/ApiConnectionModal';
import { LoginPortal } from './components/LoginPortal';
import { verifyScriptLockPassword } from './utils/scriptLock';
import {
  fetchDashboard,
  fetchParentPortal,
  fetchPublicInfo,
  getCachedDashboard,
  getCachedParentPortal,
  getCachedPublicInfo,
  getSavedSession,
  hasGasApiUrl,
  saveSession,
  setCustomGasApiUrl,
  testGasConnection,
} from './services/api';
import type {
  DashboardData,
  LoginResult,
  ParentPortalData,
  PublicInfo,
  UserSession,
} from './types';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));
const ParentPortal = lazy(() => import('./components/ParentPortal'));

function isPortalRole(role?: string): boolean {
  return role === 'parent' || role === 'student';
}

function getDashboardCacheKey(sess: UserSession | null): string {
  if (!sess) return 'admin';
  return sess.user.role === 'admin' ? 'admin' : `officer_${sess.user.studentId || ''}`;
}

export const App: React.FC = () => {
  const [configured, setConfigured] = useState<boolean>(() => hasGasApiUrl());
  const [setupUnlocked, setSetupUnlocked] = useState(false);
  const [setupLockPass, setSetupLockPass] = useState('');
  const [showSetupLockPass, setShowSetupLockPass] = useState(false);
  const [setupLockErr, setSetupLockErr] = useState('');
  const [setupUrl, setSetupUrl] = useState('');
  const [setupTesting, setSetupTesting] = useState(false);
  const [setupErr, setSetupErr] = useState('');

  const [session, setSession] = useState<UserSession | null>(() => getSavedSession());
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(() => getCachedPublicInfo());
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(() => {
    const saved = getSavedSession();
    return saved && !isPortalRole(saved.user.role)
      ? getCachedDashboard(getDashboardCacheKey(saved))
      : null;
  });
  const [parentData, setParentData] = useState<ParentPortalData | null>(() => {
    const saved = getSavedSession();
    return saved && isPortalRole(saved.user.role) && saved.user.studentId
      ? getCachedParentPortal(`${saved.user.role}_${saved.user.studentId}`)
      : null;
  });

  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [apiModalOpen, setApiModalOpen] = useState(false);

  const skipNextFetchRef = useRef(false);

  const loadData = useCallback(async (activeSession: UserSession | null) => {
    if (!hasGasApiUrl()) {
      setConfigured(false);
      return;
    }
    setSyncing(true);
    setError('');
    try {
      if (!activeSession) {
        const pub = await fetchPublicInfo();
        setPublicInfo(pub);
        setDashboardData(null);
        setParentData(null);
        document.title = `Lớp ${pub.config.className} — ${pub.config.schoolName}`;
      } else if (isPortalRole(activeSession.user.role)) {
        const pd = await fetchParentPortal(activeSession.token);
        setParentData(pd);
        setDashboardData(null);
        document.title = `${pd.student.name} — Lớp ${pd.config.className}`;
      } else {
        const dd = await fetchDashboard(activeSession.token);
        setDashboardData(dd);
        setParentData(null);
        document.title = `Quản trị Lớp ${dd.config.className} — ${dd.config.schoolName}`;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể tải dữ liệu.';
      if (activeSession && (msg.includes('Phiên đăng nhập') || msg.includes('quyền'))) {
        saveSession(null);
        setSession(null);
        try {
          const pub = await fetchPublicInfo();
          setPublicInfo(pub);
        } catch {
          setError(msg);
        }
      } else {
        setError(msg);
      }
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!configured) return;
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    loadData(session);
  }, [configured, session, loadData]);

  function handleFirstTimeUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyScriptLockPassword(setupLockPass)) {
      setSetupLockErr('Mật khẩu mở khóa không chính xác. Vui lòng thử lại.');
      return;
    }
    setSetupLockErr('');
    setSetupUnlocked(true);
  }

  async function handleFirstTimeConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!setupUnlocked || !verifyScriptLockPassword(setupLockPass)) {
      setSetupUnlocked(false);
      setSetupLockErr('Vui lòng mở khóa trước khi nhập đường dẫn Apps Script.');
      return;
    }
    const cleaned = setupUrl.trim();
    if (!cleaned.startsWith('https://script.google.com/macros/s/')) {
      setSetupErr('URL phải bắt đầu bằng https://script.google.com/macros/s/... và kết thúc bằng /exec');
      return;
    }
    setSetupTesting(true);
    setSetupErr('');
    try {
      await testGasConnection(cleaned);
      setCustomGasApiUrl(cleaned, setupLockPass);
      setSetupLockPass('');
      setSetupUnlocked(false);
      setConfigured(true);
      loadData(null);
    } catch (err) {
      setSetupErr(err instanceof Error ? err.message : 'Không thể kết nối URL Google Apps Script.');
    } finally {
      setSetupTesting(false);
    }
  }

  function handleLoginSuccess(result: LoginResult) {
    const newSession: UserSession = { token: result.token, user: result.user };
    saveSession(newSession);

    if (result.dashboard) {
      skipNextFetchRef.current = true;
      setDashboardData(result.dashboard);
      setParentData(null);
      document.title = `Quản trị Lớp ${result.dashboard.config.className} — ${result.dashboard.config.schoolName}`;
    } else if (result.parentPortal) {
      skipNextFetchRef.current = true;
      setParentData(result.parentPortal);
      setDashboardData(null);
      document.title = `${result.parentPortal.student.name} — Lớp ${result.parentPortal.config.className}`;
    }
    setSession(newSession);
  }

  function handleLogout() {
    saveSession(null);
    setSession(null);
  }

  function handleApiUrlChanged() {
    saveSession(null);
    setPublicInfo(null);
    setDashboardData(null);
    setParentData(null);
    setSession(null);
    const hasUrl = hasGasApiUrl();
    setConfigured(hasUrl);
    if (hasUrl) loadData(null);
  }

  if (!configured) {
    return (
      <div className="aurora-canvas relative flex min-h-dvh items-center justify-center overflow-hidden p-3.5 sm:p-6">
        <div className="pointer-events-none fixed -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-400/25 blur-3xl animate-aurora sm:h-96 sm:w-96" />
        <div className="pointer-events-none fixed -bottom-24 -right-24 h-72 w-72 rounded-full bg-sky-400/25 blur-3xl animate-aurora-delayed sm:h-96 sm:w-96" />
        <div className="glass-card relative z-10 w-full max-w-lg rounded-3xl p-5 sm:p-8">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">Kết nối Google Sheets lớp học</h1>
              <p className="text-xs text-slate-500">
                Dán URL Web App Apps Script (<code>/exec</code>) để tải 100% dữ liệu thật từ Sheet.
              </p>
            </div>
          </div>

          {!setupUnlocked ? (
            <form onSubmit={handleFirstTimeUnlock} className="mt-6 space-y-4">
              <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50/90 p-3.5 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200/80">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Cấu hình Apps Script đang được khóa cứng</p>
                  <p className="mt-0.5 text-amber-800/90">
                    Vui lòng nhập mật khẩu mở khóa kỹ thuật để nhập URL Google Apps Script (<code>/exec</code>).
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Mật khẩu mở khóa *
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showSetupLockPass ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="off"
                    value={setupLockPass}
                    onChange={(e) => {
                      setSetupLockPass(e.target.value);
                      if (setupLockErr) setSetupLockErr('');
                    }}
                    placeholder="Nhập mật khẩu mở khóa..."
                    className="glass-input min-h-[44px] w-full rounded-xl py-3 pl-10 pr-10 text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSetupLockPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    title={showSetupLockPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showSetupLockPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {setupLockErr && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50/90 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{setupLockErr}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-glass-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold"
              >
                <Unlock className="h-4 w-4" />
                Mở khóa để nhập Apps Script
              </button>
            </form>
          ) : (
            <form onSubmit={handleFirstTimeConnect} className="mt-6 space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50/85 px-3.5 py-2 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Đã mở khóa cấu hình
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSetupUnlocked(false);
                    setSetupLockPass('');
                  }}
                  className="rounded-lg bg-white/80 px-2 py-0.5 text-[11px] text-slate-600 ring-1 ring-slate-200"
                >
                  Khóa lại
                </button>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  URL Google Apps Script (/exec)
                </label>
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="url"
                    required
                    value={setupUrl}
                    onChange={(e) => setSetupUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="glass-input w-full rounded-xl py-3 pl-10 pr-3 text-sm outline-none"
                  />
                </div>
              </div>

              {setupErr && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50/90 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{setupErr}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={setupTesting}
                className="btn-glass-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-60"
              >
                {setupTesting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Kết nối Google Sheets ngay
              </button>
            </form>
          )}

          <div className="glass-soft mt-5 rounded-2xl p-4 text-xs leading-relaxed text-slate-600">
            <p className="font-bold text-slate-800">Để tự động kết nối cho mọi người khi lên Vercel:</p>
            <p className="mt-1">
              Thêm biến môi trường <code className="rounded bg-white/80 px-1.5 py-0.5 font-semibold text-indigo-700 ring-1 ring-slate-200">VITE_GAS_API_URL</code> trên Vercel bằng chính đường link <code>/exec</code> trên rồi Redeploy.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const hasVisibleContent =
    (!session && Boolean(publicInfo)) ||
    (Boolean(session && isPortalRole(session.user.role)) && Boolean(parentData)) ||
    (Boolean(session && !isPortalRole(session.user.role)) && Boolean(dashboardData));

  if (!hasVisibleContent && syncing) {
    return (
      <div className="aurora-canvas flex min-h-dvh flex-col items-center justify-center gap-4 p-4 sm:p-6">
        <div className="glass-card flex flex-col items-center gap-3 rounded-3xl px-7 py-6 text-center sm:px-8 sm:py-7">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-bold text-slate-700">
            Đang tải dữ liệu thật từ Google Sheets...
          </p>
        </div>
      </div>
    );
  }

  if (!hasVisibleContent && error) {
    return (
      <div className="aurora-canvas flex min-h-dvh items-center justify-center p-4 sm:p-6">
        <div className="glass-card w-full max-w-md rounded-3xl p-6 text-center sm:p-7">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/12 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-extrabold text-slate-900">
            Không thể kết nối Google Sheets
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">{error}</p>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              onClick={() => loadData(session)}
              className="btn-glass-primary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Thử lại
            </button>
            <button
              onClick={() => setApiModalOpen(true)}
              className="glass-soft inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 hover:bg-white"
            >
              <Database className="h-3.5 w-3.5" /> Cấu hình URL API
            </button>
          </div>
          <ApiConnectionModal
            open={apiModalOpen}
            onClose={() => setApiModalOpen(false)}
            onChanged={handleApiUrlChanged}
          />
        </div>
      </div>
    );
  }

  return (
    <>
      {!session && publicInfo && (
        <LoginPortal
          publicInfo={publicInfo}
          syncing={syncing}
          onLoginSuccess={handleLoginSuccess}
          onOpenApiModal={() => setApiModalOpen(true)}
        />
      )}

      <Suspense
        fallback={
          <div className="aurora-canvas flex min-h-screen items-center justify-center">
            <div className="glass-card rounded-2xl p-5">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            </div>
          </div>
        }
      >
        {session && isPortalRole(session.user.role) && parentData && (
          <ParentPortal
            token={session.token}
            portalRole={session.user.role === 'student' ? 'student' : 'parent'}
            data={parentData}
            syncing={syncing}
            onDataChange={setParentData}
            onRefresh={() => loadData(session)}
            onLogout={handleLogout}
          />
        )}

        {session && !isPortalRole(session.user.role) && dashboardData && (
          <AdminDashboard
            token={session.token}
            data={dashboardData}
            syncing={syncing}
            onDataChange={setDashboardData}
            onRefresh={() => loadData(session)}
            onLogout={handleLogout}
            onOpenApiModal={() => setApiModalOpen(true)}
          />
        )}
      </Suspense>

      <ApiConnectionModal
        open={apiModalOpen}
        onClose={() => setApiModalOpen(false)}
        onChanged={handleApiUrlChanged}
      />
    </>
  );
};

export default App;
