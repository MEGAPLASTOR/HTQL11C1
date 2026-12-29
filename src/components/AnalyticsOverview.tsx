import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Heart,
  LayoutGrid,
  MessageCircleHeart,
  MessageSquare,
  Phone,
  PieChart as PieChartIcon,
  Radar as RadarIcon,
  Shield,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AttendanceRecord,
  ClassConfig,
  MoodRecord,
  ScoreLog,
  Student,
  StudentVoice,
} from '../types';
import { ATTENDANCE_META, padTwoDigits } from '../utils/scoring';
import { resolveActiveWeek } from '../utils/weeks';
import { MOOD_OPTIONS } from './StudentVoiceSection';

export type ScoredStudent = Student & { score: number };

export interface TeamStatRow {
  to: number;
  name: string;
  members: ScoredStudent[];
  avgScore: number;
  totalCong: number;
  totalTru: number;
}

interface AnalyticsOverviewProps {
  config: ClassConfig;
  isAdmin: boolean;
  isTeamOfficer: boolean;
  managedTeam: number | null;
  todayDate: string;
  scoredStudents: ScoredStudent[];
  attendanceToday: AttendanceRecord[];
  logs: ScoreLog[];
  moods: MoodRecord[];
  studentVoices: StudentVoice[];
  teamStats: TeamStatRow[];
  dashboardMetrics: {
    totalStudents: number;
    presentCount: number;
    absentCount: number;
    lateCount: number;
    absentTodayList: AttendanceRecord[];
    lateTodayList: AttendanceRecord[];
    officersList: ScoredStudent[];
    officerCount: number;
    unreadFeedbacks: number;
    unreadVoices: number;
  };
  topStudents: ScoredStudent[];
  attentionStudents: ScoredStudent[];
  onNavigate: (
    tab:
      | 'attendance'
      | 'students'
      | 'org_board'
      | 'seating'
      | 'student_voice'
      | 'teams'
      | 'weeks'
      | 'logs'
      | 'feedbacks'
  ) => void;
  onFilterStudents: (filter: string) => void;
  onSelectStudent: (studentId: string) => void;
}

const TEAM_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#a855f7', '#f59e0b', '#ec4899'];

const DARK_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(15, 23, 42, 0.92)',
  backdropFilter: 'blur(12px)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '14px',
  color: '#f8fafc',
  fontSize: '12px',
  boxShadow: '0 16px 32px -8px rgba(15, 23, 42, 0.4)',
  padding: '10px 14px',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
}

function extractDayLabel(timeStr: string): string {
  // Format from Code.gs: "dd/MM/yyyy HH:mm" or "HH:mm dd/MM/yyyy"
  const m = String(timeStr || '').match(/(\d{2}\/\d{2})/);
  return m ? m[1] : 'Hôm nay';
}

