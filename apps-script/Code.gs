/**
 * ============================================================================
 * HỆ THỐNG QUẢN TRỊ LỚP HỌC SỐ — GOOGLE APPS SCRIPT BACKEND (FULL FEATURE)
 * ============================================================================
 * 10 tab trên Google Sheets:
 * - CauHinh: Thông tin lớp 11C1, GVCN, lịch ngày học & tính tuần tự động, công thức điểm
 * - HocSinh: Hồ sơ 48 học sinh thật + Tổ + Chức vụ Ban cán sự + Điểm
 * - DiemDanh: Điểm danh từng ngày (CO_MAT / CP / KP / TRE)
 * - LichSuDiem: Nhật ký cộng/trừ điểm & chuyên cần
 * - PhanHoiPH: Phản hồi Phụ huynh - GVCN
 * - ThongBao: Bảng tin & thông báo lớp
 * - SoDoLop: Sơ đồ chỗ ngồi tự setup (kéo thả)
 * - GopYHS: Hộp thư "Điều em muốn nói" của học sinh (hỗ trợ ẩn danh)
 * - CamXucHS: Cảm xúc mỗi ngày "Hôm nay em thế nào?"
 * - LuuTruTuan: Lưu trữ & Backup dữ liệu từng tuần (hỗ trợ xem lại & khôi phục)
 *
 * Phân quyền:
 * - admin (GVCN): Toàn quyền cả lớp
 * - officer_class (Lớp trưởng / Lớp phó / Bí thư / Thủ quỹ): Quản lý điểm danh & chấm điểm cả lớp
 * - officer_team (Tổ trưởng / Tổ phó): CHỈ quản lý điểm danh & chấm điểm đúng Tổ của mình
 * - parent (Phụ huynh / Học sinh): Tra cứu cá nhân, gửi phản hồi PH, gửi "Điều em muốn nói" & cảm xúc
 */

const FALLBACK_SPREADSHEET_ID = '1aGG8knmMOf3f_eZOKnl78rFss5NAh1l68a-J5RMVSEY';

const SHEET_NAMES = {
  CONFIG: 'CauHinh',
  STUDENTS: 'HocSinh',
  ATTENDANCE: 'DiemDanh',
  LOGS: 'LichSuDiem',
  FEEDBACKS: 'PhanHoiPH',
  ANNOUNCEMENTS: 'ThongBao',
  SEATING: 'SoDoLop',
  VOICE: 'GopYHS',
  MOODS: 'CamXucHS',
  WEEK_BACKUPS: 'LuuTruTuan',
};

const HEADERS = {
  CONFIG: ['Key', 'Value', 'MoTa'],
  STUDENTS: [
    'id',
    'name',
    'dob',
    'gender',
    'to',
    'tag',
    'pin',
    'fatherName',
    'motherName',
    'fatherPhone',
    'motherPhone',
    'studentPhone',
    'cong',
    'tru',
    'cp',
    'kp',
    'tre',
    'doan',
    'note',
    'officerPin',
  ],
  ATTENDANCE: ['date', 'studentId', 'studentName', 'status', 'note', 'updatedAt'],
  LOGS: [
    'logId',
    'time',
    'week',
    'studentId',
    'studentName',
    'to',
    'type',
    'amount',
    'reason',
    'actorRole',
    'actorName',
  ],
  FEEDBACKS: [
    'feedbackId',
    'time',
    'studentId',
    'studentName',
    'parentMsg',
    'teacherReply',
    'status',
    'repliedAt',
  ],
  ANNOUNCEMENTS: ['id', 'time', 'title', 'content', 'category', 'pinned'],
  SEATING: ['Key', 'Value'],
  VOICE: [
    'id',
    'time',
    'topic',
    'content',
    'anonymous',
    'studentId',
    'studentName',
    'status',
    'teacherReply',
    'repliedAt',
  ],
  MOODS: ['id', 'date', 'time', 'studentId', 'studentName', 'mood', 'note'],
  WEEK_BACKUPS: [
    'backupId',
    'weekNumber',
    'weekLabel',
    'startDate',
    'endDate',
    'savedAt',
    'savedBy',
    'note',
    'totalStudents',
    'avgScore',
    'totalCong',
    'totalTru',
    'totalAbsent',
    'topTeam',
    'snapshotJson',
  ],
};

const SECRET_CONFIG_KEYS = ['adminPassword', 'officerPassword', 'tokenSecret', 'gvbmCode'];
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const PUBLIC_CACHE_KEY = 'class_public_info_v5';
const PUBLIC_CACHE_TTL_SEC = 60;

let _cachedSS = null;
let _cachedConfig = null;

// ============================================================================
// 1. KHỞI TẠO BẢNG & MENU GOOGLE SHEETS
// ============================================================================

function setupSheets() {
  const ss = getSpreadsheet_();

  const configSheet = ensureSheet_(ss, SHEET_NAMES.CONFIG, HEADERS.CONFIG, '#1e3a8a');
  if (configSheet.getLastRow() < 2) {
    const defaultConfig = [
      ['schoolName', 'Trường THCS & THPT Bình Sơn', 'Tên trường hiển thị trên web'],
      ['className', '11C1', 'Tên lớp học'],
      ['schoolYear', '2025 - 2026', 'Năm học'],
      ['teacherName', 'Giáo viên Chủ nhiệm', 'Họ tên Giáo viên Chủ nhiệm'],
      ['teacherPhone', '', 'Số điện thoại liên hệ GVCN'],
      ['currentWeek', 'Tuần 1', 'Tuần học hiện tại'],
      ['termStartDate', "'2025-09-08", 'Ngày bắt đầu năm học / học kỳ (YYYY-MM-DD)'],
      ['termEndDate', "'2026-05-31", 'Ngày kết thúc năm học / học kỳ (YYYY-MM-DD)'],
      ['autoWeek', 'true', 'Tự động tính tuần hiện tại theo ngày học (true/false)'],
      ['adminEmail', 'thoaimyn80@gmail.com', 'Email đăng nhập GVCN trên web'],
      ['adminPassword', 'Admin@123', 'Mật khẩu đăng nhập GVCN (hãy đổi ngay)'],
      ['officerPassword', 'BCS@11C1', 'Mật khẩu đăng nhập mục Ban cán sự (do GVCN cấp và thay đổi)'],
      ['baseScore', '100', 'Điểm rèn luyện gốc ban đầu'],
      ['weightCong', '2', 'Hệ số cộng mỗi lần Điểm cộng'],
      ['weightTru', '2', 'Hệ số trừ mỗi lần Điểm trừ'],
      ['weightCp', '1', 'Hệ số trừ mỗi lần Nghỉ có phép'],
      ['weightKp', '5', 'Hệ số trừ mỗi lần Nghỉ không phép'],
      ['weightTre', '2', 'Hệ số trừ mỗi lần Đi trễ'],
      ['tokenSecret', Utilities.getUuid(), 'Khóa bí mật ký phiên đăng nhập (không chia sẻ)'],
    ];
    configSheet.getRange(2, 1, defaultConfig.length, 3).setValues(defaultConfig);
  }

  ensureSheet_(ss, SHEET_NAMES.STUDENTS, HEADERS.STUDENTS, '#0f766e');
  ensureSheet_(ss, SHEET_NAMES.ATTENDANCE, HEADERS.ATTENDANCE, '#0369a1');
  ensureSheet_(ss, SHEET_NAMES.LOGS, HEADERS.LOGS, '#4338ca');
  ensureSheet_(ss, SHEET_NAMES.FEEDBACKS, HEADERS.FEEDBACKS, '#b45309');
  ensureSheet_(ss, SHEET_NAMES.ANNOUNCEMENTS, HEADERS.ANNOUNCEMENTS, '#be123c');
  ensureSheet_(ss, SHEET_NAMES.SEATING, HEADERS.SEATING, '#0f172a');
  ensureSheet_(ss, SHEET_NAMES.VOICE, HEADERS.VOICE, '#db2777');
  ensureSheet_(ss, SHEET_NAMES.MOODS, HEADERS.MOODS, '#7c3aed');
  ensureSheet_(ss, SHEET_NAMES.WEEK_BACKUPS, HEADERS.WEEK_BACKUPS, '#312e81');

  invalidateCache_();
  try {
    SpreadsheetApp.getUi().alert('Đã kiểm tra và khởi tạo đủ 10 tab dữ liệu lớp học!');
  } catch (e) {}
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('🎓 Quản trị Lớp học')
      .addItem('1. Kiểm tra / Tạo đủ 10 tab chuẩn', 'setupSheets')
      .addItem('2. Cấp mã PIN cho học sinh chưa có PIN', 'generateMissingPins')
      .addItem('3. Chốt & Sao lưu dữ liệu Tuần hiện tại (Backup)', 'menuQuickBackupCurrentWeek')
      .addSeparator()
      .addItem('4. Reset điểm cộng/trừ & chuyên cần về 0 (Đầu kỳ mới)', 'confirmResetScores')
      .addToUi();
  } catch (e) {}
}

function menuQuickBackupCurrentWeek() {
  const config = getConfigMap_();
  const weekInfo = resolveActiveWeekInfo_(config);
  const res = createWeekBackupInternal_(
    {
      weekNumber: weekInfo.weekNumber,
      weekLabel: weekInfo.weekLabel,
      startDate: weekInfo.startDate,
      endDate: weekInfo.endDate,
      note: 'Sao lưu nhanh từ menu Google Sheets',
      resetScores: false,
    },
    { role: 'admin', name: config.teacherName || 'GVCN' }
  );
  try {
    SpreadsheetApp.getUi().alert(
      'Đã sao lưu thành công ' + res.weekLabel + ' (Mã: ' + res.backupId + ') vào tab LuuTruTuan!'
    );
  } catch (e) {}
}

function generateMissingPins() {
  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idCol = header.indexOf('id') + 1;
  const pinCol = header.indexOf('pin') + 1;
  if (pinCol <= 0) return;

  const ids = idCol > 0 ? sheet.getRange(2, idCol, lastRow - 1, 1).getValues() : [];
  const pinRange = sheet.getRange(2, pinCol, lastRow - 1, 1);
  const pins = pinRange.getValues();
  let updated = 0;
  for (let i = 0; i < pins.length; i++) {
    if (!String(pins[i][0] || '').trim()) {
      const sid = ids[i] ? String(ids[i][0] || '').replace(/\D/g, '') : '';
      pins[i][0] = sid.length >= 4 ? sid.slice(-4) : String(Math.floor(1000 + Math.random() * 9000));
      updated++;
    }
  }
  pinRange.setNumberFormat('@');
  pinRange.setValues(pins);
  invalidateCache_();
}

