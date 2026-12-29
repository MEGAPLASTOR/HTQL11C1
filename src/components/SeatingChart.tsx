import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  GripVertical,
  LayoutGrid,
  Printer,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AttendanceRecord, SeatingChartConfig, Student } from '../types';
import { isClassOfficer } from '../utils/scoring';

interface SeatingChartProps {
  students: Student[];
  attendanceToday: AttendanceRecord[];
  initialChart?: SeatingChartConfig;
  canEdit: boolean;
  canSyncTeams?: boolean;
  classNameLabel: string;
  onSaveChart: (chart: SeatingChartConfig) => void;
  onSyncTeamsByColumn?: (updates: Array<{ id: string; to: number; tag: string }>) => void;
}

const TEAM_BORDER: Record<number, string> = {
  1: 'border-l-blue-500',
  2: 'border-l-emerald-500',
  3: 'border-l-amber-500',
  4: 'border-l-purple-500',
  5: 'border-l-rose-500',
  6: 'border-l-cyan-500',
};

const TEAM_HEADER_BADGE: Record<number, string> = {
  1: 'bg-blue-500/12 text-blue-800 ring-blue-500/20',
  2: 'bg-emerald-500/12 text-emerald-800 ring-emerald-500/20',
  3: 'bg-amber-500/15 text-amber-900 ring-amber-500/25',
  4: 'bg-purple-500/12 text-purple-800 ring-purple-500/20',
  5: 'bg-rose-500/12 text-rose-800 ring-rose-500/20',
  6: 'bg-cyan-500/12 text-cyan-800 ring-cyan-500/20',
};

