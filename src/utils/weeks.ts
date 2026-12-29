import type { ClassConfig, DashboardData, SchoolWeekInfo, WeekBackupRecord } from '../types';
import { todayIsoLocal } from '../services/api';

function parseIsoUtc(iso: string): number | null {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function formatIsoUtc(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatVnDateShort(iso: string, includeYear = false): string {
  const m = String(iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso || '';
  return includeYear ? `${m[3]}/${m[2]}/${m[1]}` : `${m[3]}/${m[2]}`;
}

/**
 * Tự động chia khoảng thời gian học (từ startDate -> endDate) thành danh sách Tuần 1..N
 * Mỗi tuần kéo dài 7 ngày kể từ ngày bắt đầu; tuần cuối kết thúc đúng ngày endDate.
 */
export function generateSchoolWeeks(
  startDate?: string,
  endDate?: string,
  referenceDate?: string
): SchoolWeekInfo[] {
  const startMs = parseIsoUtc(startDate || '');
  const endMs = parseIsoUtc(endDate || '');
  if (startMs === null || endMs === null || endMs < startMs) return [];

  const todayMs = parseIsoUtc(referenceDate || todayIsoLocal()) ?? Date.now();
  const totalDays = Math.floor((endMs - startMs) / 86400000) + 1;
  const totalWeeks = Math.min(60, Math.max(1, Math.ceil(totalDays / 7)));

  const weeks: SchoolWeekInfo[] = [];
  for (let i = 0; i < totalWeeks; i++) {
    const wStartMs = startMs + i * 7 * 86400000;
    const wEndMs = Math.min(wStartMs + 6 * 86400000, endMs);
    const sIso = formatIsoUtc(wStartMs);
    const eIso = formatIsoUtc(wEndMs);
    let status: 'past' | 'current' | 'upcoming' = 'upcoming';
    if (todayMs > wEndMs) status = 'past';
    else if (todayMs >= wStartMs && todayMs <= wEndMs) status = 'current';

    weeks.push({
      weekNumber: i + 1,
      label: `Tuần ${i + 1}`,
      startDate: sIso,
      endDate: eIso,
      rangeDisplay: `${formatVnDateShort(sIso)} – ${formatVnDateShort(eIso, true)}`,
      status,
    });
  }

  return weeks;
}

export interface ActiveWeekSummary {
  weekNumber: number;
  label: string;
  rangeDisplay: string;
  startDate: string;
  endDate: string;
  totalWeeks: number;
  progressPercent: number;
  isAutoComputed: boolean;
  scheduleState: 'not_configured' | 'before_start' | 'in_progress' | 'completed';
  weeks: SchoolWeekInfo[];
}

export function resolveActiveWeek(config: ClassConfig, referenceDate?: string): ActiveWeekSummary {
  const todayIso = referenceDate || todayIsoLocal();
  const autoEnabled = String(config.autoWeek || 'true').toLowerCase() !== 'false';
  const weeks = generateSchoolWeeks(config.termStartDate, config.termEndDate, todayIso);

  if (weeks.length === 0) {
    const rawLabel = config.currentWeek || 'Tuần 1';
    const numMatch = rawLabel.match(/(\d+)/);
    return {
      weekNumber: numMatch ? parseInt(numMatch[1], 10) : 1,
      label: rawLabel,
      rangeDisplay: '',
      startDate: '',
      endDate: '',
      totalWeeks: 0,
      progressPercent: 0,
      isAutoComputed: false,
      scheduleState: 'not_configured',
      weeks: [],
    };
  }

  const todayMs = parseIsoUtc(todayIso) ?? Date.now();
  const firstMs = parseIsoUtc(weeks[0].startDate) ?? todayMs;

  let scheduleState: ActiveWeekSummary['scheduleState'] = 'in_progress';
  let active = weeks.find((w) => w.status === 'current');

  if (!active) {
    if (todayMs < firstMs) {
      scheduleState = 'before_start';
      active = weeks[0];
    } else {
      scheduleState = 'completed';
      active = weeks[weeks.length - 1];
    }
  }

  // Nếu GVCN tắt tự động và chọn tay 1 tuần cụ thể
  if (!autoEnabled && config.currentWeek) {
    const manualMatch = config.currentWeek.match(/(\d+)/);
    if (manualMatch) {
      const idx = parseInt(manualMatch[1], 10) - 1;
      if (weeks[idx]) active = weeks[idx];
    }
  }

  const progressPercent =
    scheduleState === 'before_start'
      ? 0
      : scheduleState === 'completed'
        ? 100
        : Math.round((active.weekNumber / weeks.length) * 100);

  return {
    weekNumber: active.weekNumber,
    label: active.label,
    rangeDisplay: active.rangeDisplay,
    startDate: active.startDate,
    endDate: active.endDate,
    totalWeeks: weeks.length,
    progressPercent,
    isAutoComputed: autoEnabled,
    scheduleState,
    weeks,
  };
}

/** Xuất 1 bản sao lưu tuần ra file CSV UTF-8 mở chuẩn trên Excel */
export function exportWeekBackupToCsv(backup: WeekBackupRecord, className: string): void {
  const headers = [
    'STT',
    'Mã học sinh',
    'Họ và tên',
    'Tổ',
    'Chức vụ',
    'Điểm cộng',
    'Điểm trừ',
    'Nghỉ CP',
    'Nghỉ KP',
    'Đi trễ',
    'Điểm RL chốt tuần',
    'Ghi chú',
  ];

  const rows = backup.students.map((s, idx) => [
    idx + 1,
    `="${s.id}"`,
    s.name,
    `Tổ ${s.to}`,
    s.tag,
    s.cong,
    s.tru,
    s.cp,
    s.kp,
    s.tre,
    s.score,
    s.note,
  ]);

  const csvLines = [
    [`SAO LƯU ${backup.weekLabel.toUpperCase()} — LỚP ${className}`, `Từ ${backup.startDate} đến ${backup.endDate}`, `Lưu lúc: ${backup.savedAt}`, `Điểm TB: ${backup.avgScore}`],
    [],
    headers,
    ...rows,
  ].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));

  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_${className}_Tuan${backup.weekNumber}_${backup.startDate || 'snapshot'}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Xuất file Backup JSON toàn bộ dữ liệu lớp về máy tính GVCN */
export function exportFullSystemBackupJson(data: DashboardData): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    className: data.config.className,
    schoolName: data.config.schoolName,
    schoolYear: data.config.schoolYear,
    config: data.config,
    students: data.students,
    attendanceToday: data.attendanceToday,
    logs: data.logs,
    feedbacks: data.feedbacks,
    announcements: data.announcements,
    seatingChart: data.seatingChart || null,
    studentVoices: data.studentVoices || [],
    moods: data.moods || [],
    weekBackups: data.weekBackups || [],
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Backup_Full_Lop_${data.config.className}_${todayIsoLocal()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