function confirmResetScores() {
  const ui = SpreadsheetApp.getUi();
  const res = ui.alert(
    'Xác nhận Reset điểm',
    'Đặt lại toàn bộ điểm cộng, điểm trừ và chuyên cần về 0 cho tất cả học sinh?',
    ui.ButtonSet.YES_NO
  );
  if (res !== ui.Button.YES) return;

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  ['cong', 'tru', 'cp', 'kp', 'tre'].forEach(function (colName) {
    const idx = header.indexOf(colName);
    if (idx >= 0) sheet.getRange(2, idx + 1, lastRow - 1, 1).setValue(0);
  });
  invalidateCache_();
  ui.alert('Đã đặt lại điểm thi đua và chuyên cần về 0!');
}

function ensureSheet_(ss, name, headers, headerColor) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet
      .getRange(1, 1, 1, headers.length)
      .setBackground(headerColor)
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle');
    sheet.setRowHeight(1, 32);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// ============================================================================
// 2. HTTP ENTRYPOINTS (doGet / doPost)
// ============================================================================

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'getPublicInfo';
    const token = (e && e.parameter && e.parameter.token) || '';
    const result = dispatchAction_(action, e ? e.parameter : {}, token);
    return jsonResponse_({ ok: true, data: result });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action || '';
    const token = body.token || '';
    const payload = body.payload || {};
    const result = dispatchAction_(action, payload, token);
    return jsonResponse_({ ok: true, data: result });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function dispatchAction_(action, payload, token) {
  switch (action) {
    case 'ping':
      return { status: 'ready', time: formatDateTime_(new Date()) };
    case 'getPublicInfo':
      return handleGetPublicInfo_();
    case 'login':
      return handleLogin_(payload);
    case 'getDashboard':
      return handleGetDashboard_(token);
    case 'getParentPortal':
      return handleGetParentPortal_(token);
    case 'getAttendanceByDate':
      return handleGetAttendanceByDate_(payload, token);
    case 'setAttendance':
      return withLock_(function () {
        return handleSetAttendance_(payload, token);
      });
    case 'addEvent':
      return withLock_(function () {
        return handleAddEvent_(payload, token);
      });
    case 'bulkAddEvent':
      return withLock_(function () {
        return handleBulkAddEvent_(payload, token);
      });
    case 'bulkUpdateOrg':
      return withLock_(function () {
        return handleBulkUpdateOrg_(payload, token);
      });
    case 'bulkUpdateParentPins':
      return withLock_(function () {
        return handleBulkUpdateParentPins_(payload, token);
      });
    case 'bulkUpdateOfficerPins':
      return withLock_(function () {
        return handleBulkUpdateOfficerPins_(payload, token);
      });
    case 'saveSeatingChart':
      return withLock_(function () {
        return handleSaveSeatingChart_(payload, token);
      });
    case 'submitStudentVoice':
      return withLock_(function () {
        return handleSubmitStudentVoice_(payload, token);
      });
    case 'replyStudentVoice':
      return withLock_(function () {
        return handleReplyStudentVoice_(payload, token);
      });
    case 'submitMood':
      return withLock_(function () {
        return handleSubmitMood_(payload, token);
      });
    case 'saveStudent':
      return withLock_(function () {
        return handleSaveStudent_(payload, token);
      });
    case 'importStudents':
      return withLock_(function () {
        return handleImportStudents_(payload, token);
      });
    case 'deleteStudent':
      return withLock_(function () {
        return handleDeleteStudent_(payload, token);
      });
    case 'deleteLog':
      return withLock_(function () {
        return handleDeleteLog_(payload, token);
      });
    case 'submitFeedback':
      return withLock_(function () {
        return handleSubmitFeedback_(payload, token);
      });
    case 'replyFeedback':
      return withLock_(function () {
        return handleReplyFeedback_(payload, token);
      });
    case 'saveAnnouncement':
      return withLock_(function () {
        return handleSaveAnnouncement_(payload, token);
      });
    case 'deleteAnnouncement':
      return withLock_(function () {
        return handleDeleteAnnouncement_(payload, token);
      });
    case 'updateConfig':
      return withLock_(function () {
        return handleUpdateConfig_(payload, token);
      });
    case 'saveWeekBackup':
      return withLock_(function () {
        return handleSaveWeekBackup_(payload, token);
      });
    case 'restoreWeekBackup':
      return withLock_(function () {
        return handleRestoreWeekBackup_(payload, token);
      });
    case 'deleteWeekBackup':
      return withLock_(function () {
        return handleDeleteWeekBackup_(payload, token);
      });
    default:
      throw new Error('Action không hợp lệ: ' + action);
  }
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(12000);
  try {
    const res = fn();
    invalidateCache_();
    return res;
  } finally {
    lock.releaseLock();
  }
}

function invalidateCache_() {
  _cachedConfig = null;
  try {
    CacheService.getScriptCache().remove(PUBLIC_CACHE_KEY);
  } catch (e) {}
}

// ============================================================================
// 3. XÁC THỰC & PHÂN QUYỀN (GVCN / LỚP TRƯỞNG-LỚP PHÓ / TỔ TRƯỞNG-TỔ PHÓ / HS-PH)
// ============================================================================

function getOfficerScope_(tag) {
  const t = String(tag || '').trim().toLowerCase();
  if (!t || t === 'thành viên' || t === 'thanh vien') return null;
  // Tổ trưởng / Tổ phó chỉ quản lý tổ của mình
  if (t.indexOf('tổ trưởng') !== -1 || t.indexOf('to truong') !== -1 || t.indexOf('tổ phó') !== -1 || t.indexOf('to pho') !== -1) {
    return 'team';
  }
  // Lớp trưởng / Lớp phó / Bí thư / Thủ quỹ quản lý cả lớp
  return 'class';
}

function getConfigMap_() {
  if (_cachedConfig) return _cachedConfig;
  const sheet = getSheet_(SHEET_NAMES.CONFIG);
  const rows = readTable_(sheet);
  const map = {};
  rows.forEach(function (r) {
    if (r.Key) {
      const key = String(r.Key).trim();
      const rawVal = r.Value;
      if ((key === 'termStartDate' || key === 'termEndDate') && rawVal instanceof Date) {
        map[key] = formatIsoDate_(rawVal);
      } else {
        map[key] = String(rawVal !== undefined ? rawVal : '').trim();
      }
    }
  });
  _cachedConfig = map;
  return map;
}

function resolveActiveWeekInfo_(configMap) {
  const startStr = String(configMap.termStartDate || '').trim();
  const endStr = String(configMap.termEndDate || '').trim();
  const autoWeek = String(configMap.autoWeek || 'true').toLowerCase() !== 'false';
  const todayStr = formatIsoDate_(new Date());

  if (autoWeek && /^\d{4}-\d{2}-\d{2}$/.test(startStr)) {
    const startMs = parseIsoDateMs_(startStr);
    const endMs = /^\d{4}-\d{2}-\d{2}$/.test(endStr) ? parseIsoDateMs_(endStr) : null;
    const todayMs = parseIsoDateMs_(todayStr);
    const totalWeeks =
      endMs && endMs >= startMs
        ? Math.max(1, Math.floor((endMs - startMs) / (7 * 86400000)) + 1)
        : 38;
    let wk = Math.floor((todayMs - startMs) / (7 * 86400000)) + 1;
    if (wk < 1) wk = 1;
    if (wk > totalWeeks) wk = totalWeeks;
    const wStartMs = startMs + (wk - 1) * 7 * 86400000;
    const wEndMs = Math.min(wStartMs + 6 * 86400000, endMs || wStartMs + 6 * 86400000);
    return {
      weekNumber: wk,
      weekLabel: 'Tuần ' + wk,
      startDate: formatIsoDateUtc_(wStartMs),
      endDate: formatIsoDateUtc_(wEndMs),
      totalWeeks: totalWeeks,
    };
  }

  const label = configMap.currentWeek || 'Tuần 1';
  const m = label.match(/(\d+)/);
  return {
    weekNumber: m ? parseInt(m[1], 10) : 1,
    weekLabel: label,
    startDate: startStr || todayStr,
    endDate: endStr || todayStr,
    totalWeeks: 38,
  };
}

function parseIsoDateMs_(iso) {
  const parts = String(iso).split('-').map(Number);
  return Date.UTC(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
}

function formatIsoDateUtc_(ms) {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + day;
}

function getPublicConfig_(configMap) {
  const out = {};
  Object.keys(configMap).forEach(function (k) {
    if (
      SECRET_CONFIG_KEYS.indexOf(k) === -1 &&
      k !== 'adminEmail' &&
      k !== 'weightGvbmKhen' &&
      k !== 'weightGvbmNhac'
    ) {
      out[k] = configMap[k];
    }
  });
  const activeWk = resolveActiveWeekInfo_(configMap);
  if (String(configMap.autoWeek || 'true').toLowerCase() !== 'false' && configMap.termStartDate) {
    out.currentWeek = activeWk.weekLabel;
  }
  return out;
}

function signToken_(claims, secret) {
  const data = Object.assign({}, claims, { exp: Date.now() + TOKEN_TTL_MS });
  const encoded = Utilities.base64EncodeWebSafe(JSON.stringify(data), Utilities.Charset.UTF_8);
  const sigBytes = Utilities.computeHmacSha256Signature(encoded, secret || 'default-secret');
  const sig = Utilities.base64EncodeWebSafe(sigBytes);
  return encoded + '.' + sig;
}

function verifyToken_(token, allowedRoles) {
  if (!token || typeof token !== 'string' || token.indexOf('.') === -1) {
    throw new Error('Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.');
  }
  const parts = token.split('.');
  const encoded = parts[0];
  const sig = parts[1];
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(encoded, secret)
  );
  if (sig !== expectedSig) {
    throw new Error('Phiên đăng nhập không hợp lệ hoặc đã bị thay đổi.');
  }
  const claims = JSON.parse(
    Utilities.newBlob(Utilities.base64DecodeWebSafe(encoded)).getDataAsString('UTF-8')
  );
  if (!claims.exp || Date.now() > claims.exp) {
    throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }
  if (allowedRoles && allowedRoles.indexOf(claims.role) === -1) {
    throw new Error('Bạn không có quyền thực hiện thao tác này.');
  }
  // Tự động vá tên tiếng Việt sạch từ CauHinh/HocSinh cho cả phiên cũ trước khi sửa UTF-8
  if (claims.role === 'admin') {
    claims.name = config.teacherName || 'Giáo viên Chủ nhiệm';
  } else if (claims.role === 'officer' && claims.studentId) {
    const allStudents = readStudents_();
    const realSid = resolveRealStudentId_(claims.studentId, allStudents, secret);
    const stu = allStudents.find(function (s) { return s.id === realSid; });
    if (stu) {
      claims.tag = stu.tag;
      claims.name = stu.name + ' (' + stu.tag + ')';
    }
  }
  return claims;
}

