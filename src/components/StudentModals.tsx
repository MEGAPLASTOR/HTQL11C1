import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Phone,
  Printer,
  Save,
  Search,
  Shuffle,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { ClassConfig, EventType, ScoreLog, Student } from '../types';
import {
  computeStudentScore,
  EVENT_META,
  getConductTier,
  isClassOfficer,
  parseBulkStudentsText,
} from '../utils/scoring';

const PRESET_REASONS: Record<EventType, string[]> = {
  CONG: [
    'Xung phong phát biểu xây dựng bài',
    'Trực nhật lớp sạch sẽ, đúng giờ',
    'Hỗ trợ bạn bè trong học tập',
    'Tích cực tham gia phong trào lớp/Đoàn',
  ],
  TRU: [
    'Nói chuyện riêng, mất trật tự trong giờ',
    'Vi phạm đồng phục / quên đeo thẻ HS',
    'Chưa hoàn thành nhiệm vụ trực nhật',
    'Chưa hoàn thành bài tập về nhà',
  ],
  CP: ['Nghỉ ốm (phụ huynh đã xin phép)', 'Nghỉ việc gia đình (có đơn phép)'],
  KP: ['Vắng học không phép', 'Tự ý bỏ tiết'],
  TRE: ['Đi học trễ đầu giờ', 'Vào lớp trễ sau giờ ra chơi'],
};

const ALL_EVENT_TYPES: EventType[] = ['CONG', 'TRU', 'CP', 'KP', 'TRE'];

// ============================================================================
// 1. QUICK EVENT MODAL
// ============================================================================
interface QuickEventModalProps {
  open: boolean;
  students: Student[];
  initialType?: EventType;
  showStudentId?: boolean;
  onClose: () => void;
  onSubmit: (type: EventType, amount: number, reason: string) => void;
}

