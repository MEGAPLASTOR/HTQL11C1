export type UserRole = 'admin' | 'officer' | 'student' | 'parent';

export type OfficerScope = 'class' | 'team';

export type EventType = 'CONG' | 'TRU' | 'CP' | 'KP' | 'TRE';

export type AttendanceStatus = 'CO_MAT' | 'CP' | 'KP' | 'TRE';

export type VoiceTopic =
  | 'Học tập'
  | 'Bạn bè'
  | 'Gia đình'
  | 'Tâm lý và cảm xúc'
  | 'Ý kiến đóng góp'
  | 'Khác';

export type MoodType = 'Rất vui' | 'Vui vẻ' | 'Bình thường' | 'Buồn' | 'Mệt mỏi';

export interface ClassConfig {
  schoolName: string;
  className: string;
  schoolYear: string;
  teacherName: string;
  teacherPhone: string;
  currentWeek: string;
  termStartDate?: string;
  termEndDate?: string;
  autoWeek?: string;
  adminEmail?: string;
  officerPassword?: string;
  baseScore: string;
  weightCong: string;
  weightTru: string;
  weightCp: string;
  weightKp: string;
  weightTre: string;
}

export interface SchoolWeekInfo {
  weekNumber: number;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  rangeDisplay: string; // dd/MM - dd/MM/yyyy
  status: 'past' | 'current' | 'upcoming';
}

export interface WeekBackupStudentSnapshot {
  id: string;
  name: string;
  to: number;
  tag: string;
  cong: number;
  tru: number;
  cp: number;
  kp: number;
  tre: number;
  score: number;
  note: string;
}

export interface WeekBackupTeamSummary {
  to: number;
  name: string;
  count: number;
  avgScore: number;
  cong: number;
  tru: number;
}

export interface WeekBackupRecord {
  backupId: string;
  weekNumber: number;
  weekLabel: string;
  startDate: string;
  endDate: string;
  savedAt: string;
  savedBy: string;
  note: string;
  totalStudents: number;
  avgScore: number;
  totalCong: number;
  totalTru: number;
  totalAbsent: number;
  topTeam: string;
  students: WeekBackupStudentSnapshot[];
  teams: WeekBackupTeamSummary[];
  logsCount: number;
  resetApplied?: boolean;
}

export interface Student {
  id: string;
  name: string;
  dob: string;
  gender: string;
  to: number;
  tag: string;
  pin: string;
  fatherName: string;
  motherName: string;
  fatherPhone: string;
  motherPhone: string;
  studentPhone: string;
  cong: number;
  tru: number;
  cp: number;
  kp: number;
  tre: number;
  doan: string;
  note: string;
  officerPin?: string;
}

export interface AttendanceRecord {
  date: string;
  studentId: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
  updatedAt: string;
}

export interface SeatingChartConfig {
  cols: number;
  rows: number;
  seatsPerDesk: number;
  /** key: `${col}-${row}-${seatIdx}`, value: studentId */
  seats: Record<string, string>;
}

export interface StudentVoice {
  id: string;
  time: string;
  topic: VoiceTopic | string;
  content: string;
  anonymous: boolean;
  studentId: string;
  studentName: string;
  status: string;
  teacherReply: string;
  repliedAt: string;
}

export interface MoodRecord {
  id: string;
  date: string;
  time: string;
  studentId: string;
  studentName: string;
  mood: MoodType | string;
  note: string;
}

export interface PublicStudentItem {
  id: string;
  name: string;
  to: number;
  tag: string;
}

export interface ScoreLog {
  logId: string;
  time: string;
  week: string;
  studentId: string;
  studentName: string;
  to: number;
  type: EventType;
  amount: number;
  reason: string;
  actorRole: string;
  actorName: string;
}

export interface ParentFeedback {
  feedbackId: string;
  time: string;
  studentId: string;
  studentName: string;
  parentMsg: string;
  teacherReply: string;
  status: string;
  repliedAt: string;
}

export interface Announcement {
  id: string;
  time: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
}

export interface UserSession {
  token: string;
  user: {
    role: UserRole;
    scope?: OfficerScope;
    managedTeam?: number | null;
    tag?: string;
    name: string;
    email?: string;
    studentId?: string;
  };
}

export interface LoginResult extends UserSession {
  dashboard?: DashboardData;
  parentPortal?: ParentPortalData;
}

export interface PublicInfo {
  config: ClassConfig;
  studentDirectory: PublicStudentItem[];
  announcements: Announcement[];
}

export interface DashboardData {
  role: 'admin' | 'officer';
  scope?: OfficerScope;
  managedTeam?: number | null;
  user: {
    role: 'admin' | 'officer';
    scope?: OfficerScope;
    managedTeam?: number | null;
    tag?: string;
    studentId?: string;
    name: string;
    email?: string;
  };
  config: ClassConfig;
  todayDate: string;
  attendanceToday: AttendanceRecord[];
  students: Student[];
  logs: ScoreLog[];
  feedbacks: ParentFeedback[];
  announcements: Announcement[];
  seatingChart?: SeatingChartConfig;
  studentVoices?: StudentVoice[];
  moods?: MoodRecord[];
  weekBackups?: WeekBackupRecord[];
}

export interface ParentPortalData {
  portalRole?: 'student' | 'parent';
  config: ClassConfig;
  student: Student;
  stats: {
    score: number;
    rank: number;
    totalStudents: number;
    classAverage: number;
  };
  logs: ScoreLog[];
  feedbacks: ParentFeedback[];
  announcements: Announcement[];
  myVoices?: StudentVoice[];
  todayMood?: MoodRecord | null;
}