function makePublicStudentKey_(studentId, secret) {
  const sig = Utilities.computeHmacSha256Signature(
    'pub:' + String(studentId || '').trim(),
    secret || 'default-secret',
    Utilities.Charset.UTF_8
  );
  return 'HSK_' + Utilities.base64EncodeWebSafe(sig).replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
}

function resolveRealStudentId_(incomingId, students, secret) {
  const raw = String(incomingId || '').trim();
  if (!raw) return '';
  for (let i = 0; i < students.length; i++) {
    const sid = String(students[i].id || '').trim();
    if (sid.toUpperCase() === raw.toUpperCase() || makePublicStudentKey_(sid, secret) === raw) {
      return sid;
    }
  }
  return raw;
}

function assertOfficerTeamScope_(claims, studentTo) {
  if (claims.role === 'officer' && claims.scope === 'team') {
    if (Number(studentTo) !== Number(claims.managedTeam)) {
      throw new Error('Tổ trưởng/Tổ phó chỉ được quản lý học sinh thuộc Tổ ' + claims.managedTeam + '.');
    }
  }
}

function handleLogin_(payload) {
  const config = getConfigMap_();
  const role = String(payload.role || '').trim();
  const secret = config.tokenSecret || 'default-secret';

  if (role === 'admin') {
    const email = String(payload.email || '').trim().toLowerCase();
    const password = String(payload.password || '').trim();
    const expectedEmail = String(config.adminEmail || '').trim().toLowerCase();
    const expectedPass = String(config.adminPassword || '').trim();
    if (!email || !password || email !== expectedEmail || password !== expectedPass) {
      throw new Error('Sai email hoặc mật khẩu Giáo viên Chủ nhiệm.');
    }
    const claims = { role: 'admin', scope: 'class', name: config.teacherName || 'GVCN', email: expectedEmail };
    const token = signToken_(claims, secret);
    return {
      token: token,
      user: claims,
      dashboard: buildDashboardPayload_(claims, config),
    };
  }

  if (role === 'officer') {
    const code = String(payload.studentCode || payload.studentId || '').trim().toUpperCase();
    const officerPass = String(payload.officerPassword || payload.password || '').trim();
    if (!code || !officerPass) {
      throw new Error('Vui lòng nhập đầy đủ Mã học sinh và Mật khẩu riêng của Ban cán sự.');
    }
    const students = readStudents_();
    const matched = students.find(function (s) {
      return String(s.id).trim().toUpperCase() === code;
    });
    if (!matched) {
      throw new Error('Mã học sinh không tồn tại trong danh sách lớp.');
    }
    const scope = getOfficerScope_(matched.tag);
    if (!scope) {
      throw new Error('Học sinh này hiện chưa được phân công chức vụ trong Ban cán sự lớp.');
    }
    const expectedIndividualPass = String(matched.officerPin || '').trim();
    if (!expectedIndividualPass) {
      throw new Error('GVCN chưa cấp mật khẩu riêng cho tài khoản Ban cán sự này. Vui lòng liên hệ GVCN.');
    }
    if (officerPass !== expectedIndividualPass) {
      throw new Error('Mật khẩu Ban cán sự không chính xác. Vui lòng kiểm tra lại với GVCN.');
    }
    const pubKey = makePublicStudentKey_(matched.id, secret);
    const claims = {
      role: 'officer',
      scope: scope,
      managedTeam: scope === 'team' ? Number(matched.to) : null,
      studentId: pubKey,
      tag: matched.tag,
      name: matched.name + ' (' + matched.tag + ')',
    };
    const token = signToken_(claims, secret);
    return {
      token: token,
      user: claims,
      dashboard: buildDashboardPayload_(claims, config),
    };
  }

  if (role === 'student') {
    const code = String(payload.studentCode || '').trim().toUpperCase();
    if (!code) {
      throw new Error('Vui lòng nhập Mã học sinh của em.');
    }
    const students = readStudents_();
    const matched = students.find(function (s) {
      return String(s.id).trim().toUpperCase() === code;
    });
    if (!matched) {
      throw new Error('Mã học sinh không chính xác. Vui lòng kiểm tra lại.');
    }
    const pubKey = makePublicStudentKey_(matched.id, secret);
    const claims = { role: 'student', studentId: pubKey, name: matched.name };
    const token = signToken_(claims, secret);
    return {
      token: token,
      user: claims,
      parentPortal: buildParentPortalPayload_(claims, config, students, matched),
    };
  }

  if (role === 'parent') {
    const rawKey = String(payload.studentId || '').trim();
    const pin = String(payload.pin || '').trim().toUpperCase();
    if (!rawKey || !pin) {
      throw new Error('Vui lòng chọn tên học sinh và nhập Mã Phụ huynh do GVCN cấp.');
    }
    const students = readStudents_();
    const realId = resolveRealStudentId_(rawKey, students, secret);
    const matched = students.find(function (s) {
      return (
        String(s.id).toUpperCase() === realId.toUpperCase() &&
        String(s.pin || '').trim() !== '' &&
        String(s.pin).trim().toUpperCase() === pin
      );
    });
    if (!matched) {
      throw new Error('Mã Phụ huynh chưa đúng hoặc chưa được GVCN thiết lập.');
    }
    const pubKey = makePublicStudentKey_(matched.id, secret);
    const claims = { role: 'parent', studentId: pubKey, name: matched.name };
    const token = signToken_(claims, secret);
    return {
      token: token,
      user: claims,
      parentPortal: buildParentPortalPayload_(claims, config, students, matched),
    };
  }

  throw new Error('Vai trò đăng nhập không hợp lệ.');
}

// ============================================================================
// 4. READ HANDLERS
// ============================================================================

function handleGetPublicInfo_() {
  try {
    const cached = CacheService.getScriptCache().get(PUBLIC_CACHE_KEY);
    if (cached) return JSON.parse(cached);
  } catch (e) {}

  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_().map(function (s) {
    return { id: makePublicStudentKey_(s.id, secret), name: s.name, to: s.to, tag: s.tag };
  });
  const announcements = readAnnouncements_();
  const result = {
    config: getPublicConfig_(config),
    studentDirectory: students,
    announcements: announcements,
  };

  try {
    CacheService.getScriptCache().put(PUBLIC_CACHE_KEY, JSON.stringify(result), PUBLIC_CACHE_TTL_SEC);
  } catch (e) {}
  return result;
}

function handleGetDashboard_(token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  const config = getConfigMap_();
  return buildDashboardPayload_(claims, config);
}

function buildDashboardPayload_(claims, config) {
  const isAdmin = claims.role === 'admin';
  const isTeamOfficer = claims.role === 'officer' && claims.scope === 'team';
  const managedTeam = isTeamOfficer ? Number(claims.managedTeam) : null;
  const secret = config.tokenSecret || 'default-secret';

  const safeConfig = getPublicConfig_(config);
  if (isAdmin) {
    safeConfig.adminEmail = config.adminEmail || '';
    safeConfig.officerPassword = config.officerPassword || '';
  }

  const todayDate = formatIsoDate_(new Date());
  const allStudents = readStudents_();

  const resolvedUser = Object.assign({}, claims);
  if (isAdmin) {
    resolvedUser.name = config.teacherName || 'Giáo viên Chủ nhiệm';
  } else if (claims.role === 'officer') {
    const realOfficerId = resolveRealStudentId_(claims.studentId, allStudents, secret);
    const officerStu = allStudents.find(function (s) { return s.id === realOfficerId; });
    if (officerStu) {
      resolvedUser.tag = officerStu.tag;
      resolvedUser.name = officerStu.name + ' (' + officerStu.tag + ')';
    }
  }

  const rawVisibleStudents = allStudents.filter(function (s) {
    return !isTeamOfficer || Number(s.to) === managedTeam;
  });

  const visibleRealIds = {};
  rawVisibleStudents.forEach(function (s) { visibleRealIds[s.id] = true; });

  const visibleStudents = rawVisibleStudents.map(function (s) {
    if (isAdmin) return s;
    // Chỉ GVCN được xem Mã HS, Mã PH & Mật khẩu BCS; Ban cán sự dùng khóa ẩn danh nội bộ
    return Object.assign({}, s, {
      id: makePublicStudentKey_(s.id, secret),
      pin: '',
      officerPin: '',
    });
  });

  const attendanceToday = readAttendanceByDate_(todayDate)
    .filter(function (r) {
      return !isTeamOfficer || visibleRealIds[r.studentId];
    })
    .map(function (r) {
      return isAdmin
        ? r
        : Object.assign({}, r, { studentId: makePublicStudentKey_(r.studentId, secret) });
    });

  const logs = readLogs_()
    .filter(function (l) {
      return !isTeamOfficer || Number(l.to) === managedTeam;
    })
    .slice(0, 300)
    .map(function (l) {
      return isAdmin
        ? l
        : Object.assign({}, l, { studentId: makePublicStudentKey_(l.studentId, secret) });
    });

  const rawSeating = readSeatingChart_();
  let seatingChart = rawSeating;
  if (!isAdmin && rawSeating && rawSeating.seats) {
    const maskedSeats = {};
    Object.keys(rawSeating.seats).forEach(function (k) {
      const realSid = rawSeating.seats[k];
      if (realSid) maskedSeats[k] = makePublicStudentKey_(realSid, secret);
    });
    seatingChart = Object.assign({}, rawSeating, { seats: maskedSeats });
  }

  return {
    role: claims.role,
    scope: isAdmin ? 'class' : claims.scope,
    managedTeam: managedTeam,
    user: resolvedUser,
    config: safeConfig,
    todayDate: todayDate,
    attendanceToday: attendanceToday,
    students: visibleStudents,
    logs: logs,
    feedbacks: isAdmin ? readFeedbacks_() : [],
    announcements: readAnnouncements_(),
    seatingChart: seatingChart,
    studentVoices: isAdmin ? readStudentVoices_() : [],
    moods: isAdmin ? readMoods_().slice(0, 200) : [],
    weekBackups: isAdmin ? readWeekBackups_() : [],
  };
}

