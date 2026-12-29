import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Crown,
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Menu,
  MessageCircleHeart,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Pin,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Trophy,
  Undo2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  addEventApi,
  bulkAddEventApi,
  bulkUpdateOfficerPinsApi,
  bulkUpdateOrgApi,
  bulkUpdateParentPinsApi,
  deleteAnnouncementApi,
  deleteLogApi,
  deleteStudentApi,
  fetchAttendanceByDateApi,
  importStudentsApi,
  nowFormatted,
  replyFeedbackApi,
  saveAnnouncementApi,
  saveSeatingChartApi,
  saveStudentApi,
  setAttendanceApi,
  setCachedDashboard,
  todayIsoLocal,
  updateConfigApi,
} from '../services/api';
import type {
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  DashboardData,
  EventType,
  ScoreLog,
  SeatingChartConfig,
  Student,
  StudentVoice,
  WeekBackupRecord,
} from '../types';
import {
  ATTENDANCE_META,
  computeStudentScore,
  EVENT_META,
  exportStudentsToCsv,
  getConductTier,
  isClassOfficer,
} from '../utils/scoring';
import { AnalyticsOverview } from './AnalyticsOverview';
import { SeatingChart } from './SeatingChart';
import {
  BulkImportModal,
  OfficerPinsModal,
  ParentPinsModal,
  QuickEventModal,
  StudentDetailModal,
  StudentFormModal,
} from './StudentModals';
import { AdminVoiceInbox } from './StudentVoiceSection';
import { TeamRolesBoard } from './TeamRolesBoard';
import { WeekScheduleBackup } from './WeekScheduleBackup';
import { resolveActiveWeek } from '../utils/weeks';

type NavTab =
  | 'overview'
  | 'attendance'
  | 'students'
  | 'org_board'
  | 'seating'
  | 'student_voice'
  | 'teams'
  | 'weeks'
  | 'logs'
  | 'feedbacks'
  | 'announcements'
  | 'settings';

const EVENT_FIELD: Record<EventType, keyof Pick<Student, 'cong' | 'tru' | 'cp' | 'kp' | 'tre'>> = {
  CONG: 'cong',
  TRU: 'tru',
  CP: 'cp',
  KP: 'kp',
  TRE: 'tre',
};

const ATTENDANCE_STATUSES: AttendanceStatus[] = ['CO_MAT', 'CP', 'KP', 'TRE'];

