import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  EyeOff,
  Heart,
  Loader2,
  MessageCircleHeart,
  Send,
  Smile,
} from 'lucide-react';
import {
  nowFormatted,
  replyStudentVoiceApi,
  submitMoodApi,
  submitStudentVoiceApi,
  todayIsoLocal,
} from '../services/api';
import type { MoodRecord, MoodType, StudentVoice, VoiceTopic } from '../types';

export const VOICE_TOPICS: VoiceTopic[] = [
  'Học tập',
  'Bạn bè',
  'Gia đình',
  'Tâm lý và cảm xúc',
  'Ý kiến đóng góp',
  'Khác',
];

export const MOOD_OPTIONS: Array<{
  mood: MoodType;
  emoji: string;
  activeClass: string;
  pillClass: string;
}> = [
  {
    mood: 'Rất vui',
    emoji: '😄',
    activeClass: 'border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200',
    pillClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  {
    mood: 'Vui vẻ',
    emoji: '😊',
    activeClass: 'border-sky-500 bg-sky-50 ring-2 ring-sky-200',
    pillClass: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  {
    mood: 'Bình thường',
    emoji: '😐',
    activeClass: 'border-slate-500 bg-slate-100 ring-2 ring-slate-200',
    pillClass: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
  {
    mood: 'Buồn',
    emoji: '😔',
    activeClass: 'border-amber-500 bg-amber-50 ring-2 ring-amber-200',
    pillClass: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  {
    mood: 'Mệt mỏi',
    emoji: '😫',
    activeClass: 'border-rose-500 bg-rose-50 ring-2 ring-rose-200',
    pillClass: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
];

// ============================================================================
// 1. STUDENT SIDE: "💌 Điều em muốn nói" + "😊 HÔM NAY EM THẾ NÀO?"
// ============================================================================
interface StudentVoiceFormProps {
  token: string;
  myVoices: StudentVoice[];
  todayMood: MoodRecord | null;
  onVoiceSubmitted: (voice: StudentVoice) => void;
  onMoodSubmitted: (mood: MoodRecord) => void;
}

export const StudentVoiceForm: React.FC<StudentVoiceFormProps> = ({
  token,
  myVoices,
  todayMood,
  onVoiceSubmitted,
  onMoodSubmitted,
}) => {
  const [topic, setTopic] = useState<VoiceTopic>('Học tập');
  const [content, setContent] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [sendingVoice, setSendingVoice] = useState(false);
  const [voiceToast, setVoiceToast] = useState('');
  const [voiceError, setVoiceError] = useState('');

  const [selectedMood, setSelectedMood] = useState<MoodType>(
    (todayMood?.mood as MoodType) || 'Vui vẻ'
  );
  const [moodNote, setMoodNote] = useState(todayMood?.note || '');
  const [sendingMood, setSendingMood] = useState(false);
  const [moodToast, setMoodToast] = useState('');
  const [moodError, setMoodError] = useState('');

  React.useEffect(() => {
    if (todayMood) {
      setSelectedMood((todayMood.mood as MoodType) || 'Vui vẻ');
      setMoodNote(todayMood.note || '');
    }
  }, [todayMood?.id, todayMood?.mood, todayMood?.note]);

  async function handleVoiceSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSendingVoice(true);
    setVoiceError('');
    try {
      const saved = await submitStudentVoiceApi(token, {
        topic,
        content: content.trim(),
        anonymous,
      });
      setContent('');
      onVoiceSubmitted(saved);
      setVoiceToast(
        anonymous
          ? 'Đã gửi lời chia sẻ ẩn danh tới thầy cô!'
          : 'Đã gửi lời chia sẻ tới thầy cô!'
      );
      setTimeout(() => setVoiceToast(''), 3500);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Không thể gửi lời chia sẻ. Vui lòng thử lại.');
    } finally {
      setSendingVoice(false);
    }
  }

  async function handleMoodSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSendingMood(true);
    setMoodError('');
    try {
      const saved = await submitMoodApi(token, {
        mood: selectedMood,
        note: moodNote.trim(),
      });
      onMoodSubmitted(saved);
      setMoodToast('Cảm ơn em đã chia sẻ cảm xúc hôm nay!');
      setTimeout(() => setMoodToast(''), 3500);
    } catch (err) {
      setMoodError(err instanceof Error ? err.message : 'Không thể lưu cảm xúc. Vui lòng thử lại.');
    } finally {
      setSendingMood(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* KHỐI 1: 💌 Điều em muốn nói (khớp ảnh mẫu của bạn) */}
      <section className="glass-card rounded-3xl p-4 sm:p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-pink-50 text-pink-600">
            <MessageCircleHeart className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">💌 Điều em muốn nói</h3>
            <p className="text-xs text-slate-500">
              Có điều gì muốn chia sẻ với thầy cô? Thầy cô luôn sẵn sàng lắng nghe em.
            </p>
          </div>
        </div>

        <form onSubmit={handleVoiceSubmit} className="mt-5 space-y-4">
          <div>
            <p className="mb-2.5 text-xs font-bold text-slate-700">Chủ đề chia sẻ</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {VOICE_TOPICS.map((t) => {
                const active = topic === t;
                return (
                  <label
                    key={t}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 font-semibold text-indigo-800'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="voice-topic"
                      checked={active}
                      onChange={() => setTopic(t)}
                      className="h-4 w-4 text-indigo-600"
                    />
                    <span>{t}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <textarea
              rows={4}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Viết điều em muốn nói tại đây..."
              className="glass-input w-full rounded-2xl p-3.5 text-sm outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            <EyeOff className="h-3.5 w-3.5 text-slate-500" />
            <span>Gửi ẩn danh (thầy cô sẽ không thấy tên em)</span>
          </label>

          {voiceError && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              {voiceError}
            </div>
          )}

          {voiceToast && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              {voiceToast}
            </div>
          )}

          <button
            type="submit"
            disabled={sendingVoice}
            className="btn-glass-primary flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-60"
          >
            {sendingVoice ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Gửi lời chia sẻ
          </button>
        </form>

        {myVoices.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-4">
            <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
              Lời chia sẻ gần đây của em ({myVoices.length})
            </h4>
            <div className="space-y-2.5">
              {myVoices.slice(0, 5).map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-pink-50 px-2.5 py-0.5 font-bold text-pink-700">
                      {v.topic}
                    </span>
                    <span className="text-[11px] text-slate-400">{v.time}</span>
                  </div>
                  <p className="mt-2 text-slate-800">{v.content}</p>
                  {v.teacherReply && (
                    <div className="mt-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 p-2.5">
                      <span className="font-bold text-indigo-800">Thầy/Cô nhắn em: </span>
                      <span className="text-slate-700">{v.teacherReply}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* KHỐI 2: 😊 HÔM NAY EM THẾ NÀO? (khớp ảnh mẫu của bạn) */}
      <section className="glass-card rounded-3xl p-4 sm:p-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
            <Smile className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold uppercase tracking-wide text-indigo-700">
              😊 HÔM NAY EM THẾ NÀO?
            </h3>
            <p className="text-xs text-slate-500">Hãy chọn cảm xúc của em hôm nay nhé!</p>
          </div>
        </div>

        <form onSubmit={handleMoodSubmit} className="mt-4 space-y-4 sm:mt-5">
          <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
            {MOOD_OPTIONS.map((opt) => {
              const active = selectedMood === opt.mood;
              return (
                <button
                  key={opt.mood}
                  type="button"
                  onClick={() => setSelectedMood(opt.mood)}
                  className={`flex flex-col items-center justify-center rounded-2xl border px-1 py-3 text-center transition active:scale-95 sm:p-4 ${
                    active
                      ? opt.activeClass
                      : 'border-slate-200 bg-slate-50/70 hover:border-indigo-200 hover:bg-white'
                  }`}
                >
                  <span className="text-2xl leading-none sm:text-3xl">{opt.emoji}</span>
                  <span className="mt-1.5 text-[10px] font-bold leading-tight text-slate-800 sm:mt-2 sm:text-xs">
                    {opt.mood}
                  </span>
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={moodNote}
            onChange={(e) => setMoodNote(e.target.value)}
            placeholder="Em có muốn chia sẻ thêm không? (Không bắt buộc)"
            className="glass-input w-full rounded-xl px-3.5 py-2.5 text-sm outline-none"
          />

          {moodError && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              {moodError}
            </div>
          )}

          {moodToast && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <Heart className="h-4 w-4 text-rose-500" />
              {moodToast}
            </div>
          )}

          <button
            type="submit"
            disabled={sendingMood}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
          >
            {sendingMood && <Loader2 className="h-4 w-4 animate-spin" />}
            {todayMood ? 'Cập nhật cảm xúc hôm nay' : 'Gửi cảm xúc hôm nay'}
          </button>
        </form>
      </section>
    </div>
  );
};

// ============================================================================
// 2. ADMIN (GVCN) SIDE: HỘP THƯ "ĐIỀU EM MUỐN NÓI" & THỐNG KÊ CẢM XÚC
// ============================================================================
interface AdminVoiceInboxProps {
  token: string;
  voices: StudentVoice[];
  moods: MoodRecord[];
  todayDate?: string;
  onVoiceUpdated: (updated: StudentVoice[]) => void;
}

export const AdminVoiceInbox: React.FC<AdminVoiceInboxProps> = ({
  token,
  voices,
  moods,
  todayDate,
  onVoiceUpdated,
}) => {
  const [topicFilter, setTopicFilter] = useState<string>('ALL');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const today = todayDate || todayIsoLocal();

  const todayMoods = useMemo(() => moods.filter((m) => m.date === today), [moods, today]);

  const moodCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    MOOD_OPTIONS.forEach((m) => (counts[m.mood] = 0));
    todayMoods.forEach((m) => {
      counts[m.mood] = (counts[m.mood] || 0) + 1;
    });
    return counts;
  }, [todayMoods]);

  const filteredVoices = useMemo(() => {
    if (topicFilter === 'ALL') return voices;
    return voices.filter((v) => v.topic === topicFilter);
  }, [voices, topicFilter]);

  function handleReply(voice: StudentVoice, markReadOnly = false) {
    const replyText = markReadOnly ? voice.teacherReply : (replyDrafts[voice.id] || '').trim();
    if (!markReadOnly && !replyText) return;
    const status = replyText ? 'Đã phản hồi' : 'Đã xem';
    const nowStr = nowFormatted();

    const prev = voices;
    const next = voices.map((v) =>
      v.id === voice.id ? { ...v, status, teacherReply: replyText, repliedAt: nowStr } : v
    );
    onVoiceUpdated(next);
    if (!markReadOnly) setReplyDrafts((d) => ({ ...d, [voice.id]: '' }));

    replyStudentVoiceApi(token, { id: voice.id, teacherReply: replyText, status }).catch(() => {
      onVoiceUpdated(prev);
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Thống kê cảm xúc hôm nay */}
      <section className="glass-card rounded-3xl p-4 sm:p-6">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              😊 Cảm xúc học sinh hôm nay ({today})
            </h3>
            <p className="text-xs text-slate-500">
              {todayMoods.length} học sinh đã chia sẻ cảm xúc hôm nay
            </p>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:gap-3">
          {MOOD_OPTIONS.map((opt) => (
            <div
              key={opt.mood}
              className={`rounded-2xl px-1 py-2.5 text-center ring-1 sm:p-3.5 ${opt.pillClass}`}
            >
              <div className="text-xl leading-none sm:text-2xl">{opt.emoji}</div>
              <div className="tabular-nums mt-1 text-base font-extrabold sm:text-xl">
                {moodCounts[opt.mood] || 0}
              </div>
              <div className="truncate text-[10px] font-semibold sm:text-[11px]">{opt.mood}</div>
            </div>
          ))}
        </div>

        {moods.length > 0 && (
          <div className="mt-4 max-h-56 space-y-2 overflow-y-auto pr-1">
            {moods.slice(0, 15).map((m) => {
              const opt = MOOD_OPTIONS.find((o) => o.mood === m.mood) || MOOD_OPTIONS[2];
              const needsCare = m.mood === 'Buồn' || m.mood === 'Mệt mỏi';
              return (
                <div
                  key={m.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-xs ${
                    needsCare ? 'bg-rose-50/70 ring-1 ring-rose-200' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{opt.emoji}</span>
                    <span className="font-bold text-slate-900">{m.studentName}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${opt.pillClass}`}>
                      {m.mood}
                    </span>
                    {m.note && <span className="text-slate-600">— “{m.note}”</span>}
                  </div>
                  <span className="text-[11px] text-slate-400">{m.time}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Hộp thư "Điều em muốn nói" */}
      <section className="space-y-3.5 sm:space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <h3 className="text-sm font-bold text-slate-900">
            💌 Hộp thư "Điều em muốn nói" ({voices.length})
          </h3>
          <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
            <button
              onClick={() => setTopicFilter('ALL')}
              className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1 text-xs font-bold ${
                topicFilter === 'ALL'
                  ? 'bg-pink-600 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              Tất cả
            </button>
            {VOICE_TOPICS.map((t) => (
              <button
                key={t}
                onClick={() => setTopicFilter(t)}
                className={`min-h-[34px] shrink-0 rounded-xl px-3 py-1 text-xs font-bold ${
                  topicFilter === t
                    ? 'bg-pink-600 text-white'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {filteredVoices.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
            Chưa có lời chia sẻ nào trong mục này.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredVoices.map((v) => (
              <div
                key={v.id}
                className="glass-card glass-card-hover rounded-3xl p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-pink-50 px-2.5 py-0.5 text-[11px] font-bold text-pink-700 ring-1 ring-pink-200">
                      {v.topic}
                    </span>
                    {v.anonymous ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        <EyeOff className="h-3 w-3" /> Học sinh ẩn danh
                      </span>
                    ) : (
                      <span className="text-sm font-bold text-slate-900">
                        {v.studentName}{' '}
                        <span className="text-xs font-normal text-slate-400">({v.studentId})</span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">{v.time}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        v.status === 'Chưa xem'
                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-line rounded-xl bg-slate-50 p-3.5 text-sm text-slate-800">
                  {v.content}
                </p>

                {v.teacherReply && (
                  <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs">
                    <span className="font-bold text-indigo-800">
                      Phản hồi của bạn ({v.repliedAt}):{' '}
                    </span>
                    <span className="text-slate-700">{v.teacherReply}</span>
                  </div>
                )}

                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  {!v.anonymous ? (
                    <>
                      <input
                        type="text"
                        value={replyDrafts[v.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [v.id]: e.target.value }))
                        }
                        placeholder="Viết lời động viên / phản hồi lại cho em..."
                        className="glass-input flex-1 rounded-xl px-3.5 py-2 text-xs outline-none"
                      />
                      <button
                        onClick={() => handleReply(v)}
                        disabled={!(replyDrafts[v.id] || '').trim()}
                        className="btn-glass-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" /> Gửi phản hồi
                      </button>
                    </>
                  ) : (
                    v.status === 'Chưa xem' && (
                      <button
                        onClick={() => handleReply(v, true)}
                        className="inline-flex items-center gap-1.5 self-start rounded-xl bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Đánh dấu đã đọc
                      </button>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