function handleGetParentPortal_(token) {
  const claims = verifyToken_(token, ['parent', 'student']);
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_();
  const realId = resolveRealStudentId_(claims.studentId, students, secret);
  const student = students.find(function (s) { return s.id === realId; });
  if (!student) throw new Error('Không tìm thấy hồ sơ học sinh.');
  return buildParentPortalPayload_(claims, config, students, student);
}

function buildParentPortalPayload_(claims, config, students, student) {
  const secret = config.tokenSecret || 'default-secret';
  const pubKey = makePublicStudentKey_(student.id, secret);
  const safeStudent = Object.assign({}, student, { id: pubKey, pin: '', officerPin: '' });
  const logs = readLogs_()
    .filter(function (l) { return l.studentId === student.id; })
    .map(function (l) { return Object.assign({}, l, { studentId: pubKey }); });
  const feedbacks = readFeedbacks_()
    .filter(function (f) { return f.studentId === student.id; })
    .map(function (f) { return Object.assign({}, f, { studentId: pubKey }); });
  const announcements = readAnnouncements_();
  const myVoices = readStudentVoices_()
    .filter(function (v) { return !v.anonymous && v.studentId === student.id; })
    .map(function (v) { return Object.assign({}, v, { studentId: pubKey }); });
  const todayDate = formatIsoDate_(new Date());
  const rawTodayMood =
    readMoods_().find(function (m) {
      return m.date === todayDate && m.studentId === student.id;
    }) || null;
  const todayMood = rawTodayMood ? Object.assign({}, rawTodayMood, { studentId: pubKey }) : null;

  const scores = students
    .map(function (s) { return { id: s.id, score: computeScore_(s, config) }; })
    .sort(function (a, b) { return b.score - a.score; });
  const rank = scores.findIndex(function (x) { return x.id === student.id; }) + 1;
  const avgScore =
    scores.length > 0
      ? Math.round((scores.reduce(function (acc, x) { return acc + x.score; }, 0) / scores.length) * 10) / 10
      : 100;

  return {
    portalRole: claims.role === 'student' ? 'student' : 'parent',
    config: getPublicConfig_(config),
    student: safeStudent,
    stats: {
      score: computeScore_(student, config),
      rank: rank,
      totalStudents: students.length,
      classAverage: avgScore,
    },
    logs: logs,
    feedbacks: claims.role === 'parent' ? feedbacks : [],
    announcements: announcements,
    myVoices: myVoices,
    todayMood: todayMood,
  };
}

// ============================================================================
// 5. KÉO THẢ CHIA TỔ & PHÂN CÔNG BAN CÁN SỰ (bulkUpdateOrg)
// ============================================================================

function handleBulkUpdateOrg_(payload, token) {
  verifyToken_(token, ['admin']);
  const updates = Array.isArray(payload.updates) ? payload.updates : [];
  if (!updates.length) return { updated: 0 };

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = sheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');
  const toCol = header.indexOf('to');
  const tagCol = header.indexOf('tag');

  const updateMap = {};
  updates.forEach(function (u) {
    if (u && u.id) updateMap[String(u.id).trim()] = u;
  });

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const sid = String(rows[i][idCol]).trim();
    const u = updateMap[sid];
    if (!u) continue;
    if (u.to !== undefined && toCol >= 0) rows[i][toCol] = Number(u.to);
    if (u.tag !== undefined && tagCol >= 0) rows[i][tagCol] = String(u.tag || 'Thành viên').trim() || 'Thành viên';
    count++;
  }

  if (count > 0 && rows.length > 1) {
    if (toCol >= 0) {
      sheet.getRange(2, toCol + 1, rows.length - 1, 1).setValues(rows.slice(1).map(function (r) { return [r[toCol]]; }));
    }
    if (tagCol >= 0) {
      sheet.getRange(2, tagCol + 1, rows.length - 1, 1).setValues(rows.slice(1).map(function (r) { return [r[tagCol]]; }));
    }
  }

  return { updated: count };
}

function handleBulkUpdateParentPins_(payload, token) {
  verifyToken_(token, ['admin']);
  const updates = Array.isArray(payload.updates) ? payload.updates : [];
  if (!updates.length) return { updated: 0 };

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = sheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');
  const pinCol = header.indexOf('pin');
  if (idCol < 0 || pinCol < 0) throw new Error('Không tìm thấy cột id hoặc pin trong tab HocSinh.');

  const updateMap = {};
  updates.forEach(function (u) {
    if (u && u.id) updateMap[String(u.id).trim()] = String(u.pin !== undefined ? u.pin : '').trim();
  });

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const sid = String(rows[i][idCol]).trim();
    if (updateMap[sid] === undefined) continue;
    const nextPin = updateMap[sid];
    rows[i][pinCol] = nextPin ? "'" + nextPin : '';
    count++;
  }

  if (count > 0 && rows.length > 1) {
    const range = sheet.getRange(2, pinCol + 1, rows.length - 1, 1);
    range.setNumberFormat('@');
    range.setValues(rows.slice(1).map(function (r) { return [r[pinCol]]; }));
  }

  return { updated: count };
}

function handleBulkUpdateOfficerPins_(payload, token) {
  verifyToken_(token, ['admin']);
  const updates = Array.isArray(payload.updates) ? payload.updates : [];
  if (!updates.length) return { updated: 0 };

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  let rows = sheet.getDataRange().getValues();
  let header = rows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');
  let pinCol = header.indexOf('officerPin');

  // Tự động bổ sung cột officerPin nếu Sheet cũ chưa có
  if (pinCol < 0) {
    pinCol = header.length;
    sheet.getRange(1, pinCol + 1).setValue('officerPin')
      .setBackground('#0f766e').setFontColor('#ffffff').setFontWeight('bold').setHorizontalAlignment('center');
    rows = sheet.getDataRange().getValues();
  }

  const updateMap = {};
  updates.forEach(function (u) {
    if (u && u.id) updateMap[String(u.id).trim()] = String(u.officerPin !== undefined ? u.officerPin : '').trim();
  });

  let count = 0;
  for (let i = 1; i < rows.length; i++) {
    const sid = String(rows[i][idCol]).trim();
    if (updateMap[sid] === undefined) continue;
    const nextPass = updateMap[sid];
    rows[i][pinCol] = nextPass ? "'" + nextPass : '';
    count++;
  }

  if (count > 0 && rows.length > 1) {
    const range = sheet.getRange(2, pinCol + 1, rows.length - 1, 1);
    range.setNumberFormat('@');
    range.setValues(rows.slice(1).map(function (r) { return [r[pinCol] !== undefined ? r[pinCol] : '']; }));
  }

  return { updated: count };
}

// ============================================================================
// 6. SƠ ĐỒ LỚP TỰ SETUP (SoDoLop)
// ============================================================================

function readSeatingChart_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.SEATING);
  if (!sheet || sheet.getLastRow() < 2) {
    return { cols: 4, rows: 6, seatsPerDesk: 2, seats: {} };
  }
  const rows = readTable_(sheet);
  const map = {};
  rows.forEach(function (r) {
    if (r.Key) map[String(r.Key).trim()] = String(r.Value !== undefined ? r.Value : '');
  });
  let seatsObj = {};
  try {
    seatsObj = map.seatsJson ? JSON.parse(map.seatsJson) : {};
  } catch (e) {
    seatsObj = {};
  }
  return {
    cols: Number(map.cols || 4),
    rows: Number(map.rows || 6),
    seatsPerDesk: Number(map.seatsPerDesk || 2),
    seats: seatsObj,
  };
}

function handleSaveSeatingChart_(payload, token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  if (claims.role === 'officer' && claims.scope !== 'class') {
    throw new Error('Chỉ GVCN hoặc Lớp trưởng/Lớp phó mới được lưu sơ đồ cả lớp.');
  }
  const cols = Math.min(6, Math.max(1, Number(payload.cols || 4)));
  const rowsCount = Math.min(10, Math.max(2, Number(payload.rows || 6)));
  const seatsPerDesk = Math.min(3, Math.max(1, Number(payload.seatsPerDesk || 2)));
  const rawSeats = payload.seats && typeof payload.seats === 'object' ? payload.seats : {};
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_();
  const realSeats = {};
  Object.keys(rawSeats).forEach(function (k) {
    if (rawSeats[k]) {
      realSeats[k] = resolveRealStudentId_(rawSeats[k], students, secret);
    }
  });

  const ss = getSpreadsheet_();
  const sheet = ensureSheet_(ss, SHEET_NAMES.SEATING, HEADERS.SEATING, '#0f172a');
  const data = [
    ['Key', 'Value'],
    ['cols', String(cols)],
    ['rows', String(rowsCount)],
    ['seatsPerDesk', String(seatsPerDesk)],
    ['seatsJson', JSON.stringify(realSeats)],
    ['updatedAt', formatDateTime_(new Date())],
  ];
  sheet.clearContents();
  sheet.getRange(1, 1, data.length, 2).setValues(data);
  sheet.getRange(1, 1, 1, 2).setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold');
  return {
    cols: cols,
    rows: rowsCount,
    seatsPerDesk: seatsPerDesk,
    seats: claims.role === 'admin' ? realSeats : rawSeats,
  };
}

// ============================================================================
// 7. GÓP Ý HỌC SINH ("ĐIỀU EM MUỐN NÓI") & CẢM XÚC ("HÔM NAY EM THẾ NÀO?")
// ============================================================================

function readStudentVoices_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.VOICE);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return readTable_(sheet)
    .map(function (r) {
      const anon = String(r.anonymous || '').toLowerCase() === 'có' || r.anonymous === true;
      return {
        id: String(r.id || ''),
        time: String(r.time || ''),
        topic: String(r.topic || 'Khác'),
        content: String(r.content || ''),
        anonymous: anon,
        studentId: anon ? '' : String(r.studentId || '').trim(),
        studentName: anon ? 'Học sinh ẩn danh' : String(r.studentName || ''),
        status: String(r.status || 'Chưa xem'),
        teacherReply: String(r.teacherReply || ''),
        repliedAt: String(r.repliedAt || ''),
      };
    })
    .reverse();
}

