import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Crown,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  Mail,
  MessageCircleHeart,
  Phone,
  Pin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { loginApi } from '../services/api';
import type { LoginResult, PublicInfo, UserRole } from '../types';
import { resolveActiveWeek } from '../utils/weeks';

interface LoginPortalProps {
  publicInfo: PublicInfo;
  syncing?: boolean;
  onLoginSuccess: (result: LoginResult) => void;
  onOpenApiModal: () => void;
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  publicInfo,
  syncing,
  onLoginSuccess,
  onOpenApiModal,
}) => {
  const { config, studentDirectory, announcements } = publicInfo;
  const activeWeek = useMemo(() => resolveActiveWeek(config), [config]);

  const [role, setRole] = useState<UserRole>('admin');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // GVCN fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Student & Officer login by own Student ID (Mã học sinh) + GVCN-issued Officer Password
  const [studentCode, setStudentCode] = useState('');
  const [showStudentCode, setShowStudentCode] = useState(false);
  const [officerPassword, setOfficerPassword] = useState('');
  const [showOfficerPass, setShowOfficerPass] = useState(false);

  // Parent fields (select child by name + parent code set up by GVCN)
  const [selectedTo, setSelectedTo] = useState<string>('ALL');
  const [studentId, setStudentId] = useState<string>(studentDirectory[0]?.id || '');
  const [parentPin, setParentPin] = useState('');

  React.useEffect(() => {
    if (!studentId && studentDirectory[0]?.id) {
      setStudentId(studentDirectory[0].id);
    }
  }, [studentDirectory, studentId]);

  const teams = useMemo(() => {
    const set = new Set(studentDirectory.map((s) => s.to));
    return Array.from(set).sort((a, b) => a - b);
  }, [studentDirectory]);

  const filteredDirectory = useMemo(() => {
    if (selectedTo === 'ALL') return studentDirectory;
    return studentDirectory.filter((s) => String(s.to) === selectedTo);
  }, [studentDirectory, selectedTo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await loginApi(
        role === 'admin'
          ? { role: 'admin', email, password }
          : role === 'officer'
            ? {
                role: 'officer',
                studentCode: studentCode.trim(),
                officerPassword: officerPassword.trim(),
              }
            : role === 'student'
              ? { role: 'student', studentCode: studentCode.trim() }
              : {
                  role: 'parent',
                  studentId: studentId || filteredDirectory[0]?.id,
                  pin: parentPin.trim(),
                }
      );
      onLoginSuccess(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập không thành công.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="aurora-canvas relative min-h-dvh overflow-x-clip pb-8">
      {/* Floating ambient bokeh orbs */}
      <div className="pointer-events-none fixed -left-24 top-16 h-72 w-72 rounded-full bg-indigo-400/22 blur-3xl animate-aurora sm:h-96 sm:w-96" />
      <div className="pointer-events-none fixed -right-24 top-1/3 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl animate-aurora-delayed sm:h-96 sm:w-96" />
      <div className="pointer-events-none fixed bottom-0 left-1/3 h-64 w-64 rounded-full bg-fuchsia-400/15 blur-3xl animate-aurora sm:h-80 sm:w-80" />

      <header className="glass-topbar pt-safe sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30 sm:h-10 sm:w-10 sm:rounded-2xl">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Lớp học số {config.className}
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                {config.schoolName} • {config.schoolYear}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {syncing && (
              <span className="glass-soft hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-slate-600 sm:inline-flex">
                <RefreshCw className="h-3 w-3 animate-spin text-indigo-600" /> Đồng bộ...
              </span>
            )}
            <span className="rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-700 ring-1 ring-indigo-500/20 sm:px-3 sm:text-xs">
              {activeWeek.label}
              {activeWeek.totalWeeks > 0 ? `/${activeWeek.totalWeeks}` : ''}
            </span>
            <button
              onClick={onOpenApiModal}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-500/25 backdrop-blur-md transition hover:bg-emerald-500/20 sm:px-3 sm:py-1.5 sm:text-xs"
              title="Cấu hình URL Google Sheets Apps Script"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
              <Database className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sheets Trực tuyến</span>
              <span className="sm:hidden">Sheets</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-6xl gap-5 px-3.5 py-4 sm:gap-7 sm:px-6 sm:py-8 lg:grid-cols-12 lg:py-12">
        {/* Mobile-first compact class strip (visible only on mobile above Login Card) */}
        <div className="glass-hero rounded-2xl p-4 text-white lg:hidden">
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-200">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-300" />
                <span className="truncate">Quản trị Lớp học Thông minh</span>
              </div>
              <h2 className="mt-0.5 truncate text-lg font-extrabold">
                Lớp {config.className} • {studentDirectory.length} HS ({teams.length} tổ)
              </h2>
              <p className="truncate text-[11px] text-indigo-100/85">
                GVCN: {config.teacherName}
                {config.teacherPhone ? ` • ${config.teacherPhone}` : ''}
              </p>
            </div>
            {config.teacherPhone && (
              <a
                href={`tel:${config.teacherPhone.replace(/\s+/g, '')}`}
                className="glass-dark-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-emerald-300"
                title={`Gọi GVCN ${config.teacherName}`}
              >
                <Phone className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        {/* Left on Desktop / Below Login on Mobile: Executive Hero & Announcements */}
        <div className="order-2 space-y-5 sm:space-y-6 lg:order-1 lg:col-span-7">
          <div className="glass-hero hidden rounded-3xl p-6 text-white sm:p-8 lg:block">
            <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-indigo-400/25 blur-3xl animate-aurora" />
            <div className="pointer-events-none absolute -bottom-16 left-8 h-48 w-48 rounded-full bg-cyan-400/20 blur-3xl animate-aurora-delayed" />

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1 text-xs font-bold text-indigo-100 ring-1 ring-white/20 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Nền tảng Quản trị Lớp học Thông minh • 100% Google Sheets
              </span>

              <h2 className="mt-4 text-2xl font-bold sm:text-4xl">
                Chào mừng đến với Lớp {config.className}
              </h2>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-indigo-100/90">
                Cổng số hóa toàn diện cho Giáo viên Chủ nhiệm, Ban cán sự lớp, Học sinh và Phụ huynh. Theo dõi phân tích thi đua, điểm danh, sơ đồ lớp kéo thả và lắng nghe cảm xúc mỗi ngày.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="glass-dark-tile rounded-2xl p-3.5">
                  <div className="flex items-center gap-2 text-xs text-indigo-200">
                    <UserCheck className="h-4 w-4 text-amber-300" />
                    GV Chủ nhiệm
                  </div>
                  <p className="mt-1 truncate text-sm font-bold text-white">{config.teacherName}</p>
                </div>
                <div className="glass-dark-tile rounded-2xl p-3.5">
                  <div className="flex items-center gap-2 text-xs text-indigo-200">
                    <Phone className="h-4 w-4 text-emerald-300" />
                    Liên hệ GVCN
                  </div>
                  <p className="mt-1 text-sm font-bold text-white">
                    {config.teacherPhone || 'Đang cập nhật'}
                  </p>
                </div>
                <div className="glass-dark-tile rounded-2xl p-3.5">
                  <div className="flex items-center gap-2 text-xs text-indigo-200">
                    <Users className="h-4 w-4 text-sky-300" />
                    Sĩ số lớp
                  </div>
                  <p className="tabular-nums mt-1 text-sm font-bold text-white">
                    {studentDirectory.length} học sinh • {teams.length} tổ
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-indigo-100/90">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
                  <BarChart3 className="h-3 w-3 text-sky-300" /> Phân tích thi đua
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
                  <Crown className="h-3 w-3 text-amber-300" /> Kéo thả Tổ & Ban cán sự
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
                  <LayoutGrid className="h-3 w-3 text-violet-300" /> Sơ đồ lớp 4 dãy
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">
                  <MessageCircleHeart className="h-3 w-3 text-pink-300" /> Điều em muốn nói
                </span>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-3xl p-4 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600">
                  <Bell className="h-4 w-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Bảng tin & Thông báo lớp</h3>
              </div>
              <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-xs font-bold text-slate-500">
                {announcements.length} tin
              </span>
            </div>

            {announcements.length === 0 ? (
              <p className="glass-soft rounded-2xl p-6 text-center text-sm text-slate-500">
                Chưa có thông báo mới từ Giáo viên Chủ nhiệm.
              </p>
            ) : (
              <div className="space-y-3">
                {announcements.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 backdrop-blur-md transition ${
                      item.pinned
                        ? 'border-indigo-300/60 bg-indigo-50/55 shadow-xs'
                        : 'border-white/75 bg-white/55'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {item.pinned && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                            <Pin className="h-3 w-3" /> Ghim
                          </span>
                        )}
                        <span className="rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
                          {item.category}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">{item.time}</span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-slate-900">{item.title}</h4>
                    <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                      {item.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right on Desktop / FIRST on Mobile: Frosted Glass 4-Role Login Card */}
        <div className="order-1 lg:order-2 lg:col-span-5">
          <div className="glass-card rounded-3xl p-5 sm:p-7">
            <div className="mb-4 sm:mb-5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                Cổng xác thực 4 vai trò
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-slate-900 sm:mt-2 sm:text-xl">
                Đăng nhập hệ thống
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 sm:mt-1">
                Chọn đúng vai trò để truy cập không gian lớp {config.className}.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-900/5 p-1.5 ring-1 ring-slate-200/70">
              {[
                { id: 'admin' as const, label: 'GVCN', icon: ShieldCheck },
                { id: 'officer' as const, label: 'Ban cán sự', icon: Crown },
                { id: 'student' as const, label: 'Học sinh', icon: User },
                { id: 'parent' as const, label: 'Phụ huynh', icon: Users },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = role === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setRole(tab.id);
                      setError('');
                    }}
                    className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition ${
                      active
                        ? 'bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {role === 'admin' && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Email Giáo viên Chủ nhiệm
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Nhập email quản trị"
                        className="glass-input w-full rounded-xl py-2.5 pl-10 pr-3 text-sm outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Mật khẩu quản trị
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu"
                        className="glass-input w-full rounded-xl py-2.5 pl-10 pr-3 text-sm outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {(role === 'officer' || role === 'student') && (
                <>
                  <div
                    className={`rounded-xl p-3 text-xs ring-1 ${
                      role === 'officer'
                        ? 'bg-purple-500/10 text-purple-900 ring-purple-500/20'
                        : 'bg-sky-500/10 text-sky-900 ring-sky-500/20'
                    }`}
                  >
                    {role === 'officer' ? (
                      <>
                        <strong>Ban cán sự đăng nhập bằng Mã HS + Mật khẩu BCS (do GVCN cấp):</strong> Hệ thống tự nhận diện quyền hạn (Lớp trưởng / Lớp phó quản lý <strong>cả lớp</strong>; Tổ trưởng / Tổ phó chỉ quản lý <strong>Tổ của mình</strong>).
                      </>
                    ) : (
                      <>
                        <strong>Học sinh đăng nhập bằng Mã học sinh cá nhân:</strong> Xem điểm rèn luyện, gửi <strong>Điều em muốn nói</strong> (có chế độ ẩn danh) và chia sẻ cảm xúc mỗi ngày.
                      </>
                    )}
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      {role === 'officer' ? 'Mã học sinh của Ban cán sự' : 'Mã học sinh của em'}
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type={showStudentCode ? 'text' : 'password'}
                        required
                        value={studentCode}
                        onChange={(e) => setStudentCode(e.target.value)}
                        placeholder="Nhập Mã học sinh của em"
                        autoComplete="off"
                        className="glass-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStudentCode((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title={showStudentCode ? 'Ẩn mã' : 'Hiện mã'}
                      >
                        {showStudentCode ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Mã học sinh được giữ bí mật — không hiển thị công khai trên danh sách lớp.
                    </p>
                  </div>

                  {role === 'officer' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-bold text-slate-700">
                        Mật khẩu riêng Ban cán sự (do GVCN cấp)
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type={showOfficerPass ? 'text' : 'password'}
                          required
                          value={officerPassword}
                          onChange={(e) => setOfficerPassword(e.target.value)}
                          placeholder="Nhập mật khẩu riêng do GVCN cấp cho em"
                          autoComplete="off"
                          className="glass-input w-full rounded-xl py-2.5 pl-10 pr-10 text-sm outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOfficerPass((v) => !v)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title={showOfficerPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        >
                          {showOfficerPass ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {role === 'parent' && (
                <>
                  <div className="rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-900 ring-1 ring-emerald-500/20">
                    <strong>Dành riêng cho Phụ huynh:</strong> Chọn tên con và nhập <strong>Mã Phụ huynh</strong> do Giáo viên Chủ nhiệm cấp riêng.
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Lọc theo Tổ
                    </label>
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                      <button
                        type="button"
                        onClick={() => setSelectedTo('ALL')}
                        className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          selectedTo === 'ALL'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white/75 text-slate-600 ring-1 ring-slate-200/80 hover:bg-white'
                        }`}
                      >
                        Tất cả
                      </button>
                      {teams.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setSelectedTo(String(t));
                            const first = studentDirectory.find((s) => s.to === t);
                            if (first) setStudentId(first.id);
                          }}
                          className={`min-h-[34px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            selectedTo === String(t)
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-white/75 text-slate-600 ring-1 ring-slate-200/80 hover:bg-white'
                          }`}
                        >
                          Tổ {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Chọn tên Học sinh
                    </label>
                    <select
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
                    >
                      {filteredDirectory.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (Tổ {s.to})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Mã Phụ huynh (do GVCN thiết lập)
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="password"
                        required
                        value={parentPin}
                        onChange={(e) => setParentPin(e.target.value)}
                        placeholder="Nhập Mã Phụ huynh do GVCN cấp"
                        className="glass-input w-full rounded-xl py-2.5 pl-10 pr-3 text-sm tracking-wider outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50/90 p-3 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-glass-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-50"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {role === 'admin'
                  ? 'Đăng nhập Quản trị GVCN'
                  : role === 'officer'
                    ? 'Đăng nhập Ban cán sự'
                    : role === 'student'
                      ? 'Vào Cổng Học sinh'
                      : 'Vào Cổng Phụ huynh'}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
};