interface AdminDashboardProps {
  token: string;
  data: DashboardData;
  syncing?: boolean;
  onDataChange: (next: DashboardData) => void;
  onRefresh: () => Promise<void>;
  onLogout: () => void;
  onOpenApiModal: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  token,
  data,
  syncing,
  onDataChange,
  onRefresh,
  onLogout,
  onOpenApiModal,
}) => {
  const isAdmin = data.role === 'admin';
  const isTeamOfficer = data.role === 'officer' && data.scope === 'team';
  const isClassOfficerUser = data.role === 'officer' && data.scope === 'class';
  const managedTeam = data.managedTeam || null;

  const { config, students, logs, feedbacks, announcements } = data;
  const todayDate = data.todayDate || todayIsoLocal();
  const activeWeek = useMemo(() => resolveActiveWeek(config, todayDate), [config, todayDate]);
  const attendanceToday = data.attendanceToday || [];
  const studentVoices = data.studentVoices || [];
  const moods = data.moods || [];

  const [tab, setTab] = useState<NavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Attendance tab
  const [selectedAttDate, setSelectedAttDate] = useState(todayDate);
  const [customDateRecords, setCustomDateRecords] = useState<AttendanceRecord[] | null>(null);
  const [attLoading, setAttLoading] = useState(false);
  const [attSearch, setAttSearch] = useState('');
  const [attTeamFilter, setAttTeamFilter] = useState<string>('ALL');

  // Student filters & selection
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>('ALL');
  const [showPins, setShowPins] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [eventModalState, setEventModalState] = useState<{
    open: boolean;
    students: Student[];
    initialType?: EventType;
  }>({ open: false, students: [] });
  const [studentFormState, setStudentFormState] = useState<{
    open: boolean;
    student: Student | null;
  }>({ open: false, student: null });
  const [importOpen, setImportOpen] = useState(false);
  const [parentPinsOpen, setParentPinsOpen] = useState(false);
  const [officerPinsOpen, setOfficerPinsOpen] = useState(false);
  const [detailStudentId, setDetailStudentId] = useState<string | null>(null);

  // Log filters
  const [logTypeFilter, setLogTypeFilter] = useState<string>('ALL');
  const [logSearch, setLogSearch] = useState('');

  // Feedback replies draft
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [fbFilter, setFbFilter] = useState<'ALL' | 'UNREAD' | 'REPLIED'>('ALL');

  // Announcement form
  const [annForm, setAnnForm] = useState({
    title: '',
    content: '',
    category: 'Chung',
    pinned: false,
  });

  // Config form
  const [cfgForm, setCfgForm] = useState({
    ...config,
    adminPassword: '',
    confirmAdminPassword: '',
  });
  const [showAdminPass, setShowAdminPass] = useState(false);

  React.useEffect(() => {
    setCfgForm((prev) => ({
      ...config,
      adminPassword: prev.adminPassword,
      confirmAdminPassword: prev.confirmAdminPassword,
    }));
  }, [config]);

  function notify(text: string, type: 'ok' | 'err' = 'ok') {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3200);
  }

  function applyLocalData(next: DashboardData) {
    onDataChange(next);
    setCachedDashboard(next);
  }

  function trackBackgroundWrite<T>(promise: Promise<T>, onErrorRollback?: () => void) {
    setPendingWrites((n) => n + 1);
    promise
      .catch((err) => {
        if (onErrorRollback) onErrorRollback();
        notify(err instanceof Error ? err.message : 'Đồng bộ Google Sheets thất bại.', 'err');
      })
      .finally(() => {
        setPendingWrites((n) => Math.max(0, n - 1));
      });
  }

  async function doRefresh() {
    setRefreshing(true);
    try {
      await onRefresh();
      if (selectedAttDate !== todayDate) {
        const res = await fetchAttendanceByDateApi(token, selectedAttDate);
        setCustomDateRecords(res.records);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleChangeAttDate(newDate: string) {
    setSelectedAttDate(newDate);
    if (newDate === todayDate) {
      setCustomDateRecords(null);
      return;
    }
    setAttLoading(true);
    try {
      const res = await fetchAttendanceByDateApi(token, newDate);
      setCustomDateRecords(res.records);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được dữ liệu điểm danh ngày này.', 'err');
    } finally {
      setAttLoading(false);
    }
  }

  const activeAttRecords = selectedAttDate === todayDate ? attendanceToday : customDateRecords || [];

  const activeAttMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    activeAttRecords.forEach((r) => map.set(r.studentId, r));
    return map;
  }, [activeAttRecords]);

  const detailStudent = useMemo(
    () => (detailStudentId ? students.find((s) => s.id === detailStudentId) || null : null),
    [detailStudentId, students]
  );

  const scoredStudents = useMemo(
    () => students.map((s) => ({ ...s, score: computeStudentScore(s, config) })),
    [students, config]
  );

  const dashboardMetrics = useMemo(() => {
    const totalStudents = scoredStudents.length;
    const absentTodayList = attendanceToday.filter((r) => r.status === 'CP' || r.status === 'KP');
    const lateTodayList = attendanceToday.filter((r) => r.status === 'TRE');
    const absentCount = absentTodayList.length;
    const presentCount = Math.max(0, totalStudents - absentCount);
    const officersList = scoredStudents.filter((s) => isClassOfficer(s.tag));
    const unreadFeedbacks = feedbacks.filter((f) => f.status !== 'Đã phản hồi').length;
    const unreadVoices = studentVoices.filter((v) => v.status === 'Chưa xem').length;

    return {
      totalStudents,
      presentCount,
      absentCount,
      lateCount: lateTodayList.length,
      absentTodayList,
      lateTodayList,
      officersList,
      officerCount: officersList.length,
      unreadFeedbacks,
      unreadVoices,
    };
  }, [scoredStudents, attendanceToday, feedbacks, studentVoices]);

  const teamStats = useMemo(() => {
    const map = new Map<
      number,
      {
        to: number;
        name: string;
        members: typeof scoredStudents;
        avgScore: number;
        totalCong: number;
        totalTru: number;
      }
    >();

    scoredStudents.forEach((s) => {
      const existing = map.get(s.to) || {
        to: s.to,
        name: `Tổ ${s.to}`,
        members: [],
        avgScore: 0,
        totalCong: 0,
        totalTru: 0,
      };
      existing.members.push(s);
      existing.totalCong += s.cong;
      existing.totalTru += s.tru;
      map.set(s.to, existing);
    });

    return Array.from(map.values())
      .map((t) => ({
        ...t,
        avgScore:
          t.members.length > 0
            ? Math.round((t.members.reduce((acc, m) => acc + m.score, 0) / t.members.length) * 10) / 10
            : 100,
      }))
      .sort((a, b) => b.avgScore - a.avgScore);
  }, [scoredStudents]);

  const topStudents = useMemo(
    () => [...scoredStudents].sort((a, b) => b.score - a.score).slice(0, 5),
    [scoredStudents]
  );

  const attentionStudents = useMemo(
    () =>
      [...scoredStudents]
        .filter((s) => s.score < 100 || s.kp > 0 || s.tru >= 2)
        .sort((a, b) => a.score - b.score)
        .slice(0, 5),
    [scoredStudents]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoredStudents.filter((s) => {
      if (teamFilter === 'OFFICERS' && !isClassOfficer(s.tag)) return false;
      if (teamFilter !== 'ALL' && teamFilter !== 'OFFICERS' && String(s.to) !== teamFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.tag.toLowerCase().includes(q) ||
        s.fatherName.toLowerCase().includes(q) ||
        s.motherName.toLowerCase().includes(q) ||
        s.fatherPhone.includes(q) ||
        s.motherPhone.includes(q) ||
        s.studentPhone.includes(q)
      );
    });
  }, [scoredStudents, search, teamFilter]);

  const filteredAttendanceStudents = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (attTeamFilter !== 'ALL' && String(s.to) !== attTeamFilter) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
    });
  }, [students, attSearch, attTeamFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (logTypeFilter !== 'ALL' && l.type !== logTypeFilter) return false;
      if (!q) return true;
      return (
        l.studentName.toLowerCase().includes(q) ||
        l.reason.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q)
      );
    });
  }, [logs, logTypeFilter, logSearch]);

  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter((f) => {
      if (fbFilter === 'UNREAD') return f.status !== 'Đã phản hồi';
      if (fbFilter === 'REPLIED') return f.status === 'Đã phản hồi';
      return true;
    });
  }, [feedbacks, fbFilter]);

  const teamsList = useMemo(() => {
    const set = new Set(students.map((s) => s.to));
    return Array.from(set).sort((a, b) => a - b);
  }, [students]);

  // ============================================================================
  // MUTATIONS (OPTIMISTIC 0MS)
  // ============================================================================

  function handleSaveBulkOrg(updates: Array<{ id: string; to: number; tag: string }>) {
    const prev = data;
    const map = new Map(updates.map((u) => [u.id, u]));
    const nextStudents = students.map((s) => {
      const u = map.get(s.id);
      return u ? { ...s, to: u.to, tag: u.tag } : s;
    });
    applyLocalData({ ...data, students: nextStudents });
    notify(`Đã lưu phân công Tổ & Ban cán sự cho ${updates.length} học sinh lên Google Sheets!`);
    trackBackgroundWrite(bulkUpdateOrgApi(token, updates), () => applyLocalData(prev));
  }

  async function handleSaveBulkParentPins(updates: Array<{ id: string; pin: string }>) {
    const prev = data;
    const map = new Map(updates.map((u) => [u.id, u.pin]));
    const nextStudents = students.map((s) =>
      map.has(s.id) ? { ...s, pin: map.get(s.id) || '' } : s
    );
    applyLocalData({ ...data, students: nextStudents });
    try {
      await bulkUpdateParentPinsApi(token, updates);
      notify(`Đã lưu Mã Phụ huynh cho ${updates.length} học sinh lên Google Sheets!`);
    } catch (err) {
      applyLocalData(prev);
      notify(err instanceof Error ? err.message : 'Lưu Mã Phụ huynh thất bại.', 'err');
      throw err;
    }
  }

  function handleSaveSeatingChart(chart: SeatingChartConfig) {
    const prev = data;
    applyLocalData({ ...data, seatingChart: chart });
    notify('Đã lưu sơ đồ lớp học lên tab SoDoLop trên Google Sheets!');
    trackBackgroundWrite(saveSeatingChartApi(token, chart), () => applyLocalData(prev));
  }

  function handleVoicesUpdated(nextVoices: StudentVoice[]) {
    applyLocalData({ ...data, studentVoices: nextVoices });
  }

  function handleWeekConfigUpdated(nextConfig: typeof config) {
    applyLocalData({ ...data, config: nextConfig });
  }

  function handleWeekBackupSaved(backup: WeekBackupRecord, resetApplied: boolean) {
    const nextStudents = resetApplied
      ? students.map((s) => ({ ...s, cong: 0, tru: 0, cp: 0, kp: 0, tre: 0 }))
      : students;
    applyLocalData({
      ...data,
      students: nextStudents,
      weekBackups: [backup, ...(data.weekBackups || [])],
    });
  }

  function handleWeekBackupRestored(restoredStudents: Student[], safetyBackup: WeekBackupRecord) {
    applyLocalData({
      ...data,
      students: restoredStudents,
      weekBackups: [safetyBackup, ...(data.weekBackups || [])],
    });
  }

  function handleWeekBackupDeleted(backupId: string) {
    applyLocalData({
      ...data,
      weekBackups: (data.weekBackups || []).filter((b) => b.backupId !== backupId),
    });
  }

  function handleToggleAttendance(student: Student, nextStatus: AttendanceStatus) {
    const prevRecord = activeAttMap.get(student.id);
    const prevStatus: AttendanceStatus = prevRecord ? prevRecord.status : 'CO_MAT';
    if (prevStatus === nextStatus) return;

    const prevData = data;
    const prevCustom = customDateRecords;
    const nowStr = nowFormatted();

    const nextRecordsList =
      nextStatus === 'CO_MAT'
        ? activeAttRecords.filter((r) => r.studentId !== student.id)
        : [
            ...activeAttRecords.filter((r) => r.studentId !== student.id),
            {
              date: selectedAttDate,
              studentId: student.id,
              studentName: student.name,
              status: nextStatus,
              note: '',
              updatedAt: nowStr,
            },
          ];

    const statusToField: Partial<Record<AttendanceStatus, 'cp' | 'kp' | 'tre'>> = {
      CP: 'cp',
      KP: 'kp',
      TRE: 'tre',
    };
    const nextStudents = students.map((s) => {
      if (s.id !== student.id) return s;
      const copy = { ...s };
      const oldField = statusToField[prevStatus];
      const newField = statusToField[nextStatus];
      if (oldField) copy[oldField] = Math.max(0, copy[oldField] - 1);
      if (newField) copy[newField] = copy[newField] + 1;
      return copy;
    });

    if (selectedAttDate === todayDate) {
      applyLocalData({
        ...data,
        students: nextStudents,
        attendanceToday: nextRecordsList,
      });
    } else {
      setCustomDateRecords(nextRecordsList);
      applyLocalData({ ...data, students: nextStudents });
    }

    trackBackgroundWrite(
      setAttendanceApi(token, {
        date: selectedAttDate,
        studentId: student.id,
        status: nextStatus,
      }),
      () => {
        applyLocalData(prevData);
        if (selectedAttDate !== todayDate) setCustomDateRecords(prevCustom);
      }
    );
  }

  function executeEventOptimistic(
    targets: Student[],
    type: EventType,
    amount: number,
    reason: string
  ) {
    const prev = data;
    const field = EVENT_FIELD[type];
    const targetIds = new Set(targets.map((t) => t.id));
    const timeStr = nowFormatted();

    const actorRole = isAdmin ? 'GVCN' : data.user.tag || 'Ban cán sự';
    const optimisticLogs: ScoreLog[] = targets.map((s, idx) => ({
      logId: `LOG-TEMP-${Date.now()}-${idx}`,
      time: timeStr,
      week: activeWeek.label,
      studentId: s.id,
      studentName: s.name,
      to: s.to,
      type,
      amount,
      reason,
      actorRole,
      actorName: data.user.name,
    }));

    const nextStudents = students.map((s) =>
      targetIds.has(s.id) ? { ...s, [field]: s[field] + amount } : s
    );

    const nextData: DashboardData = {
      ...data,
      students: nextStudents,
      logs: [...optimisticLogs, ...logs],
    };

    applyLocalData(nextData);
    if (targets.length > 1) setSelectedIds([]);
    notify(`Đã ghi nhận "${EVENT_META[type].label}" cho ${targets.length} học sinh.`);

    if (targets.length === 1) {
      const tempId = optimisticLogs[0].logId;
      trackBackgroundWrite(
        addEventApi(token, { studentId: targets[0].id, type, amount, reason }).then((res) => {
          if (res?.log) {
            applyLocalData({
              ...nextData,
              logs: nextData.logs.map((l) => (l.logId === tempId ? res.log : l)),
            });
          }
        }),
        () => applyLocalData(prev)
      );
    } else {
      trackBackgroundWrite(
        bulkAddEventApi(token, {
          studentIds: targets.map((s) => s.id),
          type,
          amount,
          reason,
        }).then((res) => {
          if (res?.logs?.length) {
            const tempSet = new Set(optimisticLogs.map((l) => l.logId));
            applyLocalData({
              ...nextData,
              logs: [...res.logs.reverse(), ...nextData.logs.filter((l) => !tempSet.has(l.logId))],
            });
          }
        }),
        () => applyLocalData(prev)
      );
    }
  }

  function handleSaveStudent(payload: Partial<Student> & { name: string }) {
    const prev = data;
    const isEdit = Boolean(payload.id && students.some((s) => s.id === payload.id));
    const tempId =
      payload.id ||
      `HS${String(
        students.reduce((m, s) => {
          const n = parseInt(s.id.replace(/\D/g, ''), 10) || 0;
          return n < 100000 ? Math.max(m, n) : m;
        }, 0) + 1
      ).padStart(2, '0')}`;

    const digits = tempId.replace(/\D/g, '');
    const defaultPin =
      payload.pin || (digits.length >= 4 ? digits.slice(-4) : String(Math.floor(1000 + Math.random() * 9000)));

    const optimisticStudent: Student = isEdit
      ? { ...(students.find((s) => s.id === tempId) as Student), ...payload, id: tempId }
      : {
          id: tempId,
          name: payload.name,
          dob: payload.dob || '',
          gender: payload.gender || '',
          to: Number(payload.to || 1),
          tag: payload.tag || 'Thành viên',
          pin: defaultPin,
          fatherName: payload.fatherName || '',
          motherName: payload.motherName || '',
          fatherPhone: payload.fatherPhone || '',
          motherPhone: payload.motherPhone || '',
          studentPhone: payload.studentPhone || '',
          cong: 0, tru: 0, cp: 0, kp: 0, tre: 0,
          doan: payload.doan || '',
          note: payload.note || '',
        };

    const nextStudents = isEdit
      ? students.map((s) => (s.id === tempId ? optimisticStudent : s))
      : [...students, optimisticStudent];

    const nextData: DashboardData = { ...data, students: nextStudents };
    applyLocalData(nextData);
    notify(isEdit ? 'Đã cập nhật hồ sơ học sinh.' : 'Đã thêm học sinh mới.');

    trackBackgroundWrite(
      saveStudentApi(token, { ...payload, id: payload.id || tempId, pin: optimisticStudent.pin }).then(
        (saved) => {
          applyLocalData({
            ...nextData,
            students: nextData.students.map((s) => (s.id === tempId ? saved : s)),
          });
        }
      ),
      () => applyLocalData(prev)
    );
  }

  async function handleImportStudents(list: Array<Partial<Student> & { name: string }>) {
    try {
      const res = await importStudentsApi(token, list);
      if (res.students?.length) {
        applyLocalData({ ...data, students: [...students, ...res.students] });
      } else {
        await onRefresh();
      }
      notify(`Đã nhập thành công ${res.imported} học sinh vào Google Sheets!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi nhập danh sách.', 'err');
    }
  }

  function handleDeleteStudent(s: Student) {
    if (!window.confirm(`Xác nhận xóa học sinh "${s.name}" (${s.id}) khỏi danh sách lớp?`)) return;
    const prev = data;
    applyLocalData({ ...data, students: students.filter((x) => x.id !== s.id) });
    notify(`Đã xóa học sinh ${s.name}.`);
    trackBackgroundWrite(deleteStudentApi(token, s.id), () => applyLocalData(prev));
  }

  function handleUndoLog(log: ScoreLog) {
    if (!window.confirm('Xóa bản ghi này và hoàn lại điểm cho học sinh?')) return;
    const prev = data;
    const field = EVENT_FIELD[log.type];
    const nextStudents = field
      ? students.map((s) =>
          s.id === log.studentId ? { ...s, [field]: Math.max(0, s[field] - log.amount) } : s
        )
      : students;
    applyLocalData({
      ...data,
      students: nextStudents,
      logs: logs.filter((l) => l.logId !== log.logId),
    });
    notify('Đã hoàn tác bản ghi và cập nhật lại điểm.');
    trackBackgroundWrite(deleteLogApi(token, log.logId), () => applyLocalData(prev));
  }

  function handleReplyFeedback(feedbackId: string) {
    const reply = (replyDrafts[feedbackId] || '').trim();
    if (!reply) return;
    const prev = data;
    const nowStr = nowFormatted();
    applyLocalData({
      ...data,
      feedbacks: feedbacks.map((f) =>
        f.feedbackId === feedbackId
          ? { ...f, teacherReply: reply, status: 'Đã phản hồi', repliedAt: nowStr }
          : f
      ),
    });
    setReplyDrafts((d) => ({ ...d, [feedbackId]: '' }));
    notify('Đã gửi phản hồi tới phụ huynh.');
    trackBackgroundWrite(
      replyFeedbackApi(token, { feedbackId, teacherReply: reply, status: 'Đã phản hồi' }),
      () => applyLocalData(prev)
    );
  }

  function handleSaveAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annForm.title.trim() || !annForm.content.trim()) return;
    const prev = data;
    const tempId = `TB-TEMP-${Date.now()}`;
    const optimistic: Announcement = {
      id: tempId,
      time: nowFormatted(),
      title: annForm.title.trim(),
      content: annForm.content.trim(),
      category: annForm.category,
      pinned: annForm.pinned,
    };
    const nextAnns = [optimistic, ...announcements].sort(
      (a, b) => Number(b.pinned) - Number(a.pinned)
    );
    const nextData: DashboardData = { ...data, announcements: nextAnns };
    setAnnForm({ title: '', content: '', category: 'Chung', pinned: false });
    applyLocalData(nextData);
    notify('Đã đăng thông báo lên bảng tin lớp.');

    trackBackgroundWrite(
      saveAnnouncementApi(token, optimistic).then((saved) => {
        applyLocalData({
          ...nextData,
          announcements: nextData.announcements.map((a) => (a.id === tempId ? saved : a)),
        });
      }),
      () => applyLocalData(prev)
    );
  }

  function handleDeleteAnnouncement(ann: Announcement) {
    if (!window.confirm(`Xóa thông báo "${ann.title}"?`)) return;
    const prev = data;
    applyLocalData({
      ...data,
      announcements: announcements.filter((a) => a.id !== ann.id),
    });
    notify('Đã xóa thông báo.');
    trackBackgroundWrite(deleteAnnouncementApi(token, ann.id), () => applyLocalData(prev));
  }

  async function handleSaveBulkOfficerPins(updates: Array<{ id: string; officerPin: string }>) {
    const prev = data;
    const map = new Map(updates.map((u) => [u.id, u.officerPin]));
    const nextStudents = students.map((s) =>
      map.has(s.id) ? { ...s, officerPin: map.get(s.id) || '' } : s
    );
    applyLocalData({ ...data, students: nextStudents });
    try {
      await bulkUpdateOfficerPinsApi(token, updates);
      notify(`Đã lưu mật khẩu riêng cho ${updates.length} Ban cán sự lên Google Sheets!`);
    } catch (err) {
      applyLocalData(prev);
      notify(err instanceof Error ? err.message : 'Lưu mật khẩu Ban cán sự thất bại.', 'err');
      throw err;
    }
  }

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (cfgForm.adminPassword && cfgForm.adminPassword !== cfgForm.confirmAdminPassword) {
      notify('Mật khẩu GVCN mới và ô xác nhận chưa trùng khớp.', 'err');
      return;
    }
    const prev = data;
    const { adminPassword, confirmAdminPassword, ...publicPart } = cfgForm;
    void confirmAdminPassword;
    applyLocalData({ ...data, config: publicPart });
    setCfgForm((p) => ({ ...p, adminPassword: '', confirmAdminPassword: '' }));
    notify(
      adminPassword
        ? 'Đã đổi mật khẩu GVCN và lưu cấu hình lên Google Sheets!'
        : 'Đã lưu cấu hình vào tab CauHinh trên Google Sheets!'
    );
    trackBackgroundWrite(
      updateConfigApi(token, { ...publicPart, adminPassword }),
      () => applyLocalData(prev)
    );
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAllFiltered() {
    const filteredIds = filteredStudents.map((s) => s.id);
    const allSelected =
      filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...filteredIds])));
    }
  }

  const allNavItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    adminOnly?: boolean;
    hideForTeam?: boolean;
  }> = [
    {
      id: 'overview',
      label: isTeamOfficer ? `Tổng quan Tổ ${managedTeam}` : 'Tổng quan lớp',
      icon: LayoutDashboard,
    },
    {
      id: 'attendance',
      label: isTeamOfficer ? `Điểm danh Tổ ${managedTeam}` : 'Điểm danh hôm nay',
      icon: ClipboardCheck,
      badge: dashboardMetrics.absentCount > 0 ? dashboardMetrics.absentCount : undefined,
    },
    {
      id: 'students',
      label: isTeamOfficer ? `Thành viên Tổ ${managedTeam}` : 'Học sinh & Chấm điểm',
      icon: Users,
    },
    {
      id: 'org_board',
      label: 'Tổ & Ban cán sự (Kéo thả)',
      icon: Crown,
      adminOnly: true,
    },
    {
      id: 'seating',
      label: 'Sơ đồ lớp học',
      icon: LayoutGrid,
    },
    {
      id: 'student_voice',
      label: 'Góp ý & Cảm xúc HS',
      icon: MessageCircleHeart,
      badge: dashboardMetrics.unreadVoices > 0 ? dashboardMetrics.unreadVoices : undefined,
      adminOnly: true,
    },
    {
      id: 'teams',
      label: 'Thi đua Tổ',
      icon: Trophy,
      hideForTeam: true,
    },
    {
      id: 'weeks',
      label: 'Tuần học & Sao lưu',
      icon: CalendarRange,
      badge: (data.weekBackups || []).length > 0 ? (data.weekBackups || []).length : undefined,
      adminOnly: true,
    },
    {
      id: 'logs',
      label: isTeamOfficer ? `Nhật ký Tổ ${managedTeam}` : 'Nhật ký rèn luyện',
      icon: History,
    },
    {
      id: 'feedbacks',
      label: 'Phản hồi Phụ huynh',
      icon: MessageSquare,
      badge: dashboardMetrics.unreadFeedbacks > 0 ? dashboardMetrics.unreadFeedbacks : undefined,
      adminOnly: true,
    },
    { id: 'announcements', label: 'Thông báo lớp', icon: Bell },
    { id: 'settings', label: 'Cấu hình & Sheets', icon: Settings, adminOnly: true },
  ];

  const navItems = allNavItems.filter(
    (item) => (!item.adminOnly || isAdmin) && (!item.hideForTeam || !isTeamOfficer)
  );

  const isBusySyncing = syncing || refreshing || pendingWrites > 0;
  const mobilePrimaryTabs: Array<{
    id: NavTab;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'overview', shortLabel: 'Tổng quan', icon: LayoutDashboard },
    {
      id: 'attendance',
      shortLabel: 'Điểm danh',
      icon: ClipboardCheck,
      badge: dashboardMetrics.absentCount > 0 ? dashboardMetrics.absentCount : undefined,
    },
    { id: 'students', shortLabel: 'Học sinh', icon: Users },
    { id: 'seating', shortLabel: 'Sơ đồ', icon: LayoutGrid },
  ];
  const isSecondaryTabActive = !mobilePrimaryTabs.some((t) => t.id === tab);
  const secondaryUnreadBadge = isAdmin
    ? dashboardMetrics.unreadVoices + dashboardMetrics.unreadFeedbacks
    : 0;

  return (
    <div className="aurora-canvas relative flex min-h-dvh">
      {/* Ambient background floating aurora bokeh */}
      <div className="pointer-events-none fixed left-64 top-12 h-72 w-72 rounded-full bg-indigo-400/18 blur-3xl animate-aurora sm:h-96 sm:w-96" />
      <div className="pointer-events-none fixed bottom-10 right-16 h-72 w-72 rounded-full bg-sky-400/18 blur-3xl animate-aurora-delayed sm:h-96 sm:w-96" />

      {/* Desktop Deep Obsidian-Indigo Glass Sidebar */}
      <aside className="no-print glass-sidebar sticky top-0 hidden h-screen w-68 shrink-0 flex-col text-slate-100 lg:flex">
        <div className="relative overflow-hidden border-b border-white/10 p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-indigo-500/25 blur-2xl" />
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-indigo-950/60 ring-1 ring-white/25">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-white">
                Lớp {config.className}
              </h1>
              <p className="truncate text-[11px] text-slate-400">{config.schoolName}</p>
            </div>
          </div>
          <div className="relative z-10 mt-3.5 rounded-xl bg-white/8 px-3 py-2 text-xs ring-1 ring-white/12">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-300">
                {activeWeek.label}
                {activeWeek.totalWeeks > 0 ? `/${activeWeek.totalWeeks}` : ''}
              </span>
              <span className="text-[11px] text-slate-400">{config.schoolYear}</span>
            </div>
            {activeWeek.rangeDisplay && (
              <div className="mt-0.5 text-[10px] text-slate-400">{activeWeek.rangeDisplay}</div>
            )}
          </div>
          {!isAdmin && (
            <div className="relative z-10 mt-2 rounded-xl bg-purple-500/20 px-3 py-1.5 text-[11px] font-bold text-purple-200 ring-1 ring-purple-400/30">
              {isTeamOfficer
                ? `Phạm vi: Chỉ quản lý Tổ ${managedTeam}`
                : 'Phạm vi: Ban cán sự cả lớp'}
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13px] font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-indigo-500 via-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-950/50 ring-1 ring-white/25'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition ${
                      active ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span
                    className={`ml-1 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      active
                        ? 'bg-white text-indigo-700'
                        : 'bg-rose-500 text-white shadow-xs shadow-rose-900/40'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-white/10 p-4">
          {isAdmin && (
            <button
              onClick={onOpenApiModal}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/25 transition hover:bg-emerald-500/25"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <Database className="h-3.5 w-3.5" />
              Google Sheets Trực tuyến
            </button>
          )}

          <div className="flex items-center justify-between rounded-xl bg-white/8 px-3 py-2.5 ring-1 ring-white/10">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">{data.user.name}</p>
              <p className="text-[11px] text-slate-400">
                {isAdmin
                  ? 'Giáo viên Chủ nhiệm'
                  : isTeamOfficer
                    ? `Quản lý Tổ ${managedTeam}`
                    : 'Ban cán sự cả lớp'}
              </p>
            </div>
            <button
              onClick={onLogout}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Glass Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="glass-sidebar pt-safe pb-safe relative z-10 flex w-[84vw] max-w-xs flex-col text-slate-100 shadow-2xl">
            <div className="border-b border-white/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md ring-1 ring-white/25">
                    <GraduationCap className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-white">
                      Lớp {config.className} • {activeWeek.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {data.user.name} •{' '}
                      {isAdmin ? 'GVCN' : isTeamOfficer ? `Tổ ${managedTeam}` : 'BCS lớp'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
                  aria-label="Đóng menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {activeWeek.rangeDisplay && (
                <div className="mt-2.5 rounded-xl bg-white/8 px-3 py-1.5 text-[11px] font-medium text-indigo-200 ring-1 ring-white/10">
                  {activeWeek.rangeDisplay} • {config.schoolYear}
                </div>
              )}
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold ${
                      active
                        ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-md'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="ml-2 shrink-0 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-white/10 p-3.5">
              {isAdmin && (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenApiModal();
                  }}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/25"
                >
                  <Database className="h-3.5 w-3.5" /> Google Sheets Trực tuyến
                </button>
              )}
              <button
                onClick={onLogout}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-rose-500/20 py-2.5 text-xs font-bold text-rose-200 ring-1 ring-rose-400/30"
              >
                <LogOut className="h-4 w-4" /> Đăng xuất ({data.user.name})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="no-print glass-topbar pt-safe sticky top-0 z-20 flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="glass-soft flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-white lg:hidden"
              aria-label="Mở danh mục"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
                {navItems.find((i) => i.id === tab)?.label}
              </h2>
              <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                Lớp {config.className} • {activeWeek.label}
                <span className="hidden sm:inline">
                  {activeWeek.rangeDisplay ? ` (${activeWeek.rangeDisplay})` : ''} • {config.schoolName}
                </span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {pendingWrites > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/12 px-2.5 py-1 text-[10px] font-bold text-indigo-700 ring-1 ring-indigo-500/20 sm:px-3 sm:text-[11px]">
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span className="hidden sm:inline">Đang lưu Sheet...</span>
                <span className="sm:hidden">Lưu...</span>
              </span>
            )}
            <button
              onClick={doRefresh}
              disabled={refreshing}
              className="glass-soft inline-flex h-9 min-w-[36px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-700 transition hover:bg-white sm:h-auto sm:px-3 sm:py-2"
              title="Đồng bộ Google Sheets"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-indigo-600 ${isBusySyncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Đồng bộ Sheet</span>
            </button>
            {isAdmin && (
              <button
                onClick={() => exportStudentsToCsv(students, config)}
                className="inline-flex h-9 min-w-[36px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-2.5 text-xs font-bold text-white shadow-md shadow-emerald-500/25 transition hover:brightness-105 sm:h-auto sm:px-3.5 sm:py-2"
                title="Xuất bảng điểm Excel (.CSV)"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Xuất Excel</span>
              </button>
            )}
          </div>
        </header>

        {toast && (
          <div className="no-print mx-3.5 mt-3 sm:mx-6 sm:mt-4">
            <div
              className={`glass-card flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-bold sm:px-4 sm:py-3 sm:text-sm ${
                toast.type === 'ok'
                  ? 'border-emerald-300 text-emerald-700'
                  : 'border-rose-300 text-rose-700'
              }`}
            >
              {toast.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        <main className="flex-1 px-3.5 py-4 pb-24 sm:p-6 lg:pb-6">
          {/* ============================================================== */}
          {/* TAB 1: PRO ANALYTICS & GLASS OVERVIEW                          */}
          {/* ============================================================== */}
          {tab === 'overview' && (
            <AnalyticsOverview
              config={config}
              isAdmin={isAdmin}
              isTeamOfficer={isTeamOfficer}
              managedTeam={managedTeam}
              todayDate={todayDate}
              scoredStudents={scoredStudents}
              attendanceToday={attendanceToday}
              logs={logs}
              moods={moods}
              studentVoices={studentVoices}
              teamStats={teamStats}
              dashboardMetrics={dashboardMetrics}
              topStudents={topStudents}
              attentionStudents={attentionStudents}
              onNavigate={(nextTab) => setTab(nextTab)}
              onFilterStudents={(f) => setTeamFilter(f)}
              onSelectStudent={(id) => setDetailStudentId(id)}
            />
          )}

          {/* ============================================================== */}
          {/* TAB 2: ĐIỂM DANH HÔM NAY */}
          {/* ============================================================== */}
          {tab === 'attendance' && (
            <div className="space-y-3.5 sm:space-y-4">
              <div className="glass-card space-y-3 rounded-3xl p-3.5 sm:p-4">
                <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <div className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-700">
                    <Calendar className="h-4 w-4 shrink-0 text-indigo-600" />
                    <input
                      type="date"
                      value={selectedAttDate}
                      onChange={(e) => handleChangeAttDate(e.target.value)}
                      className="w-full bg-transparent font-bold outline-none sm:w-auto"
                    />
                  </div>
                  <div className="relative flex-1 sm:min-w-[200px] sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={attSearch}
                      onChange={(e) => setAttSearch(e.target.value)}
                      placeholder="Tìm tên học sinh..."
                      className="glass-input min-h-[42px] w-full rounded-xl py-2 pl-9 pr-3 text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  {!isTeamOfficer && (
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                      <button
                        onClick={() => setAttTeamFilter('ALL')}
                        className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          attTeamFilter === 'ALL'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Tất cả
                      </button>
                      {teamsList.map((t) => (
                        <button
                          key={t}
                          onClick={() => setAttTeamFilter(String(t))}
                          className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            attTeamFilter === String(t)
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          Tổ {t}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:text-xs">
                    <span className="rounded-xl bg-emerald-50 px-2 py-1.5 text-emerald-700 ring-1 ring-emerald-200 sm:rounded-full sm:px-3 sm:py-1">
                      Có mặt:{' '}
                      {students.length -
                        activeAttRecords.filter((r) => r.status === 'CP' || r.status === 'KP').length}
                    </span>
                    <span className="rounded-xl bg-amber-50 px-2 py-1.5 text-amber-700 ring-1 ring-amber-200 sm:rounded-full sm:px-3 sm:py-1">
                      Vắng:{' '}
                      {activeAttRecords.filter((r) => r.status === 'CP' || r.status === 'KP').length}
                    </span>
                    <span className="rounded-xl bg-orange-50 px-2 py-1.5 text-orange-700 ring-1 ring-orange-200 sm:rounded-full sm:px-3 sm:py-1">
                      Trễ: {activeAttRecords.filter((r) => r.status === 'TRE').length}
                    </span>
                  </div>
                </div>
              </div>

              {attLoading ? (
                <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500">
                  Đang tải điểm danh ngày {selectedAttDate}...
                </div>
              ) : (
                <div className="glass-card overflow-hidden rounded-3xl">
                  <div className="divide-y divide-slate-100">
                    {filteredAttendanceStudents.map((s, idx) => {
                      const rec = activeAttMap.get(s.id);
                      const status: AttendanceStatus = rec ? rec.status : 'CO_MAT';
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col justify-between gap-2.5 px-3.5 py-3 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:gap-3 sm:px-4"
                        >
                          <div className="flex min-w-0 items-start gap-2.5 sm:items-center sm:gap-3">
                            <span className="mt-0.5 w-6 shrink-0 text-center text-xs font-bold text-slate-400 sm:mt-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <button
                                onClick={() => setDetailStudentId(s.id)}
                                className="text-left text-sm font-bold text-slate-900 hover:text-indigo-600"
                              >
                                {s.name}
                              </button>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-500">
                                <span>
                                  {isAdmin ? `${s.id} • ` : ''}Tổ {s.to}
                                </span>
                                {isAdmin && s.fatherPhone && (
                                  <a
                                    href={`tel:${s.fatherPhone.replace(/\s+/g, '')}`}
                                    onClick={(e) => e.stopPropagation()}
                                    title={s.fatherName ? `Cha: ${s.fatherName}` : 'Gọi Cha'}
                                    className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 ring-1 ring-blue-200/70 transition hover:bg-blue-100"
                                  >
                                    <Phone className="h-2.5 w-2.5" /> Cha: {s.fatherPhone}
                                  </a>
                                )}
                                {isAdmin && s.motherPhone && (
                                  <a
                                    href={`tel:${s.motherPhone.replace(/\s+/g, '')}`}
                                    onClick={(e) => e.stopPropagation()}
                                    title={s.motherName ? `Mẹ: ${s.motherName}` : 'Gọi Mẹ'}
                                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200/70 transition hover:bg-rose-100"
                                  >
                                    <Phone className="h-2.5 w-2.5" /> Mẹ: {s.motherPhone}
                                  </a>
                                )}
                                {isAdmin && s.studentPhone && (
                                  <a
                                    href={`tel:${s.studentPhone.replace(/\s+/g, '')}`}
                                    onClick={(e) => e.stopPropagation()}
                                    title={`SĐT cá nhân: ${s.name}`}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200/70 transition hover:bg-emerald-100"
                                  >
                                    <Phone className="h-2.5 w-2.5" /> HS: {s.studentPhone}
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-1.5 sm:flex sm:shrink-0 sm:items-center">
                            {ATTENDANCE_STATUSES.map((st) => {
                              const meta = ATTENDANCE_META[st];
                              const active = status === st;
                              return (
                                <button
                                  key={st}
                                  onClick={() => handleToggleAttendance(s, st)}
                                  className={`min-h-[38px] rounded-xl px-2 py-1.5 text-center text-xs font-bold transition active:scale-95 sm:min-h-[34px] sm:px-3 ${
                                    active
                                      ? meta.activeClass
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {meta.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: STUDENTS & QUICK SCORING */}
          {/* ============================================================== */}
          {tab === 'students' && (
            <div className="space-y-3.5 sm:space-y-4">
              <div className="glass-card space-y-3 rounded-3xl p-3.5 sm:p-4">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <div className="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={
                        isAdmin
                          ? 'Tìm tên HS, mã HS, phụ huynh, SĐT...'
                          : 'Tìm tên học sinh, chức vụ...'
                      }
                      className="glass-input min-h-[42px] w-full rounded-xl py-2 pl-9 pr-3 text-xs outline-none"
                    />
                  </div>
                  {!isTeamOfficer && (
                    <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
                      <button
                        onClick={() => setTeamFilter('ALL')}
                        className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          teamFilter === 'ALL'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Tất cả ({students.length})
                      </button>
                      <button
                        onClick={() => setTeamFilter('OFFICERS')}
                        className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                          teamFilter === 'OFFICERS'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                        }`}
                      >
                        Ban cán sự ({dashboardMetrics.officerCount})
                      </button>
                      {teamsList.map((t) => (
                        <button
                          key={t}
                          onClick={() => setTeamFilter(String(t))}
                          className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold ${
                            teamFilter === String(t)
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          Tổ {t}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                    <button
                      onClick={() => setParentPinsOpen(true)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                    >
                      <KeyRound className="h-3.5 w-3.5 shrink-0" /> Setup Mã PH
                    </button>
                    <button
                      onClick={() => setShowPins((v) => !v)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-white"
                    >
                      {showPins ? <EyeOff className="h-3.5 w-3.5 shrink-0" /> : <Eye className="h-3.5 w-3.5 shrink-0" />}
                      {showPins ? 'Ẩn Mã PH' : 'Hiện Mã PH'}
                    </button>
                    <button
                      onClick={() => setImportOpen(true)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                    >
                      <Upload className="h-3.5 w-3.5 shrink-0" /> Nhập Excel
                    </button>
                    <button
                      onClick={() => setStudentFormState({ open: true, student: null })}
                      className="btn-glass-primary inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                    >
                      <UserPlus className="h-3.5 w-3.5 shrink-0" /> Thêm HS
                    </button>
                  </div>
                )}
              </div>

              {selectedIds.length > 0 && (
                <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-white shadow-lg shadow-indigo-900/25 lg:bottom-4">
                  <span className="text-xs font-bold">Đã chọn {selectedIds.length} học sinh</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() =>
                        setEventModalState({
                          open: true,
                          students: students.filter((s) => selectedIds.includes(s.id)),
                          initialType: 'CONG',
                        })
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white px-3.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> Ghi điểm hàng loạt
                    </button>
                    <button
                      onClick={() => setSelectedIds([])}
                      className="min-h-[36px] rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
              )}

              {/* MOBILE NATIVE CARD LIST (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filteredStudents.length > 0 && (
                  <div className="flex items-center justify-between px-1 text-xs font-semibold text-slate-600">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={
                          filteredStudents.length > 0 &&
                          filteredStudents.every((s) => selectedIds.includes(s.id))
                        }
                        onChange={toggleSelectAllFiltered}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span>Chọn tất cả ({filteredStudents.length} HS)</span>
                    </label>
                    <span className="text-[11px] text-slate-400">Chạm tên để xem hồ sơ</span>
                  </div>
                )}

                {filteredStudents.map((s) => {
                  const tier = getConductTier(s.score);
                  const officer = isClassOfficer(s.tag);
                  return (
                    <div key={s.id} className="glass-card rounded-2xl p-3.5">
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex min-w-0 flex-1 items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(s.id)}
                            onChange={() => toggleSelect(s.id)}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                          />
                          <button
                            onClick={() => setDetailStudentId(s.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-sm font-extrabold text-slate-900">
                              {s.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-700">
                                Tổ {s.to}
                              </span>
                              <span
                                className={
                                  officer
                                    ? 'rounded bg-purple-50 px-1.5 py-0.5 font-bold text-purple-700'
                                    : ''
                                }
                              >
                                {s.tag}
                              </span>
                              {s.dob && <span>• {s.dob}</span>}
                            </div>
                            {isAdmin && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                                <span>Mã HS: {s.id}</span>
                                {showPins && s.pin && (
                                  <span className="rounded bg-amber-50 px-1.5 py-0.5 font-bold text-amber-700">
                                    Mã PH: {s.pin}
                                  </span>
                                )}
                              </div>
                            )}
                          </button>
                        </div>

                        <div className="shrink-0 text-right">
                          <span
                            className={`tabular-nums inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold ${tier.badgeClass}`}
                          >
                            {s.score} đ
                          </span>
                        </div>
                      </div>

                      {isAdmin && (s.fatherPhone || s.motherPhone || s.studentPhone) && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                          {s.fatherPhone && (
                            <a
                              href={`tel:${s.fatherPhone.replace(/\s+/g, '')}`}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700 ring-1 ring-blue-200/70"
                            >
                              <Phone className="h-3 w-3 shrink-0" /> Cha: {s.fatherPhone}
                            </a>
                          )}
                          {s.motherPhone && (
                            <a
                              href={`tel:${s.motherPhone.replace(/\s+/g, '')}`}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200/70"
                            >
                              <Phone className="h-3 w-3 shrink-0" /> Mẹ: {s.motherPhone}
                            </a>
                          )}
                          {s.studentPhone && (
                            <a
                              href={`tel:${s.studentPhone.replace(/\s+/g, '')}`}
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200/70"
                            >
                              <Phone className="h-3 w-3 shrink-0" /> HS: {s.studentPhone}
                            </a>
                          )}
                        </div>
                      )}

                      {/* Mini stats row */}
                      <div className="mt-2.5 grid grid-cols-5 gap-1 rounded-xl bg-slate-900/[0.03] px-2 py-1.5 text-center text-[10px] font-bold">
                        <div className="text-emerald-700">+{s.cong} Cộng</div>
                        <div className="text-rose-600">-{s.tru} Trừ</div>
                        <div className="text-amber-700">{s.cp} CP</div>
                        <div className="text-red-600">{s.kp} KP</div>
                        <div className="text-orange-600">{s.tre} Trễ</div>
                      </div>

                      {/* Thumb-friendly action bar */}
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <button
                          onClick={() => executeEventOptimistic([s], 'CONG', 1, 'Cộng điểm nhanh')}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 active:scale-95"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" /> +1
                        </button>
                        <button
                          onClick={() => executeEventOptimistic([s], 'TRU', 1, 'Trừ điểm nhanh')}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 ring-1 ring-rose-200 active:scale-95"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" /> -1
                        </button>
                        <button
                          onClick={() =>
                            setEventModalState({
                              open: true,
                              students: [s],
                              initialType: 'CONG',
                            })
                          }
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200/70"
                        >
                          <MoreHorizontal className="h-4 w-4" /> Ghi
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => setStudentFormState({ open: true, student: s })}
                              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
                              title="Sửa hồ sơ"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(s)}
                              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-rose-50/70 text-rose-600"
                              title="Xóa học sinh"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}

                {filteredStudents.length === 0 && (
                  <p className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
                    Không tìm thấy học sinh phù hợp bộ lọc.
                  </p>
                )}
              </div>

              {/* DESKTOP TABLE (md+) */}
              <div className="glass-card hidden overflow-hidden rounded-3xl md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200/70 bg-slate-900/[0.03] text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="w-10 px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={
                              filteredStudents.length > 0 &&
                              filteredStudents.every((s) => selectedIds.includes(s.id))
                            }
                            onChange={toggleSelectAllFiltered}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                        </th>
                        <th className="px-3 py-3">Học sinh</th>
                        <th className="px-3 py-3">Ngày sinh & Liên hệ</th>
                        <th className="px-2 py-3 text-center">Tổ</th>
                        <th className="px-2 py-3 text-center text-emerald-700">+Cộng</th>
                        <th className="px-2 py-3 text-center text-rose-700">-Trừ</th>
                        <th className="px-2 py-3 text-center text-amber-700">CP/KP/Trễ</th>
                        <th className="px-3 py-3 text-center">Điểm RL</th>
                        {isAdmin && showPins && <th className="px-3 py-3 text-center">Mã PH</th>}
                        <th className="px-3 py-3 text-right">Chấm nhanh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudents.map((s) => {
                        const tier = getConductTier(s.score);
                        const officer = isClassOfficer(s.tag);
                        return (
                          <tr key={s.id} className="transition hover:bg-slate-50/90">
                            <td className="px-3 py-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(s.id)}
                                onChange={() => toggleSelect(s.id)}
                                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                              />
                            </td>
                            <td className="px-3 py-3">
                              <button
                                onClick={() => setDetailStudentId(s.id)}
                                className="group text-left"
                              >
                                <div className="font-bold text-slate-900 group-hover:text-indigo-600">
                                  {s.name}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                                  {isAdmin && (
                                    <>
                                      <span className="text-slate-400">{s.id}</span>
                                      <span>•</span>
                                    </>
                                  )}
                                  <span
                                    className={
                                      officer
                                        ? 'rounded bg-purple-50 px-1.5 py-0.2 font-bold text-purple-700'
                                        : ''
                                    }
                                  >
                                    {s.tag}
                                  </span>
                                </div>
                              </button>
                            </td>
                            <td className="px-3 py-3 text-[11px] text-slate-600">
                              <div className="font-medium text-slate-700">{s.dob || '—'}</div>
                              {isAdmin && (
                                <div className="mt-1 flex flex-col gap-1">
                                  {s.fatherPhone && (
                                    <a
                                      href={`tel:${s.fatherPhone.replace(/\s+/g, '')}`}
                                      className="inline-flex w-fit items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700 ring-1 ring-blue-200/70 transition hover:bg-blue-100"
                                      title={s.fatherName ? `Cha: ${s.fatherName}` : 'Gọi Cha'}
                                    >
                                      <Phone className="h-2.5 w-2.5 shrink-0" />
                                      <span>Cha: {s.fatherPhone}</span>
                                    </a>
                                  )}
                                  {s.motherPhone && (
                                    <a
                                      href={`tel:${s.motherPhone.replace(/\s+/g, '')}`}
                                      className="inline-flex w-fit items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200/70 transition hover:bg-rose-100"
                                      title={s.motherName ? `Mẹ: ${s.motherName}` : 'Gọi Mẹ'}
                                    >
                                      <Phone className="h-2.5 w-2.5 shrink-0" />
                                      <span>Mẹ: {s.motherPhone}</span>
                                    </a>
                                  )}
                                  {s.studentPhone && (
                                    <a
                                      href={`tel:${s.studentPhone.replace(/\s+/g, '')}`}
                                      className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200/70 transition hover:bg-emerald-100"
                                      title={`SĐT cá nhân: ${s.name}`}
                                    >
                                      <Phone className="h-2.5 w-2.5 shrink-0" />
                                      <span>HS: {s.studentPhone}</span>
                                    </a>
                                  )}
                                  {!s.fatherPhone && !s.motherPhone && !s.studentPhone && (
                                    <span className="text-[10px] text-slate-400">Chưa có SĐT</span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-2 py-3 text-center font-semibold text-slate-700">
                              Tổ {s.to}
                            </td>
                            <td className="px-2 py-3 text-center font-bold text-emerald-600">
                              {s.cong}
                            </td>
                            <td className="px-2 py-3 text-center font-bold text-rose-600">
                              {s.tru}
                            </td>
                            <td className="px-2 py-3 text-center font-medium text-slate-600">
                              <span className="text-amber-600">{s.cp}</span> /{' '}
                              <span className="font-bold text-red-600">{s.kp}</span> /{' '}
                              <span className="text-orange-600">{s.tre}</span>
                            </td>
                            <td className="px-3 py-3 text-center">
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-extrabold ${tier.badgeClass}`}
                              >
                                {s.score}
                              </span>
                            </td>
                            {isAdmin && showPins && (
                              <td className="px-3 py-3 text-center font-bold text-amber-700">
                                {s.pin}
                              </td>
                            )}
                            <td className="px-3 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() =>
                                    executeEventOptimistic([s], 'CONG', 1, 'Cộng điểm nhanh')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 active:scale-95"
                                  title="Cộng nhanh 1 điểm tức thì"
                                >
                                  <ThumbsUp className="h-3 w-3" /> +1
                                </button>
                                <button
                                  onClick={() =>
                                    executeEventOptimistic([s], 'TRU', 1, 'Trừ điểm nhanh')
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 active:scale-95"
                                  title="Trừ nhanh 1 điểm tức thì"
                                >
                                  <ThumbsDown className="h-3 w-3" /> -1
                                </button>
                                <button
                                  onClick={() =>
                                    setEventModalState({
                                      open: true,
                                      students: [s],
                                      initialType: 'CONG',
                                    })
                                  }
                                  className="rounded-lg bg-slate-100 p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                                  title="Ghi lý do chi tiết / Điểm danh"
                                >
                                  <MoreHorizontal className="h-3.5 w-3.5" />
                                </button>
                                {isAdmin && (
                                  <>
                                    <button
                                      onClick={() => setStudentFormState({ open: true, student: s })}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                                      title="Sửa hồ sơ"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteStudent(s)}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                      title="Xóa học sinh"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredStudents.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-500">
                    Không tìm thấy học sinh phù hợp bộ lọc.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: KÉO THẢ CHIA TỔ & PHÂN CÔNG BAN CÁN SỰ (GVCN) */}
          {/* ============================================================== */}
          {tab === 'org_board' && isAdmin && (
            <TeamRolesBoard
              students={students}
              onSaveBulkOrg={handleSaveBulkOrg}
              onSaveBulkOfficerPins={handleSaveBulkOfficerPins}
            />
          )}

          {/* ============================================================== */}
          {/* TAB 5: SƠ ĐỒ LỚP HỌC TỰ SETUP (KÉO THẢ) */}
          {/* ============================================================== */}
          {tab === 'seating' && (
            <SeatingChart
              students={students}
              attendanceToday={attendanceToday}
              initialChart={data.seatingChart}
              canEdit={isAdmin || isClassOfficerUser}
              canSyncTeams={isAdmin}
              classNameLabel={config.className}
              onSaveChart={handleSaveSeatingChart}
              onSyncTeamsByColumn={handleSaveBulkOrg}
            />
          )}

          {/* ============================================================== */}
          {/* TAB 6: GÓP Ý ("ĐIỀU EM MUỐN NÓI") & CẢM XÚC HỌC SINH (GVCN) */}
          {/* ============================================================== */}
          {tab === 'student_voice' && isAdmin && (
            <AdminVoiceInbox
              token={token}
              voices={studentVoices}
              moods={moods}
              todayDate={todayDate}
              onVoiceUpdated={handleVoicesUpdated}
            />
          )}

          {/* ============================================================== */}
          {/* TAB 7: THI ĐUA TỔ */}
          {/* ============================================================== */}
          {tab === 'teams' && !isTeamOfficer && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {teamStats.map((t, index) => (
                <div
                  key={t.to}
                  className="glass-card rounded-3xl p-5"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl text-base font-extrabold text-white shadow-sm ${
                          index === 0
                            ? 'bg-gradient-to-br from-amber-400 to-orange-500'
                            : index === 1
                              ? 'bg-gradient-to-br from-slate-400 to-slate-500'
                              : index === 2
                                ? 'bg-gradient-to-br from-amber-700 to-amber-800'
                                : 'bg-indigo-600'
                        }`}
                      >
                        #{index + 1}
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900">{t.name}</h3>
                        <p className="text-xs text-slate-500">
                          {t.members.length} thành viên • Cộng: +{t.totalCong} • Trừ: -{t.totalTru}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-indigo-700">{t.avgScore}</div>
                      <div className="text-[11px] font-semibold text-slate-400">Điểm TB</div>
                    </div>
                  </div>

                  <div className="mt-3 divide-y divide-slate-100">
                    {t.members
                      .sort((a, b) => b.score - a.score)
                      .map((m) => (
                        <div
                          key={m.id}
                          onClick={() => setDetailStudentId(m.id)}
                          className="flex cursor-pointer items-center justify-between py-2 text-xs hover:text-indigo-600"
                        >
                          <div>
                            <span className="font-semibold text-slate-800">{m.name}</span>
                            <span className="ml-2 text-[11px] text-slate-400">{m.tag}</span>
                          </div>
                          <span className="font-bold text-slate-700">{m.score} đ</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 7B: TUẦN HỌC TỰ ĐỘNG & SAO LƯU BACKUP (GVCN)               */}
          {/* ============================================================== */}
          {tab === 'weeks' && isAdmin && (
            <WeekScheduleBackup
              token={token}
              data={data}
              onConfigUpdated={handleWeekConfigUpdated}
              onBackupSaved={handleWeekBackupSaved}
              onBackupRestored={handleWeekBackupRestored}
              onBackupDeleted={handleWeekBackupDeleted}
              onNotify={notify}
            />
          )}

          {/* ============================================================== */}
          {/* TAB 8: LOGS */}
          {/* ============================================================== */}
          {tab === 'logs' && (
            <div className="space-y-3.5 sm:space-y-4">
              <div className="glass-card grid grid-cols-1 gap-2.5 rounded-3xl p-3.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-4">
                <div className="relative flex-1 sm:min-w-[220px] sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Tìm học sinh, lý do, người ghi..."
                    className="glass-input min-h-[42px] w-full rounded-xl py-2 pl-9 pr-3 text-xs outline-none"
                  />
                </div>
                <select
                  value={logTypeFilter}
                  onChange={(e) => setLogTypeFilter(e.target.value)}
                  className="glass-input min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                >
                  <option value="ALL">Tất cả loại ghi nhận</option>
                  {(Object.keys(EVENT_META) as EventType[]).map((k) => (
                    <option key={k} value={k}>
                      {EVENT_META[k].label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mobile Timeline Card List (< md) */}
              <div className="space-y-2.5 md:hidden">
                {filteredLogs.map((l) => {
                  const m = EVENT_META[l.type] || EVENT_META.CONG;
                  return (
                    <div key={l.logId} className="glass-card rounded-2xl p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.badgeClass}`}>
                          {m.label} x{l.amount}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {l.time} • {l.week}
                        </span>
                      </div>
                      <div className="mt-2 font-bold text-slate-900">
                        {l.studentName}{' '}
                        <span className="font-normal text-slate-400">(Tổ {l.to})</span>
                      </div>
                      <p className="mt-1 text-slate-700">{l.reason}</p>
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                        <span>
                          <strong className="text-slate-700">{l.actorRole}:</strong> {l.actorName}
                        </span>
                        {isAdmin && (
                          <button
                            onClick={() => handleUndoLog(l)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Undo2 className="h-3 w-3" /> Hoàn tác
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredLogs.length === 0 && (
                  <p className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
                    Chưa có bản ghi nhật ký nào.
                  </p>
                )}
              </div>

              {/* Desktop Table (md+) */}
              <div className="glass-card hidden overflow-hidden rounded-3xl md:block">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200/70 bg-slate-900/[0.03] text-[11px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Thời gian</th>
                        <th className="px-4 py-3">Học sinh</th>
                        <th className="px-4 py-3">Loại</th>
                        <th className="px-4 py-3">Nội dung chi tiết</th>
                        <th className="px-4 py-3">Người ghi</th>
                        {isAdmin && <th className="px-4 py-3 text-right">Hoàn tác</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLogs.map((l) => {
                        const m = EVENT_META[l.type] || EVENT_META.CONG;
                        return (
                          <tr key={l.logId} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                              <div>{l.time}</div>
                              <div className="text-[10px] text-slate-400">{l.week}</div>
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {l.studentName}
                              <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                                (Tổ {l.to})
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${m.badgeClass}`}>
                                {m.label} x{l.amount}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{l.reason}</td>
                            <td className="px-4 py-3 text-slate-500">
                              <span className="font-semibold text-slate-700">{l.actorRole}:</span>{' '}
                              {l.actorName}
                            </td>
                            {isAdmin && (
                              <td className="px-4 py-3 text-right">
                                <button
                                  onClick={() => handleUndoLog(l)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Undo2 className="h-3 w-3" /> Hoàn tác
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredLogs.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-500">
                    Chưa có bản ghi nhật ký nào.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 9: PARENT FEEDBACKS (GVCN) */}
          {/* ============================================================== */}
          {tab === 'feedbacks' && isAdmin && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'ALL' as const, label: `Tất cả (${feedbacks.length})` },
                  { id: 'UNREAD' as const, label: `Chờ phản hồi (${dashboardMetrics.unreadFeedbacks})` },
                  {
                    id: 'REPLIED' as const,
                    label: `Đã phản hồi (${feedbacks.length - dashboardMetrics.unreadFeedbacks})`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFbFilter(f.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      fbFilter === f.id
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredFeedbacks.length === 0 ? (
                <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
                  Chưa có phản hồi phụ huynh nào.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredFeedbacks.map((fb) => (
                    <div
                      key={fb.feedbackId}
                      className="glass-card rounded-3xl p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            PHHS {fb.studentName}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                            {fb.studentId}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">{fb.time}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              fb.status === 'Đã phản hồi'
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                            }`}
                          >
                            {fb.status}
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800">
                        {fb.parentMsg}
                      </p>

                      {fb.teacherReply && (
                        <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs">
                          <div className="font-bold text-indigo-800">
                            Phản hồi của bạn ({fb.repliedAt}):
                          </div>
                          <p className="mt-1 text-slate-700">{fb.teacherReply}</p>
                        </div>
                      )}

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={replyDrafts[fb.feedbackId] || ''}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [fb.feedbackId]: e.target.value,
                            }))
                          }
                          placeholder={
                            fb.teacherReply
                              ? 'Cập nhật lại câu trả lời cho phụ huynh...'
                              : 'Nhập nội dung trả lời phụ huynh...'
                          }
                          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                        />
                        <button
                          onClick={() => handleReplyFeedback(fb.feedbackId)}
                          disabled={!(replyDrafts[fb.feedbackId] || '').trim()}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Gửi trả lời
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 10: ANNOUNCEMENTS */}
          {/* ============================================================== */}
          {tab === 'announcements' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {isAdmin && (
                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleSaveAnnouncement}
                    className="space-y-4 glass-card rounded-3xl p-5"
                  >
                    <h3 className="text-sm font-bold text-slate-900">Đăng thông báo mới</h3>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Tiêu đề *
                      </label>
                      <input
                        type="text"
                        required
                        value={annForm.title}
                        onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                        placeholder="VD: Lịch họp phụ huynh, lịch kiểm tra..."
                        className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-slate-700">
                          Phân loại
                        </label>
                        <select
                          value={annForm.category}
                          onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none"
                        >
                          <option value="Chung">Chung</option>
                          <option value="Học tập">Học tập</option>
                          <option value="Họp phụ huynh">Họp phụ huynh</option>
                          <option value="Phong trào">Phong trào</option>
                          <option value="Khẩn">Khẩn</option>
                        </select>
                      </div>
                      <div className="flex items-end pb-1.5">
                        <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={annForm.pinned}
                            onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                          />
                          Ghim lên đầu trang
                        </label>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nội dung chi tiết *
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={annForm.content}
                        onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                        placeholder="Nhập nội dung thông báo gửi tới lớp và phụ huynh..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-indigo-500 focus:bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="btn-glass-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold"
                    >
                      <Plus className="h-4 w-4" />
                      Đăng thông báo
                    </button>
                  </form>
                </div>
              )}

              <div className={isAdmin ? 'space-y-3 lg:col-span-7' : 'space-y-3 lg:col-span-12'}>
                {announcements.length === 0 ? (
                  <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
                    Chưa có thông báo nào.
                  </div>
                ) : (
                  announcements.map((a) => (
                    <div
                      key={a.id}
                      className="glass-card rounded-3xl p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {a.pinned && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                              <Pin className="h-3 w-3" /> Ghim
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                            {a.category}
                          </span>
                          <span className="text-xs text-slate-400">{a.time}</span>
                        </div>
                        {isAdmin && (
                          <button
                            onClick={() => handleDeleteAnnouncement(a)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <h4 className="mt-2 text-sm font-bold text-slate-900">{a.title}</h4>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                        {a.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 11: SETTINGS (GVCN) */}
          {/* ============================================================== */}
          {tab === 'settings' && isAdmin && (
            <form onSubmit={handleSaveConfig} className="max-w-3xl space-y-4 sm:space-y-6">
              <div className="glass-card rounded-3xl p-4 sm:p-6">
                <h3 className="text-base font-bold text-slate-900">Thông tin lớp học (tab CauHinh)</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mọi thay đổi ở đây được đồng bộ thẳng vào tab <strong>CauHinh</strong> trên Google Sheet.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Tên trường</label>
                    <input
                      type="text"
                      value={cfgForm.schoolName}
                      onChange={(e) => setCfgForm({ ...cfgForm, schoolName: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Tên lớp</label>
                    <input
                      type="text"
                      value={cfgForm.className}
                      onChange={(e) => setCfgForm({ ...cfgForm, className: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Năm học</label>
                    <input
                      type="text"
                      value={cfgForm.schoolYear}
                      onChange={(e) => setCfgForm({ ...cfgForm, schoolYear: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Tuần hiện tại{' '}
                      {activeWeek.totalWeeks > 0 && (
                        <button
                          type="button"
                          onClick={() => setTab('weeks')}
                          className="ml-1 font-bold text-indigo-600 hover:underline"
                        >
                          (Đổi lịch ngày học →)
                        </button>
                      )}
                    </label>
                    <input
                      type="text"
                      value={cfgForm.currentWeek}
                      onChange={(e) => setCfgForm({ ...cfgForm, currentWeek: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Họ tên GVCN</label>
                    <input
                      type="text"
                      value={cfgForm.teacherName}
                      onChange={(e) => setCfgForm({ ...cfgForm, teacherName: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">SĐT liên hệ GVCN</label>
                    <input
                      type="text"
                      value={cfgForm.teacherPhone}
                      onChange={(e) => setCfgForm({ ...cfgForm, teacherPhone: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="glass-card rounded-3xl p-4 sm:p-6">
                <h3 className="text-base font-bold text-slate-900">Công thức tính điểm rèn luyện</h3>
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { key: 'baseScore' as const, label: 'Điểm gốc' },
                    { key: 'weightCong' as const, label: '+ Điểm cộng' },
                    { key: 'weightTru' as const, label: '- Điểm trừ' },
                    { key: 'weightCp' as const, label: '- Nghỉ CP' },
                    { key: 'weightKp' as const, label: '- Nghỉ KP' },
                    { key: 'weightTre' as const, label: '- Đi trễ' },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        {f.label}
                      </label>
                      <input
                        type="number"
                        value={cfgForm[f.key]}
                        onChange={(e) => setCfgForm({ ...cfgForm, [f.key]: e.target.value })}
                        className="glass-input w-full rounded-xl px-3 py-2 text-sm font-bold outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card rounded-3xl p-4 sm:p-6">
                <h3 className="text-base font-bold text-slate-900">
                  Bảo mật & Quản lý 3 hệ thống Mật khẩu
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Đổi mật khẩu tài khoản GVCN, mật khẩu riêng từng Ban cán sự và mã đăng nhập từng Phụ huynh ngay tại đây.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Email GVCN</label>
                    <input
                      type="email"
                      value={cfgForm.adminEmail || ''}
                      onChange={(e) => setCfgForm({ ...cfgForm, adminEmail: e.target.value })}
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Mật khẩu GVCN mới
                    </label>
                    <div className="relative">
                      <input
                        type={showAdminPass ? 'text' : 'password'}
                        value={cfgForm.adminPassword}
                        onChange={(e) => setCfgForm({ ...cfgForm, adminPassword: e.target.value })}
                        placeholder="Để trống nếu giữ nguyên"
                        className="glass-input w-full rounded-xl py-2 pl-3 pr-9 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPass((v) => !v)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showAdminPass ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nhập lại mật khẩu GVCN mới
                    </label>
                    <input
                      type={showAdminPass ? 'text' : 'password'}
                      value={cfgForm.confirmAdminPassword}
                      onChange={(e) =>
                        setCfgForm({ ...cfgForm, confirmAdminPassword: e.target.value })
                      }
                      placeholder="Xác nhận mật khẩu mới"
                      className="glass-input w-full rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>

                {/* Quick jump cards for per-officer & per-parent passwords */}
                <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200/60 pt-4 sm:grid-cols-2">
                  <div className="glass-soft flex flex-col justify-between gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:p-4">
                    <div>
                      <div className="text-xs font-bold text-purple-900">
                        Mật khẩu riêng từng Ban cán sự ({dashboardMetrics.officerCount})
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Mỗi Lớp trưởng, Lớp phó, Tổ trưởng có 1 mật khẩu riêng biệt.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOfficerPinsOpen(true)}
                      className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Đổi MK BCS
                    </button>
                  </div>

                  <div className="glass-soft flex flex-col justify-between gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:p-4">
                    <div>
                      <div className="text-xs font-bold text-amber-900">
                        Mã đăng nhập Phụ huynh ({students.length} HS)
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Thiết lập hoặc tạo mới mã đăng nhập riêng cho từng phụ huynh.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setParentPinsOpen(true)}
                      className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Đổi Mã PH
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={onOpenApiModal}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 sm:w-auto"
                >
                  <Database className="h-4 w-4 text-emerald-600" />
                  Đổi URL Google Apps Script
                </button>
                <button
                  type="submit"
                  className="btn-glass-primary inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold sm:w-auto"
                >
                  <Save className="h-4 w-4" />
                  Lưu toàn bộ cấu hình
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* Mobile Frosted Fixed Bottom Navigation Bar (< lg) */}
      <nav
        aria-label="Điều hướng nhanh điện thoại"
        className="no-print glass-bottom-nav pb-safe fixed inset-x-0 bottom-0 z-30 lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1.5 pt-1.5">
          {mobilePrimaryTabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                  active ? 'text-indigo-700' : 'text-slate-500'
                }`}
              >
                <span
                  className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                    active ? 'bg-indigo-600/12 text-indigo-700' : ''
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                  {item.badge ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
              isSecondaryTabActive || mobileMenuOpen ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <span
              className={`relative flex h-7 w-11 items-center justify-center rounded-full transition ${
                isSecondaryTabActive || mobileMenuOpen ? 'bg-indigo-600/12 text-indigo-700' : ''
              }`}
            >
              <Menu className="h-[18px] w-[18px]" />
              {secondaryUnreadBadge > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white">
                  {secondaryUnreadBadge}
                </span>
              )}
            </span>
            <span className="truncate">Thêm</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <QuickEventModal
        open={eventModalState.open}
        students={eventModalState.students}
        initialType={eventModalState.initialType}
        showStudentId={isAdmin}
        onClose={() => setEventModalState({ open: false, students: [] })}
        onSubmit={(type, amount, reason) =>
          executeEventOptimistic(eventModalState.students, type, amount, reason)
        }
      />

      {isAdmin && (
        <>
          <StudentFormModal
            open={studentFormState.open}
            student={studentFormState.student}
            onClose={() => setStudentFormState({ open: false, student: null })}
            onSave={handleSaveStudent}
          />

          <BulkImportModal
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImport={handleImportStudents}
          />

          <ParentPinsModal
            open={parentPinsOpen}
            students={students}
            onClose={() => setParentPinsOpen(false)}
            onSaveBulkPins={handleSaveBulkParentPins}
          />

          <OfficerPinsModal
            open={officerPinsOpen}
            students={students}
            onClose={() => setOfficerPinsOpen(false)}
            onSaveBulkOfficerPins={handleSaveBulkOfficerPins}
          />
        </>
      )}

      <StudentDetailModal
        student={detailStudent}
        config={config}
        logs={logs}
        showStudentId={isAdmin}
        onClose={() => setDetailStudentId(null)}
      />
    </div>
  );
};

export default AdminDashboard;