function handleSubmitStudentVoice_(payload, token) {
  const claims = verifyToken_(token, ['student', 'parent', 'officer']);
  const topic = String(payload.topic || 'Học tập').trim();
  const content = String(payload.content || '').trim();
  const anonymous = Boolean(payload.anonymous);
  if (!content) throw new Error('Vui lòng viết điều em muốn chia sẻ.');

  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_();
  const realId = resolveRealStudentId_(claims.studentId, students, secret);
  const student = students.find(function (s) { return s.id === realId; });

  const ss = getSpreadsheet_();
  const sheet = ensureSheet_(ss, SHEET_NAMES.VOICE, HEADERS.VOICE, '#db2777');
  const id = 'GY-' + Date.now();
  const timeStr = formatDateTime_(new Date());
  const sid = anonymous ? 'AN_DANH' : (student ? "'" + student.id : '');
  const sname = anonymous ? 'Học sinh ẩn danh' : (student ? student.name : claims.name || '');

  const row = [id, timeStr, topic, content, anonymous ? 'Có' : 'Không', sid, sname, 'Chưa xem', '', ''];
  sheet.appendRow(row);

  return {
    id: id,
    time: timeStr,
    topic: topic,
    content: content,
    anonymous: anonymous,
    studentId: anonymous ? '' : (student ? makePublicStudentKey_(student.id, secret) : ''),
    studentName: sname,
    status: 'Chưa xem',
    teacherReply: '',
    repliedAt: '',
  };
}

function handleReplyStudentVoice_(payload, token) {
  verifyToken_(token, ['admin']);
  const id = String(payload.id || '').trim();
  const reply = String(payload.teacherReply || '').trim();
  const status = String(payload.status || (reply ? 'Đã phản hồi' : 'Đã xem')).trim();

  const sheet = getSheet_(SHEET_NAMES.VOICE);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === id) {
      const nowStr = formatDateTime_(new Date());
      sheet.getRange(i + 1, 8, 1, 3).setValues([[status, reply, nowStr]]);
      return { id: id, status: status, teacherReply: reply, repliedAt: nowStr };
    }
  }
  throw new Error('Không tìm thấy lời chia sẻ này.');
}

function readMoods_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.MOODS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return readTable_(sheet)
    .map(function (r) {
      return {
        id: String(r.id || ''),
        date: normalizeIsoDateCell_(r.date),
        time: String(r.time || ''),
        studentId: String(r.studentId || '').trim(),
        studentName: String(r.studentName || ''),
        mood: String(r.mood || 'Bình thường'),
        note: String(r.note || ''),
      };
    })
    .reverse();
}

function handleSubmitMood_(payload, token) {
  const claims = verifyToken_(token, ['student', 'parent', 'officer']);
  const mood = String(payload.mood || '').trim();
  const note = String(payload.note || '').trim();
  if (!mood) throw new Error('Vui lòng chọn cảm xúc của em hôm nay.');

  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_();
  const realId = resolveRealStudentId_(claims.studentId, students, secret);
  const student = students.find(function (s) { return s.id === realId; });
  if (!student) throw new Error('Không tìm thấy học sinh.');
  const pubKey = makePublicStudentKey_(student.id, secret);

  const ss = getSpreadsheet_();
  const sheet = ensureSheet_(ss, SHEET_NAMES.MOODS, HEADERS.MOODS, '#7c3aed');
  const todayDate = formatIsoDate_(new Date());
  const timeStr = formatDateTime_(new Date());

  // Nếu hôm nay em đã chọn cảm xúc rồi thì cập nhật lại
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (normalizeIsoDateCell_(rows[i][1]) === todayDate && String(rows[i][3]).trim() === student.id) {
      const existingId = String(rows[i][0]);
      sheet.getRange(i + 1, 1, 1, 7).setValues([[existingId, "'" + todayDate, timeStr, "'" + student.id, student.name, mood, note]]);
      return { id: existingId, date: todayDate, time: timeStr, studentId: pubKey, studentName: student.name, mood: mood, note: note };
    }
  }

  const id = 'CX-' + Date.now();
  sheet.appendRow([id, "'" + todayDate, timeStr, "'" + student.id, student.name, mood, note]);
  return { id: id, date: todayDate, time: timeStr, studentId: pubKey, studentName: student.name, mood: mood, note: note };
}

// ============================================================================
// 8. ĐIỂM DANH HÀNG NGÀY (DiemDanh) — HỖ TRỢ GVCN + BAN CÁN SỰ THEO PHẠM VI
// ============================================================================

function handleGetAttendanceByDate_(payload, token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const date = String(payload.date || '').trim() || formatIsoDate_(new Date());
  let records = readAttendanceByDate_(date);
  if (claims.role === 'officer' && claims.scope === 'team') {
    const teamIds = {};
    readStudents_().forEach(function (s) {
      if (Number(s.to) === Number(claims.managedTeam)) teamIds[s.id] = true;
    });
    records = records.filter(function (r) { return teamIds[r.studentId]; });
  }
  if (claims.role !== 'admin') {
    records = records.map(function (r) {
      return Object.assign({}, r, { studentId: makePublicStudentKey_(r.studentId, secret) });
    });
  }
  return { date: date, records: records };
}

function handleSetAttendance_(payload, token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const date = String(payload.date || '').trim() || formatIsoDate_(new Date());
  const rawStudentId = String(payload.studentId || '').trim();
  const status = String(payload.status || 'CO_MAT').trim().toUpperCase();
  const note = String(payload.note || '').trim();

  if (['CO_MAT', 'CP', 'KP', 'TRE'].indexOf(status) === -1) {
    throw new Error('Trạng thái điểm danh không hợp lệ: ' + status);
  }

  const ss = getSpreadsheet_();
  const attSheet = ensureSheet_(ss, SHEET_NAMES.ATTENDANCE, HEADERS.ATTENDANCE, '#0369a1');
  const studentSheet = getSheet_(SHEET_NAMES.STUDENTS);
  const sRows = studentSheet.getDataRange().getValues();
  const sHeader = sRows[0].map(function (h) { return String(h).trim(); });
  const sIdCol = sHeader.indexOf('id');
  const sNameCol = sHeader.indexOf('name');
  const sToCol = sHeader.indexOf('to');

  let sRowIdx = -1;
  let studentId = rawStudentId;
  for (let i = 1; i < sRows.length; i++) {
    const rowSid = String(sRows[i][sIdCol]).trim();
    if (rowSid === rawStudentId || makePublicStudentKey_(rowSid, secret) === rawStudentId) {
      sRowIdx = i;
      studentId = rowSid;
      break;
    }
  }
  if (sRowIdx === -1) throw new Error('Không tìm thấy học sinh.');

  // Kiểm tra phạm vi tổ nếu là Tổ trưởng / Tổ phó
  assertOfficerTeamScope_(claims, sRows[sRowIdx][sToCol]);

  const studentName = String(sRows[sRowIdx][sNameCol]).trim();
  const aRows = attSheet.getDataRange().getValues();
  let foundRowIdx = -1;
  let prevStatus = 'CO_MAT';
  for (let i = 1; i < aRows.length; i++) {
    if (normalizeIsoDateCell_(aRows[i][0]) === date && String(aRows[i][1]).trim() === studentId) {
      foundRowIdx = i;
      prevStatus = String(aRows[i][3] || 'CO_MAT').trim().toUpperCase();
      break;
    }
  }

  const nowStr = formatDateTime_(new Date());
  if (status === 'CO_MAT') {
    if (foundRowIdx !== -1) attSheet.deleteRow(foundRowIdx + 1);
  } else {
    const rowData = ["'" + date, "'" + studentId, studentName, status, note, nowStr];
    if (foundRowIdx !== -1) {
      attSheet.getRange(foundRowIdx + 1, 1, 1, 6).setValues([rowData]);
    } else {
      attSheet.appendRow(rowData);
    }
  }

  if (prevStatus !== status) {
    const statusToField = { CP: 'cp', KP: 'kp', TRE: 'tre' };
    if (statusToField[prevStatus]) {
      const prevCol = sHeader.indexOf(statusToField[prevStatus]);
      if (prevCol >= 0) {
        studentSheet.getRange(sRowIdx + 1, prevCol + 1).setValue(Math.max(0, Number(sRows[sRowIdx][prevCol] || 0) - 1));
      }
    }
    if (statusToField[status]) {
      const nextCol = sHeader.indexOf(statusToField[status]);
      if (nextCol >= 0) {
        studentSheet.getRange(sRowIdx + 1, nextCol + 1).setValue(Number(sRows[sRowIdx][nextCol] || 0) + 1);
      }
    }
  }

  return {
    date: date,
    studentId: claims.role === 'admin' ? studentId : makePublicStudentKey_(studentId, secret),
    studentName: studentName,
    status: status,
    note: note,
    updatedAt: nowStr,
  };
}

// ============================================================================
// 9. CHẤM ĐIỂM / HỌC SINH / PHẢN HỒI PH / THÔNG BÁO / CẤU HÌNH
// ============================================================================

const EVENT_TO_FIELD = { CONG: 'cong', TRU: 'tru', CP: 'cp', KP: 'kp', TRE: 'tre' };

function handleAddEvent_(payload, token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  const studentId = String(payload.studentId || '').trim();
  const type = String(payload.type || '').trim().toUpperCase();
  const amount = Math.max(1, Number(payload.amount || 1));
  const reason = String(payload.reason || '').trim() || 'Ghi nhận trực tiếp';
  if (!EVENT_TO_FIELD[type]) throw new Error('Loại ghi nhận không hợp lệ: ' + type);
  return applyEventInternal_(studentId, type, amount, reason, claims);
}

