import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  FileJson,
  FileSpreadsheet,
  HardDriveDownload,
  Loader2,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteWeekBackupApi,
  restoreWeekBackupApi,
  saveWeekBackupApi,
  todayIsoLocal,
  updateConfigApi,
} from '../services/api';
import type { ClassConfig, DashboardData, Student, WeekBackupRecord } from '../types';
import {
  exportFullSystemBackupJson,
  exportWeekBackupToCsv,
  formatVnDateShort,
  resolveActiveWeek,
} from '../utils/weeks';

interface WeekScheduleBackupProps {
  token: string;
  data: DashboardData;
  onConfigUpdated: (nextConfig: ClassConfig) => void;
  onBackupSaved: (backup: WeekBackupRecord, resetApplied: boolean) => void;
  onBackupRestored: (students: Student[], safetyBackup: WeekBackupRecord) => void;
  onBackupDeleted: (backupId: string) => void;
  onNotify: (text: string, type?: 'ok' | 'err') => void;
}

function addDaysIso(iso: string, days: number): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + days * 86400000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export const WeekScheduleBackup: React.FC<WeekScheduleBackupProps> = ({
  token,
  data,
  onConfigUpdated,
  onBackupSaved,
  onBackupRestored,
  onBackupDeleted,
  onNotify,
}) => {
  const { config } = data;
  const backups = data.weekBackups || [];
  const todayIso = data.todayDate || todayIsoLocal();

  // Schedule editor state
  const [termStartDate, setTermStartDate] = useState(config.termStartDate || '2025-09-08');
  const [termEndDate, setTermEndDate] = useState(config.termEndDate || '2026-05-31');
  const [autoWeek, setAutoWeek] = useState(
    String(config.autoWeek || 'true').toLowerCase() !== 'false'
  );
  const [manualWeek, setManualWeek] = useState(config.currentWeek || 'Tuần 1');
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Sync if config refreshes externally
  React.useEffect(() => {
    if (config.termStartDate) setTermStartDate(config.termStartDate);
    if (config.termEndDate) setTermEndDate(config.termEndDate);
    setAutoWeek(String(config.autoWeek || 'true').toLowerCase() !== 'false');
    if (config.currentWeek) setManualWeek(config.currentWeek);
  }, [config.termStartDate, config.termEndDate, config.autoWeek, config.currentWeek]);

  // Live preview of calculated weeks from draft dates
  const previewSchedule = useMemo(
    () =>
      resolveActiveWeek(
        {
          ...config,
          termStartDate,
          termEndDate,
          autoWeek: autoWeek ? 'true' : 'false',
          currentWeek: manualWeek,
        },
        todayIso
      ),
    [config, termStartDate, termEndDate, autoWeek, manualWeek, todayIso]
  );

  // Backup form state
  const [selectedWeekNum, setSelectedWeekNum] = useState<number>(previewSchedule.weekNumber || 1);
  const [backupNote, setBackupNote] = useState('');
  const [resetAfterBackup, setResetAfterBackup] = useState(false);
  const [savingBackup, setSavingBackup] = useState(false);

  // Restore & inspect modal state
  const [inspectBackup, setInspectBackup] = useState<WeekBackupRecord | null>(null);
  const [inspectSearch, setInspectSearch] = useState('');
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  React.useEffect(() => {
    if (previewSchedule.weekNumber) {
      setSelectedWeekNum(previewSchedule.weekNumber);
    }
  }, [previewSchedule.weekNumber]);

  const backedUpWeekNumbers = useMemo(() => {
    const map = new Map<number, WeekBackupRecord>();
    backups.forEach((b) => {
      if (!map.has(b.weekNumber)) map.set(b.weekNumber, b);
    });
    return map;
  }, [backups]);

  const selectedWeekObj = useMemo(() => {
    return (
      previewSchedule.weeks.find((w) => w.weekNumber === selectedWeekNum) || {
        weekNumber: selectedWeekNum,
        label: `Tuần ${selectedWeekNum}`,
        startDate: previewSchedule.startDate || todayIso,
        endDate: previewSchedule.endDate || todayIso,
        rangeDisplay: previewSchedule.rangeDisplay || '',
        status: 'current' as const,
      }
    );
  }, [previewSchedule, selectedWeekNum, todayIso]);

  const scheduleDirty =
    termStartDate !== (config.termStartDate || '') ||
    termEndDate !== (config.termEndDate || '') ||
    String(autoWeek) !== String(String(config.autoWeek || 'true').toLowerCase() !== 'false') ||
    (!autoWeek && manualWeek !== config.currentWeek);

  function applyDurationPreset(weeksCount: number) {
    const baseStart = termStartDate || todayIso;
    setTermStartDate(baseStart);
    setTermEndDate(addDaysIso(baseStart, weeksCount * 7 - 1));
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    if (!termStartDate || !termEndDate) {
      onNotify('Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.', 'err');
      return;
    }
    if (termEndDate < termStartDate) {
      onNotify('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.', 'err');
      return;
    }
    setSavingSchedule(true);
    try {
      const nextCurrentWeek = autoWeek ? previewSchedule.label : manualWeek;
      const saved = await updateConfigApi(token, {
        termStartDate,
        termEndDate,
        autoWeek: autoWeek ? 'true' : 'false',
        currentWeek: nextCurrentWeek,
      });
      onConfigUpdated(saved);
      onNotify(
        `Đã lưu lịch học (${previewSchedule.totalWeeks} tuần, hiện tại: ${nextCurrentWeek}) lên Google Sheets!`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lưu lịch học thất bại.', 'err');
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleCreateBackup(e: React.FormEvent) {
    e.preventDefault();
    if (resetAfterBackup) {
      const confirmed = window.confirm(
        `Xác nhận chốt & sao lưu ${selectedWeekObj.label} vào tab LuuTruTuan, sau đó RESET toàn bộ điểm cộng/trừ & chuyên cần hiện tại về 0 để bắt đầu tuần mới?`
      );
      if (!confirmed) return;
    }

    setSavingBackup(true);
    try {
      const saved = await saveWeekBackupApi(token, {
        weekNumber: selectedWeekObj.weekNumber,
        weekLabel: selectedWeekObj.label,
        startDate: selectedWeekObj.startDate,
        endDate: selectedWeekObj.endDate,
        note: backupNote.trim(),
        resetScores: resetAfterBackup,
      });
      setBackupNote('');
      setResetAfterBackup(false);
      onBackupSaved(saved, Boolean(saved.resetApplied));
      onNotify(
        saved.resetApplied
          ? `Đã sao lưu ${saved.weekLabel} lên tab LuuTruTuan và reset điểm cho tuần mới!`
          : `Đã lưu bản sao lưu ${saved.weekLabel} (${saved.backupId}) lên Google Sheets!`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sao lưu tuần thất bại.', 'err');
    } finally {
      setSavingBackup(false);
    }
  }

  async function handleRestore(backup: WeekBackupRecord) {
    const ok = window.confirm(
      `Khôi phục điểm rèn luyện của ${backup.totalStudents} học sinh về đúng trạng thái của ${backup.weekLabel} (lưu lúc ${backup.savedAt})?\n\nHệ thống sẽ TỰ ĐỘNG tạo 1 bản backup an toàn cho dữ liệu hiện tại trước khi khôi phục.`
    );
    if (!ok) return;
    setRestoringId(backup.backupId);
    try {
      const res = await restoreWeekBackupApi(token, backup.backupId);
      onBackupRestored(res.students, res.safetyBackup);
      onNotify(
        `Đã khôi phục thành công dữ liệu ${res.restoredCount} học sinh từ ${backup.weekLabel} (đã tạo bản sao lưu an toàn trước khi khôi phục)!`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Khôi phục thất bại.', 'err');
    } finally {
      setRestoringId(null);
    }
  }

  async function handleDelete(backup: WeekBackupRecord) {
    if (!window.confirm(`Xóa bản sao lưu "${backup.weekLabel}" (${backup.backupId}) khỏi tab LuuTruTuan?`)) {
      return;
    }
    setDeletingId(backup.backupId);
    try {
      await deleteWeekBackupApi(token, backup.backupId);
      onBackupDeleted(backup.backupId);
      onNotify(`Đã xóa bản sao lưu ${backup.backupId}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể xóa bản sao lưu.', 'err');
    } finally {
      setDeletingId(null);
    }
  }

  const filteredInspectStudents = useMemo(() => {
    if (!inspectBackup) return [];
    const q = inspectSearch.trim().toLowerCase();
    return [...inspectBackup.students]
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.id.toLowerCase().includes(q) ||
          `tổ ${s.to}`.includes(q)
      )
      .sort((a, b) => b.score - a.score);
  }, [inspectBackup, inspectSearch]);

  return (
    <div className="animate-fade-up space-y-4 sm:space-y-6">
      {/* ==================================================================== */}
      {/* 1. HERO SUMMARY BANNER (AUTO-CALCULATED SCHEDULE PROGRESS)           */}
      {/* ==================================================================== */}
      <section className="glass-hero rounded-3xl p-4 text-white sm:p-7">
        <div className="pointer-events-none absolute -right-14 -top-16 h-56 w-56 rounded-full bg-indigo-400/25 blur-3xl animate-aurora" />
        <div className="pointer-events-none absolute -bottom-16 left-1/4 h-48 w-48 rounded-full bg-cyan-400/20 blur-3xl animate-aurora-delayed" />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:gap-5 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold text-indigo-100 ring-1 ring-white/20 sm:px-3 sm:text-[11px]">
              <CalendarRange className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              LỊCH TUẦN TỰ ĐỘNG & SAO LƯU (LuuTruTuan)
            </span>
            <h2 className="text-xl font-extrabold tracking-tight sm:text-3xl">
              {previewSchedule.label}{' '}
              <span className="text-indigo-200">
                / {previewSchedule.totalWeeks || '—'} tuần — Lớp {config.className}
              </span>
            </h2>
            <p className="text-xs leading-relaxed text-indigo-100/90 sm:text-sm">
              {previewSchedule.rangeDisplay ? (
                <>
                  Tuần hiện tại: <strong className="text-white">{previewSchedule.rangeDisplay}</strong> •
                  Lịch học từ <strong>{formatVnDateShort(termStartDate, true)}</strong> đến{' '}
                  <strong>{formatVnDateShort(termEndDate, true)}</strong>
                </>
              ) : (
                'Thiết lập ngày bắt đầu & ngày kết thúc học bên dưới để hệ thống tự động chia tuần.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <div className="glass-dark-tile rounded-2xl px-4 py-2.5 text-center sm:py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                Tổng số tuần
              </div>
              <div className="tabular-nums mt-0.5 text-2xl font-extrabold text-white">
                {previewSchedule.totalWeeks}
              </div>
            </div>
            <div className="glass-dark-tile rounded-2xl px-4 py-2.5 text-center sm:py-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-200">
                Đã sao lưu
              </div>
              <div className="tabular-nums mt-0.5 text-2xl font-extrabold text-emerald-300">
                {backups.length}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                exportFullSystemBackupJson(data);
                onNotify(`Đã tải về file Backup JSON toàn bộ lớp ${config.className}!`);
              }}
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white ring-1 ring-white/25 backdrop-blur-md transition hover:bg-white/25 sm:col-span-1 sm:py-3"
            >
              <FileJson className="h-4 w-4 text-amber-300" />
              Tải Backup Toàn Bộ (.JSON)
            </button>
          </div>
        </div>

        {/* Semester / Year progress bar */}
        {previewSchedule.totalWeeks > 0 && (
          <div className="relative z-10 mt-5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-indigo-100">
              <span>Tiến độ lịch học</span>
              <span className="tabular-nums">{previewSchedule.progressPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-indigo-400 transition-all duration-500"
                style={{ width: `${previewSchedule.progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* ==================================================================== */}
      {/* 2. TWO-COLUMN WORKSPACE: SCHEDULE SETUP + SNAPSHOT & BACKUP ACTION   */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left (6 cols): Setup ngày học từ ngày -> đến ngày */}
        <form
          onSubmit={handleSaveSchedule}
          className="glass-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 xl:col-span-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                    Thiết lập Ngày học & Tự động tính Tuần
                  </h3>
                  <p className="text-xs text-slate-500">
                    Chọn ngày bắt đầu và ngày kết thúc — số tuần sẽ tự động tính toán chính xác
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Từ ngày (Bắt đầu học) *
                </label>
                <input
                  type="date"
                  required
                  value={termStartDate}
                  onChange={(e) => setTermStartDate(e.target.value)}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Đến ngày (Kết thúc học) *
                </label>
                <input
                  type="date"
                  required
                  value={termEndDate}
                  onChange={(e) => setTermEndDate(e.target.value)}
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-800 outline-none"
                />
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-bold text-slate-500">Gợi ý nhanh từ ngày bắt đầu:</span>
              {[
                { label: 'HK1 (18 tuần)', weeks: 18 },
                { label: 'HK2 (17 tuần)', weeks: 17 },
                { label: 'Cả năm (35 tuần)', weeks: 35 },
                { label: 'Cả năm + dự phòng (38 tuần)', weeks: 38 },
              ].map((p) => (
                <button
                  key={p.weeks}
                  type="button"
                  onClick={() => applyDurationPreset(p.weeks)}
                  className="glass-soft rounded-lg px-2.5 py-1 font-bold text-indigo-700 transition hover:bg-indigo-50"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Auto-week toggle */}
            <div className="glass-soft rounded-2xl p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={autoWeek}
                  onChange={(e) => setAutoWeek(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-900">
                    Tự động tính Tuần hiện tại theo ngày thực tế
                  </span>
                  <p className="mt-0.5 text-slate-500">
                    Hệ thống sẽ tự chuyển sang Tuần mới vào đầu mỗi tuần và gắn đúng nhãn tuần vào Nhật ký rèn luyện.
                  </p>
                </div>
              </label>

              {!autoWeek && previewSchedule.weeks.length > 0 && (
                <div className="mt-3 border-t border-slate-200/60 pt-3">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Chọn thủ công tuần hiện tại
                  </label>
                  <select
                    value={manualWeek}
                    onChange={(e) => setManualWeek(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs font-bold outline-none"
                  >
                    {previewSchedule.weeks.map((w) => (
                      <option key={w.weekNumber} value={w.label}>
                        {w.label} ({w.rangeDisplay})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Live computed preview pill */}
            {previewSchedule.totalWeeks > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-50/75 px-4 py-3 text-xs text-indigo-900 ring-1 ring-indigo-200/70">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  <span>
                    Tính toán tự động: <strong>{previewSchedule.totalWeeks} tuần học</strong> • Đang ở{' '}
                    <strong>{previewSchedule.label}</strong> ({previewSchedule.rangeDisplay})
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-end gap-2">
            <button
              type="submit"
              disabled={savingSchedule || previewSchedule.totalWeeks === 0}
              className="btn-glass-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold disabled:opacity-50 sm:w-auto"
            >
              {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {scheduleDirty ? 'Lưu lịch tuần lên Google Sheets' : 'Cập nhật lịch tuần'}
            </button>
          </div>
        </form>

        {/* Right (6 cols): Chốt & Backup dữ liệu tuần lên Google Sheets */}
        <form
          onSubmit={handleCreateBackup}
          className="glass-card flex flex-col justify-between rounded-3xl p-5 sm:p-6 xl:col-span-6"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600">
                <Archive className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                  Chốt Tuần & Sao lưu Dữ liệu (Backup)
                </h3>
                <p className="text-xs text-slate-500">
                  Lưu trọn bộ điểm 48 học sinh & xếp hạng tổ của tuần vào tab{' '}
                  <code className="font-bold text-indigo-600">LuuTruTuan</code> trên Google Sheets
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Chọn Tuần muốn chốt & lưu
                </label>
                <select
                  value={selectedWeekNum}
                  onChange={(e) => setSelectedWeekNum(Number(e.target.value))}
                  className="glass-input w-full rounded-xl px-3 py-2.5 text-xs font-bold outline-none"
                >
                  {(previewSchedule.weeks.length > 0
                    ? previewSchedule.weeks
                    : [{ weekNumber: 1, label: 'Tuần 1', rangeDisplay: '' }]
                  ).map((w) => (
                    <option key={w.weekNumber} value={w.weekNumber}>
                      {w.label}
                      {w.rangeDisplay ? ` (${w.rangeDisplay})` : ''}
                      {backedUpWeekNumbers.has(w.weekNumber) ? ' ✓ Đã backup' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Ghi chú bản sao lưu (tùy chọn)
                </label>
                <input
                  type="text"
                  value={backupNote}
                  onChange={(e) => setBackupNote(e.target.value)}
                  placeholder="VD: Chốt điểm thi đua cuối tuần..."
                  className="glass-input w-full rounded-xl px-3.5 py-2.5 text-xs outline-none"
                />
              </div>
            </div>

            {/* Option to reset weekly scores */}
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3.5 transition ${
                resetAfterBackup
                  ? 'border-amber-300 bg-amber-50/80 text-amber-900'
                  : 'border-white/80 bg-white/55 text-slate-700'
              }`}
            >
              <input
                type="checkbox"
                checked={resetAfterBackup}
                onChange={(e) => setResetAfterBackup(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-600"
              />
              <div className="text-xs">
                <span className="font-bold">
                  Reset điểm cộng/trừ & chuyên cần về 0 sau khi sao lưu (Chuyển tuần mới sạch)
                </span>
                <p className="mt-0.5 opacity-80">
                  Nếu tích chọn: hệ thống lưu an toàn toàn bộ số liệu {selectedWeekObj.label} vào{' '}
                  <strong>LuuTruTuan</strong> trước, sau đó tự đặt lại cột cộng/trừ/CP/KP/Trễ về 0 để bắt đầu tuần mới. Bỏ tích nếu muốn cộng dồn cả học kỳ.
                </p>
              </div>
            </label>

            <div className="flex items-center gap-2 rounded-2xl bg-emerald-50/75 px-4 py-3 text-xs text-emerald-800 ring-1 ring-emerald-200/70">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                An toàn tuyệt đối: Bạn có thể xem lại điểm từng học sinh, xuất Excel hoặc{' '}
                <strong>Khôi phục (Restore)</strong> từ bất kỳ bản backup nào bất cứ lúc nào.
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => {
                exportFullSystemBackupJson(data);
                onNotify(`Đã tải bản sao lưu toàn bộ lớp ${config.className} (.JSON)!`);
              }}
              className="glass-soft inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-white sm:w-auto"
            >
              <HardDriveDownload className="h-4 w-4 text-indigo-600" />
              Lưu về máy (.JSON)
            </button>

            <button
              type="submit"
              disabled={savingBackup}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:brightness-105 disabled:opacity-50 sm:w-auto"
            >
              {savingBackup ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              Chốt & Sao lưu {selectedWeekObj.label} lên Sheet
            </button>
          </div>
        </form>
      </div>

      {/* ==================================================================== */}
      {/* 3. VISUAL TIMELINE GRID OF ALL CALCULATED WEEKS                      */}
      {/* ==================================================================== */}
      {previewSchedule.weeks.length > 0 && (
        <section className="glass-card rounded-3xl p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Lịch trình {previewSchedule.totalWeeks} Tuần học (Tự tính theo ngày đã setup)
              </h3>
              <p className="text-xs text-slate-500">
                Bấm vào bất kỳ tuần nào để chọn sao lưu nhanh hoặc xem bản sao lưu đã lưu của tuần đó
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-white">
                Tuần hiện tại
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-3 w-3" /> Đã backup
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
            {previewSchedule.weeks.map((w) => {
              const savedRec = backedUpWeekNumbers.get(w.weekNumber);
              const isCurrent = w.weekNumber === previewSchedule.weekNumber;
              const isSelected = w.weekNumber === selectedWeekNum;
              return (
                <button
                  key={w.weekNumber}
                  type="button"
                  onClick={() => {
                    setSelectedWeekNum(w.weekNumber);
                    if (savedRec) setInspectBackup(savedRec);
                  }}
                  className={`group relative rounded-2xl border p-2.5 text-left transition ${
                    isCurrent
                      ? 'border-indigo-500 bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30'
                      : savedRec
                        ? 'border-emerald-300/80 bg-emerald-50/75 text-emerald-950 hover:bg-emerald-50'
                        : isSelected
                          ? 'border-indigo-400 bg-indigo-50/70 text-indigo-950'
                          : w.status === 'past'
                            ? 'border-white/80 bg-white/55 text-slate-600 hover:bg-white'
                            : 'border-white/70 bg-white/40 text-slate-500 hover:bg-white/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-extrabold">{w.label}</span>
                    {savedRec ? (
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isCurrent ? 'text-emerald-300' : 'text-emerald-600'
                        }`}
                      />
                    ) : isCurrent ? (
                      <span className="h-2 w-2 rounded-full bg-amber-300" />
                    ) : null}
                  </div>
                  <div
                    className={`mt-1 text-[10px] font-medium ${
                      isCurrent ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {formatVnDateShort(w.startDate)} – {formatVnDateShort(w.endDate)}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* 4. ARCHIVE & RESTORE HISTORY (LuuTruTuan)                            */}
      {/* ==================================================================== */}
      <section className="glass-card overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                Kho Bản Sao Lưu Tuần trên Google Sheets ({backups.length})
              </h3>
              <p className="text-xs text-slate-500">
                Mỗi bản sao lưu lưu đủ điểm & chuyên cần từng học sinh, có thể xem lại, xuất Excel hoặc khôi phục
              </p>
            </div>
          </div>
        </div>

        {backups.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600">
              <Archive className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-bold text-slate-800">Chưa có bản sao lưu tuần nào</p>
            <p className="mt-1 text-xs text-slate-500">
              Bấm nút <strong>Chốt & Sao lưu {selectedWeekObj.label} lên Sheet</strong> ở trên để lưu lại dữ liệu tuần đầu tiên vào tab <code>LuuTruTuan</code>.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200/60">
            {backups.map((b) => (
              <div
                key={b.backupId}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition hover:bg-white/55 lg:flex-row lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-0.5 text-xs font-extrabold text-white shadow-2xs">
                      {b.weekLabel}
                    </span>
                    {b.startDate && b.endDate && (
                      <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200/70">
                        {formatVnDateShort(b.startDate)} – {formatVnDateShort(b.endDate, true)}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">
                      Lưu lúc {b.savedAt} bởi {b.savedBy}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span>
                      Sĩ số: <strong className="text-slate-900">{b.totalStudents}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      ĐTB lớp: <strong className="text-indigo-700">{b.avgScore} đ</strong>
                    </span>
                    <span>•</span>
                    <span className="font-bold text-emerald-600">+{b.totalCong} Cộng</span>
                    <span className="font-bold text-rose-600">-{b.totalTru} Trừ</span>
                    {b.topTeam && (
                      <>
                        <span>•</span>
                        <span className="font-semibold text-amber-700">🏆 {b.topTeam}</span>
                      </>
                    )}
                  </div>

                  {b.note && (
                    <p className="text-xs italic text-slate-500">Ghi chú: “{b.note}”</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setInspectSearch('');
                      setInspectBackup(b);
                    }}
                    className="glass-soft inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                  >
                    <Eye className="h-3.5 w-3.5" /> Xem chi tiết
                  </button>
                  <button
                    type="button"
                    onClick={() => exportWeekBackupToCsv(b, config.className)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Xuất Excel
                  </button>
                  <button
                    type="button"
                    disabled={restoringId === b.backupId}
                    onClick={() => handleRestore(b)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 disabled:opacity-50"
                  >
                    {restoringId === b.backupId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                    Khôi phục
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === b.backupId}
                    onClick={() => handleDelete(b)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-rose-50/70 px-3 py-1.5 text-xs font-bold text-rose-600 ring-1 ring-rose-200/70 hover:bg-rose-100 disabled:opacity-50 sm:bg-transparent sm:p-1.5 sm:text-slate-400 sm:ring-0 sm:hover:bg-rose-50 sm:hover:text-rose-600"
                    title="Xóa bản sao lưu"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="sm:hidden">Xóa</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================================================================== */}
      {/* 5. GLASS MODAL: INSPECT ARCHIVED WEEK SNAPSHOT (MOBILE BOTTOM SHEET) */}
      {/* ==================================================================== */}
      {inspectBackup && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
          <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
            <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300/80 sm:hidden" />
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:px-6 sm:py-4">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
                  Chi tiết Sao lưu {inspectBackup.weekLabel} — Lớp {config.className}
                </h3>
                <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                  {inspectBackup.startDate && inspectBackup.endDate
                    ? `${formatVnDateShort(inspectBackup.startDate)} – ${formatVnDateShort(inspectBackup.endDate, true)} • `
                    : ''}
                  ĐTB: <strong>{inspectBackup.avgScore} đ</strong>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => exportWeekBackupToCsv(inspectBackup, config.className)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Xuất Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectBackup(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-4 sm:space-y-4 sm:p-6">
              {/* Team ranking chips in snapshot */}
              {inspectBackup.teams.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
                  {inspectBackup.teams.map((t, idx) => (
                    <div key={t.to} className="glass-soft rounded-2xl p-2.5 text-center sm:p-3">
                      <div className="text-[11px] font-bold text-slate-500">
                        #{idx + 1} • {t.name}
                      </div>
                      <div className="tabular-nums mt-0.5 text-lg font-extrabold text-indigo-700 sm:mt-1 sm:text-xl">
                        {t.avgScore} đ
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold text-slate-500">
                        +{t.cong} Cộng • -{t.tru} Trừ
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={inspectSearch}
                  onChange={(e) => setInspectSearch(e.target.value)}
                  placeholder="Tìm học sinh hoặc tổ trong bản sao lưu..."
                  className="glass-input min-h-[40px] w-full rounded-xl py-2 pl-9 pr-3 text-xs outline-none"
                />
              </div>

              {/* Mobile Card List inside Backup Modal (< md) */}
              <div className="space-y-2 md:hidden">
                {filteredInspectStudents.map((s, idx) => (
                  <div
                    key={s.id}
                    className="rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">
                          {idx + 1}. {s.name}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Tổ {s.to} • {s.tag}
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 font-extrabold text-indigo-700">
                        {s.score} đ
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                      <span className="text-emerald-600">+{s.cong} Cộng</span>
                      <span className="text-rose-600">-{s.tru} Trừ</span>
                      <span className="text-slate-500">
                        CP/KP/Trễ: {s.cp}/{s.kp}/{s.tre}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (md+) */}
              <div className="hidden overflow-hidden rounded-2xl border border-slate-200/70 bg-white/80 md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200/70 bg-slate-900/[0.03] text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">#</th>
                        <th className="px-3 py-2.5">Học sinh</th>
                        <th className="px-2 py-2.5 text-center">Tổ</th>
                        <th className="px-2 py-2.5 text-center text-emerald-700">+Cộng</th>
                        <th className="px-2 py-2.5 text-center text-rose-700">-Trừ</th>
                        <th className="px-2 py-2.5 text-center text-amber-700">CP/KP/Trễ</th>
                        <th className="px-3 py-2.5 text-center">Điểm RL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredInspectStudents.map((s, idx) => (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 text-slate-400">{idx + 1}</td>
                          <td className="px-3 py-2">
                            <div className="font-bold text-slate-900">{s.name}</div>
                            <div className="text-[10px] text-slate-400">
                              {s.id} • {s.tag}
                            </div>
                          </td>
                          <td className="px-2 py-2 text-center font-semibold">Tổ {s.to}</td>
                          <td className="px-2 py-2 text-center font-bold text-emerald-600">{s.cong}</td>
                          <td className="px-2 py-2 text-center font-bold text-rose-600">{s.tru}</td>
                          <td className="px-2 py-2 text-center text-slate-600">
                            {s.cp} / {s.kp} / {s.tre}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-center font-extrabold text-indigo-700">
                            {s.score}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
