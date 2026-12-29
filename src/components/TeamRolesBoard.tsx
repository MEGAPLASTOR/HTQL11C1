import React, { useMemo, useState } from 'react';
import {
  Crown,
  Eye,
  EyeOff,
  GripVertical,
  Info,
  KeyRound,
  Loader2,
  RotateCcw,
  Save,
  Search,
  Shield,
  Shuffle,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { Student } from '../types';
import { isClassOfficer } from '../utils/scoring';

interface TeamRolesBoardProps {
  students: Student[];
  onSaveBulkOrg: (updates: Array<{ id: string; to: number; tag: string }>) => void;
  onSaveBulkOfficerPins?: (updates: Array<{ id: string; officerPin: string }>) => Promise<void>;
}

function makeOfficerPrefix(tag: string, to: number): string {
  const t = tag.toLowerCase();
  if (t.includes('lớp trưởng')) return 'LT';
  if (t.includes('lớp phó')) return 'LP';
  if (t.includes('bí thư')) return 'BT';
  if (t.includes('thủ quỹ')) return 'TQ';
  if (t.includes('tổ trưởng') || t.includes('tổ phó')) return `T${to}`;
  return 'BC';
}

const CLASS_ROLES: Array<{
  role: string;
  label: string;
  scopeText: string;
  bgClass: string;
  borderClass: string;
  badgeClass: string;
}> = [
  {
    role: 'Lớp trưởng',
    label: 'Lớp trưởng',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-amber-50/70',
    borderClass: 'border-amber-200',
    badgeClass: 'bg-amber-500 text-white',
  },
  {
    role: 'Lớp phó học tập',
    label: 'Lớp phó Học tập',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-indigo-50/70',
    borderClass: 'border-indigo-200',
    badgeClass: 'bg-indigo-600 text-white',
  },
  {
    role: 'Lớp phó lao động',
    label: 'Lớp phó Lao động',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-emerald-50/70',
    borderClass: 'border-emerald-200',
    badgeClass: 'bg-emerald-600 text-white',
  },
  {
    role: 'Lớp phó văn thể mỹ',
    label: 'Lớp phó Văn thể mỹ',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-pink-50/70',
    borderClass: 'border-pink-200',
    badgeClass: 'bg-pink-600 text-white',
  },
  {
    role: 'Bí thư Chi đoàn',
    label: 'Bí thư Chi đoàn',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-sky-50/70',
    borderClass: 'border-sky-200',
    badgeClass: 'bg-sky-600 text-white',
  },
  {
    role: 'Thủ quỹ',
    label: 'Thủ quỹ',
    scopeText: 'Quản lý cả lớp',
    bgClass: 'bg-purple-50/70',
    borderClass: 'border-purple-200',
    badgeClass: 'bg-purple-600 text-white',
  },
];

export const TeamRolesBoard: React.FC<TeamRolesBoardProps> = ({
  students,
  onSaveBulkOrg,
  onSaveBulkOfficerPins,
}) => {
  const [pinDrafts, setPinDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    students.forEach((s) => {
      map[s.id] = s.officerPin || '';
    });
    return map;
  });
  const [showPins, setShowPins] = useState(true);
  const [savingPins, setSavingPins] = useState(false);

  React.useEffect(() => {
    setPinDrafts((prev) => {
      const next: Record<string, string> = {};
      students.forEach((s) => {
        next[s.id] = prev[s.id] !== undefined ? prev[s.id] : s.officerPin || '';
      });
      return next;
    });
  }, [students]);

  const activeOfficers = useMemo(
    () => students.filter((s) => isClassOfficer(s.tag)),
    [students]
  );

  const dirtyOfficerPins = useMemo(() => {
    const out: Array<{ id: string; officerPin: string }> = [];
    activeOfficers.forEach((s) => {
      const next = (pinDrafts[s.id] ?? '').trim();
      if (next !== (s.officerPin || '').trim()) {
        out.push({ id: s.id, officerPin: next });
      }
    });
    return out;
  }, [activeOfficers, pinDrafts]);

  function generateAllOfficerPins(onlyMissing: boolean) {
    const used = new Set<string>(Object.values(pinDrafts).filter(Boolean));
    setPinDrafts((prev) => {
      const next = { ...prev };
      activeOfficers.forEach((s) => {
        if (onlyMissing && (next[s.id] || '').trim()) return;
        const prefix = makeOfficerPrefix(s.tag, s.to);
        let pass = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
        while (used.has(pass)) {
          pass = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
        }
        used.add(pass);
        next[s.id] = pass;
      });
      return next;
    });
  }

  async function handleSavePins() {
    if (!onSaveBulkOfficerPins || !dirtyOfficerPins.length) return;
    setSavingPins(true);
    try {
      await onSaveBulkOfficerPins(dirtyOfficerPins);
    } finally {
      setSavingPins(false);
    }
  }
  const [draft, setDraft] = useState<Record<string, { to: number; tag: string }>>(() => {
    const map: Record<string, { to: number; tag: string }> = {};
    students.forEach((s) => {
      map[s.id] = { to: s.to || 1, tag: s.tag || 'Thành viên' };
    });
    return map;
  });

  const [teamCount, setTeamCount] = useState<number>(() => {
    const maxTo = students.reduce((m, s) => Math.max(m, s.to || 1), 4);
    return Math.max(4, Math.min(6, maxTo));
  });

  const [search, setSearch] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [hoverZone, setHoverZone] = useState<string | null>(null);

  // Đồng bộ nếu danh sách học sinh thay đổi từ ngoài
  React.useEffect(() => {
    setDraft((prev) => {
      const next: Record<string, { to: number; tag: string }> = {};
      students.forEach((s) => {
        next[s.id] = prev[s.id] || { to: s.to || 1, tag: s.tag || 'Thành viên' };
      });
      return next;
    });
  }, [students]);

  const dirtyUpdates = useMemo(() => {
    const list: Array<{ id: string; to: number; tag: string }> = [];
    students.forEach((s) => {
      const d = draft[s.id];
      if (!d) return;
      if (d.to !== s.to || d.tag !== s.tag) {
        list.push({ id: s.id, to: d.to, tag: d.tag });
      }
    });
    return list;
  }, [students, draft]);

  const activeDragId = draggingId || pickedId;

  function assignClassRole(studentId: string, roleName: string) {
    setDraft((prev) => {
      const cur = prev[studentId] || { to: 1, tag: 'Thành viên' };
      return {
        ...prev,
        [studentId]: { ...cur, tag: roleName },
      };
    });
    setDraggingId(null);
    setPickedId(null);
    setHoverZone(null);
  }

  function removeRole(studentId: string) {
    setDraft((prev) => {
      const cur = prev[studentId];
      if (!cur) return prev;
      return { ...prev, [studentId]: { ...cur, tag: 'Thành viên' } };
    });
  }

  function assignTeam(studentId: string, teamNum: number, roleInTeam?: 'Tổ trưởng' | 'Tổ phó') {
    setDraft((prev) => {
      const cur = prev[studentId] || { to: teamNum, tag: 'Thành viên' };
      let nextTag = cur.tag;
      if (roleInTeam) {
        nextTag = roleInTeam;
      } else if (
        cur.to !== teamNum &&
        (cur.tag === 'Tổ trưởng' || cur.tag === 'Tổ phó')
      ) {
        // Nếu chuyển tổ từ Tổ trưởng/Tổ phó sang tổ khác -> về Thành viên
        nextTag = 'Thành viên';
      }
      return {
        ...prev,
        [studentId]: { to: teamNum, tag: nextTag },
      };
    });
    setDraggingId(null);
    setPickedId(null);
    setHoverZone(null);
  }

  function handleReset() {
    const map: Record<string, { to: number; tag: string }> = {};
    students.forEach((s) => {
      map[s.id] = { to: s.to || 1, tag: s.tag || 'Thành viên' };
    });
    setDraft(map);
    setPickedId(null);
  }

  function handleSaveAll() {
    if (!dirtyUpdates.length) return;
    onSaveBulkOrg(dirtyUpdates);
  }

  const query = search.trim().toLowerCase();
  const teams = Array.from({ length: teamCount }, (_, i) => i + 1);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Mobile Floating Sticky Picked-Student Bar */}
      {pickedId && (
        <div className="fixed inset-x-3.5 bottom-20 z-30 flex items-center justify-between gap-2 rounded-2xl bg-indigo-600 px-3.5 py-2.5 text-xs text-white shadow-xl shadow-indigo-900/30 lg:hidden">
          <div className="min-w-0">
            <p className="truncate font-extrabold">
              Đang chọn: {students.find((s) => s.id === pickedId)?.name}
            </p>
            <p className="text-[10px] text-indigo-100">
              Chạm vào ô Chức vụ hoặc Tổ muốn phân công
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPickedId(null)}
            className="shrink-0 rounded-xl bg-white/20 px-2.5 py-1.5 text-xs font-bold text-white"
          >
            Hủy ×
          </button>
        </div>
      )}

      {/* Mật khẩu riêng của từng Ban cán sự (do GVCN cấp) */}
      {onSaveBulkOfficerPins && (
        <section className="glass-card rounded-3xl p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/12 text-purple-700">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  Mật khẩu riêng từng Ban cán sự ({activeOfficers.length} thành viên)
                </h4>
                <p className="text-xs text-slate-500">
                  Mỗi Ban cán sự có mật khẩu đăng nhập riêng biệt (tách biệt với Mã HS & Mã Phụ huynh).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => setShowPins((v) => !v)}
                className="glass-soft inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-white"
              >
                {showPins ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPins ? 'Ẩn MK' : 'Hiện MK'}
              </button>
              <button
                type="button"
                onClick={() => generateAllOfficerPins(false)}
                disabled={activeOfficers.length === 0}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 ring-1 ring-purple-200 hover:bg-purple-100 disabled:opacity-45"
              >
                <Shuffle className="h-3.5 w-3.5" /> Tạo MK ngẫu nhiên
              </button>
              <button
                type="button"
                disabled={savingPins || dirtyOfficerPins.length === 0}
                onClick={handleSavePins}
                className="btn-glass-primary col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold disabled:opacity-45 sm:col-span-1"
              >
                {savingPins ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Lưu MK BCS ({dirtyOfficerPins.length})
              </button>
            </div>
          </div>

          {activeOfficers.length === 0 ? (
            <p className="mt-3 rounded-xl bg-slate-50/80 p-3 text-xs text-slate-500">
              Hãy kéo thả học sinh vào chức vụ Ban cán sự bên dưới rồi bấm <strong>Lưu thay đổi</strong> để thiết lập mật khẩu riêng cho từng bạn.
            </p>
          ) : (
            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:mt-4 sm:grid-cols-2 xl:grid-cols-3">
              {activeOfficers.map((s) => {
                const val = pinDrafts[s.id] ?? '';
                const changed = val.trim() !== (s.officerPin || '').trim();
                return (
                  <div
                    key={s.id}
                    className="glass-soft flex flex-col justify-between gap-2 rounded-2xl px-3.5 py-3 sm:flex-row sm:items-center sm:py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">{s.name}</p>
                      <p className="truncate text-[11px] font-semibold text-purple-700">
                        {s.tag} • Tổ {s.to}
                      </p>
                    </div>
                    <input
                      type={showPins ? 'text' : 'password'}
                      value={val}
                      onChange={(e) =>
                        setPinDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      placeholder="Nhập MK..."
                      className={`min-h-[38px] w-full shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold outline-none sm:min-h-0 sm:w-32 sm:px-2.5 ${
                        changed
                          ? 'border-indigo-400 bg-indigo-50/70 text-indigo-800'
                          : 'border-slate-200 bg-white/90 text-slate-800 focus:border-indigo-500'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Sticky Action Bar */}
      <div className="glass-card flex flex-col justify-between gap-3 rounded-3xl p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:p-4">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm nhanh học sinh..."
              className="glass-input min-h-[42px] w-full rounded-xl py-2 pl-9 pr-3 text-xs outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="font-semibold text-slate-500">Số tổ:</span>
            {[4, 5, 6].map((n) => (
              <button
                key={n}
                onClick={() => setTeamCount(n)}
                className={`min-h-[34px] rounded-xl px-3 py-1 font-bold ${
                  teamCount === n
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {n} tổ
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {dirtyUpdates.length > 0 && (
            <button
              onClick={handleReset}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/75 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-white sm:flex-none"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Hoàn tác ({dirtyUpdates.length})
            </button>
          )}
          <button
            onClick={handleSaveAll}
            disabled={dirtyUpdates.length === 0}
            className="btn-glass-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-45 sm:flex-none"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu thay đổi ({dirtyUpdates.length})
          </button>
        </div>
      </div>

      {/* Hint Banner */}
      <div className="glass-soft flex flex-wrap items-center justify-between gap-2 rounded-2xl border-indigo-200/70 bg-indigo-50/55 px-4 py-3 text-xs text-indigo-900">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-indigo-600" />
          <span>
            <strong>Cách dùng:</strong> Kéo thả thẻ học sinh vào ô <strong>Ban cán sự cấp lớp</strong> (quản lý cả lớp), ô <strong>Tổ trưởng / Tổ phó</strong> (chỉ quản lý tổ mình), hoặc thả sang cột <strong>Tổ khác</strong>. Trên điện thoại: chạm chọn học sinh rồi chạm vào ô muốn gán.
          </span>
        </div>
        {pickedId && (
          <button
            onClick={() => setPickedId(null)}
            className="rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white"
          >
            Đang chọn: {students.find((s) => s.id === pickedId)?.name} (Bỏ chọn ×)
          </button>
        )}
      </div>

      {/* SECTION 1: BAN CÁN SỰ CẤP LỚP (QUẢN LÝ CẢ LỚP) */}
      <section className="glass-card rounded-3xl p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-amber-500" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Ban Cán Sự Cấp Lớp (Quyền quản lý cả lớp)
              </h3>
              <p className="text-xs text-slate-500">
                Lớp trưởng, Lớp phó, Bí thư, Thủ quỹ khi đăng nhập được điểm danh & chấm điểm toàn bộ {students.length} học sinh.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CLASS_ROLES.map((slot) => {
            const holders = students.filter((s) => draft[s.id]?.tag === slot.role);
            const zoneKey = `role:${slot.role}`;
            const isOver = hoverZone === zoneKey;
            return (
              <div
                key={slot.role}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverZone(zoneKey);
                }}
                onDragLeave={() => setHoverZone((z) => (z === zoneKey ? null : z))}
                onDrop={(e) => {
                  e.preventDefault();
                  const sid = e.dataTransfer.getData('text/plain') || draggingId;
                  if (sid) assignClassRole(sid, slot.role);
                }}
                onClick={() => {
                  if (pickedId) assignClassRole(pickedId, slot.role);
                }}
                className={`min-h-[96px] rounded-2xl border-2 border-dashed p-3.5 transition ${
                  isOver
                    ? 'scale-[1.01] border-indigo-500 bg-indigo-50/70'
                    : `${slot.borderClass} ${slot.bgClass}`
                } ${pickedId ? 'cursor-pointer hover:border-indigo-400' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${slot.badgeClass}`}>
                    {slot.label}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">{slot.scopeText}</span>
                </div>

                {holders.length === 0 ? (
                  <p className="mt-3 text-center text-xs text-slate-400">
                    {pickedId ? 'Chạm vào đây để gán chức vụ' : 'Kéo học sinh thả vào đây'}
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-1.5">
                    {holders.map((h) => (
                      <div
                        key={h.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', h.id);
                          setDraggingId(h.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverZone(null);
                        }}
                        className="flex items-center justify-between rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-slate-800 shadow-xs ring-1 ring-white backdrop-blur-sm"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">{h.name}</span>
                          <span className="text-[10px] font-normal text-slate-400">
                            (Tổ {draft[h.id]?.to})
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRole(h.id);
                          }}
                          className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Gỡ chức vụ về Thành viên"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: CÁC TỔ (TỔ TRƯỞNG / TỔ PHÓ CHỈ QUẢN LÝ TỔ MÌNH) */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {teams.map((teamNum) => {
          const teamMembers = students.filter((s) => (draft[s.id]?.to || 1) === teamNum);
          const leaders = teamMembers.filter((s) => draft[s.id]?.tag === 'Tổ trưởng');
          const deputies = teamMembers.filter((s) => draft[s.id]?.tag === 'Tổ phó');
          const regulars = teamMembers.filter(
            (s) => draft[s.id]?.tag !== 'Tổ trưởng' && draft[s.id]?.tag !== 'Tổ phó'
          );

          const leaderZone = `leader:${teamNum}`;
          const deputyZone = `deputy:${teamNum}`;
          const teamZone = `team:${teamNum}`;

          return (
            <div
              key={teamNum}
              onDragOver={(e) => {
                e.preventDefault();
                if (!hoverZone?.startsWith('leader:') && !hoverZone?.startsWith('deputy:')) {
                  setHoverZone(teamZone);
                }
              }}
              onDragLeave={() => setHoverZone((z) => (z === teamZone ? null : z))}
              onDrop={(e) => {
                e.preventDefault();
                const sid = e.dataTransfer.getData('text/plain') || draggingId;
                if (sid) assignTeam(sid, teamNum);
              }}
              className={`glass-card flex flex-col rounded-3xl p-4 transition ${
                hoverZone === teamZone ? 'ring-2 ring-indigo-500 bg-indigo-50/40' : ''
              }`}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-xs font-extrabold text-white">
                    T{teamNum}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Tổ {teamNum}</h4>
                    <p className="text-[11px] text-slate-400">{teamMembers.length} học sinh</p>
                  </div>
                </div>
                {pickedId && (
                  <button
                    onClick={() => assignTeam(pickedId, teamNum)}
                    className="rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    + Chuyển vào Tổ {teamNum}
                  </button>
                )}
              </div>

              {/* Tổ trưởng drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setHoverZone(leaderZone);
                }}
                onDragLeave={() => setHoverZone((z) => (z === leaderZone ? null : z))}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const sid = e.dataTransfer.getData('text/plain') || draggingId;
                  if (sid) assignTeam(sid, teamNum, 'Tổ trưởng');
                }}
                onClick={() => {
                  if (pickedId) assignTeam(pickedId, teamNum, 'Tổ trưởng');
                }}
                className={`mb-2 rounded-xl border border-dashed p-2.5 transition ${
                  hoverZone === leaderZone
                    ? 'border-amber-500 bg-amber-100/70'
                    : 'border-amber-300 bg-amber-50/60'
                } ${pickedId ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-800">
                  <span className="flex items-center gap-1">
                    <Shield className="h-3.5 w-3.5 text-amber-600" /> Tổ trưởng
                  </span>
                  <span className="text-[10px] font-medium text-amber-600">Quản lý Tổ {teamNum}</span>
                </div>
                {leaders.length === 0 ? (
                  <p className="mt-1.5 text-center text-[11px] text-amber-700/60">
                    Kéo thả Tổ trưởng vào đây
                  </p>
                ) : (
                  <div className="mt-1.5 space-y-1">
                    {leaders.map((s) => (
                      <div
                        key={s.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', s.id);
                          setDraggingId(s.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverZone(null);
                        }}
                        className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-2xs"
                      >
                        <span className="truncate">{s.name}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRole(s.id);
                          }}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tổ phó drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setHoverZone(deputyZone);
                }}
                onDragLeave={() => setHoverZone((z) => (z === deputyZone ? null : z))}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const sid = e.dataTransfer.getData('text/plain') || draggingId;
                  if (sid) assignTeam(sid, teamNum, 'Tổ phó');
                }}
                onClick={() => {
                  if (pickedId) assignTeam(pickedId, teamNum, 'Tổ phó');
                }}
                className={`mb-3 rounded-xl border border-dashed p-2.5 transition ${
                  hoverZone === deputyZone
                    ? 'border-sky-500 bg-sky-100/70'
                    : 'border-sky-200 bg-sky-50/60'
                } ${pickedId ? 'cursor-pointer' : ''}`}
              >
                <div className="flex items-center justify-between text-[11px] font-bold text-sky-800">
                  <span className="flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 text-sky-600" /> Tổ phó
                  </span>
                  <span className="text-[10px] font-medium text-sky-600">Quản lý Tổ {teamNum}</span>
                </div>
                {deputies.length === 0 ? (
                  <p className="mt-1.5 text-center text-[11px] text-sky-700/60">
                    Kéo thả Tổ phó vào đây
                  </p>
                ) : (
                  <div className="mt-1.5 space-y-1">
                    {deputies.map((s) => (
                      <div
                        key={s.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', s.id);
                          setDraggingId(s.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverZone(null);
                        }}
                        className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-2xs"
                      >
                        <span className="truncate">{s.name}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRole(s.id);
                          }}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Regular members list */}
              <div className="flex-1 space-y-1.5">
                {regulars.map((s) => {
                  const tag = draft[s.id]?.tag || 'Thành viên';
                  const hasClassRole = tag !== 'Thành viên';
                  const matched =
                    !query ||
                    s.name.toLowerCase().includes(query) ||
                    s.id.toLowerCase().includes(query);
                  const isPicked = pickedId === s.id;
                  return (
                    <div
                      key={s.id}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', s.id);
                        setDraggingId(s.id);
                      }}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setHoverZone(null);
                      }}
                      onClick={() => setPickedId((cur) => (cur === s.id ? null : s.id))}
                      className={`flex cursor-grab items-center justify-between rounded-xl border px-2.5 py-2 text-xs transition active:cursor-grabbing ${
                        !matched ? 'opacity-30' : ''
                      } ${
                        isPicked
                          ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-200'
                          : activeDragId === s.id
                            ? 'border-indigo-400 bg-indigo-50/50 opacity-60'
                            : 'border-white/80 bg-white/65 hover:border-indigo-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-1.5">
                        <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-slate-800">{s.name}</div>
                          {hasClassRole && (
                            <span className="mt-0.5 inline-block rounded-full bg-purple-100 px-2 py-0.2 text-[10px] font-bold text-purple-700">
                              {tag}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {regulars.length === 0 && (
                  <div className="flex items-center justify-center gap-1 rounded-xl border border-dashed border-slate-200 py-6 text-xs text-slate-400">
                    <Users className="h-3.5 w-3.5" /> Kéo học sinh vào Tổ {teamNum}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