function handleBulkAddEvent_(payload, token) {
  const claims = verifyToken_(token, ['admin', 'officer']);
  const studentIds = Array.isArray(payload.studentIds) ? payload.studentIds : [];
  const type = String(payload.type || '').trim().toUpperCase();
  const amount = Math.max(1, Number(payload.amount || 1));
  const reason = String(payload.reason || '').trim() || 'Ghi nhận hàng loạt';

  if (!studentIds.length) throw new Error('Chưa chọn học sinh nào.');
  if (!EVENT_TO_FIELD[type]) throw new Error('Loại ghi nhận không hợp lệ.');

  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const studentSheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = studentSheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const fieldName = EVENT_TO_FIELD[type];
  const fieldCol = header.indexOf(fieldName);
  const idCol = header.indexOf('id');
  const nameCol = header.indexOf('name');
  const toCol = header.indexOf('to');

  const idSet = {};
  studentIds.forEach(function (id) { idSet[String(id).trim()] = true; });

  const logSheet = getSheet_(SHEET_NAMES.LOGS);
  const timeStr = formatDateTime_(new Date());
  const activeWeekLabel = resolveActiveWeekInfo_(config).weekLabel;
  const actorRole = claims.role === 'admin' ? 'GVCN' : claims.tag || 'Ban cán sự';
  const newLogs = [];
  const updatedIds = [];

  for (let i = 1; i < rows.length; i++) {
    const sid = String(rows[i][idCol]).trim();
    if (!idSet[sid] && !idSet[makePublicStudentKey_(sid, secret)]) continue;
    assertOfficerTeamScope_(claims, rows[i][toCol]);
    rows[i][fieldCol] = Number(rows[i][fieldCol] || 0) + amount;
    newLogs.push([
      'LOG-' + Date.now() + '-' + i,
      timeStr,
      activeWeekLabel,
      "'" + sid,
      String(rows[i][nameCol]),
      Number(rows[i][toCol] || 1),
      type,
      amount,
      reason,
      actorRole,
      claims.name || '',
    ]);
    updatedIds.push(sid);
  }

  if (updatedIds.length > 0) {
    const colValues = rows.slice(1).map(function (r) { return [r[fieldCol]]; });
    studentSheet.getRange(2, fieldCol + 1, colValues.length, 1).setValues(colValues);
    const startLogRow = logSheet.getLastRow() + 1;
    logSheet.getRange(startLogRow, 1, newLogs.length, HEADERS.LOGS.length).setValues(newLogs);
  }

  return {
    count: updatedIds.length,
    logs: newLogs.map(function (r) {
      const obj = rowToObject_(HEADERS.LOGS, r);
      const realSid = String(obj.studentId).replace(/^'/, '');
      obj.studentId = claims.role === 'admin' ? realSid : makePublicStudentKey_(realSid, secret);
      return obj;
    }),
  };
}

function applyEventInternal_(rawStudentId, type, amount, reason, claims) {
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const studentSheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = studentSheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const fieldName = EVENT_TO_FIELD[type];
  const fieldCol = header.indexOf(fieldName);
  const idCol = header.indexOf('id');
  const nameCol = header.indexOf('name');
  const toCol = header.indexOf('to');

  let targetRowIndex = -1;
  let studentId = rawStudentId;
  for (let i = 1; i < rows.length; i++) {
    const rowSid = String(rows[i][idCol]).trim();
    if (rowSid === rawStudentId || makePublicStudentKey_(rowSid, secret) === rawStudentId) {
      targetRowIndex = i;
      studentId = rowSid;
      break;
    }
  }
  if (targetRowIndex === -1) throw new Error('Không tìm thấy học sinh.');

  assertOfficerTeamScope_(claims, rows[targetRowIndex][toCol]);

  const nextVal = Number(rows[targetRowIndex][fieldCol] || 0) + amount;
  studentSheet.getRange(targetRowIndex + 1, fieldCol + 1).setValue(nextVal);

  const logSheet = getSheet_(SHEET_NAMES.LOGS);
  const logId = 'LOG-' + Date.now() + '-' + Math.floor(Math.random() * 100);
  const timeStr = formatDateTime_(new Date());
  const activeWeekLabel = resolveActiveWeekInfo_(config).weekLabel;
  const actorRole = claims.role === 'admin' ? 'GVCN' : claims.tag || 'Ban cán sự';
  const logRow = [
    logId,
    timeStr,
    activeWeekLabel,
    "'" + studentId,
    String(rows[targetRowIndex][nameCol]),
    Number(rows[targetRowIndex][toCol] || 1),
    type,
    amount,
    reason,
    actorRole,
    claims.name || '',
  ];
  logSheet.appendRow(logRow);

  const outStudentId = claims.role === 'admin' ? studentId : makePublicStudentKey_(studentId, secret);
  const obj = rowToObject_(HEADERS.LOGS, logRow);
  obj.studentId = outStudentId;
  return { studentId: outStudentId, field: fieldName, newValue: nextVal, log: obj };
}

function handleDeleteLog_(payload, token) {
  verifyToken_(token, ['admin']);
  const logId = String(payload.logId || '').trim();
  if (!logId) throw new Error('Thiếu mã lịch sử cần xóa.');

  const logSheet = getSheet_(SHEET_NAMES.LOGS);
  const rows = logSheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const logIdCol = header.indexOf('logId');
  const studentIdCol = header.indexOf('studentId');
  const typeCol = header.indexOf('type');
  const amountCol = header.indexOf('amount');

  let foundIndex = -1;
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][logIdCol]).trim() === logId) {
      foundIndex = i;
      break;
    }
  }
  if (foundIndex === -1) throw new Error('Không tìm thấy bản ghi lịch sử.');

  const studentId = String(rows[foundIndex][studentIdCol]).trim();
  const type = String(rows[foundIndex][typeCol]).trim().toUpperCase();
  const amount = Number(rows[foundIndex][amountCol] || 1);

  const fieldName = EVENT_TO_FIELD[type];
  if (fieldName) {
    const studentSheet = getSheet_(SHEET_NAMES.STUDENTS);
    const sRows = studentSheet.getDataRange().getValues();
    const sHeader = sRows[0].map(function (h) { return String(h).trim(); });
    const sIdCol = sHeader.indexOf('id');
    const sFieldCol = sHeader.indexOf(fieldName);
    if (sFieldCol >= 0) {
      for (let j = 1; j < sRows.length; j++) {
        if (String(sRows[j][sIdCol]).trim() === studentId) {
          studentSheet.getRange(j + 1, sFieldCol + 1).setValue(Math.max(0, Number(sRows[j][sFieldCol] || 0) - amount));
          break;
        }
      }
    }
  }

  logSheet.deleteRow(foundIndex + 1);
  return { deleted: logId };
}

function handleSaveStudent_(payload, token) {
  verifyToken_(token, ['admin']);
  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = sheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');

  const incomingId = String(payload.id || '').trim();
  let existingRowIdx = -1;
  if (incomingId) {
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][idCol]).trim() === incomingId) {
        existingRowIdx = i;
        break;
      }
    }
  }

  const existingObj = existingRowIdx !== -1 ? rowToObject_(header, rows[existingRowIdx]) : {};
  const studentId = incomingId || generateNextStudentId_(rows, idCol);
  const digits = studentId.replace(/\D/g, '');
  const pin =
    String(payload.pin || '').trim() ||
    String(existingObj.pin || '').trim() ||
    (digits.length >= 4 ? digits.slice(-4) : String(Math.floor(1000 + Math.random() * 9000)));

  const name = String(payload.name || '').trim();
  if (!name) throw new Error('Họ tên học sinh không được để trống.');

  const merged = {
    id: studentId,
    name: name,
    dob: String(payload.dob !== undefined ? payload.dob : existingObj.dob || '').trim(),
    gender: String(payload.gender !== undefined ? payload.gender : existingObj.gender || '').trim(),
    to: Number(payload.to !== undefined ? payload.to : existingObj.to || 1),
    tag: String(payload.tag !== undefined ? payload.tag : existingObj.tag || 'Thành viên').trim() || 'Thành viên',
    pin: pin,
    fatherName: String(payload.fatherName !== undefined ? payload.fatherName : existingObj.fatherName || '').trim(),
    motherName: String(payload.motherName !== undefined ? payload.motherName : existingObj.motherName || '').trim(),
    fatherPhone: String(payload.fatherPhone !== undefined ? payload.fatherPhone : existingObj.fatherPhone || '').trim(),
    motherPhone: String(payload.motherPhone !== undefined ? payload.motherPhone : existingObj.motherPhone || '').trim(),
    studentPhone: String(payload.studentPhone !== undefined ? payload.studentPhone : existingObj.studentPhone || '').trim(),
    cong: Number(payload.cong !== undefined ? payload.cong : existingObj.cong || 0),
    tru: Number(payload.tru !== undefined ? payload.tru : existingObj.tru || 0),
    cp: Number(payload.cp !== undefined ? payload.cp : existingObj.cp || 0),
    kp: Number(payload.kp !== undefined ? payload.kp : existingObj.kp || 0),
    tre: Number(payload.tre !== undefined ? payload.tre : existingObj.tre || 0),
    doan: String(payload.doan !== undefined ? payload.doan : existingObj.doan || '').trim(),
    note: String(payload.note !== undefined ? payload.note : existingObj.note || '').trim(),
    officerPin: String(payload.officerPin !== undefined ? payload.officerPin : existingObj.officerPin || '').trim(),
  };

  const textCols = ['id', 'dob', 'pin', 'officerPin', 'fatherPhone', 'motherPhone', 'studentPhone'];
  const rowValues = header.map(function (col) {
    const val = merged[col] !== undefined ? merged[col] : existingObj[col] !== undefined ? existingObj[col] : '';
    if (textCols.indexOf(col) !== -1 && String(val).trim() !== '') return "'" + String(val).trim();
    return val;
  });

  const targetRow = existingRowIdx !== -1 ? existingRowIdx + 1 : sheet.getLastRow() + 1;
  sheet.getRange(targetRow, 1, 1, header.length).setValues([rowValues]);
  return normalizeStudent_(merged);
}

function handleImportStudents_(payload, token) {
  verifyToken_(token, ['admin']);
  const list = Array.isArray(payload.students) ? payload.students : [];
  if (!list.length) throw new Error('Danh sách nhập rỗng.');

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const existingRows = sheet.getDataRange().getValues();
  const header = existingRows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');
  let nextNum = getMaxStudentNumber_(existingRows, idCol) + 1;

  const textCols = ['id', 'dob', 'pin', 'fatherPhone', 'motherPhone', 'studentPhone'];
  const created = [];
  const newRows = list
    .filter(function (s) { return s && String(s.name || '').trim(); })
    .map(function (s) {
      const id = String(s.id || '').trim() || 'HS' + String(nextNum++).padStart(2, '0');
      const digits = id.replace(/\D/g, '');
      const pin = String(s.pin || '').trim() || (digits.length >= 4 ? digits.slice(-4) : String(Math.floor(1000 + Math.random() * 9000)));
      const obj = {
        id: id,
        name: String(s.name).trim(),
        dob: String(s.dob || '').trim(),
        gender: String(s.gender || '').trim(),
        to: Number(s.to || 1),
        tag: String(s.tag || 'Thành viên').trim() || 'Thành viên',
        pin: pin,
        fatherName: String(s.fatherName || '').trim(),
        motherName: String(s.motherName || '').trim(),
        fatherPhone: String(s.fatherPhone || '').trim(),
        motherPhone: String(s.motherPhone || '').trim(),
        studentPhone: String(s.studentPhone || '').trim(),
        cong: 0, tru: 0, cp: 0, kp: 0, tre: 0,
        doan: String(s.doan || '').trim(),
        note: String(s.note || '').trim(),
      };
      created.push(obj);
      return header.map(function (col) {
        const val = obj[col] !== undefined ? obj[col] : '';
        if (textCols.indexOf(col) !== -1 && String(val).trim() !== '') return "'" + String(val).trim();
        return val;
      });
    });

  if (!newRows.length) throw new Error('Không có dòng hợp lệ nào để nhập.');
  sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, header.length).setValues(newRows);
  return { imported: newRows.length, students: created };
}

