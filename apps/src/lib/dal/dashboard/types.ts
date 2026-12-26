import type {
  JLPTLevel,
  StudyDomain,
  StudyMode,
} from "@/generated/prisma/client"
import type { LessonFolderRecord } from "@/lib/kanji/lesson-folders/tree"
import { APP_TIMEZONE } from "@/lib/srs/streak"

export const ALL_STUDY_MODES: readonly StudyMode[] = [
  "Flashcard",
  "Learn",
  "Test",
  "Match",
  "Write",
  "Listen",
  "KanjiFlashcard",
  "KanjiQuiz",
  "GeminiQuiz",
] as const

export const STUDY_MODE_META: Record<
  StudyMode,
  { label: string; shortLabel: string; domain: StudyDomain }
> = {
  Flashcard: {
    label: "Flashcard Từ vựng",
    shortLabel: "Flashcard",
    domain: "VOCAB",
  },
  Learn: { label: "Học thích ứng", shortLabel: "Học", domain: "VOCAB" },
  Test: { label: "Kiểm tra", shortLabel: "Kiểm tra", domain: "VOCAB" },
  Match: { label: "Ghép thẻ", shortLabel: "Ghép thẻ", domain: "VOCAB" },
  Write: { label: "Luyện viết đáp án", shortLabel: "Viết", domain: "VOCAB" },
  Listen: { label: "Nghe & viết", shortLabel: "Nghe", domain: "VOCAB" },
  KanjiFlashcard: {
    label: "Kanji Flashcard",
    shortLabel: "Kanji FC",
    domain: "KANJI",
  },
  KanjiQuiz: {
    label: "Trắc nghiệm Kanji",
    shortLabel: "Kanji Quiz",
    domain: "KANJI",
  },
  GeminiQuiz: {
    label: "Bộ đề Gemini",
    shortLabel: "Gemini Quiz",
    domain: "KANJI",
  },
}

export const JLPT_ORDER: readonly JLPTLevel[] = ["N5", "N4", "N3", "N2", "N1"]
const WEEKDAY_LABELS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const
const DAY_MS = 24 * 60 * 60 * 1000

export interface DashboardDailyGoal {
  dailyCardTarget: number
  dailyTimeTarget: number
  cardProgressPercent: number
  timeProgressPercent: number
  isCardTargetMet: boolean
  isTimeTargetMet: boolean
}

export interface DashboardTodaySummary {
  dateKey: string
  totalStudied: number
  vocabStudied: number
  kanjiStudied: number
  cardsCorrect: number
  cardsIncorrect: number
  accuracyPercent: number
  timeSpentSeconds: number
  timeSpentMinutes: number
}

export interface DashboardSrsDueSummary {
  totalDue: number
  vocabDue: number
  kanjiDue: number
  kanjiCharDue: number
  compoundDue: number
  vocabMasteredCount: number
}

export interface DashboardKanjiSummary {
  totalKanjis: number
  learnedKanjis: number
  unlearnedKanjis: number
  learnedPercent: number
  totalCompounds: number
  totalLessons: number
}

export interface DashboardMistakesSummary {
  activeTotal: number
  activeVocab: number
  activeKanjiGroup: number
  activeKanji: number
  activeCompound: number
  masteredTotal: number
}

export interface DashboardWeeklyPoint {
  date: string
  dayName: string
  shortDate: string
  vocabStudied: number
  kanjiStudied: number
  totalStudied: number
  timeSpentMinutes: number
  accuracyPercent: number
}

export interface DashboardModePerformance {
  mode: StudyMode
  label: string
  shortLabel: string
  domain: StudyDomain
  totalSessions: number
  totalCards: number
  correctCards: number
  accuracy: number
  totalDurationSeconds: number
}

export interface DashboardLessonProgress {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  folderId: string | null
  kanjiIds: string[]
  learnedKanjiIds: string[]
  totalKanjis: number
  learnedKanjis: number
  percentage: number
}

export interface DashboardRecentSet {
  id: string
  name: string
  description: string | null
  cardCount: number
  masteredCount: number
  masteryPercent: number
  jlptLevels: JLPTLevel[]
  updatedAt: string
  folder: { id: string; name: string } | null
}

export interface DashboardRecentSession {
  id: string
  domain: StudyDomain
  mode: StudyMode
  modeLabel: string
  targetLabel: string
  targetHref: string | null
  startedAt: string
  durationSeconds: number
  totalCards: number
  correctCards: number
  incorrectCards: number
  score: number
}

