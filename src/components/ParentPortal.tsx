import React, { useState } from 'react';
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  LogOut,
  MessageCircleHeart,
  MessageSquare,
  Phone,
  Pin,
  RefreshCw,
  Send,
  TrendingUp,
} from 'lucide-react';
import {
  nowFormatted,
  setCachedParentPortal,
  submitFeedbackApi,
} from '../services/api';
import type { MoodRecord, ParentFeedback, ParentPortalData, StudentVoice } from '../types';
import { EVENT_META, getConductTier } from '../utils/scoring';
import { resolveActiveWeek } from '../utils/weeks';
import { StudentVoiceForm } from './StudentVoiceSection';

interface ParentPortalProps {
  token: string;
  portalRole?: 'student' | 'parent';
  data: ParentPortalData;
  syncing?: boolean;
  onDataChange: (next: ParentPortalData) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
}

export const ParentPortal: React.FC<ParentPortalProps> = ({
  token,
  portalRole,
  data,
  syncing,
  onDataChange,
  onRefresh,
  onLogout,
}) => {
  const effectiveRole: 'student' | 'parent' = portalRole || data.portalRole || 'parent';
  const isStudentMode = effectiveRole === 'student';
  const cacheKey = `${effectiveRole}_${data.student.id}`;
  const { config, student, stats, logs, feedbacks, announcements } = data;
  const activeWeek = resolveActiveWeek(config);
  const myVoices = data.myVoices || [];
  const todayMood = data.todayMood || null;
  const tier = getConductTier(stats.score);

  const [activeTab, setActiveTab] = useState<'overview' | 'voice'>('overview');
  const [msg, setMsg] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  function showToast(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  }

  function handleSendFeedback(e: React.FormEvent) {
    e.preventDefault();
    const text = msg.trim();
    if (!text) return;

    const tempId = `FB-TEMP-${Date.now()}`;
    const optimisticFb: ParentFeedback = {
      feedbackId: tempId,
      time: nowFormatted(),
      studentId: student.id,
      studentName: student.name,
      parentMsg: text,
      teacherReply: '',
      status: 'Chưa xem',
      repliedAt: '',
    };
    const prevData = data;
    const nextData: ParentPortalData = {
      ...data,
      feedbacks: [optimisticFb, ...data.feedbacks],
    };
    setMsg('');
    onDataChange(nextData);
    setCachedParentPortal(cacheKey, nextData);
    showToast('Đã gửi phản hồi tới Giáo viên Chủ nhiệm!');

    submitFeedbackApi(token, text)
      .then((saved) => {
        const synced: ParentPortalData = {
          ...nextData,
          feedbacks: nextData.feedbacks.map((f) => (f.feedbackId === tempId ? saved : f)),
        };
        onDataChange(synced);
        setCachedParentPortal(cacheKey, synced);
      })
      .catch((err) => {
        onDataChange(prevData);
        setCachedParentPortal(cacheKey, prevData);
        showToast(err instanceof Error ? err.message : 'Gửi phản hồi thất bại.', 'err');
      });
  }

  function handleVoiceSubmitted(voice: StudentVoice) {
    if (voice.anonymous) return;
    const nextData: ParentPortalData = {
      ...data,
      myVoices: [voice, ...myVoices],
    };
    onDataChange(nextData);
    setCachedParentPortal(cacheKey, nextData);
  }

  function handleMoodSubmitted(mood: MoodRecord) {
    const nextData: ParentPortalData = {
      ...data,
      todayMood: mood,
    };
    onDataChange(nextData);
    setCachedParentPortal(cacheKey, nextData);
  }

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }

  const scorePct = Math.min(100, Math.max(0, stats.score));
  const ringR = 32;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (scorePct / 100) * ringC;

  return (
    <div className="aurora-canvas relative min-h-dvh overflow-x-clip pb-12">
      <div className="pointer-events-none fixed -left-24 top-20 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl animate-aurora sm:h-80 sm:w-80" />
      <div className="pointer-events-none fixed -right-24 bottom-12 h-72 w-72 rounded-full bg-pink-400/18 blur-3xl animate-aurora-delayed sm:h-80 sm:w-80" />

      <header className="glass-topbar pt-safe sticky top-0 z-30">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30 sm:h-10 sm:w-10 sm:rounded-2xl">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold text-slate-900">
                {isStudentMode ? 'Cổng Học sinh' : 'Cổng Phụ huynh'} — {config.className}
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                {activeWeek.label}
                {activeWeek.rangeDisplay ? ` (${activeWeek.rangeDisplay})` : ''}
                <span className="hidden sm:inline"> • {config.schoolName}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="glass-soft inline-flex h-9 min-w-[36px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-700 transition hover:bg-white sm:h-auto sm:px-3 sm:py-1.5"
              title="Làm mới"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-indigo-600 ${refreshing || syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
            <button
              onClick={onLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-500/12 px-2.5 text-xs font-bold text-rose-600 ring-1 ring-rose-500/20 transition hover:bg-rose-500/20 sm:h-auto sm:px-3 sm:py-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Thoát</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl space-y-4 px-3.5 pt-4 sm:space-y-6 sm:px-6 sm:pt-6">
        {toast && (
          <div
            className={`glass-card flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${
              toast.type === 'ok'
                ? 'border-emerald-300 text-emerald-700'
                : 'border-rose-300 text-rose-700'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            {toast.text}
          </div>
        )}

        {/* Portal Mode Switcher (Student sees Voice & Mood switcher; Parent sees Overview) */}
        {isStudentMode && (
          <div className="glass-card grid grid-cols-2 gap-1.5 rounded-2xl p-1.5 sm:gap-2">
            <button
              onClick={() => setActiveTab('overview')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition sm:gap-2 sm:text-sm ${
                activeTab === 'overview'
                  ? 'btn-glass-primary'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              <Award className="h-4 w-4 shrink-0" />
              <span className="truncate">Rèn luyện</span>
            </button>
            <button
              onClick={() => setActiveTab('voice')}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition sm:gap-2 sm:text-sm ${
                activeTab === 'voice'
                  ? 'bg-gradient-to-r from-pink-600 via-rose-500 to-purple-600 text-white shadow-lg shadow-pink-500/30'
                  : 'text-slate-600 hover:bg-white/60'
              }`}
            >
              <MessageCircleHeart className="h-4 w-4 shrink-0" />
              <span className="truncate">Điều em muốn nói</span>
            </button>
          </div>
        )}

        {isStudentMode && activeTab === 'voice' ? (
          <StudentVoiceForm
            token={token}
            myVoices={myVoices}
            todayMood={todayMood}
            onVoiceSubmitted={handleVoiceSubmitted}
            onMoodSubmitted={handleMoodSubmitted}
          />
        ) : (
          <div className="animate-fade-up space-y-4 sm:space-y-6">
            <section className="glass-hero rounded-3xl p-4 text-white sm:p-7">
              <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-indigo-400/25 blur-3xl animate-aurora" />
              <div className="pointer-events-none absolute -bottom-14 left-12 h-44 w-44 rounded-full bg-sky-400/20 blur-3xl animate-aurora-delayed" />

              <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:gap-5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-white/20 sm:px-3 sm:text-xs">
                      Lớp {config.className}
                    </span>
                    {student.dob && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-white/20 sm:px-3 sm:text-xs">
                        <Calendar className="h-3 w-3" /> {student.dob}
                      </span>
                    )}
                    <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-300/30 sm:px-3 sm:text-xs">
                      Tổ {student.to} • {student.tag}
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:mt-3 sm:text-3xl">
                    {student.name}
                  </h2>
                  <p className="mt-1.5 text-xs text-indigo-100/90">
                    Phụ huynh:{' '}
                    <strong className="text-white">
                      {[student.fatherName, student.motherName].filter(Boolean).join(' • ') || '—'}
                    </strong>
                  </p>
                  <p className="mt-0.5 text-xs text-indigo-100/90">
                    GVCN: <strong className="text-white">{config.teacherName}</strong>
                    {config.teacherPhone ? ` • SĐT: ${config.teacherPhone}` : ''}
                  </p>
                </div>

                {/* Radial Score Glass Gauge */}
                <div className="glass-dark-tile flex w-full items-center gap-4 rounded-2xl px-4 py-3.5 sm:w-auto sm:px-5 sm:py-4">
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <svg className="h-20 w-20 -rotate-90" viewBox="0 0 76 76">
                      <circle
                        cx="38"
                        cy="38"
                        r={ringR}
                        fill="none"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth="6"
                      />
                      <circle
                        cx="38"
                        cy="38"
                        r={ringR}
                        fill="none"
                        stroke="url(#studentScoreGrad)"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringC}
                        strokeDashoffset={ringOffset}
                      />
                      <defs>
                        <linearGradient id="studentScoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#38bdf8" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="tabular-nums text-2xl font-extrabold leading-none">
                        {stats.score}
                      </span>
                      <span className="text-[9px] font-bold uppercase text-indigo-200">Điểm RL</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-amber-300" />
                      Xếp hạng: <strong>#{stats.rank}/{stats.totalStudents}</strong>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                      TB lớp: <strong>{stats.classAverage}</strong>
                    </div>
                    <span className="inline-block rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 shadow-xs">
                      {tier.label}
                    </span>
                  </div>
                </div>
              </div>

              {student.note && (
                <div className="glass-dark-tile relative z-10 mt-5 rounded-2xl p-4 text-sm">
                  <span className="font-bold text-amber-200">Nhận xét từ GVCN: </span>
                  <span>{student.note}</span>
                </div>
              )}
            </section>

            <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
              {[
                { label: 'Điểm cộng', value: student.cong, cls: 'kpi-glass-emerald text-emerald-800' },
                { label: 'Điểm trừ', value: student.tru, cls: 'glass-card border-rose-200/80 text-rose-700' },
                { label: 'Nghỉ có phép', value: student.cp, cls: 'kpi-glass-amber text-amber-800' },
                { label: 'Nghỉ không phép', value: student.kp, cls: 'glass-card border-red-200/80 text-red-700' },
                { label: 'Đi trễ', value: student.tre, cls: 'kpi-glass-purple text-purple-800 col-span-2 sm:col-span-1' },
              ].map((m) => (
                <div key={m.label} className={`glass-card-hover rounded-2xl p-3.5 text-center sm:p-4 ${m.cls}`}>
                  <div className="tabular-nums text-2xl font-extrabold">{m.value}</div>
                  <div className="mt-1 text-xs font-bold opacity-85">{m.label}</div>
                </div>
              ))}
            </section>

            <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
              <div className="space-y-4 sm:space-y-6 lg:col-span-7">
                <div className="glass-card rounded-3xl p-4 sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600">
                        <Clock className="h-4 w-4" />
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900">
                        Nhật ký rèn luyện của {student.name}
                      </h3>
                    </div>
                    <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-xs font-bold text-slate-500">
                      {logs.length} sự kiện
                    </span>
                  </div>

                  {logs.length === 0 ? (
                    <p className="glass-soft rounded-2xl p-6 text-center text-sm text-slate-500">
                      Chưa có ghi nhận chi tiết nào.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {logs.map((log) => {
                        const meta = EVENT_META[log.type] || EVENT_META.CONG;
                        return (
                          <div
                            key={log.logId}
                            className="glass-soft flex items-start justify-between gap-3 rounded-2xl p-3.5"
                          >
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}>
                                  {meta.label} (x{log.amount})
                                </span>
                                <span className="text-[11px] font-medium text-slate-400">
                                  {log.week}
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm font-semibold text-slate-800">{log.reason}</p>
                              <p className="mt-0.5 text-xs text-slate-400">
                                Ghi nhận bởi {log.actorName || 'GVCN'}
                              </p>
                            </div>
                            <span className="shrink-0 text-[11px] text-slate-400">{log.time}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="glass-card rounded-3xl p-4 sm:p-6">
                  <div className="mb-4 flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600">
                      <Bell className="h-4 w-4" />
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">Thông báo lớp học</h3>
                  </div>
                  {announcements.length === 0 ? (
                    <p className="text-sm text-slate-500">Chưa có thông báo mới.</p>
                  ) : (
                    <div className="space-y-3">
                      {announcements.map((a) => (
                        <div
                          key={a.id}
                          className={`rounded-2xl border p-4 backdrop-blur-sm ${
                            a.pinned
                              ? 'border-indigo-300/60 bg-indigo-50/55'
                              : 'border-white/75 bg-white/55'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {a.pinned && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  <Pin className="h-3 w-3" /> Ghim
                                </span>
                              )}
                              <span className="rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/80">
                                {a.category}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-400">{a.time}</span>
                          </div>
                          <h4 className="mt-2 text-sm font-bold text-slate-900">{a.title}</h4>
                          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                            {a.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4 sm:space-y-6 lg:col-span-5">
                {isStudentMode ? (
                  <div className="glass-card rounded-3xl p-4 sm:p-6">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-500/12 text-pink-600">
                        <MessageCircleHeart className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-bold text-slate-900">
                        💌 Điều em muốn nói & Cảm xúc
                      </h3>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      Em có tâm sự về học tập, bạn bè hay muốn chia sẻ cảm xúc hôm nay với thầy cô? Em có thể gửi trực tiếp hoặc bật chế độ <strong>Gửi ẩn danh</strong> hoàn toàn bảo mật.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('voice')}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-600 via-rose-500 to-purple-600 py-3 text-sm font-bold text-white shadow-lg shadow-pink-500/25 transition hover:brightness-105"
                    >
                      <MessageCircleHeart className="h-4 w-4" />
                      Mở mục Điều em muốn nói & Cảm xúc
                    </button>
                  </div>
                ) : (
                  <>
                <div className="glass-card rounded-3xl p-4 sm:p-6">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600">
                      <MessageSquare className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Phụ huynh gửi phản hồi / Xin phép nghỉ
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Tin nhắn lưu trực tiếp lên Google Sheet của GVCN để theo dõi và phản hồi sớm nhất.
                  </p>

                  <form onSubmit={handleSendFeedback} className="mt-4 space-y-3">
                    <textarea
                      rows={4}
                      required
                      value={msg}
                      onChange={(e) => setMsg(e.target.value)}
                      placeholder="Nhập nội dung trao đổi hoặc đơn xin phép nghỉ học cho con..."
                      className="glass-input w-full rounded-2xl p-3.5 text-sm outline-none"
                    />
                    <button
                      type="submit"
                      className="btn-glass-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold"
                    >
                      <Send className="h-4 w-4" />
                      Gửi tới GVCN
                    </button>
                  </form>

                  {config.teacherPhone && (
                    <a
                      href={`tel:${config.teacherPhone.replace(/\s+/g, '')}`}
                      className="glass-soft mt-3 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white"
                    >
                      <Phone className="h-3.5 w-3.5 text-emerald-600" />
                      Gọi trực tiếp GVCN: {config.teacherPhone}
                    </a>
                  )}
                </div>

                <div className="glass-card rounded-3xl p-4 sm:p-6">
                  <h4 className="mb-3 text-sm font-extrabold text-slate-900">
                    Lịch sử trao đổi với GVCN ({feedbacks.length})
                  </h4>
                  {feedbacks.length === 0 ? (
                    <p className="glass-soft rounded-2xl p-5 text-center text-xs text-slate-500">
                      Chưa có tin nhắn nào được gửi.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {feedbacks.map((fb) => (
                        <div key={fb.feedbackId} className="glass-soft rounded-2xl p-4 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">{fb.time}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                fb.status === 'Đã phản hồi'
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                              }`}
                            >
                              {fb.status}
                            </span>
                          </div>
                          <p className="mt-2 font-semibold text-slate-800">{fb.parentMsg}</p>
                          {fb.teacherReply && (
                            <div className="mt-3 rounded-xl border border-indigo-200/70 bg-indigo-50/75 p-3">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-indigo-800">
                                  Phản hồi từ {config.teacherName}
                                </span>
                                <span className="text-[10px] text-indigo-400">{fb.repliedAt}</span>
                              </div>
                              <p className="mt-1 text-slate-700">{fb.teacherReply}</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default ParentPortal;