function handleDeleteStudent_(payload, token) {
  verifyToken_(token, ['admin']);
  const id = String(payload.id || '').trim();
  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === id) {
      sheet.deleteRow(i + 1);
      return { deleted: id };
    }
  }
  throw new Error('Không tìm thấy học sinh để xóa.');
}

function handleSubmitFeedback_(payload, token) {
  const claims = verifyToken_(token, ['parent']);
  const msg = String(payload.parentMsg || '').trim();
  if (!msg) throw new Error('Vui lòng nhập nội dung phản hồi.');
  const config = getConfigMap_();
  const secret = config.tokenSecret || 'default-secret';
  const students = readStudents_();
  const realId = resolveRealStudentId_(claims.studentId, students, secret);
  const student = students.find(function (s) { return s.id === realId; });
  if (!student) throw new Error('Không tìm thấy học sinh.');

  const sheet = getSheet_(SHEET_NAMES.FEEDBACKS);
  const feedbackId = 'FB-' + Date.now();
  const timeStr = formatDateTime_(new Date());
  const row = [feedbackId, timeStr, "'" + student.id, student.name, msg, '', 'Chưa xem', ''];
  sheet.appendRow(row);
  const obj = rowToObject_(HEADERS.FEEDBACKS, row);
  obj.studentId = makePublicStudentKey_(student.id, secret);
  return obj;
}

function handleReplyFeedback_(payload, token) {
  verifyToken_(token, ['admin']);
  const feedbackId = String(payload.feedbackId || '').trim();
  const reply = String(payload.teacherReply || '').trim();
  const status = String(payload.status || (reply ? 'Đã phản hồi' : 'Đã xem')).trim();
  const sheet = getSheet_(SHEET_NAMES.FEEDBACKS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === feedbackId) {
      const nowStr = formatDateTime_(new Date());
      sheet.getRange(i + 1, 6, 1, 3).setValues([[reply, status, nowStr]]);
      return { feedbackId: feedbackId, teacherReply: reply, status: status, repliedAt: nowStr };
    }
  }
  throw new Error('Không tìm thấy phản hồi phụ huynh.');
}

function handleSaveAnnouncement_(payload, token) {
  verifyToken_(token, ['admin']);
  const title = String(payload.title || '').trim();
  const content = String(payload.content || '').trim();
  const category = String(payload.category || 'Chung').trim();
  const pinned = payload.pinned ? 'Có' : 'Không';
  if (!title || !content) throw new Error('Tiêu đề và nội dung thông báo không được trống.');

  const sheet = getSheet_(SHEET_NAMES.ANNOUNCEMENTS);
  const id = String(payload.id || '').trim() || 'TB-' + Date.now();
  const timeStr = formatDateTime_(new Date());
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === id) {
      sheet.getRange(i + 1, 1, 1, 6).setValues([[id, timeStr, title, content, category, pinned]]);
      return { id: id, time: timeStr, title: title, content: content, category: category, pinned: pinned === 'Có' };
    }
  }
  sheet.appendRow([id, timeStr, title, content, category, pinned]);
  return { id: id, time: timeStr, title: title, content: content, category: category, pinned: pinned === 'Có' };
}

function handleDeleteAnnouncement_(payload, token) {
  verifyToken_(token, ['admin']);
  const id = String(payload.id || '').trim();
  const sheet = getSheet_(SHEET_NAMES.ANNOUNCEMENTS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === id) {
      sheet.deleteRow(i + 1);
      return { deleted: id };
    }
  }
  throw new Error('Không tìm thấy thông báo.');
}

function handleUpdateConfig_(payload, token) {
  verifyToken_(token, ['admin']);
  const allowedKeys = [
    'schoolName', 'className', 'schoolYear', 'teacherName', 'teacherPhone',
    'currentWeek', 'termStartDate', 'termEndDate', 'autoWeek',
    'adminEmail', 'adminPassword', 'officerPassword', 'baseScore',
    'weightCong', 'weightTru', 'weightCp', 'weightKp', 'weightTre',
  ];
  const sheet = getSheet_(SHEET_NAMES.CONFIG);
  const rows = sheet.getDataRange().getValues();
  const keyToRow = {};
  for (let i = 1; i < rows.length; i++) keyToRow[String(rows[i][0]).trim()] = i;

  const textKeys = ['teacherPhone', 'termStartDate', 'termEndDate'];
  const toAppend = [];
  let changed = false;
  Object.keys(payload).forEach(function (k) {
    if (allowedKeys.indexOf(k) === -1) return;
    const val = String(payload[k] !== undefined ? payload[k] : '').trim();
    if ((k === 'adminPassword' || k === 'officerPassword') && !val) return;
    const storedVal = textKeys.indexOf(k) !== -1 && val ? "'" + val : val;
    if (keyToRow[k] !== undefined) {
      rows[keyToRow[k]][1] = storedVal;
      changed = true;
    } else {
      toAppend.push([k, storedVal, '']);
    }
  });

  if (changed && rows.length > 1) {
    sheet.getRange(2, 2, rows.length - 1, 1).setValues(rows.slice(1).map(function (r) { return [r[1]]; }));
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, 3).setValues(toAppend);
  }

  _cachedConfig = null;
  const fresh = getConfigMap_();
  const safe = getPublicConfig_(fresh);
  safe.adminEmail = fresh.adminEmail || '';
  safe.officerPassword = fresh.officerPassword || '';
  return safe;
}

// ============================================================================
// 9B. LƯU TRỮ & BACKUP DỮ LIỆU TUẦN (LuuTruTuan)
// ============================================================================

function readWeekBackups_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_NAMES.WEEK_BACKUPS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  return readTable_(sheet)
    .map(function (r) {
      let snapshot = { students: [], teams: [], logsCount: 0 };
      try {
        if (r.snapshotJson) snapshot = JSON.parse(String(r.snapshotJson));
      } catch (e) {}
      return {
        backupId: String(r.backupId || ''),
        weekNumber: Number(r.weekNumber || 1),
        weekLabel: String(r.weekLabel || 'Tuần 1'),
        startDate: normalizeIsoDateCell_(r.startDate),
        endDate: normalizeIsoDateCell_(r.endDate),
        savedAt: String(r.savedAt || ''),
        savedBy: String(r.savedBy || 'GVCN'),
        note: String(r.note || ''),
        totalStudents: Number(r.totalStudents || 0),
        avgScore: Number(r.avgScore || 100),
        totalCong: Number(r.totalCong || 0),
        totalTru: Number(r.totalTru || 0),
        totalAbsent: Number(r.totalAbsent || 0),
        topTeam: String(r.topTeam || ''),
        students: Array.isArray(snapshot.students) ? snapshot.students : [],
        teams: Array.isArray(snapshot.teams) ? snapshot.teams : [],
        logsCount: Number(snapshot.logsCount || 0),
      };
    })
    .reverse();
}

function createWeekBackupInternal_(payload, claims) {
  const config = getConfigMap_();
  const students = readStudents_();
  const logs = readLogs_();
  const activeInfo = resolveActiveWeekInfo_(config);

  const weekNumber = Number(payload.weekNumber || activeInfo.weekNumber || 1);
  const weekLabel = String(payload.weekLabel || ('Tuần ' + weekNumber)).trim();
  const startDate = String(payload.startDate || activeInfo.startDate || '').trim();
  const endDate = String(payload.endDate || activeInfo.endDate || '').trim();
  const note = String(payload.note || '').trim();
  const resetScores = Boolean(payload.resetScores);

  let totalScore = 0;
  let totalCong = 0;
  let totalTru = 0;
  let totalAbsent = 0;
  const teamMap = {};

  const studentSnapshots = students.map(function (s) {
    const sc = computeScore_(s, config);
    totalScore += sc;
    totalCong += s.cong;
    totalTru += s.tru;
    totalAbsent += s.cp + s.kp;
    const tKey = s.to || 1;
    if (!teamMap[tKey]) {
      teamMap[tKey] = { to: tKey, name: 'Tổ ' + tKey, count: 0, scoreSum: 0, cong: 0, tru: 0 };
    }
    teamMap[tKey].count += 1;
    teamMap[tKey].scoreSum += sc;
    teamMap[tKey].cong += s.cong;
    teamMap[tKey].tru += s.tru;
    return {
      id: s.id,
      name: s.name,
      to: s.to,
      tag: s.tag,
      cong: s.cong,
      tru: s.tru,
      cp: s.cp,
      kp: s.kp,
      tre: s.tre,
      score: sc,
      note: s.note,
    };
  });

  const avgScore =
    students.length > 0 ? Math.round((totalScore / students.length) * 10) / 10 : 100;

  const teams = Object.keys(teamMap)
    .map(function (k) {
      const t = teamMap[k];
      return {
        to: t.to,
        name: t.name,
        count: t.count,
        avgScore: t.count > 0 ? Math.round((t.scoreSum / t.count) * 10) / 10 : 100,
        cong: t.cong,
        tru: t.tru,
      };
    })
    .sort(function (a, b) { return b.avgScore - a.avgScore; });

  const topTeam = teams.length > 0 ? teams[0].name + ' (' + teams[0].avgScore + 'đ)' : '';
  const logsCount = logs.filter(function (l) { return l.week === weekLabel; }).length;

  const backupId = 'BK-T' + weekNumber + '-' + Date.now();
  const savedAt = formatDateTime_(new Date());
  const savedBy = claims.name || config.teacherName || 'GVCN';
  const snapshotObj = {
    students: studentSnapshots,
    teams: teams,
    logsCount: logsCount,
  };

  const ss = getSpreadsheet_();
  const sheet = ensureSheet_(ss, SHEET_NAMES.WEEK_BACKUPS, HEADERS.WEEK_BACKUPS, '#312e81');
  sheet.appendRow([
    backupId,
    weekNumber,
    weekLabel,
    startDate ? "'" + startDate : '',
    endDate ? "'" + endDate : '',
    savedAt,
    savedBy,
    note,
    students.length,
    avgScore,
    totalCong,
    totalTru,
    totalAbsent,
    topTeam,
    JSON.stringify(snapshotObj),
  ]);

  // Nếu GVCN chọn Reset điểm sang tuần mới sau khi đã sao lưu thành công
  let resetApplied = false;
  if (resetScores) {
    const studentSheet = getSheet_(SHEET_NAMES.STUDENTS);
    const lastRow = studentSheet.getLastRow();
    if (lastRow >= 2) {
      const sHeader = studentSheet.getRange(1, 1, 1, studentSheet.getLastColumn()).getValues()[0];
      ['cong', 'tru', 'cp', 'kp', 'tre'].forEach(function (colName) {
        const idx = sHeader.indexOf(colName);
        if (idx >= 0) studentSheet.getRange(2, idx + 1, lastRow - 1, 1).setValue(0);
      });
      resetApplied = true;
    }
  }

  return {
    backupId: backupId,
    weekNumber: weekNumber,
    weekLabel: weekLabel,
    startDate: startDate,
    endDate: endDate,
    savedAt: savedAt,
    savedBy: savedBy,
    note: note,
    totalStudents: students.length,
    avgScore: avgScore,
    totalCong: totalCong,
    totalTru: totalTru,
    totalAbsent: totalAbsent,
    topTeam: topTeam,
    students: studentSnapshots,
    teams: teams,
    logsCount: logsCount,
    resetApplied: resetApplied,
  };
}

