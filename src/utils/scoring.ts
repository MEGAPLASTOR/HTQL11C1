import type { AttendanceStatus, ClassConfig, EventType, Student } from '../types';

export function computeStudentScore(student: Student, cfg: ClassConfig): number {
  const base = Number(cfg.baseScore || 100);
  const wCong = Number(cfg.weightCong || 2);
  const wTru = Number(cfg.weightTru || 2);
  const wCp = Number(cfg.weightCp || 1);
  const wKp = Number(cfg.weightKp || 5);
  const wTre = Number(cfg.weightTre || 2);

  return (
    base +
    student.cong * wCong -
    student.tru * wTru -
    student.cp * wCp -
    student.kp * wKp -
    student.tre * wTre
  );
}

export function isClassOfficer(tag: string): boolean {
  const cleaned = (tag || '').trim().toLowerCase();
  return Boolean(cleaned) && cleaned !== 'thành viên' && cleaned !== 'thanh vien';
}

export function padTwoDigits(n: number): string {
  return String(Math.max(0, n)).padStart(2, '0');
}

export interface ConductTier {
  label: string;
  badgeClass: string;
  textClass: string;
}

export function getConductTier(score: number): ConductTier {
  if (score >= 108) {
    return {
      label: 'Xuất sắc',
      badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
      textClass: 'text-emerald-600',
    };
  }
  if (score >= 100) {
    return {
      label: 'Tốt',
      badgeClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
      textClass: 'text-sky-600',
    };
  }
  if (score >= 92) {
    return {
      label: 'Khá',
      badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
      textClass: 'text-amber-600',
    };
  }
  return {
    label: 'Cần quan tâm',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    textClass: 'text-rose-600',
  };
}

export const ATTENDANCE_META: Record<
  AttendanceStatus,
  { label: string; shortLabel: string; activeClass: string; badgeClass: string }
> = {
  CO_MAT: {
    label: 'Có mặt',
    shortLabel: 'Có mặt',
    activeClass: 'bg-emerald-600 text-white shadow-xs',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  CP: {
    label: 'Nghỉ có phép',
    shortLabel: 'Nghỉ CP',
    activeClass: 'bg-amber-500 text-white shadow-xs',
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  },
  KP: {
    label: 'Nghỉ không phép',
    shortLabel: 'Nghỉ KP',
    activeClass: 'bg-rose-600 text-white shadow-xs',
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
  },
  TRE: {
    label: 'Đi trễ',
    shortLabel: 'Đi trễ',
    activeClass: 'bg-orange-500 text-white shadow-xs',
    badgeClass: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200',
  },
};

export const EVENT_META: Record<
  EventType,
  {
    label: string;
    shortLabel: string;
    positive: boolean;
    badgeClass: string;
    placeholderReason: string;
  }
> = {
  CONG: {
    label: 'Điểm cộng',
    shortLabel: '+ Cộng',
    positive: true,
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    placeholderReason: 'VD: Xung phong phát biểu, trực nhật sạch sẽ, hỗ trợ bạn...',
  },
  TRU: {
    label: 'Điểm trừ',
    shortLabel: '- Trừ',
    positive: false,
    badgeClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
    placeholderReason: 'VD: Quên đồng phục, nói chuyện riêng, chưa làm bài tập...',
  },
  CP: {
    label: 'Nghỉ có phép',
    shortLabel: 'Nghỉ CP',
    positive: false,
    badgeClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    placeholderReason: 'VD: Phụ huynh xin phép nghỉ ốm buổi sáng...',
  },
  KP: {
    label: 'Nghỉ không phép',
    shortLabel: 'Nghỉ KP',
    positive: false,
    badgeClass: 'bg-red-50 text-red-700 ring-1 ring-red-200',
    placeholderReason: 'VD: Vắng không lý do tiết 1-5...',
  },
  TRE: {
    label: 'Đi trễ',
    shortLabel: 'Đi trễ',
    positive: false,
    badgeClass: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200',
    placeholderReason: 'VD: Đi trễ 10 phút đầu giờ...',
  },
};

export function exportStudentsToCsv(students: Student[], cfg: ClassConfig): void {
  const headers = [
    'Mã học sinh',
    'Họ và tên',
    'Ngày sinh',
    'Giới tính',
    'Tổ',
    'Chức vụ',
    'Tên cha',
    'Tên mẹ',
    'Điện thoại bố',
    'Điện thoại mẹ',
    'Điện thoại HS',
    'Đoàn viên',
    'Điểm cộng',
    'Điểm trừ',
    'Nghỉ CP',
    'Nghỉ KP',
    'Đi trễ',
    'Điểm rèn luyện',
    'Xếp loại',
    'Ghi chú GVCN',
    'Mã PIN PHHS',
  ];

  const rows = students.map((s) => {
    const score = computeStudentScore(s, cfg);
    const tier = getConductTier(score).label;
    return [
      `'${s.id}`,
      s.name,
      s.dob ? `'${s.dob}` : '',
      s.gender,
      `Tổ ${s.to}`,
      s.tag,
      s.fatherName,
      s.motherName,
      s.fatherPhone ? `'${s.fatherPhone}` : '',
      s.motherPhone ? `'${s.motherPhone}` : '',
      s.studentPhone ? `'${s.studentPhone}` : '',
      s.doan,
      s.cong,
      s.tru,
      s.cp,
      s.kp,
      s.tre,
      score,
      tier,
      s.note,
      s.pin ? `'${s.pin}` : '',
    ];
  });

  const escapeCsv = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Danh_Sach_Lop_${cfg.className || 'HocSinh'}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseBulkStudentsText(
  raw: string
): Array<{
  id: string;
  name: string;
  dob: string;
  fatherName: string;
  motherName: string;
  fatherPhone: string;
  motherPhone: string;
  studentPhone: string;
  to: number;
}> {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines
    .map((line, index) => {
      const parts = line.includes('\t') ? line.split('\t') : line.split(/[,;|]/);
      const col0 = (parts[0] || '').trim();
      // Nhận diện file chuẩn Sở GD: Mã HS | Họ tên | Ngày sinh | Tên cha | Tên mẹ | ĐT bố | ĐT mẹ | ĐT HS
      const firstIsCode = /^\d{6,}$/.test(col0);
      if (firstIsCode) {
        return {
          id: col0,
          name: (parts[1] || '').trim(),
          dob: (parts[2] || '').trim(),
          fatherName: (parts[3] || '').trim(),
          motherName: (parts[4] || '').trim(),
          fatherPhone: (parts[5] || '').trim(),
          motherPhone: (parts[6] || '').trim(),
          studentPhone: (parts[7] || '').trim(),
          to: Math.min(4, Math.floor(index / 12) + 1),
        };
      }
      return {
        id: '',
        name: col0,
        dob: (parts[1] || '').trim(),
        fatherName: (parts[2] || '').trim(),
        motherName: (parts[3] || '').trim(),
        fatherPhone: (parts[4] || '').trim(),
        motherPhone: (parts[5] || '').trim(),
        studentPhone: (parts[6] || '').trim(),
        to: Math.min(4, Math.floor(index / 12) + 1),
      };
    })
    .filter(
      (item) =>
        item.name.length > 0 &&
        item.name.toLowerCase() !== 'họ và tên' &&
        item.name.toLowerCase() !== 'họ tên'
    );
}