export const QuickEventModal: React.FC<QuickEventModalProps> = ({
  open,
  students,
  initialType,
  showStudentId = false,
  onClose,
  onSubmit,
}) => {
  const [type, setType] = useState<EventType>(initialType || 'CONG');
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState('');

  React.useEffect(() => {
    if (open) {
      setType(initialType || 'CONG');
      setAmount(1);
      setReason('');
    }
  }, [open, initialType]);

  if (!open || students.length === 0) return null;

  const meta = EVENT_META[type];

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSubmit(type, amount, reason.trim() || meta.label);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              {students.length === 1
                ? `Ghi nhận rèn luyện: ${students[0].name}`
                : `Ghi nhận hàng loạt (${students.length} học sinh)`}
            </h3>
            <p className="truncate text-xs text-slate-500">
              {students.length === 1
                ? `${showStudentId ? `${students[0].id} • ` : ''}Tổ ${students[0].to} • ${students[0].tag}`
                : students
                    .slice(0, 4)
                    .map((s) => s.name)
                    .join(', ') + (students.length > 4 ? ` và ${students.length - 4} bạn khác` : '')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div>
            <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Loại ghi nhận
            </label>
            <div className="flex flex-wrap gap-2">
              {ALL_EVENT_TYPES.map((t) => {
                const m = EVENT_META[t];
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Số lượt</label>
              <input
                type="number"
                min={1}
                max={20}
                value={amount}
                onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Lý do / Ghi chú chi tiết
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={meta.placeholderReason}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <Sparkles className="h-3 w-3 text-amber-500" /> Chọn nhanh lý do phổ biến:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_REASONS[type].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs text-slate-600 ring-1 ring-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:ring-indigo-200"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn-glass-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold"
            >
              Lưu ngay
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// 2. ADD / EDIT STUDENT MODAL (ĐẦY ĐỦ THÔNG TIN HỒ SƠ THẬT)
// ============================================================================
interface StudentFormModalProps {
  open: boolean;
  student: Student | null;
  onClose: () => void;
  onSave: (data: Partial<Student> & { name: string }) => void;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  open,
  student,
  onClose,
  onSave,
}) => {
  const [id, setId] = useState('');
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [to, setTo] = useState(1);
  const [tag, setTag] = useState('Thành viên');
  const [doan, setDoan] = useState('');
  const [pin, setPin] = useState('');
  const [officerPin, setOfficerPin] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [fatherPhone, setFatherPhone] = useState('');
  const [motherPhone, setMotherPhone] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [note, setNote] = useState('');

  React.useEffect(() => {
    if (open) {
      setId(student?.id || '');
      setName(student?.name || '');
      setDob(student?.dob || '');
      setGender(student?.gender || '');
      setTo(student?.to || 1);
      setTag(student?.tag || 'Thành viên');
      setDoan(student?.doan || '');
      setPin(student?.pin || '');
      setOfficerPin(student?.officerPin || '');
      setFatherName(student?.fatherName || '');
      setMotherName(student?.motherName || '');
      setFatherPhone(student?.fatherPhone || '');
      setMotherPhone(student?.motherPhone || '');
      setStudentPhone(student?.studentPhone || '');
      setNote(student?.note || '');
    }
  }, [open, student]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: student?.id || id.trim() || undefined,
      name: name.trim(),
      dob: dob.trim(),
      gender,
      to,
      tag: tag.trim() || 'Thành viên',
      doan,
      pin: pin.trim(),
      officerPin: officerPin.trim(),
      fatherName: fatherName.trim(),
      motherName: motherName.trim(),
      fatherPhone: fatherPhone.trim(),
      motherPhone: motherPhone.trim(),
      studentPhone: studentPhone.trim(),
      note: note.trim(),
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:px-6 sm:py-4">
          <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
            {student ? `Cập nhật hồ sơ: ${student.name}` : 'Thêm học sinh mới'}
          </h3>
          <button
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mã học sinh</label>
              <input
                type="text"
                value={id}
                disabled={Boolean(student)}
                onChange={(e) => setId(e.target.value)}
                placeholder="VD: 2404353369"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white disabled:opacity-60"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Họ và tên *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Lê Hoàng Kim Anh"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Ngày sinh</label>
              <input
                type="text"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                placeholder="dd/mm/yyyy"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Giới tính</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              >
                <option value="">Chưa chọn</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Tổ</label>
              <select
                value={to}
                onChange={(e) => setTo(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    Tổ {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Đoàn viên</label>
              <select
                value={doan}
                onChange={(e) => setDoan(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              >
                <option value="">Chưa rõ</option>
                <option value="Có">Có</option>
                <option value="Chưa">Chưa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Chức vụ (Ban cán sự)
              </label>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                list="role-tag-suggestions"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
              <datalist id="role-tag-suggestions">
                <option value="Thành viên" />
                <option value="Lớp trưởng" />
                <option value="Lớp phó học tập" />
                <option value="Lớp phó lao động" />
                <option value="Lớp phó văn thể mỹ" />
                <option value="Bí thư Chi đoàn" />
                <option value="Phó Bí thư" />
                <option value="Thủ quỹ" />
                <option value="Tổ trưởng" />
                <option value="Tổ phó" />
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Điện thoại HS</label>
              <input
                type="text"
                value={studentPhone}
                onChange={(e) => setStudentPhone(e.target.value)}
                placeholder="SĐT học sinh"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Mã Phụ huynh (do GV setup)
              </label>
              <input
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="VD: PH4821 hoặc tự đặt"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
          </div>

          {isClassOfficer(tag) && (
            <div className="rounded-2xl border border-purple-200/80 bg-purple-50/60 p-3.5">
              <label className="mb-1 block text-xs font-bold text-purple-900">
                Mật khẩu riêng Ban cán sự ({tag})
              </label>
              <input
                type="text"
                value={officerPin}
                onChange={(e) => setOfficerPin(e.target.value)}
                placeholder="VD: LT1234 hoặc mật khẩu riêng bạn cấp cho em này"
                className="w-full rounded-xl border border-purple-200 bg-white px-3 py-2 text-sm font-bold text-purple-900 outline-none focus:border-purple-500"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Họ tên Cha</label>
              <input
                type="text"
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Điện thoại Bố</label>
              <input
                type="text"
                value={fatherPhone}
                onChange={(e) => setFatherPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Họ tên Mẹ</label>
              <input
                type="text"
                value={motherName}
                onChange={(e) => setMotherName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Điện thoại Mẹ</label>
              <input
                type="text"
                value={motherPhone}
                onChange={(e) => setMotherPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nhận xét / Ghi chú của GVCN
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú sẽ hiển thị trên Cổng Phụ huynh..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn-glass-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-bold"
            >
              {student ? 'Lưu thay đổi' : 'Thêm học sinh'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ============================================================================
// 3. BULK IMPORT MODAL (TƯƠNG THÍCH FILE EXCEL CHUẨN SỞ GD)
// ============================================================================
interface BulkImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (list: Array<Partial<Student> & { name: string }>) => Promise<void>;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({ open, onClose, onImport }) => {
  const [raw, setRaw] = useState('');
  const [importing, setImporting] = useState(false);

  const preview = useMemo(() => parseBulkStudentsText(raw), [raw]);

  if (!open) return null;

  async function handleImport() {
    if (!preview.length) return;
    setImporting(true);
    try {
      await onImport(preview);
      setRaw('');
      onClose();
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Nhập nhanh danh sách học sinh từ Excel
              </h3>
              <p className="truncate text-xs text-slate-500">
                Copy trực tiếp các dòng từ file Excel (`Mã HS | Họ tên | Ngày sinh | ...`).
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

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <textarea
            rows={6}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="Dán các dòng copy từ Excel vào đây..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
          />

          {preview.length > 0 && (
            <div className="max-h-48 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 font-bold text-slate-600">
                  <tr>
                    <th className="px-3 py-2">#</th>
                    <th className="px-3 py-2">Mã HS</th>
                    <th className="px-3 py-2">Họ tên</th>
                    <th className="px-3 py-2">Ngày sinh</th>
                    <th className="px-3 py-2">Tên cha / mẹ</th>
                    <th className="px-3 py-2">ĐT Bố / Mẹ / HS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.map((item, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-1.5 text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-1.5">{item.id || 'Tự tạo'}</td>
                      <td className="px-3 py-1.5 font-semibold text-slate-800">{item.name}</td>
                      <td className="px-3 py-1.5">{item.dob}</td>
                      <td className="px-3 py-1.5">
                        {[item.fatherName, item.motherName].filter(Boolean).join(' / ')}
                      </td>
                      <td className="px-3 py-1.5">
                        {[item.fatherPhone, item.motherPhone, item.studentPhone]
                          .filter(Boolean)
                          .join(' • ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Nhận diện: <strong className="text-indigo-700">{preview.length}</strong> học sinh
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] flex-1 rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:flex-none"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || preview.length === 0}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
              >
                {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                Nhập {preview.length} HS
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. STUDENT DETAIL & PRINTABLE REPORT SLIP MODAL
// ============================================================================
interface StudentDetailModalProps {
  student: Student | null;
  config: ClassConfig;
  logs: ScoreLog[];
  showStudentId?: boolean;
  onClose: () => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = ({
  student,
  config,
  logs,
  showStudentId = false,
  onClose,
}) => {
  if (!student) return null;

  const score = computeStudentScore(student, config);
  const tier = getConductTier(score);
  const studentLogs = logs.filter((l) => l.studentId === student.id).slice(0, 15);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="no-print flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <Award className="h-5 w-5 shrink-0 text-indigo-600" />
            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
              Hồ sơ & Phiếu rèn luyện
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <Printer className="h-3.5 w-3.5" /> In phiếu
            </button>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:space-y-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200/80">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                {config.schoolName} • Lớp {config.className} ({config.currentWeek})
              </p>
              <h4 className="mt-1 text-xl font-bold text-slate-900">{student.name}</h4>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-600">
                {showStudentId && (
                  <span className="rounded-lg bg-white px-2.5 py-1 font-semibold ring-1 ring-slate-200">
                    Mã HS: {student.id}
                  </span>
                )}
                {student.dob && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold ring-1 ring-slate-200">
                    <Calendar className="h-3 w-3 text-slate-400" /> {student.dob}
                  </span>
                )}
                <span className="rounded-lg bg-white px-2.5 py-1 font-semibold ring-1 ring-slate-200">
                  Tổ {student.to} • {student.tag}
                </span>
                {showStudentId && student.pin && (
                  <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold text-amber-700 ring-1 ring-amber-200">
                    Mã PH: {student.pin}
                  </span>
                )}
                {showStudentId && student.officerPin && (
                  <span className="rounded-lg bg-purple-50 px-2.5 py-1 font-bold text-purple-700 ring-1 ring-purple-200">
                    MK BCS: {student.officerPin}
                  </span>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className={`text-3xl font-extrabold ${tier.textClass}`}>{score}</div>
              <span className={`mt-1 inline-block rounded-full px-3 py-0.5 text-xs font-bold ${tier.badgeClass}`}>
                {tier.label}
              </span>
            </div>
          </div>

          {/* Real Family & Contact Card */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 font-semibold text-slate-500">
                <Users className="h-3.5 w-3.5 text-blue-600" /> Cha
              </div>
              <p className="mt-1 font-bold text-slate-900">{student.fatherName || '—'}</p>
              {student.fatherPhone ? (
                <a
                  href={`tel:${student.fatherPhone}`}
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                >
                  <Phone className="h-3 w-3" /> {student.fatherPhone}
                </a>
              ) : (
                <p className="mt-1 text-slate-400">Chưa có SĐT</p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 font-semibold text-slate-500">
                <Users className="h-3.5 w-3.5 text-rose-600" /> Mẹ
              </div>
              <p className="mt-1 font-bold text-slate-900">{student.motherName || '—'}</p>
              {student.motherPhone ? (
                <a
                  href={`tel:${student.motherPhone}`}
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                >
                  <Phone className="h-3 w-3" /> {student.motherPhone}
                </a>
              ) : (
                <p className="mt-1 text-slate-400">Chưa có SĐT</p>
              )}
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 font-semibold text-slate-500">
                <Phone className="h-3.5 w-3.5 text-emerald-600" /> Điện thoại HS
              </div>
              <p className="mt-1 font-bold text-slate-900">{student.name}</p>
              {student.studentPhone ? (
                <a
                  href={`tel:${student.studentPhone}`}
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                >
                  <Phone className="h-3 w-3" /> {student.studentPhone}
                </a>
              ) : (
                <p className="mt-1 text-slate-400">Chưa có SĐT</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-2.5">
            {[
              { label: 'Điểm cộng', val: student.cong, cls: 'text-emerald-600 bg-emerald-50' },
              { label: 'Điểm trừ', val: student.tru, cls: 'text-rose-600 bg-rose-50' },
              { label: 'Nghỉ CP', val: student.cp, cls: 'text-amber-600 bg-amber-50' },
              { label: 'Nghỉ KP', val: student.kp, cls: 'text-red-600 bg-red-50' },
              { label: 'Đi trễ', val: student.tre, cls: 'text-orange-600 bg-orange-50 col-span-2 sm:col-span-1' },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl p-3 text-center ${item.cls}`}>
                <div className="text-lg font-extrabold">{item.val}</div>
                <div className="text-[11px] font-semibold">{item.label}</div>
              </div>
            ))}
          </div>

          {student.note && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-slate-700">
              <span className="font-bold text-indigo-800">Nhận xét GVCN: </span>
              {student.note}
            </div>
          )}

          <div>
            <h5 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              Nhật ký rèn luyện gần đây ({studentLogs.length})
            </h5>
            {studentLogs.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                Chưa có bản ghi nhật ký nào.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {studentLogs.map((log) => {
                  const m = EVENT_META[log.type] || EVENT_META.CONG;
                  return (
                    <div key={log.logId} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                      <div>
                        <span className={`inline-block rounded-full px-2 py-0.5 font-bold ${m.badgeClass}`}>
                          {m.label} (x{log.amount})
                        </span>
                        <p className="mt-1 font-medium text-slate-800">{log.reason}</p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {log.actorName || 'GVCN'} • {log.week}
                        </p>
                      </div>
                      <span className="shrink-0 text-[11px] text-slate-400">{log.time}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. PARENT ACCESS CODES SETUP MODAL (CHỈ PHỤ HUYNH ĐĂNG NHẬP BẰNG MÃ GV SETUP)
// ============================================================================
interface ParentPinsModalProps {
  open: boolean;
  students: Student[];
  onClose: () => void;
  onSaveBulkPins: (updates: Array<{ id: string; pin: string }>) => Promise<void>;
}

function generateIndependentParentCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `PH${num}`;
}

export const ParentPinsModal: React.FC<ParentPinsModalProps> = ({
  open,
  students,
  onClose,
  onSaveBulkPins,
}) => {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) {
      const map: Record<string, string> = {};
      students.forEach((s) => {
        map[s.id] = s.pin || '';
      });
      setDrafts(map);
      setSearch('');
    }
  }, [open, students]);

  const dirtyUpdates = useMemo(() => {
    const out: Array<{ id: string; pin: string }> = [];
    students.forEach((s) => {
      const next = (drafts[s.id] ?? '').trim();
      if (next !== (s.pin || '').trim()) {
        out.push({ id: s.id, pin: next });
      }
    });
    return out;
  }, [students, drafts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        `tổ ${s.to}`.includes(q)
    );
  }, [students, search]);

  if (!open) return null;

  function handleGenerateAll(onlyMissing: boolean) {
    const used = new Set<string>(Object.values(drafts).filter(Boolean));
    setDrafts((prev) => {
      const next = { ...prev };
      students.forEach((s) => {
        if (onlyMissing && (next[s.id] || '').trim()) return;
        let code = generateIndependentParentCode();
        while (used.has(code) || code.endsWith(s.id.slice(-4))) {
          code = generateIndependentParentCode();
        }
        used.add(code);
        next[s.id] = code;
      });
      return next;
    });
  }

  async function handleSave() {
    if (!dirtyUpdates.length) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onSaveBulkPins(dirtyUpdates);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Thiết lập Mã đăng nhập Phụ huynh
              </h3>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                Học sinh dùng Mã HS; Phụ huynh dùng Mã PH do bạn thiết lập tại đây.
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

        <div className="flex flex-col gap-2 border-b border-slate-200/60 bg-slate-50/70 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <div className="relative flex-1 sm:min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên học sinh, tổ..."
              className="glass-input min-h-[38px] w-full rounded-xl py-1.5 pl-8 pr-3 text-xs outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={() => handleGenerateAll(true)}
              className="min-h-[36px] rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 sm:px-3 sm:text-xs"
            >
              Tạo cho em thiếu
            </button>
            <button
              type="button"
              onClick={() => handleGenerateAll(false)}
              className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 sm:px-3 sm:text-xs"
            >
              <Shuffle className="h-3.5 w-3.5 shrink-0" /> Tạo mới cả lớp
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white/85">
            {filtered.map((s, idx) => {
              const val = drafts[s.id] ?? '';
              const changed = val.trim() !== (s.pin || '').trim();
              return (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-2 px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:gap-3 sm:px-4 sm:py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-slate-900">
                      {idx + 1}. {s.name}{' '}
                      <span className="font-normal text-slate-400">(Tổ {s.to})</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                      <span>
                        Mã HS: <span className="font-semibold text-slate-700">{s.id}</span>
                      </span>
                      {s.fatherPhone && (
                        <a
                          href={`tel:${s.fatherPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-0.5 font-semibold text-blue-700 hover:underline"
                          title={s.fatherName ? `Cha: ${s.fatherName}` : 'Gọi Cha'}
                        >
                          <Phone className="h-2.5 w-2.5" /> Cha: {s.fatherPhone}
                        </a>
                      )}
                      {s.motherPhone && (
                        <a
                          href={`tel:${s.motherPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-0.5 font-semibold text-rose-700 hover:underline"
                          title={s.motherName ? `Mẹ: ${s.motherName}` : 'Gọi Mẹ'}
                        >
                          <Phone className="h-2.5 w-2.5" /> Mẹ: {s.motherPhone}
                        </a>
                      )}
                      {s.studentPhone && (
                        <a
                          href={`tel:${s.studentPhone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-0.5 font-semibold text-emerald-700 hover:underline"
                          title={`SĐT cá nhân: ${s.name}`}
                        >
                          <Phone className="h-2.5 w-2.5" /> HS: {s.studentPhone}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder="Nhập mã PH..."
                      className={`min-h-[38px] w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none sm:min-h-0 sm:w-36 ${
                        changed
                          ? 'border-indigo-400 bg-indigo-50/60 text-indigo-800'
                          : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-indigo-500 focus:bg-white'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <span className="text-xs font-semibold text-slate-500">
            Thay đổi: <strong className="text-indigo-700">{dirtyUpdates.length}</strong> học sinh
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] flex-1 rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:flex-none"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || dirtyUpdates.length === 0}
              className="btn-glass-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50 sm:flex-none sm:px-5"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Lưu Mã PH ({dirtyUpdates.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. INDIVIDUAL OFFICER PASSWORDS MODAL (MỖI BAN CÁN SỰ 1 MẬT KHẨU RIÊNG)
// ============================================================================
interface OfficerPinsModalProps {
  open: boolean;
  students: Student[];
  onClose: () => void;
  onSaveBulkOfficerPins: (updates: Array<{ id: string; officerPin: string }>) => Promise<void>;
}

function makeOfficerPrefixCode(tag: string, to: number): string {
  const t = tag.toLowerCase();
  if (t.includes('lớp trưởng')) return 'LT';
  if (t.includes('lớp phó')) return 'LP';
  if (t.includes('bí thư')) return 'BT';
  if (t.includes('thủ quỹ')) return 'TQ';
  if (t.includes('tổ trưởng') || t.includes('tổ phó')) return `T${to}`;
  return 'BC';
}

export const OfficerPinsModal: React.FC<OfficerPinsModalProps> = ({
  open,
  students,
  onClose,
  onSaveBulkOfficerPins,
}) => {
  const officers = useMemo(() => students.filter((s) => isClassOfficer(s.tag)), [students]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) {
      const map: Record<string, string> = {};
      officers.forEach((s) => {
        map[s.id] = s.officerPin || '';
      });
      setDrafts(map);
    }
  }, [open, officers]);

  const dirtyUpdates = useMemo(() => {
    const out: Array<{ id: string; officerPin: string }> = [];
    officers.forEach((s) => {
      const next = (drafts[s.id] ?? '').trim();
      if (next !== (s.officerPin || '').trim()) {
        out.push({ id: s.id, officerPin: next });
      }
    });
    return out;
  }, [officers, drafts]);

  if (!open) return null;

  function handleGenerate(onlyMissing: boolean) {
    const used = new Set<string>(Object.values(drafts).filter(Boolean));
    setDrafts((prev) => {
      const next = { ...prev };
      officers.forEach((s) => {
        if (onlyMissing && (next[s.id] || '').trim()) return;
        const prefix = makeOfficerPrefixCode(s.tag, s.to);
        let code = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
        while (used.has(code)) {
          code = `${prefix}${Math.floor(1000 + Math.random() * 9000)}`;
        }
        used.add(code);
        next[s.id] = code;
      });
      return next;
    });
  }

  async function handleSave() {
    if (!dirtyUpdates.length) {
      onClose();
      return;
    }
    setSaving(true);
    try {
      await onSaveBulkOfficerPins(dirtyUpdates);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-modal pb-safe flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden" />
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-500/15 text-purple-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                Mật khẩu riêng Ban cán sự ({officers.length})
              </h3>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                Mỗi Ban cán sự có 1 mật khẩu riêng do GVCN cấp & đổi bất kỳ lúc nào.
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

        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-200/60 bg-slate-50/70 px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-2 sm:px-6">
          <button
            type="button"
            onClick={() => handleGenerate(true)}
            className="min-h-[36px] rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 sm:px-3 sm:text-xs"
          >
            Tạo cho BCS thiếu
          </button>
          <button
            type="button"
            onClick={() => handleGenerate(false)}
            className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-purple-50 px-2.5 py-1.5 text-[11px] font-bold text-purple-700 ring-1 ring-purple-200 hover:bg-purple-100 sm:px-3 sm:text-xs"
          >
            <Shuffle className="h-3.5 w-3.5 shrink-0" /> Đổi mới tất cả BCS
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
          {officers.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-6 text-center text-xs text-slate-500">
              Chưa có thành viên Ban cán sự nào. Hãy phân công tại mục Tổ & Ban cán sự trước.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white/85">
              {officers.map((s) => {
                const val = drafts[s.id] ?? '';
                const changed = val.trim() !== (s.officerPin || '').trim();
                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between gap-2 px-3.5 py-3 text-xs sm:flex-row sm:items-center sm:gap-3 sm:px-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-900">{s.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-bold text-purple-700">{s.tag}</span> • Tổ {s.to} • Mã HS:{' '}
                        <span className="font-semibold text-slate-700">{s.id}</span>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                      placeholder="Nhập mật khẩu riêng..."
                      className={`min-h-[38px] w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none sm:min-h-0 sm:w-36 ${
                        changed
                          ? 'border-indigo-400 bg-indigo-50/70 text-indigo-800'
                          : 'border-slate-200 bg-slate-50 text-slate-800 focus:border-indigo-500 focus:bg-white'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-slate-200/60 bg-white/80 px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <span className="text-xs font-semibold text-slate-500">
            Thay đổi: <strong className="text-purple-700">{dirtyUpdates.length}</strong> Ban cán sự
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] flex-1 rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:flex-none"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || dirtyUpdates.length === 0}
              className="btn-glass-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50 sm:flex-none sm:px-5"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Lưu MK BCS ({dirtyUpdates.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
