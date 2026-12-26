import type {
  CardStatus,
  StudyDomain,
  StudyMode,
} from "@/generated/prisma/client"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs"

export type StatsTimeRange = "7d" | "30d" | "90d" | "all"
export type SrsDomainFilter = "all" | "vocab" | "kanji"
export type SessionDomainFilter = "ALL" | "VOCAB" | "KANJI"

export const ALL_STUDY_MODES: readonly {
  mode: StudyMode
  domain: StudyDomain
}[] = [
  { mode: "Flashcard", domain: "VOCAB" },
  { mode: "Learn", domain: "VOCAB" },
  { mode: "Test", domain: "VOCAB" },
  { mode: "Match", domain: "VOCAB" },
  { mode: "Write", domain: "VOCAB" },
  { mode: "Listen", domain: "VOCAB" },
  { mode: "KanjiFlashcard", domain: "KANJI" },
  { mode: "KanjiQuiz", domain: "KANJI" },
  { mode: "GeminiQuiz", domain: "KANJI" },
] as const

export const VALID_STUDY_MODE_SET = new Set<string>(
  ALL_STUDY_MODES.map((item) => item.mode)
)

export const SRS_STATUS_META: Record<
  CardStatus,
  { name: string; color: string }
> = {
  New: { name: "Mới", color: "#3B82F6" },
  Learning: { name: "Đang học", color: "#F59E0B" },
  Review: { name: "Ôn tập", color: "#8B5CF6" },
  Mastered: { name: "Thuần thục", color: "#10B981" },
}

export interface HeatmapCell {
  date: string
  /** Tổng số thẻ học trong ngày (= vocabStudied + kanjiStudied, fallback cardsStudied) */
  count: number
  vocabStudied: number
  kanjiStudied: number
  /** Thời lượng học nguyên bản tính bằng GIÂY (không chia 60 ở DAL) */
  timeSpentSeconds: number
  level: 0 | 1 | 2 | 3 | 4
}

export interface WeeklyPeriodMetrics {
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
  cardsCorrect: number
  timeSpentSeconds: number
  accuracy: number
  studyDays: number
}

export interface WeeklySummaryComparison {
  thisWeek: WeeklyPeriodMetrics
  lastWeek: WeeklyPeriodMetrics
  growth: {
    cardsStudiedPercent: number
    timeSpentPercent: number
    accuracyDiff: number
  }
}

export interface OverviewKpiSummary {
  currentStreak: number
  longestStreak: number
  lastStudyDate: string | null
  totalCardsStudied: number
  totalVocabStudied: number
  totalKanjiStudied: number
  totalTimeSpentSeconds: number
  totalSessions: number
  vocabSessions: number
  kanjiSessions: number
  averageAccuracy: number
  activeDaysTotal: number
  weeklyComparison: WeeklySummaryComparison
}

export interface DailyStatsPoint {
  id: string
  date: string
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
  cardsCorrect: number
  cardsIncorrect: number
  /** Thời lượng học tính bằng GIÂY */
  timeSpentSeconds: number
  newCardsSeen: number
  reviewCards: number
  streak: number
  accuracy: number
}

export interface SrsDistributionItem {
  status: CardStatus
  name: string
  value: number
  color: string
}

export interface SrsDomainSummary {
  domain: SrsDomainFilter
  totalItems: number
  trackedItems: number
  dueCount: number
  masteredRate: number
  distribution: SrsDistributionItem[]
}

export interface SrsDistributionByDomain {
  all: SrsDomainSummary
  vocab: SrsDomainSummary
  kanji: SrsDomainSummary
}

export interface ModePerformanceItem {
  mode: StudyMode
  domain: StudyDomain
  totalSessions: number
  totalCards: number
  correctCards: number
  incorrectCards: number
  accuracy: number
  averageScore: number
  totalDurationSeconds: number
}

export interface TopVocabSetItem {
  id: string
  name: string
  cardCount: number
  learnedCount: number
  masteredCount: number
  sessionCount: number
  progressPercent: number
  masteredPercent: number
}

export interface TopKanjiLessonItem {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  totalKanjis: number
  learnedKanjis: number
  sessionCount: number
  progressPercent: number
}

export interface StudySessionHistoryItem {
  id: string
  domain: StudyDomain
  mode: StudyMode
  startedAt: string
  endedAt: string | null
  /** Thời lượng phiên học tính bằng GIÂY */
  duration: number
  totalCards: number
  correctCards: number
  incorrectCards: number
  score: number
  scopeLabel: string | null
  targetLabel: string
  targetHref: string | null
  studySet: { id: string; name: string } | null
  lesson: { id: string; code: string; title: string } | null
  quizSet: { id: string; title: string } | null
}

export interface StudySessionsHistoryResult {
  sessions: StudySessionHistoryItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function getTodayDateKey(now: Date = new Date()): string {
  return getDateKeyInTimezone(now, APP_TIMEZONE)
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays))
  const year = utc.getUTCFullYear()
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0")
  const day = String(utc.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function listDateKeysInclusive(
  startKey: string,
  endKey: string
): string[] {
  const keys: string[] = []
  let current = startKey
  for (let i = 0; i < 400 && current <= endKey; i++) {
    keys.push(current)
    current = addDaysToDateKey(current, 1)
  }
  return keys
}

export function normalizeStatsTimeRange(raw?: string): StatsTimeRange {
  switch (raw) {
    case "7":
    case "7d":
      return "7d"
    case "30":
    case "30d":
      return "30d"
    case "90":
    case "90d":
      return "90d"
    case "all":
      return "all"
    default:
      return "30d"
  }
}

export function computeTotalStudied(stat: {
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
}): number {
  const splitSum = stat.vocabStudied + stat.kanjiStudied
  return splitSum > 0
    ? Math.max(stat.cardsStudied, splitSum)
    : stat.cardsStudied
}

export function computeAccuracy(
  correct: number,
  incorrect: number,
  total: number
): number {
  const answered = correct + incorrect
  const denom = answered > 0 ? answered : total
  if (denom <= 0) return 0
  return Math.min(100, Math.round((correct / denom) * 100))
}

export function computeHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count <= 10) return 1
  if (count <= 25) return 2
  if (count <= 50) return 3
  return 4
}
