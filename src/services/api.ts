import type {
  Announcement,
  AttendanceRecord,
  AttendanceStatus,
  ClassConfig,
  DashboardData,
  EventType,
  LoginResult,
  MoodRecord,
  ParentFeedback,
  ParentPortalData,
  PublicInfo,
  ScoreLog,
  SeatingChartConfig,
  Student,
  StudentVoice,
  UserRole,
  UserSession,
  WeekBackupRecord,
} from '../types';
import { verifyScriptLockPassword } from '../utils/scriptLock';

const GAS_URL_STORAGE_KEY = 'class_gas_api_url_v1';
const SESSION_STORAGE_KEY = 'class_user_session_v4';
const CACHE_PREFIX = 'class_swr_cache_v4_';

export const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbyrNzmxeAxZ6u0akkBrMCMG7828C7bmMovbMHU_DcP5Nv6p2z6SrSn23rEWCgTJO85X/exec';

export function getGasApiUrl(): string {
  const fromStorage = localStorage.getItem(GAS_URL_STORAGE_KEY)?.trim();
  if (fromStorage) return fromStorage;
  const fromEnv = (import.meta.env.VITE_GAS_API_URL || '').trim();
  if (fromEnv) return fromEnv;
  return DEFAULT_GAS_API_URL;
}

export function isUsingCustomGasApiUrl(): boolean {
  return Boolean(localStorage.getItem(GAS_URL_STORAGE_KEY)?.trim());
}

export function setCustomGasApiUrl(url: string, unlockPassword: string): void {
  if (!verifyScriptLockPassword(unlockPassword)) {
    throw new Error('Mật khẩu mở khóa cấu hình Apps Script không chính xác.');
  }
  const cleaned = url.trim();
  if (!cleaned) {
    localStorage.removeItem(GAS_URL_STORAGE_KEY);
  } else {
    localStorage.setItem(GAS_URL_STORAGE_KEY, cleaned);
  }
  clearSwrCaches();
}

export function hasGasApiUrl(): boolean {
  return Boolean(getGasApiUrl());
}