function handleSaveWeekBackup_(payload, token) {
  const claims = verifyToken_(token, ['admin']);
  return createWeekBackupInternal_(payload, claims);
}

function handleRestoreWeekBackup_(payload, token) {
  const claims = verifyToken_(token, ['admin']);
  const backupId = String(payload.backupId || '').trim();
  if (!backupId) throw new Error('Thiếu mã bản sao lưu cần khôi phục.');

  const backups = readWeekBackups_();
  const target = backups.find(function (b) { return b.backupId === backupId; });
  if (!target || !target.students || !target.students.length) {
    throw new Error('Không tìm thấy dữ liệu sao lưu hợp lệ để khôi phục.');
  }

  // Tự động tạo bản sao lưu an toàn trước khi khôi phục để không bao giờ mất dữ liệu hiện tại
  const config = getConfigMap_();
  const curInfo = resolveActiveWeekInfo_(config);
  const safetyBackup = createWeekBackupInternal_(
    {
      weekNumber: curInfo.weekNumber,
      weekLabel: curInfo.weekLabel,
      startDate: curInfo.startDate,
      endDate: curInfo.endDate,
      note: 'Tự động backup an toàn trước khi khôi phục ' + target.weekLabel + ' (' + backupId + ')',
      resetScores: false,
    },
    claims
  );

  const snapMap = {};
  target.students.forEach(function (s) { snapMap[String(s.id).trim()] = s; });

  const sheet = getSheet_(SHEET_NAMES.STUDENTS);
  const rows = sheet.getDataRange().getValues();
  const header = rows[0].map(function (h) { return String(h).trim(); });
  const idCol = header.indexOf('id');
  const cols = ['cong', 'tru', 'cp', 'kp', 'tre'].map(function (k) {
    return { key: k, idx: header.indexOf(k) };
  });

  let restoredCount = 0;
  for (let i = 1; i < rows.length; i++) {
    const sid = String(rows[i][idCol]).trim();
    const snap = snapMap[sid];
    if (!snap) continue;
    cols.forEach(function (c) {
      if (c.idx >= 0) rows[i][c.idx] = Number(snap[c.key] || 0);
    });
    restoredCount++;
  }

  if (restoredCount > 0 && rows.length > 1) {
    cols.forEach(function (c) {
      if (c.idx >= 0) {
        sheet.getRange(2, c.idx + 1, rows.length - 1, 1).setValues(
          rows.slice(1).map(function (r) { return [r[c.idx]]; })
        );
      }
    });
  }

  return {
    restoredCount: restoredCount,
    restoredFrom: target.backupId,
    safetyBackup: safetyBackup,
    students: readStudents_(),
  };
}

function handleDeleteWeekBackup_(payload, token) {
  verifyToken_(token, ['admin']);
  const backupId = String(payload.backupId || '').trim();
  const sheet = getSheet_(SHEET_NAMES.WEEK_BACKUPS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim() === backupId) {
      sheet.deleteRow(i + 1);
      return { deleted: backupId };
    }
  }
  throw new Error('Không tìm thấy bản sao lưu cần xóa.');
}

// ============================================================================
// 10. HELPERS
// ============================================================================

function getSpreadsheet_() {
  if (_cachedSS) return _cachedSS;
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) { _cachedSS = active; return _cachedSS; }
  if (FALLBACK_SPREADSHEET_ID) { _cachedSS = SpreadsheetApp.openById(FALLBACK_SPREADSHEET_ID); return _cachedSS; }
  throw new Error('Không tìm thấy file Google Sheet.');
}

function getSheet_(name) {
  const sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('Chưa tìm thấy tab "' + name + '". Hãy chạy hàm setupSheets() trước.');
  return sheet;
}

function readTable_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(function (h) { return String(h).trim(); });
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every(function (c) { return c === '' || c === null || c === undefined; })) continue;
    out.push(rowToObject_(headers, row));
  }
  return out;
}

function rowToObject_(headers, row) {
  const obj = {};
  for (let i = 0; i < headers.length; i++) obj[headers[i]] = row[i] !== undefined ? row[i] : '';
  return obj;
}

function readStudents_() {
  return readTable_(getSheet_(SHEET_NAMES.STUDENTS)).map(normalizeStudent_);
}

function normalizeStudent_(r) {
  const rawDob = r.dob;
  const dobStr =
    rawDob instanceof Date
      ? Utilities.formatDate(rawDob, Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy')
      : String(rawDob || '').trim();
  return {
    id: String(r.id || '').trim(),
    name: String(r.name || '').trim(),
    dob: dobStr,
    gender: String(r.gender || '').trim(),
    to: Number(r.to || 1),
    tag: String(r.tag || 'Thành viên').trim() || 'Thành viên',
    pin: String(r.pin || '').trim(),
    fatherName: String(r.fatherName || '').trim(),
    motherName: String(r.motherName || '').trim(),
    fatherPhone: String(r.fatherPhone || '').trim(),
    motherPhone: String(r.motherPhone || '').trim(),
    studentPhone: String(r.studentPhone || '').trim(),
    cong: Number(r.cong || 0),
    tru: Number(r.tru || 0),
    cp: Number(r.cp || 0),
    kp: Number(r.kp || 0),
    tre: Number(r.tre || 0),
    doan: String(r.doan || '').trim(),
    note: String(r.note || '').trim(),
    officerPin: String(r.officerPin || '').trim(),
  };
}

function readAttendanceByDate_(targetDate) {
  const sheet = getSpreadsheet_().getSheetByName(SHEET_NAMES.ATTENDANCE);
  if (!sheet) return [];
  return readTable_(sheet)
    .map(function (r) {
      return {
        date: normalizeIsoDateCell_(r.date),
        studentId: String(r.studentId || '').trim(),
        studentName: String(r.studentName || '').trim(),
        status: String(r.status || 'CO_MAT').trim().toUpperCase(),
        note: String(r.note || '').trim(),
        updatedAt: String(r.updatedAt || '').trim(),
      };
    })
    .filter(function (r) { return r.date === targetDate && r.status !== 'CO_MAT'; });
}

function normalizeIsoDateCell_(val) {
  if (val instanceof Date) return formatIsoDate_(val);
  return String(val || '').trim();
}

function readLogs_() {
  return readTable_(getSheet_(SHEET_NAMES.LOGS))
    .map(function (r) {
      return {
        logId: String(r.logId || ''),
        time: String(r.time || ''),
        week: String(r.week || ''),
        studentId: String(r.studentId || '').trim(),
        studentName: String(r.studentName || ''),
        to: Number(r.to || 1),
        type: String(r.type || ''),
        amount: Number(r.amount || 1),
        reason: String(r.reason || ''),
        actorRole: String(r.actorRole || 'GVCN'),
        actorName: String(r.actorName || ''),
      };
    })
    .reverse();
}

function readFeedbacks_() {
  return readTable_(getSheet_(SHEET_NAMES.FEEDBACKS))
    .map(function (r) {
      return {
        feedbackId: String(r.feedbackId || ''),
        time: String(r.time || ''),
        studentId: String(r.studentId || '').trim(),
        studentName: String(r.studentName || ''),
        parentMsg: String(r.parentMsg || ''),
        teacherReply: String(r.teacherReply || ''),
        status: String(r.status || 'Chưa xem'),
        repliedAt: String(r.repliedAt || ''),
      };
    })
    .reverse();
}

function readAnnouncements_() {
  return readTable_(getSheet_(SHEET_NAMES.ANNOUNCEMENTS))
    .map(function (r) {
      return {
        id: String(r.id || ''),
        time: String(r.time || ''),
        title: String(r.title || ''),
        content: String(r.content || ''),
        category: String(r.category || 'Chung'),
        pinned: String(r.pinned || '').toLowerCase() === 'có' || r.pinned === true,
      };
    })
    .reverse()
    .sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
}

function computeScore_(s, cfg) {
  const base = Number(cfg.baseScore || 100);
  return (
    base +
    s.cong * Number(cfg.weightCong || 2) -
    s.tru * Number(cfg.weightTru || 2) -
    s.cp * Number(cfg.weightCp || 1) -
    s.kp * Number(cfg.weightKp || 5) -
    s.tre * Number(cfg.weightTre || 2)
  );
}

function getMaxStudentNumber_(rows, idCol) {
  let max = 0;
  for (let i = 1; i < rows.length; i++) {
    const m = String(rows[i][idCol] || '').match(/(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max && n < 100000) max = n;
    }
  }
  return max;
}

function generateNextStudentId_(rows, idCol) {
  return 'HS' + String(getMaxStudentNumber_(rows, idCol) + 1).padStart(2, '0');
}

function formatDateTime_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
}

function formatIsoDate_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}