export type DashboardTopMistake =
  | {
      id: string
      itemType: "CARD"
      term: string
      reading: string
      definition: string
      studySetId: string | null
      studySetName: string | null
      jlptLevel: JLPTLevel | null
      wrongCount: number
      lastWrongAt: string
    }
  | {
      id: string
      itemType: "KANJI"
      surface: string
      hanViet: string
      meaningVi: string
      wrongCount: number
      lastWrongAt: string
    }
  | {
      id: string
      itemType: "COMPOUND"
      surface: string
      hanViet: string
      meaningVi: string
      wrongCount: number
      lastWrongAt: string
    }

export interface UnifiedDashboardData {
  greeting: string
  streak: {
    current: number
    longest: number
    lastStudyDate: string | null
    studiedToday: boolean
  }
  dailyGoal: DashboardDailyGoal
  today: DashboardTodaySummary
  srsDue: DashboardSrsDueSummary
  kanjiProgress: DashboardKanjiSummary
  mistakes: DashboardMistakesSummary
  vocabTotals: {
    totalSets: number
    totalCards: number
  }
  weeklyActivity: DashboardWeeklyPoint[]
  modePerformance: DashboardModePerformance[]
  lessonFolders: LessonFolderRecord[]
  lessons: DashboardLessonProgress[]
  recentSets: DashboardRecentSet[]
  recentSessions: DashboardRecentSession[]
  topMistakes: DashboardTopMistake[]
}

export function calculatePercentage(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0
  if (part >= total) return 100
  return Math.round((part / total) * 100)
}

export function getGreetingInTimezone(
  now: Date,
  timeZone: string = APP_TIMEZONE
): string {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    hour12: false,
  }).format(now)
  const hour = Number.parseInt(hourStr, 10)
  if (!Number.isFinite(hour) || hour < 12) return "Chào buổi sáng"
  if (hour < 18) return "Chào buổi chiều"
  return "Chào buổi tối"
}

export function buildPastDateKeys(
  todayKey: string,
  days: number
): Array<{ date: string; dayName: string; shortDate: string }> {
  const [yearStr, monthStr, dayStr] = todayKey.split("-")
  const todayUtcMs = Date.UTC(
    Number(yearStr),
    Number(monthStr) - 1,
    Number(dayStr)
  )

  const result: Array<{ date: string; dayName: string; shortDate: string }> = []
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(todayUtcMs - offset * DAY_MS)
    const y = d.getUTCFullYear()
    const m = String(d.getUTCMonth() + 1).padStart(2, "0")
    const day = String(d.getUTCDate()).padStart(2, "0")
    const date = `${y}-${m}-${day}`
    const dayName = WEEKDAY_LABELS_VI[d.getUTCDay()] ?? "T2"
    result.push({
      date,
      dayName,
      shortDate: `${day}/${m}`,
    })
  }
  return result
}

export function resolveSessionTarget(session: {
  domain: StudyDomain
  scopeLabel: string | null
  studySet: { id: string; name: string } | null
  lesson: { id: string; code: string; title: string } | null
  quizSet: { id: string; title: string } | null
}): { targetLabel: string; targetHref: string | null } {
  if (session.studySet) {
    return {
      targetLabel: session.studySet.name,
      targetHref: `/sets/${session.studySet.id}`,
    }
  }
  if (session.lesson) {
    return {
      targetLabel: `${session.lesson.code} · ${session.lesson.title}`,
      targetHref: `/kanji?tab=lesson&group=${session.lesson.id}`,
    }
  }
  if (session.quizSet) {
    return {
      targetLabel: session.quizSet.title,
      targetHref: `/kanji/quiz?source=gemini&id=${session.quizSet.id}`,
    }
  }
  if (session.scopeLabel && session.scopeLabel.trim().length > 0) {
    return {
      targetLabel: session.scopeLabel.trim(),
      targetHref: session.domain === "KANJI" ? "/kanji" : "/library",
    }
  }
  return {
    targetLabel:
      session.domain === "KANJI"
        ? "Ôn tập Kanji tự do"
        : "Ôn tập Từ vựng tự do",
    targetHref: session.domain === "KANJI" ? "/kanji/flashcards" : "/library",
  }
}