export const AnalyticsOverview: React.FC<AnalyticsOverviewProps> = ({
  config,
  isAdmin,
  isTeamOfficer,
  managedTeam,
  todayDate,
  scoredStudents,
  attendanceToday,
  logs,
  moods,
  studentVoices,
  teamStats,
  dashboardMetrics,
  topStudents,
  attentionStudents,
  onNavigate,
  onFilterStudents,
  onSelectStudent,
}) => {
  const [teamChartMode, setTeamChartMode] = useState<'score' | 'events' | 'radar'>('score');
  const [donutMode, setDonutMode] = useState<'conduct' | 'attendance'>('conduct');
  const [spotlightTab, setSpotlightTab] = useState<'attention' | 'officers'>(
    attentionStudents.length > 0 ? 'attention' : 'officers'
  );

  const activeWeek = useMemo(() => resolveActiveWeek(config, todayDate), [config, todayDate]);

  // ============================================================================
  // COMPUTED REAL-DATA ANALYTICS
  // ============================================================================
  const analytics = useMemo(() => {
    const total = scoredStudents.length;
    const avgScore =
      total > 0
        ? Math.round((scoredStudents.reduce((a, s) => a + s.score, 0) / total) * 10) / 10
        : 100;

    const attendanceRate =
      total > 0 ? Math.round((dashboardMetrics.presentCount / total) * 1000) / 10 : 100;

    const totalCong = scoredStudents.reduce((a, s) => a + s.cong, 0);
    const totalTru = scoredStudents.reduce((a, s) => a + s.tru, 0);
    const totalCp = scoredStudents.reduce((a, s) => a + s.cp, 0);
    const totalKp = scoredStudents.reduce((a, s) => a + s.kp, 0);
    const totalTre = scoredStudents.reduce((a, s) => a + s.tre, 0);

    // Health index: weighted blend of attendance rate (45%), normalized conduct score (45%), positive balance (10%)
    const scoreFactor = Math.min(100, Math.max(0, avgScore));
    const posRatio =
      totalCong + totalTru > 0 ? (totalCong / (totalCong + totalTru)) * 100 : 100;
    const healthIndex = Math.round(attendanceRate * 0.45 + scoreFactor * 0.45 + posRatio * 0.1);

    // Conduct distribution (real students)
    let tierTot = 0;
    let tierKha = 0;
    let tierDat = 0;
    let tierCare = 0;
    scoredStudents.forEach((s) => {
      if (s.score >= 100) tierTot++;
      else if (s.score >= 90) tierKha++;
      else if (s.score >= 80) tierDat++;
      else tierCare++;
    });

    const conductDonut = [
      { name: 'Tốt (≥100đ)', value: tierTot, color: '#10b981' },
      { name: 'Khá (90-99đ)', value: tierKha, color: '#3b82f6' },
      { name: 'Đạt (80-89đ)', value: tierDat, color: '#f59e0b' },
      { name: 'Cần chú ý', value: tierCare, color: '#f43f5e' },
    ];

    // Today's attendance breakdown (real DiemDanh)
    const cpToday = attendanceToday.filter((r) => r.status === 'CP').length;
    const kpToday = attendanceToday.filter((r) => r.status === 'KP').length;
    const treToday = attendanceToday.filter((r) => r.status === 'TRE').length;
    const onTimeToday = Math.max(0, total - cpToday - kpToday - treToday);

    const attendanceDonut = [
      { name: 'Đúng giờ', value: onTimeToday, color: '#10b981' },
      { name: 'Đi trễ', value: treToday, color: '#f97316' },
      { name: 'Nghỉ CP', value: cpToday, color: '#f59e0b' },
      { name: 'Nghỉ KP', value: kpToday, color: '#ef4444' },
    ];

    // Absent lookup for per-team attendance rate
    const absentIdSet = new Set(
      attendanceToday.filter((r) => r.status === 'CP' || r.status === 'KP').map((r) => r.studentId)
    );

    const enrichedTeams = teamStats.map((t, idx) => {
      const memberCount = t.members.length;
      const absentInTeam = t.members.filter((m) => absentIdSet.has(m.id)).length;
      const attPct =
        memberCount > 0 ? Math.round(((memberCount - absentInTeam) / memberCount) * 100) : 100;
      const totalAttendanceIssues = t.members.reduce((a, m) => a + m.cp + m.kp + m.tre, 0);
      const congPerStudent = memberCount > 0 ? Math.min(100, Math.round((t.totalCong / memberCount) * 25 + 60)) : 60;
      const disciplinePct =
        memberCount > 0 ? Math.max(20, Math.round(100 - (t.totalTru / memberCount) * 15)) : 100;
      return {
        ...t,
        color: TEAM_COLORS[idx % TEAM_COLORS.length],
        memberCount,
        attPct,
        totalAttendanceIssues,
        // Radar normalized 0..100
        radarScore: Math.min(100, Math.max(0, Math.round(t.avgScore))),
        radarAtt: attPct,
        radarPos: congPerStudent,
        radarDisc: disciplinePct,
      };
    });

    // Radar chart series: axis = metric, keys = team names
    const radarData = [
      {
        metric: 'Điểm RL',
        ...Object.fromEntries(enrichedTeams.map((t) => [t.name, t.radarScore])),
      },
      {
        metric: 'Chuyên cần',
        ...Object.fromEntries(enrichedTeams.map((t) => [t.name, t.radarAtt])),
      },
      {
        metric: 'Tích cực',
        ...Object.fromEntries(enrichedTeams.map((t) => [t.name, t.radarPos])),
      },
      {
        metric: 'Nề nếp',
        ...Object.fromEntries(enrichedTeams.map((t) => [t.name, t.radarDisc])),
      },
    ];

    // Real activity timeline from logs
    const dayMap = new Map<string, { day: string; cong: number; tru: number; chuyenCan: number }>();
    [...logs].reverse().forEach((l) => {
      const day = extractDayLabel(l.time);
      const cur = dayMap.get(day) || { day, cong: 0, tru: 0, chuyenCan: 0 };
      if (l.type === 'CONG') cur.cong += l.amount;
      else if (l.type === 'TRU') cur.tru += l.amount;
      else cur.chuyenCan += l.amount;
      dayMap.set(day, cur);
    });
    const trendData = Array.from(dayMap.values()).slice(-10);

    // Today's mood summary (real CamXucHS)
    const todayMoods = moods.filter((m) => m.date === todayDate);
    const moodMap: Record<string, number> = {};
    MOOD_OPTIONS.forEach((o) => {
      moodMap[o.mood] = 0;
    });
    todayMoods.forEach((m) => {
      moodMap[m.mood] = (moodMap[m.mood] || 0) + 1;
    });
    const careMoodsCount = (moodMap['Buồn'] || 0) + (moodMap['Mệt mỏi'] || 0);

    return {
      avgScore,
      attendanceRate,
      healthIndex,
      totalCong,
      totalTru,
      totalCp,
      totalKp,
      totalTre,
      cpToday,
      kpToday,
      treToday,
      conductDonut,
      attendanceDonut,
      enrichedTeams,
      radarData,
      trendData,
      todayMoodsCount: todayMoods.length,
      moodMap,
      careMoodsCount,
      topTeam: enrichedTeams[0] || null,
    };
  }, [scoredStudents, attendanceToday, logs, moods, teamStats, dashboardMetrics, todayDate]);

  const activeDonut =
    donutMode === 'conduct' ? analytics.conductDonut : analytics.attendanceDonut;
  const donutHasNonZero = activeDonut.some((d) => d.value > 0);
  const donutRenderData = donutHasNonZero
    ? activeDonut.filter((d) => d.value > 0)
    : [{ name: 'Chưa có dữ liệu', value: 1, color: '#cbd5e1' }];

  // SVG circular gauge geometry
  const gaugeRadius = 34;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeDashOffset =
    gaugeCircumference - (Math.min(100, analytics.healthIndex) / 100) * gaugeCircumference;

  return (
    <div className="animate-fade-up space-y-4 sm:space-y-6">
      {/* ==================================================================== */}
      {/* 1. EXECUTIVE GLASS COMMAND BANNER + HEALTH INDEX GAUGE               */}
      {/* ==================================================================== */}
      <section className="glass-hero rounded-3xl p-4 text-white sm:p-7">
        {/* Ambient luminous orbs inside hero */}
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-indigo-500/30 blur-3xl animate-aurora sm:h-64 sm:w-64" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-44 w-44 rounded-full bg-cyan-400/20 blur-3xl animate-aurora-delayed sm:h-56 sm:w-56" />
        <div className="pointer-events-none absolute left-10 top-6 h-24 w-24 rounded-full bg-fuchsia-500/20 blur-2xl sm:h-32 sm:w-32" />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:gap-6 lg:flex-row lg:items-center">
          <div className="space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold tracking-wide text-indigo-100 ring-1 ring-white/20 backdrop-blur-md sm:px-3 sm:text-[11px]">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                TRỰC TIẾP • {activeWeek.label}
                {activeWeek.totalWeeks > 0 ? `/${activeWeek.totalWeeks}` : ''}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-sky-100 ring-1 ring-white/15 sm:text-[11px]">
                {activeWeek.rangeDisplay || todayDate}
              </span>
              {analytics.topTeam && !isTeamOfficer && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/30 sm:text-[11px]">
                  <Sparkles className="h-3 w-3 shrink-0" /> Dẫn đầu: {analytics.topTeam.name} ({analytics.topTeam.avgScore}đ)
                </span>
              )}
            </div>

            <div>
              <h2 className="text-xl font-extrabold tracking-tight sm:text-3xl">
                {isTeamOfficer
                  ? `Tổ ${managedTeam} — Tập thể lớp ${config.className}`
                  : `Tập thể lớp ${config.className}`}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-indigo-100/85 sm:text-sm">
                {config.schoolName} • {config.schoolYear} • ĐTB:{' '}
                <strong className="text-white">{analytics.avgScore}đ</strong> • Chuyên cần:{' '}
                <strong className="text-emerald-300">{analytics.attendanceRate}%</strong>
              </p>
            </div>

            {/* Quick glass action pills: clean 2x2 grid on phones, inline row on desktop */}
            <div className="grid grid-cols-2 gap-2 pt-1 sm:flex sm:flex-wrap sm:items-center">
              <button
                onClick={() => onNavigate('attendance')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/25 backdrop-blur-md transition hover:bg-white/25 sm:justify-start sm:px-3.5"
              >
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span className="truncate">Điểm danh</span>
              </button>
              <button
                onClick={() => onNavigate('students')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/22 sm:justify-start sm:px-3.5"
              >
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span className="truncate">Chấm điểm</span>
              </button>
              <button
                onClick={() => onNavigate('seating')}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-white/12 px-3 py-2 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur-md transition hover:bg-white/22 sm:justify-start sm:px-3.5"
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                <span className="truncate">Sơ đồ lớp</span>
              </button>
              {isAdmin && (
                <button
                  onClick={() => onNavigate('org_board')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-400/20 px-3 py-2 text-xs font-bold text-amber-100 ring-1 ring-amber-300/35 backdrop-blur-md transition hover:bg-amber-400/30 sm:justify-start sm:px-3.5"
                >
                  <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  <span className="truncate">Tổ & BCS</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Circular Health Index & Mini Real Stats */}
          <div className="glass-dark-tile flex w-full shrink-0 items-center gap-3.5 rounded-2xl px-4 py-3.5 sm:gap-4 sm:px-5 sm:py-4 lg:w-auto lg:self-center">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center sm:h-20 sm:w-20">
              <svg className="h-16 w-16 -rotate-90 sm:h-20 sm:w-20" viewBox="0 0 80 80">
                <circle
                  cx="40"
                  cy="40"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="7"
                />
                <circle
                  cx="40"
                  cy="40"
                  r={gaugeRadius}
                  fill="none"
                  stroke="url(#healthGrad)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeDashOffset}
                  className="transition-all duration-700"
                />
                <defs>
                  <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="tabular-nums text-lg font-extrabold leading-none text-white sm:text-xl">
                  {analytics.healthIndex}
                </span>
                <span className="mt-0.5 text-[8px] font-bold uppercase tracking-wider text-indigo-200 sm:text-[9px]">
                  Chỉ số
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1 text-xs sm:space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-200 sm:text-[11px]">
                Chỉ số Sức khỏe Lớp
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                  +{analytics.totalCong} Cộng
                </span>
                <span className="text-white/25">|</span>
                <span className="inline-flex items-center gap-1 font-bold text-rose-300">
                  -{analytics.totalTru} Trừ
                </span>
              </div>
              <div className="text-[11px] text-indigo-100/80">
                Tích lũy: {analytics.totalCp} CP • {analytics.totalKp} KP • {analytics.totalTre} Trễ
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 2. FOUR FROSTED-GLASS KPI CARDS (2x2 GRID ON MOBILE, 4 COLS DESKTOP) */}
      {/* ==================================================================== */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {/* Card 1: Tổng số học sinh */}
        <button
          onClick={() => {
            onFilterStudents('ALL');
            onNavigate('students');
          }}
          className="kpi-glass-blue glass-card-hover group relative overflow-hidden rounded-2xl p-3.5 text-left sm:rounded-3xl sm:p-5"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-blue-400/20 blur-2xl transition group-hover:scale-125 sm:h-24 sm:w-24" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold text-[#1D4ED8] sm:text-xs">
                {isTeamOfficer ? `HS Tổ ${managedTeam}` : 'Tổng số học sinh'}
              </span>
              <div className="tabular-nums mt-1.5 text-3xl font-extrabold tracking-tight text-[#1E3A8A] sm:mt-2 sm:text-4xl">
                {padTwoDigits(dashboardMetrics.totalStudents)}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/12 text-blue-700 ring-1 ring-blue-500/20 sm:h-11 sm:w-11 sm:rounded-2xl">
              <Users className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center justify-between gap-1 text-[10px] font-semibold text-blue-700/80 sm:mt-4 sm:gap-2 sm:text-[11px]">
            <span className="truncate">
              {teamStats.length} tổ • ĐTB {analytics.avgScore}đ
            </span>
            <span className="hidden shrink-0 items-center gap-0.5 whitespace-nowrap font-bold text-blue-700 sm:inline-flex">
              Chi tiết <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-blue-200/70 sm:mt-2.5">
            <div className="h-full w-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-600" />
          </div>
        </button>

        {/* Card 2: Có mặt hôm nay */}
        <button
          onClick={() => onNavigate('attendance')}
          className="kpi-glass-emerald glass-card-hover group relative overflow-hidden rounded-2xl p-3.5 text-left sm:rounded-3xl sm:p-5"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-emerald-400/20 blur-2xl transition group-hover:scale-125 sm:h-24 sm:w-24" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold text-[#15803D] sm:text-xs">
                Có mặt hôm nay
              </span>
              <div className="tabular-nums mt-1.5 text-3xl font-extrabold tracking-tight text-[#14532D] sm:mt-2 sm:text-4xl">
                {padTwoDigits(dashboardMetrics.presentCount)}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600/12 text-emerald-700 ring-1 ring-emerald-500/20 sm:h-11 sm:w-11 sm:rounded-2xl">
              <UserCheck className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center justify-between gap-1 text-[10px] font-semibold text-emerald-800/80 sm:mt-4 sm:text-[11px]">
            <span className="truncate">Chuyên cần</span>
            <span className="shrink-0 rounded-full bg-emerald-600/15 px-1.5 py-0.5 font-extrabold text-emerald-800 sm:px-2">
              {analytics.attendanceRate}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-emerald-200/70 sm:mt-2.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
              style={{ width: `${Math.min(100, analytics.attendanceRate)}%` }}
            />
          </div>
        </button>

        {/* Card 3: Vắng mặt */}
        <button
          onClick={() => onNavigate('attendance')}
          className="kpi-glass-amber glass-card-hover group relative overflow-hidden rounded-2xl p-3.5 text-left sm:rounded-3xl sm:p-5"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-amber-400/20 blur-2xl transition group-hover:scale-125 sm:h-24 sm:w-24" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold text-[#B45309] sm:text-xs">
                Vắng mặt
              </span>
              <div className="tabular-nums mt-1.5 text-3xl font-extrabold tracking-tight text-[#92400E] sm:mt-2 sm:text-4xl">
                {padTwoDigits(dashboardMetrics.absentCount)}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600/12 text-amber-700 ring-1 ring-amber-500/20 sm:h-11 sm:w-11 sm:rounded-2xl">
              <UserX className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center justify-between gap-1 text-[10px] font-semibold text-amber-800/80 sm:mt-4 sm:gap-2 sm:text-[11px]">
            <span className="truncate">
              {analytics.cpToday} CP • {analytics.kpToday} KP • {analytics.treToday} Trễ
            </span>
            <span className="hidden shrink-0 items-center gap-0.5 whitespace-nowrap font-bold text-amber-800 sm:inline-flex">
              Cập nhật <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 sm:mt-2.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
              style={{
                width: `${
                  dashboardMetrics.totalStudents > 0
                    ? Math.min(100, Math.round((dashboardMetrics.absentCount / dashboardMetrics.totalStudents) * 100))
                    : 0
                }%`,
              }}
            />
          </div>
        </button>

        {/* Card 4: Ban cán sự lớp */}
        <button
          onClick={() => {
            if (isAdmin) {
              onNavigate('org_board');
            } else {
              onFilterStudents('OFFICERS');
              onNavigate('students');
            }
          }}
          className="kpi-glass-purple glass-card-hover group relative overflow-hidden rounded-2xl p-3.5 text-left sm:rounded-3xl sm:p-5"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-purple-400/20 blur-2xl transition group-hover:scale-125 sm:h-24 sm:w-24" />
          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block truncate text-[11px] font-bold text-[#6D28D9] sm:text-xs">
                {isTeamOfficer ? `BCS Tổ ${managedTeam}` : 'Ban cán sự lớp'}
              </span>
              <div className="tabular-nums mt-1.5 text-3xl font-extrabold tracking-tight text-[#4C1D95] sm:mt-2 sm:text-4xl">
                {padTwoDigits(dashboardMetrics.officerCount)}
              </div>
            </div>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-600/12 text-purple-700 ring-1 ring-purple-500/20 sm:h-11 sm:w-11 sm:rounded-2xl">
              <Crown className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
          <div className="relative z-10 mt-3 flex items-center justify-between gap-1 text-[10px] font-semibold text-purple-800/80 sm:mt-4 sm:gap-2 sm:text-[11px]">
            <span className="truncate">
              {dashboardMetrics.officerCount > 0 ? 'Cấp lớp & Cấp tổ' : 'Chưa phân công'}
            </span>
            <span className="hidden shrink-0 items-center gap-0.5 whitespace-nowrap font-bold text-purple-700 sm:inline-flex">
              Phân công <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-purple-200/70 sm:mt-2.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500"
              style={{
                width: `${
                  dashboardMetrics.totalStudents > 0
                    ? Math.min(100, Math.max(8, Math.round((dashboardMetrics.officerCount / dashboardMetrics.totalStudents) * 100 * 3)))
                    : 0
                }%`,
              }}
            />
          </div>
        </button>
      </section>

      {/* ==================================================================== */}
      {/* 3. PRO ANALYTICS ROW 1: TEAM MULTI-MODE CHART + DISTRIBUTION DONUT   */}
      {/* ==================================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
        {/* Left (7 cols): Multi-View Team Analytics */}
        {!isTeamOfficer && (
          <div className="glass-card rounded-3xl p-4 sm:p-6 xl:col-span-7">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:mb-5 sm:flex-row sm:items-start">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Phân tích Thi đua & Rèn luyện theo Tổ
                  </h3>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>So sánh điểm trung bình, tích cực và nề nếp giữa các tổ</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                    TB lớp: {analytics.avgScore}đ
                  </span>
                </p>
              </div>

              {/* Glass segmented mode switcher */}
              <div className="grid grid-cols-3 rounded-xl bg-slate-900/5 p-1 ring-1 ring-slate-200/70 sm:inline-flex">
                {[
                  { id: 'score' as const, label: 'Điểm TB', icon: BarChart3 },
                  { id: 'events' as const, label: 'Cộng / Trừ', icon: Activity },
                  { id: 'radar' as const, label: 'Đa chiều', icon: RadarIcon },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = teamChartMode === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setTeamChartMode(m.id)}
                      className={`inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 ${
                        active
                          ? 'bg-white text-indigo-700 shadow-xs ring-1 ring-slate-200/80'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-56 w-full sm:h-72">
              {teamChartMode === 'score' && (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={analytics.enrichedTeams}
                    margin={{ top: 14, right: 18, left: -12, bottom: 2 }}
                  >
                    <defs>
                      <linearGradient id="barIndigoGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={1} />
                        <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.75} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.28)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[
                        (dataMin: number) => Math.max(0, Math.floor(dataMin - 10)),
                        (dataMax: number) => Math.ceil(dataMax + 10),
                      ]}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
                    <ReferenceLine
                      y={analytics.avgScore}
                      stroke="#10b981"
                      strokeDasharray="5 5"
                      strokeWidth={1.5}
                    />
                    <Bar
                      dataKey="avgScore"
                      name="Điểm TB tổ"
                      fill="url(#barIndigoGrad)"
                      radius={[10, 10, 4, 4]}
                      maxBarSize={54}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}

              {teamChartMode === 'events' && (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.enrichedTeams}
                    margin={{ top: 14, right: 18, left: -12, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.28)" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fontWeight: 600, fill: '#334155' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(99,102,241,0.06)' }} />
                    <Bar dataKey="totalCong" name="Lượt Cộng (+)" fill="#10b981" radius={[8, 8, 0, 0]} maxBarSize={26} />
                    <Bar dataKey="totalTru" name="Lượt Trừ (-)" fill="#f43f5e" radius={[8, 8, 0, 0]} maxBarSize={26} />
                    <Bar
                      dataKey="totalAttendanceIssues"
                      name="Nghỉ/Trễ"
                      fill="#f59e0b"
                      radius={[8, 8, 0, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}

              {teamChartMode === 'radar' && (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="72%" data={analytics.radarData}>
                    <PolarGrid stroke="rgba(148,163,184,0.35)" />
                    <PolarAngleAxis
                      dataKey="metric"
                      tick={{ fontSize: 12, fontWeight: 700, fill: '#334155' }}
                    />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    {analytics.enrichedTeams.map((t) => (
                      <Radar
                        key={t.to}
                        name={t.name}
                        dataKey={t.name}
                        stroke={t.color}
                        fill={t.color}
                        fillOpacity={0.14}
                        strokeWidth={2}
                      />
                    ))}
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}

        {/* Right (5 cols or 12 cols for team officer): Distribution Donut Analytics */}
        <div
          className={`glass-card rounded-3xl p-4 sm:p-6 ${
            isTeamOfficer ? 'xl:col-span-12' : 'xl:col-span-5'
          }`}
        >
          <div className="mb-4 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600">
                  <PieChartIcon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  Cơ cấu Phân bổ Lớp
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {donutMode === 'conduct'
                  ? 'Phân loại điểm rèn luyện theo 4 mức'
                  : `Tình hình chuyên cần ngày ${todayDate}`}
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-xl bg-slate-900/5 p-1 ring-1 ring-slate-200/70 sm:inline-flex">
              <button
                onClick={() => setDonutMode('conduct')}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  donutMode === 'conduct'
                    ? 'bg-white text-violet-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Xếp loại
              </button>
              <button
                onClick={() => setDonutMode('attendance')}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  donutMode === 'attendance'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Chuyên cần
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-3.5 sm:grid-cols-12 sm:gap-4">
            <div className="relative h-52 sm:col-span-6 sm:h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutRenderData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={donutRenderData.length > 1 ? 4 : 0}
                    cornerRadius={8}
                    stroke="rgba(255,255,255,0.8)"
                    strokeWidth={2}
                  >
                    {donutRenderData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="tabular-nums text-2xl font-extrabold text-slate-900">
                  {donutMode === 'conduct' ? analytics.avgScore : `${analytics.attendanceRate}%`}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {donutMode === 'conduct' ? 'Điểm TB' : 'Có mặt'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:col-span-6 sm:grid-cols-1 sm:gap-2.5">
              {activeDonut.map((item) => {
                const pct =
                  dashboardMetrics.totalStudents > 0
                    ? Math.round((item.value / dashboardMetrics.totalStudents) * 100)
                    : 0;
                return (
                  <div key={item.name} className="glass-soft rounded-xl px-2.5 py-2 sm:px-3">
                    <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
                      <span className="flex min-w-0 items-center gap-1.5 font-semibold text-slate-700 sm:gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="tabular-nums shrink-0 whitespace-nowrap font-extrabold text-slate-900">
                        {item.value}{' '}
                        <span className="text-[10px] font-semibold text-slate-400">({pct}%)</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 4. PRO ANALYTICS ROW 2: REAL-TIME ACTIVITY AREA CHART + PULSE MATRIX */}
      {/* ==================================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
        {/* Left (7 cols): Activity Trend Area Chart */}
        <div className="glass-card rounded-3xl p-4 sm:p-6 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600">
                  <Activity className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  Xu hướng Ghi nhận Rèn luyện (Thời gian thực)
                </h3>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Tổng hợp lượt điểm cộng, điểm trừ và chuyên cần từ Nhật ký ({logs.length} bản ghi)
              </p>
            </div>
            <button
              onClick={() => onNavigate('logs')}
              className="inline-flex items-center gap-1 rounded-xl bg-white/70 px-3 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/70 transition hover:bg-indigo-50"
            >
              Xem nhật ký <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {analytics.trendData.length === 0 ? (
            <div className="glass-soft flex h-56 flex-col items-center justify-center rounded-2xl p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
                <Activity className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-bold text-slate-800">
                Chưa có lượt chấm điểm nào trong nhật ký
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Ngay khi GVCN hoặc Ban cán sự bấm <strong>+1 / -1</strong> hoặc ghi nhận chuyên cần, biểu đồ xu hướng theo ngày sẽ tự động vẽ từ dữ liệu thật.
              </p>
              <button
                onClick={() => onNavigate('students')}
                className="btn-glass-primary mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
              >
                Bắt đầu chấm điểm ngay
              </button>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.trendData}
                  margin={{ top: 10, right: 16, left: -14, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="areaCong" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="areaTru" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" stroke="rgba(148,163,184,0.28)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="cong"
                    name="Điểm cộng"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fill="url(#areaCong)"
                  />
                  <Area
                    type="monotone"
                    dataKey="tru"
                    name="Điểm trừ"
                    stroke="#f43f5e"
                    strokeWidth={2.5}
                    fill="url(#areaTru)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right (5 cols): Team Ranking Matrix + Student Mood Pulse */}
        <div className="flex flex-col gap-4 sm:gap-5 xl:col-span-5">
          {!isTeamOfficer && (
            <div className="glass-card flex-1 rounded-3xl p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">Bảng xếp hạng Tổ</h3>
                <button
                  onClick={() => onNavigate('teams')}
                  className="text-xs font-bold text-indigo-600 hover:underline"
                >
                  Chi tiết tổ →
                </button>
              </div>
              <div className="space-y-2">
                {analytics.enrichedTeams.map((t, idx) => (
                  <div key={t.to} className="glass-soft rounded-2xl px-3 py-2.5 sm:px-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold text-white ${
                            idx === 0
                              ? 'bg-gradient-to-br from-amber-400 to-orange-500 shadow-xs'
                              : idx === 1
                                ? 'bg-gradient-to-br from-slate-400 to-slate-500'
                                : idx === 2
                                  ? 'bg-gradient-to-br from-amber-700 to-amber-800'
                                  : 'bg-indigo-600'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900">{t.name}</span>
                          <span className="ml-1.5 text-[10px] text-slate-400 sm:text-[11px]">
                            ({t.memberCount} HS • CC {t.attPct}%)
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                        <span className="text-[10px] font-bold text-emerald-600">+{t.totalCong}</span>
                        <span className="text-[10px] font-bold text-rose-500">-{t.totalTru}</span>
                        <span className="tabular-nums rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200/70">
                          {t.avgScore}đ
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mood & Communication Pulse (GVCN) */}
          {isAdmin && (
            <div className="glass-card rounded-3xl p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-pink-500" />
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Nhịp cảm xúc & Tương tác
                  </h3>
                </div>
                <button
                  onClick={() => onNavigate('student_voice')}
                  className="text-xs font-bold text-pink-600 hover:underline"
                >
                  Mở hộp thư →
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {MOOD_OPTIONS.map((opt) => (
                  <div
                    key={opt.mood}
                    className="glass-soft flex flex-col items-center rounded-xl py-2 text-center"
                    title={opt.mood}
                  >
                    <span className="text-lg leading-none">{opt.emoji}</span>
                    <span className="tabular-nums mt-1 text-xs font-extrabold text-slate-800">
                      {analytics.moodMap[opt.mood] || 0}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                <button
                  onClick={() => onNavigate('student_voice')}
                  className="flex min-h-[40px] items-center justify-between gap-1 rounded-xl bg-pink-50/80 px-2.5 py-2 font-bold text-pink-700 ring-1 ring-pink-200/70 transition hover:bg-pink-100/70 sm:px-3"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MessageCircleHeart className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Góp ý HS</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-pink-600 px-1.5 py-0.5 text-[10px] text-white">
                    {studentVoices.length}
                  </span>
                </button>
                <button
                  onClick={() => onNavigate('feedbacks')}
                  className="flex min-h-[40px] items-center justify-between gap-1 rounded-xl bg-amber-50/80 px-2.5 py-2 font-bold text-amber-800 ring-1 ring-amber-200/70 transition hover:bg-amber-100/70 sm:px-3"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">PHHS chờ</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">
                    {dashboardMetrics.unreadFeedbacks}
                  </span>
                </button>
              </div>

              {analytics.careMoodsCount > 0 && (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-xl bg-rose-50/80 px-3 py-2 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/70">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Có {analytics.careMoodsCount} học sinh đang cảm thấy Buồn / Mệt mỏi hôm nay.
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. OPERATIONAL BENTO ROW 3: ATTENDANCE + TOP 5 + ATTENTION/OFFICERS  */}
      {/* ==================================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Card A: Live Attendance Feed */}
        <div className="glass-card rounded-3xl p-4 sm:p-5 lg:col-span-4">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600">
                <ClipboardCheck className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Điểm danh ({todayDate})</h3>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="shrink-0 whitespace-nowrap text-xs font-bold text-indigo-600 hover:underline"
            >
              Chấm ngay →
            </button>
          </div>

          {dashboardMetrics.absentCount === 0 && dashboardMetrics.lateCount === 0 ? (
            <div className="rounded-2xl bg-gradient-to-br from-emerald-50/90 to-teal-50/70 p-4 ring-1 ring-emerald-200/70">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Đi học đầy đủ 100%!
              </div>
              <p className="mt-1 text-xs text-emerald-700/80">
                Hiện có mặt đủ {dashboardMetrics.totalStudents}/{dashboardMetrics.totalStudents} học sinh, chưa ghi nhận trường hợp vắng hay đi trễ.
              </p>
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {[...dashboardMetrics.absentTodayList, ...dashboardMetrics.lateTodayList].map((rec) => {
                const meta = ATTENDANCE_META[rec.status];
                const stuObj = scoredStudents.find((s) => s.id === rec.studentId);
                return (
                  <div
                    key={rec.studentId}
                    onClick={() => onSelectStudent(rec.studentId)}
                    className="glass-soft flex cursor-pointer items-start justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs transition hover:border-indigo-300"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900">{rec.studentName}</p>
                      {isAdmin && (
                        <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                          {stuObj?.fatherPhone && (
                            <a
                              href={`tel:${stuObj.fatherPhone.replace(/\s+/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              title={stuObj.fatherName ? `Cha: ${stuObj.fatherName}` : 'Gọi Cha'}
                              className="inline-flex items-center gap-0.5 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 ring-1 ring-blue-200/70 hover:bg-blue-100"
                            >
                              <Phone className="h-2.5 w-2.5" /> Cha: {stuObj.fatherPhone}
                            </a>
                          )}
                          {stuObj?.motherPhone && (
                            <a
                              href={`tel:${stuObj.motherPhone.replace(/\s+/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              title={stuObj.motherName ? `Mẹ: ${stuObj.motherName}` : 'Gọi Mẹ'}
                              className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200/70 hover:bg-rose-100"
                            >
                              <Phone className="h-2.5 w-2.5" /> Mẹ: {stuObj.motherPhone}
                            </a>
                          )}
                          {stuObj?.studentPhone && (
                            <a
                              href={`tel:${stuObj.studentPhone.replace(/\s+/g, '')}`}
                              onClick={(e) => e.stopPropagation()}
                              title={`SĐT cá nhân: ${stuObj.name}`}
                              className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200/70 hover:bg-emerald-100"
                            >
                              <Phone className="h-2.5 w-2.5" /> HS: {stuObj.studentPhone}
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 font-bold ${meta.badgeClass}`}>
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card B: Top 5 Students */}
        <div className="glass-card rounded-3xl p-4 sm:p-5 lg:col-span-4">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600">
                <Award className="h-4 w-4" />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900">Top 5 Tiêu biểu</h3>
            </div>
            <button
              onClick={() => onNavigate('students')}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Xem tất cả →
            </button>
          </div>
          <div className="space-y-2">
            {topStudents.map((s, idx) => (
              <div
                key={s.id}
                onClick={() => onSelectStudent(s.id)}
                className="glass-soft flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 transition hover:border-indigo-300 hover:bg-white/80"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white shadow-xs ${
                      idx === 0
                        ? 'bg-gradient-to-br from-amber-400 to-orange-500'
                        : idx === 1
                          ? 'bg-gradient-to-br from-slate-400 to-slate-500'
                          : idx === 2
                            ? 'bg-gradient-to-br from-amber-700 to-amber-800'
                            : 'bg-indigo-500/80'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{s.name}</p>
                    <p className="truncate text-[10px] text-slate-500">
                      Tổ {s.to} • {s.tag}
                    </p>
                  </div>
                </div>
                <span className="tabular-nums ml-2 shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200/80">
                  {s.score} đ
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Card C: Smart Spotlight (Attention vs Officers) */}
        <div className="glass-card rounded-3xl p-4 sm:p-5 lg:col-span-4">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-900/5 p-1 ring-1 ring-slate-200/70">
              <button
                onClick={() => setSpotlightTab('officers')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  spotlightTab === 'officers'
                    ? 'bg-white text-purple-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <Shield className="h-3 w-3" /> Ban cán sự ({dashboardMetrics.officerCount})
              </button>
              <button
                onClick={() => setSpotlightTab('attention')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  spotlightTab === 'attention'
                    ? 'bg-white text-rose-600 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                <AlertTriangle className="h-3 w-3" /> Cần chú ý ({attentionStudents.length})
              </button>
            </div>
            {isAdmin && spotlightTab === 'officers' && (
              <button
                onClick={() => onNavigate('org_board')}
                className="text-[11px] font-bold text-indigo-600 hover:underline"
              >
                Kéo thả →
              </button>
            )}
          </div>

          {spotlightTab === 'officers' ? (
            dashboardMetrics.officersList.length === 0 ? (
              <div className="rounded-2xl bg-purple-50/70 p-4 text-xs text-purple-800 ring-1 ring-purple-200/60">
                <p className="font-bold">Chưa phân công Ban cán sự</p>
                <p className="mt-1 text-purple-700/85">
                  Vào mục <strong>Tổ & Ban cán sự (Kéo thả)</strong> để kéo học sinh vào Lớp trưởng, Lớp phó, Tổ trưởng, Tổ phó.
                </p>
              </div>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {dashboardMetrics.officersList.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => onSelectStudent(s.id)}
                    className="glass-soft flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-xs transition hover:border-purple-300"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-[10px] font-extrabold text-white">
                        {getInitials(s.name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">{s.name}</p>
                        <p className="truncate text-[10px] font-semibold text-purple-700">{s.tag}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700">
                      Tổ {s.to}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : attentionStudents.length === 0 ? (
            <div className="rounded-2xl bg-emerald-50/80 p-4 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200/60">
              Tuyệt vời! Hiện chưa có học sinh nào có điểm dưới 100 hoặc vi phạm không phép.
            </div>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {attentionStudents.map((s) => (
                <div
                  key={s.id}
                  onClick={() => onSelectStudent(s.id)}
                  className="flex cursor-pointer items-center justify-between rounded-2xl border border-rose-200/70 bg-rose-50/60 px-3 py-2 text-xs transition hover:bg-rose-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">{s.name}</p>
                    <p className="text-[10px] text-rose-700/80">
                      Tổ {s.to} • Trừ: {s.tru} • KP: {s.kp} • Trễ: {s.tre}
                    </p>
                  </div>
                  <span className="tabular-nums ml-2 shrink-0 rounded-full bg-rose-100 px-2.5 py-0.5 font-extrabold text-rose-700">
                    {s.score} đ
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