export function getSavedSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserSession;
    if (!['admin', 'officer', 'student', 'parent'].includes(parsed.user?.role)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: UserSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

// ============================================================================
// SWR LOCAL CACHE
// ============================================================================

function cacheScope(): string {
  const url = getGasApiUrl();
  return url ? btoa(url).slice(0, 24) : 'none';
}

function readCache<T>(name: string): T | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${cacheScope()}_${name}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache<T>(name: string, data: T): void {
  try {
    localStorage.setItem(`${CACHE_PREFIX}${cacheScope()}_${name}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSwrCaches(): void {
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith('class_swr_cache_') || k.startsWith('class_demo_')) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // ignore
  }
}

export function getCachedPublicInfo(): PublicInfo | null {
  return readCache<PublicInfo>('public');
}

export function setCachedPublicInfo(data: PublicInfo): void {
  writeCache('public', data);
}

export function getCachedDashboard(cacheKey = 'admin'): DashboardData | null {
  return readCache<DashboardData>(`dashboard_${cacheKey}`);
}

export function setCachedDashboard(data: DashboardData, cacheKey?: string): void {
  const key = cacheKey || (data.role === 'admin' ? 'admin' : `officer_${data.user.studentId || ''}`);
  writeCache(`dashboard_${key}`, data);
}

export function getCachedParentPortal(studentId?: string): ParentPortalData | null {
  if (!studentId) return null;
  return readCache<ParentPortalData>(`parent_${studentId}`);
}

export function setCachedParentPortal(studentId: string, data: ParentPortalData): void {
  writeCache(`parent_${studentId}`, data);
}

export function nowFormatted(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayIsoLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function callGas<T>(
  action: string,
  payload: Record<string, unknown> = {},
  token = ''
): Promise<T> {
  const url = getGasApiUrl();
  if (!url) throw new Error('Chưa cấu hình URL Google Apps Script.');

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, payload }),
  });

  if (!response.ok) {
    throw new Error(`Lỗi kết nối Google Sheets (HTTP ${response.status}).`);
  }

  const json = (await response.json()) as { ok: boolean; data?: T; error?: string };
  if (!json.ok) {
    throw new Error(json.error || 'Yêu cầu tới Google Sheets thất bại.');
  }
  return json.data as T;
}

export async function testGasConnection(url: string): Promise<{ status: string; time: string }> {
  const sep = url.includes('?') ? '&' : '?';
  const response = await fetch(`${url.trim()}${sep}action=ping`);
  if (!response.ok) {
    throw new Error(`Không kết nối được URL (HTTP ${response.status}).`);
  }
  const json = (await response.json()) as {
    ok: boolean;
    data?: { status: string; time: string };
    error?: string;
  };
  if (!json.ok || !json.data) {
    throw new Error(json.error || 'Phản hồi không đúng định dạng Apps Script API.');
  }
  return json.data;
}

// ============================================================================
// LIVE GOOGLE SHEETS API FUNCTIONS
// ============================================================================

export async function fetchPublicInfo(): Promise<PublicInfo> {
  const url = getGasApiUrl();
  if (!url) throw new Error('Chưa cấu hình URL Google Apps Script.');
  const sep = url.includes('?') ? '&' : '?';
  const response = await fetch(`${url}${sep}action=getPublicInfo`);
  if (!response.ok) throw new Error(`Lỗi tải dữ liệu lớp (HTTP ${response.status}).`);
  const json = (await response.json()) as { ok: boolean; data?: PublicInfo; error?: string };
  if (!json.ok || !json.data) throw new Error(json.error || 'Không tải được dữ liệu lớp.');
  setCachedPublicInfo(json.data);
  return json.data;
}

export async function loginApi(params: {
  role: UserRole;
  email?: string;
  password?: string;
  officerPassword?: string;
  studentId?: string;
  studentCode?: string;
  pin?: string;
}): Promise<LoginResult> {
  const res = await callGas<LoginResult>('login', params);
  if (res.dashboard) setCachedDashboard(res.dashboard);
  if (res.parentPortal && res.user.studentId) {
    setCachedParentPortal(`${res.user.role}_${res.user.studentId}`, res.parentPortal);
  }
  return res;
}

export async function fetchDashboard(token: string): Promise<DashboardData> {
  const data = await callGas<DashboardData>('getDashboard', {}, token);
  setCachedDashboard(data);
  return data;
}

export async function fetchParentPortal(token: string): Promise<ParentPortalData> {
  const data = await callGas<ParentPortalData>('getParentPortal', {}, token);
  const rolePrefix = data.portalRole || 'parent';
  setCachedParentPortal(`${rolePrefix}_${data.student.id}`, data);
  return data;
}

export async function fetchAttendanceByDateApi(
  token: string,
  date: string
): Promise<{ date: string; records: AttendanceRecord[] }> {
  return callGas<{ date: string; records: AttendanceRecord[] }>(
    'getAttendanceByDate',
    { date },
    token
  );
}

export async function setAttendanceApi(
  token: string,
  payload: { date: string; studentId: string; status: AttendanceStatus; note?: string }
): Promise<AttendanceRecord> {
  return callGas<AttendanceRecord>('setAttendance', payload, token);
}

export async function bulkUpdateOrgApi(
  token: string,
  updates: Array<{ id: string; to?: number; tag?: string }>
): Promise<{ updated: number }> {
  return callGas<{ updated: number }>('bulkUpdateOrg', { updates }, token);
}

export async function bulkUpdateParentPinsApi(
  token: string,
  updates: Array<{ id: string; pin: string }>
): Promise<{ updated: number }> {
  return callGas<{ updated: number }>('bulkUpdateParentPins', { updates }, token);
}

export async function bulkUpdateOfficerPinsApi(
  token: string,
  updates: Array<{ id: string; officerPin: string }>
): Promise<{ updated: number }> {
  return callGas<{ updated: number }>('bulkUpdateOfficerPins', { updates }, token);
}

export async function saveSeatingChartApi(
  token: string,
  chart: SeatingChartConfig
): Promise<SeatingChartConfig> {
  return callGas<SeatingChartConfig>('saveSeatingChart', { ...chart }, token);
}

export async function submitStudentVoiceApi(
  token: string,
  payload: { topic: string; content: string; anonymous: boolean }
): Promise<StudentVoice> {
  return callGas<StudentVoice>('submitStudentVoice', payload, token);
}

export async function replyStudentVoiceApi(
  token: string,
  payload: { id: string; teacherReply: string; status?: string }
): Promise<{ id: string; status: string; teacherReply: string; repliedAt: string }> {
  return callGas('replyStudentVoice', payload, token);
}

export async function submitMoodApi(
  token: string,
  payload: { mood: string; note: string }
): Promise<MoodRecord> {
  return callGas<MoodRecord>('submitMood', payload, token);
}

export async function addEventApi(
  token: string,
  payload: { studentId: string; type: EventType; amount: number; reason: string }
): Promise<{ log: ScoreLog }> {
  return callGas<{ log: ScoreLog }>('addEvent', payload, token);
}

export async function bulkAddEventApi(
  token: string,
  payload: { studentIds: string[]; type: EventType; amount: number; reason: string }
): Promise<{ count: number; logs: ScoreLog[] }> {
  return callGas<{ count: number; logs: ScoreLog[] }>('bulkAddEvent', payload, token);
}

export async function deleteLogApi(token: string, logId: string): Promise<void> {
  await callGas('deleteLog', { logId }, token);
}

export async function saveStudentApi(
  token: string,
  payload: Partial<Student> & { name: string }
): Promise<Student> {
  return callGas<Student>('saveStudent', payload, token);
}

export async function importStudentsApi(
  token: string,
  students: Array<Partial<Student> & { name: string }>
): Promise<{ imported: number; students?: Student[] }> {
  return callGas<{ imported: number; students?: Student[] }>('importStudents', { students }, token);
}

export async function deleteStudentApi(token: string, id: string): Promise<void> {
  await callGas('deleteStudent', { id }, token);
}

export async function submitFeedbackApi(token: string, parentMsg: string): Promise<ParentFeedback> {
  return callGas<ParentFeedback>('submitFeedback', { parentMsg }, token);
}

export async function replyFeedbackApi(
  token: string,
  payload: { feedbackId: string; teacherReply: string; status?: string }
): Promise<{ feedbackId: string; teacherReply: string; status: string; repliedAt: string }> {
  return callGas('replyFeedback', payload, token);
}

export async function saveAnnouncementApi(
  token: string,
  payload: Partial<Announcement> & { title: string; content: string }
): Promise<Announcement> {
  return callGas<Announcement>('saveAnnouncement', payload, token);
}

export async function deleteAnnouncementApi(token: string, id: string): Promise<void> {
  await callGas('deleteAnnouncement', { id }, token);
}

export async function updateConfigApi(
  token: string,
  payload: Partial<ClassConfig> & { adminPassword?: string; officerPassword?: string }
): Promise<ClassConfig> {
  return callGas<ClassConfig>('updateConfig', payload, token);
}

export async function saveWeekBackupApi(
  token: string,
  payload: {
    weekNumber: number;
    weekLabel: string;
    startDate: string;
    endDate: string;
    note?: string;
    resetScores?: boolean;
  }
): Promise<WeekBackupRecord> {
  return callGas<WeekBackupRecord>('saveWeekBackup', payload, token);
}

export async function restoreWeekBackupApi(
  token: string,
  backupId: string
): Promise<{
  restoredCount: number;
  restoredFrom: string;
  safetyBackup: WeekBackupRecord;
  students: Student[];
}> {
  return callGas('restoreWeekBackup', { backupId }, token);
}

export async function deleteWeekBackupApi(token: string, backupId: string): Promise<void> {
  await callGas('deleteWeekBackup', { backupId }, token);
}