export const SeatingChart: React.FC<SeatingChartProps> = ({
  students,
  attendanceToday,
  initialChart,
  canEdit,
  canSyncTeams,
  classNameLabel,
  onSaveChart,
  onSyncTeamsByColumn,
}) => {
  const [cols, setCols] = useState(initialChart?.cols || 4);
  const [rows, setRows] = useState(initialChart?.rows || 6);
  const [seatsPerDesk, setSeatsPerDesk] = useState(initialChart?.seatsPerDesk || 2);
  const [seats, setSeats] = useState<Record<string, string>>(initialChart?.seats || {});
  const [syncTeamPerCol, setSyncTeamPerCol] = useState(true);
  const [teacherView, setTeacherView] = useState(false); // false: nhìn từ cuối lớp lên bảng; true: nhìn từ bục giảng xuống
  const [search, setSearch] = useState('');
  const [dragging, setDragging] = useState<{ studentId: string; fromKey?: string } | null>(null);
  const [picked, setPicked] = useState<{ studentId: string; fromKey?: string } | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [mobileColFilter, setMobileColFilter] = useState<number | 'ALL'>(0);
  const [mobileUnseatedOpen, setMobileUnseatedOpen] = useState(false);

  React.useEffect(() => {
    if (initialChart) {
      setCols(initialChart.cols || 4);
      setRows(initialChart.rows || 6);
      setSeatsPerDesk(initialChart.seatsPerDesk || 2);
      setSeats(initialChart.seats || {});
      setDirty(false);
    }
  }, [initialChart]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const absentIds = useMemo(() => {
    const set = new Set<string>();
    attendanceToday.forEach((r) => {
      if (r.status === 'CP' || r.status === 'KP') set.add(r.studentId);
    });
    return set;
  }, [attendanceToday]);

  const seatedStudentIds = useMemo(() => new Set(Object.values(seats)), [seats]);

  const unseatedStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (seatedStudentIds.has(s.id)) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
    });
  }, [students, seatedStudentIds, search]);

  function placeStudent(targetKey: string, studentId: string, fromKey?: string) {
    if (!canEdit) return;
    setSeats((prev) => {
      const next = { ...prev };
      // Tìm vị trí cũ của studentId (nếu đã ngồi đâu đó)
      const actualFromKey =
        fromKey || Object.keys(next).find((k) => next[k] === studentId);
      const occupantAtTarget = next[targetKey];

      if (actualFromKey === targetKey) return prev;

      next[targetKey] = studentId;
      if (actualFromKey) {
        if (occupantAtTarget) {
          // Tự động hoán đổi chỗ (Swap)
          next[actualFromKey] = occupantAtTarget;
        } else {
          delete next[actualFromKey];
        }
      }
      return next;
    });
    setDragging(null);
    setPicked(null);
    setHoverKey(null);
    setDirty(true);
  }

  function removeFromSeat(seatKey: string) {
    if (!canEdit) return;
    setSeats((prev) => {
      const next = { ...prev };
      delete next[seatKey];
      return next;
    });
    setDirty(true);
  }

  function autoArrangeByTeam() {
    if (!canEdit) return;
    const next: Record<string, string> = {};
    const byTeam = new Map<number, Student[]>();
    students.forEach((s) => {
      const list = byTeam.get(s.to || 1) || [];
      list.push(s);
      byTeam.set(s.to || 1, list);
    });

    // Ưu tiên Tổ trưởng & Ban cán sự lên Bàn 1 của dãy
    const rolePriority = (tag: string) => {
      const t = tag.toLowerCase();
      if (t.includes('tổ trưởng')) return 0;
      if (t.includes('lớp trưởng')) return 1;
      if (t.includes('lớp phó')) return 2;
      if (t.includes('tổ phó')) return 3;
      return 9;
    };

    for (let c = 0; c < cols; c++) {
      const teamList = [...(byTeam.get(c + 1) || [])].sort(
        (a, b) => rolePriority(a.tag) - rolePriority(b.tag)
      );
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let p = 0; p < seatsPerDesk; p++) {
          if (idx < teamList.length) {
            next[`${c}-${r}-${p}`] = teamList[idx].id;
            idx++;
          }
        }
      }
    }

    // Xếp các em còn dư (nếu số tổ > số dãy hoặc tổ đông hơn dãy) vào ghế trống
    const placed = new Set(Object.values(next));
    const remaining = students.filter((s) => !placed.has(s.id));
    let remIdx = 0;
    for (let c = 0; c < cols && remIdx < remaining.length; c++) {
      for (let r = 0; r < rows && remIdx < remaining.length; r++) {
        for (let p = 0; p < seatsPerDesk && remIdx < remaining.length; p++) {
          const k = `${c}-${r}-${p}`;
          if (!next[k]) {
            next[k] = remaining[remIdx++].id;
          }
        }
      }
    }

    setSeats(next);
    setDirty(true);
  }

  function autoArrangeOrder(shuffle = false) {
    if (!canEdit) return;
    const list = [...students];
    if (shuffle) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    const next: Record<string, string> = {};
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        for (let p = 0; p < seatsPerDesk; p++) {
          if (idx < list.length) {
            next[`${c}-${r}-${p}`] = list[idx++].id;
          }
        }
      }
    }
    setSeats(next);
    setDirty(true);
  }

  function clearSeats() {
    if (!canEdit) return;
    if (!window.confirm('Xóa toàn bộ vị trí đang xếp trên sơ đồ lớp?')) return;
    setSeats({});
    setDirty(true);
  }

  function handleSave() {
    onSaveChart({ cols, rows, seatsPerDesk, seats });
    // Nếu bật quy tắc 1 dãy = 1 tổ và GVCN cho phép đồng bộ, tự cập nhật Tổ theo Dãy cho các em vừa đổi dãy
    if (canSyncTeams && syncTeamPerCol && onSyncTeamsByColumn) {
      const updates: Array<{ id: string; to: number; tag: string }> = [];
      Object.entries(seats).forEach(([key, sid]) => {
        const colIdx = Number(key.split('-')[0]);
        const targetTo = colIdx + 1;
        const stu = studentMap.get(sid);
        if (stu && stu.to !== targetTo) {
          updates.push({ id: stu.id, to: targetTo, tag: stu.tag });
        }
      });
      if (updates.length > 0) {
        onSyncTeamsByColumn(updates);
      }
    }
    setDirty(false);
  }

  const totalCapacity = cols * rows * seatsPerDesk;
  const colIndices = Array.from({ length: cols }, (_, i) => i);
  const rowIndices = Array.from({ length: rows }, (_, i) => i);
  const displayCols = teacherView ? [...colIndices].reverse() : colIndices;
  const displayRows = teacherView ? [...rowIndices].reverse() : rowIndices;
  const activeMobileCol =
    mobileColFilter === 'ALL' ? 'ALL' : Math.min(mobileColFilter, Math.max(0, cols - 1));
  const pickedStudentObj = picked ? studentMap.get(picked.studentId) : null;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Setup Toolbar */}
      <div className="no-print glass-card space-y-3 rounded-3xl p-3.5 sm:p-4">
        <div className="grid grid-cols-3 gap-2 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5">
            <span className="flex items-center gap-1 font-bold text-slate-700">
              <LayoutGrid className="hidden h-4 w-4 text-indigo-600 sm:inline" />
              Dãy
            </span>
            <select
              disabled={!canEdit}
              value={cols}
              onChange={(e) => {
                setCols(Number(e.target.value));
                setDirty(true);
              }}
              className="glass-input min-h-[38px] rounded-xl px-2 py-1 font-bold outline-none sm:min-h-0"
            >
              {[2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} dãy
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5">
            <span className="font-bold text-slate-700">Bàn/dãy</span>
            <select
              disabled={!canEdit}
              value={rows}
              onChange={(e) => {
                setRows(Number(e.target.value));
                setDirty(true);
              }}
              className="glass-input min-h-[38px] rounded-xl px-2 py-1 font-bold outline-none sm:min-h-0"
            >
              {[4, 5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n} bàn
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-1.5">
            <span className="font-bold text-slate-700">Chỗ/bàn</span>
            <select
              disabled={!canEdit}
              value={seatsPerDesk}
              onChange={(e) => {
                setSeatsPerDesk(Number(e.target.value));
                setDirty(true);
              }}
              className="glass-input min-h-[38px] rounded-xl px-2 py-1 font-bold outline-none sm:min-h-0"
            >
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  {n} HS
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-bold text-indigo-700">
              Đã xếp: {seatedStudentIds.size}/{students.length} ({totalCapacity} chỗ)
            </span>
            {canSyncTeams && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200/80">
                <input
                  type="checkbox"
                  checked={syncTeamPerCol}
                  onChange={(e) => setSyncTeamPerCol(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                />
                Đổi dãy tự cập nhật Tổ
              </label>
            )}
          </div>

          <div className="no-scrollbar flex w-full flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap">
            <button
              onClick={() => setTeacherView((v) => !v)}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              {teacherView ? 'Góc nhìn GV' : 'Góc nhìn HS'}
            </button>
            {canEdit && (
              <>
                <button
                  onClick={autoArrangeByTeam}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Xếp theo Tổ
                </button>
                <button
                  onClick={() => autoArrangeOrder(true)}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Đảo chỗ
                </button>
                <button
                  onClick={clearSeats}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/75 px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  title="Xóa toàn bộ sơ đồ"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
            <button
              onClick={() => window.print()}
              className="hidden min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/75 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-white sm:inline-flex"
            >
              <Printer className="h-3.5 w-3.5" /> In sơ đồ
            </button>
            {canEdit && (
              <button
                onClick={handleSave}
                disabled={!dirty}
                className="btn-glass-primary inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-45"
              >
                <Save className="h-3.5 w-3.5" /> Lưu sơ đồ
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Picked-Seat Banner */}
      {canEdit && pickedStudentObj && (
        <div className="no-print fixed inset-x-3.5 bottom-20 z-30 flex items-center justify-between gap-2 rounded-2xl bg-indigo-600 px-3.5 py-2.5 text-xs text-white shadow-xl shadow-indigo-900/30 lg:hidden">
          <div className="min-w-0">
            <p className="truncate font-extrabold">Đang chọn: {pickedStudentObj.name}</p>
            <p className="text-[10px] text-indigo-100">
              Chạm vào ghế trống hoặc ghế bạn khác để đổi chỗ
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPicked(null)}
            className="shrink-0 rounded-xl bg-white/20 px-2.5 py-1.5 text-xs font-bold text-white"
          >
            Hủy ×
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:gap-5 xl:grid-cols-12">
        {/* Left: Unseated Students Drawer (collapsible on mobile when already full) */}
        {canEdit && (
          <div className="no-print glass-card rounded-3xl p-3.5 sm:p-4 xl:col-span-3">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileUnseatedOpen((v) => !v)}
                className="flex flex-1 items-center justify-between text-left xl:pointer-events-none"
              >
                <h3 className="text-sm font-bold text-slate-900">
                  Chưa xếp chỗ ({students.length - seatedStudentIds.size})
                </h3>
                <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 xl:hidden">
                  {mobileUnseatedOpen ? 'Thu gọn' : 'Mở danh sách'}
                </span>
              </button>
              {picked && (
                <button
                  onClick={() => setPicked(null)}
                  className="hidden text-[11px] font-bold text-rose-600 hover:underline xl:inline"
                >
                  Hủy chọn
                </button>
              )}
            </div>

            <div className={`${mobileUnseatedOpen ? 'mt-3 block' : 'hidden'} xl:mt-3 xl:block`}>
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên học sinh..."
                  className="glass-input min-h-[38px] w-full rounded-xl py-1.5 pl-8 pr-3 text-xs outline-none"
                />
              </div>

              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1 xl:max-h-[540px]">
                {unseatedStudents.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 p-4 text-center text-xs font-semibold text-emerald-700">
                    Tất cả học sinh đã có chỗ ngồi!
                  </p>
                ) : (
                  unseatedStudents.map((s) => (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', s.id);
                        setDragging({ studentId: s.id });
                      }}
                      onDragEnd={() => {
                        setDragging(null);
                        setHoverKey(null);
                      }}
                      onClick={() =>
                        setPicked((cur) =>
                          cur?.studentId === s.id ? null : { studentId: s.id }
                        )
                      }
                      className={`flex min-h-[40px] cursor-grab items-center justify-between rounded-xl border border-l-4 px-2.5 py-2 text-xs transition active:cursor-grabbing ${
                        TEAM_BORDER[s.to] || 'border-l-slate-400'
                      } ${
                        picked?.studentId === s.id
                          ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'
                          : 'border-slate-200 bg-slate-50/70 hover:bg-white'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate font-semibold text-slate-800">{s.name}</span>
                      </span>
                      <span className="ml-1 shrink-0 text-[10px] font-bold text-slate-400">
                        T{s.to}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Right: Classroom Map */}
        <div
          className={`glass-card rounded-3xl p-4 sm:p-6 ${
            canEdit ? 'xl:col-span-9' : 'xl:col-span-12'
          }`}
        >
          <div className="mb-3.5 text-center sm:mb-4">
            <h3 className="text-base font-bold text-slate-900">
              SƠ ĐỒ LỚP {classNameLabel}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              {canEdit
                ? 'Chạm chọn 1 bạn rồi chạm ghế khác để đổi chỗ nhanh (hoặc kéo thả trên máy tính)'
                : 'Sơ đồ chỗ ngồi chính thức của lớp'}
            </p>
          </div>

          {/* Mobile Single-Column / All-Columns Switcher (< lg) */}
          <div className="no-print no-scrollbar mb-3.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
            {displayCols.map((c) => {
              const colNum = c + 1;
              const active = activeMobileCol === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setMobileColFilter(c)}
                  className={`min-h-[34px] shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : `${TEAM_HEADER_BADGE[colNum] || 'bg-slate-100 text-slate-700'} ring-1`
                  }`}
                >
                  Dãy {colNum}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileColFilter('ALL')}
              className={`min-h-[34px] shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                activeMobileCol === 'ALL'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white/80 text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              Cả {cols} dãy
            </button>
          </div>

          {/* Bảng đen & Bục giảng (phía trên nếu góc nhìn HS) */}
          {!teacherView && (
            <div className="glass-hero mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-white sm:mb-5 sm:px-6 sm:py-3.5">
              <span className="glass-dark-tile rounded-lg px-2.5 py-1 text-[11px] font-bold text-amber-300 sm:px-3 sm:text-xs">
                Bàn GV
              </span>
              <span className="text-xs font-extrabold tracking-widest uppercase sm:text-sm">
                BẢNG ĐEN • BỤC GIẢNG
              </span>
              <span className="glass-dark-tile rounded-lg px-2.5 py-1 text-[11px] text-slate-200 sm:px-3 sm:text-xs">
                Cửa ra vào
              </span>
            </div>
          )}

          {/* Grid các dãy bàn */}
          <div className="overflow-x-auto pb-2">
            <div
              className={`grid gap-3 ${
                activeMobileCol === 'ALL'
                  ? cols >= 5
                    ? 'min-w-[820px]'
                    : 'min-w-[580px]'
                  : 'grid-cols-1 seating-grid-desktop'
              }`}
              style={
                activeMobileCol === 'ALL'
                  ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }
                  : ({ '--seating-cols': cols } as React.CSSProperties)
              }
            >
              {displayCols.map((c) => {
                const colNum = c + 1;
                const colCap = rows * seatsPerDesk;
                const colFilled = Object.keys(seats).filter((k) => k.startsWith(`${c}-`)).length;
                const hiddenOnMobile = activeMobileCol !== 'ALL' && activeMobileCol !== c;
                return (
                <div
                  key={c}
                  className={`space-y-2.5 ${hiddenOnMobile ? 'hidden print-show-col lg:block' : ''}`}
                >
                  <div
                    className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-xs font-extrabold ring-1 ${
                      TEAM_HEADER_BADGE[colNum] || 'bg-indigo-500/10 text-indigo-800 ring-indigo-500/15'
                    }`}
                  >
                    <span>Dãy {colNum}</span>
                    <span className="tabular-nums text-[10px] opacity-80">
                      {colFilled}/{colCap}
                    </span>
                  </div>
                  {displayRows.map((r) => (
                    <div
                      key={r}
                      className="glass-soft rounded-2xl p-2"
                    >
                      <div className="mb-1.5 flex items-center justify-between px-1 text-[10px] font-bold text-slate-400">
                        <span>Bàn {r + 1}</span>
                      </div>
                      <div
                        className="grid gap-1.5"
                        style={{ gridTemplateColumns: `repeat(${seatsPerDesk}, minmax(0, 1fr))` }}
                      >
                        {Array.from({ length: seatsPerDesk }, (_, p) => {
                          const seatKey = `${c}-${r}-${p}`;
                          const sid = seats[seatKey];
                          const stu = sid ? studentMap.get(sid) : undefined;
                          const isAbsent = stu ? absentIds.has(stu.id) : false;
                          const isOver = hoverKey === seatKey;
                          const isPickedHere = picked?.fromKey === seatKey;

                          return (
                            <div
                              key={seatKey}
                              draggable={Boolean(canEdit && stu)}
                              onDragStart={(e) => {
                                if (!stu || !canEdit) return;
                                e.dataTransfer.setData('text/plain', stu.id);
                                setDragging({ studentId: stu.id, fromKey: seatKey });
                              }}
                              onDragEnd={() => {
                                setDragging(null);
                                setHoverKey(null);
                              }}
                              onDragOver={(e) => {
                                if (!canEdit) return;
                                e.preventDefault();
                                setHoverKey(seatKey);
                              }}
                              onDragLeave={() => setHoverKey((k) => (k === seatKey ? null : k))}
                              onDrop={(e) => {
                                if (!canEdit) return;
                                e.preventDefault();
                                const droppedId =
                                  dragging?.studentId || e.dataTransfer.getData('text/plain');
                                if (droppedId) {
                                  placeStudent(seatKey, droppedId, dragging?.fromKey);
                                }
                              }}
                              onClick={() => {
                                if (!canEdit) return;
                                if (picked) {
                                  placeStudent(seatKey, picked.studentId, picked.fromKey);
                                } else if (stu) {
                                  setPicked({ studentId: stu.id, fromKey: seatKey });
                                }
                              }}
                              className={`group relative min-h-[54px] rounded-xl border p-1.5 text-center transition ${
                                isOver
                                  ? 'scale-[1.03] border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'
                                  : stu
                                    ? `border-l-4 ${TEAM_BORDER[stu.to] || 'border-l-slate-400'} ${
                                        isPickedHere
                                          ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'
                                          : isAbsent
                                            ? 'border-rose-200 bg-rose-50/70'
                                            : 'border-slate-200 bg-white shadow-2xs hover:border-indigo-300'
                                      }`
                                    : 'border-dashed border-slate-300 bg-white/50 hover:border-indigo-300'
                              } ${canEdit ? 'cursor-pointer' : ''}`}
                            >
                              {stu ? (
                                <>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeFromSeat(seatKey);
                                      }}
                                        className="no-print absolute right-1 top-1 rounded bg-white/90 p-0.5 text-slate-400 opacity-75 shadow-2xs transition sm:opacity-0 sm:group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600"
                                      title="Nhấc khỏi ghế"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  )}
                                  <div className="text-[11px] font-bold leading-tight text-slate-800">
                                    {stu.name}
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                                    {isClassOfficer(stu.tag) && (
                                      <span className="rounded bg-purple-100 px-1 py-0.2 text-[9px] font-bold text-purple-700">
                                        {stu.tag}
                                      </span>
                                    )}
                                    {isAbsent && (
                                      <span className="rounded bg-rose-600 px-1 py-0.2 text-[9px] font-bold text-white">
                                        Vắng
                                      </span>
                                    )}
                                  </div>
                                </>
                              ) : (
                                <span className="flex h-full items-center justify-center text-[10px] text-slate-300">
                                  Trống
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                );
              })}
            </div>
          </div>

          {/* Bảng đen ở cuối nếu xoay Góc nhìn GV */}
          {teacherView && (
            <div className="glass-hero mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-white sm:mt-5 sm:px-6 sm:py-3.5">
              <span className="glass-dark-tile rounded-lg px-2.5 py-1 text-[11px] text-slate-200 sm:px-3 sm:text-xs">
                Cửa ra vào
              </span>
              <span className="text-xs font-extrabold tracking-widest uppercase sm:text-sm">
                BẢNG ĐEN • BỤC GIẢNG
              </span>
              <span className="glass-dark-tile rounded-lg px-2.5 py-1 text-[11px] font-bold text-amber-300 sm:px-3 sm:text-xs">
                Bàn GV
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
