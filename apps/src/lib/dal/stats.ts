import { cache } from "react"
import type {
  CardStatus,
  Prisma,
  StudyDomain,
  StudyMode,
} from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import {
  APP_TIMEZONE,
  deriveCardStatus,
  effectiveCurrentStreak,
  getDateKeyInTimezone,
} from "@/lib/srs"
import { APP_SETTINGS_ID } from "@/schemas/settings"

// ============================================================================
// TYPES & CONSTANTS (Hợp nhất Từ vựng & Kanji — Single-user)
// ============================================================================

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

const VALID_STUDY_MODE_SET = new Set<string>(
  ALL_STUDY_MODES.map((item) => item.mode)
)

const SRS_STATUS_META: Record<CardStatus, { name: string; color: string }> = {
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

// ============================================================================
// DATE HELPERS (Múi giờ chuẩn Asia/Ho_Chi_Minh, tránh lệch UTC)
// ============================================================================

function getTodayDateKey(now: Date = new Date()): string {
  return getDateKeyInTimezone(now, APP_TIMEZONE)
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays))
  const year = utc.getUTCFullYear()
  const month = String(utc.getUTCMonth() + 1).padStart(2, "0")
  const day = String(utc.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function listDateKeysInclusive(startKey: string, endKey: string): string[] {
  const keys: string[] = []
  let current = startKey
  // Giới hạn an toàn tối đa 400 ngày cho vòng lặp sinh lịch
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

function computeTotalStudied(stat: {
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
}): number {
  const splitSum = stat.vocabStudied + stat.kanjiStudied
  return splitSum > 0 ? Math.max(stat.cardsStudied, splitSum) : stat.cardsStudied
}

function computeAccuracy(correct: number, incorrect: number, total: number): number {
  const answered = correct + incorrect
  const denom = answered > 0 ? answered : total
  if (denom <= 0) return 0
  return Math.min(100, Math.round((correct / denom) * 100))
}

function computeHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count <= 10) return 1
  if (count <= 25) return 2
  if (count <= 50) return 3
  return 4
}

// ============================================================================
// 1. TAB 1 — TỔNG QUAN KPI & SO SÁNH 7 NGÀY
// ============================================================================

export const getOverviewKpiSummary = cache(async (): Promise<OverviewKpiSummary> => {
  const now = new Date()
  const todayKey = getTodayDateKey(now)
  const thisWeekStartKey = addDaysToDateKey(todayKey, -6)
  const lastWeekEndKey = addDaysToDateKey(thisWeekStartKey, -1)
  const lastWeekStartKey = addDaysToDateKey(lastWeekEndKey, -6)

  const [
    settings,
    dailyAgg,
    activeDaysTotal,
    sessionGroups,
    thisWeekStats,
    lastWeekStats,
  ] = await Promise.all([
    prisma.appSettings.findUnique({
      where: { id: APP_SETTINGS_ID },
      select: {
        currentStreak: true,
        longestStreak: true,
        lastStudyDate: true,
      },
    }),
    prisma.dailyStats.aggregate({
      _sum: {
        cardsStudied: true,
        vocabStudied: true,
        kanjiStudied: true,
        cardsCorrect: true,
        cardsIncorrect: true,
        timeSpent: true,
      },
    }),
    prisma.dailyStats.count({
      where: {
        OR: [{ cardsStudied: { gt: 0 } }, { timeSpent: { gt: 0 } }],
      },
    }),
    prisma.studySession.groupBy({
      by: ["domain"],
      _count: { _all: true },
      _sum: {
        totalCards: true,
        correctCards: true,
        incorrectCards: true,
      },
    }),
    prisma.dailyStats.findMany({
      where: {
        date: { gte: thisWeekStartKey, lte: todayKey },
      },
    }),
    prisma.dailyStats.findMany({
      where: {
        date: { gte: lastWeekStartKey, lte: lastWeekEndKey },
      },
    }),
  ])

  const currentStreak = settings
    ? effectiveCurrentStreak(
        {
          currentStreak: settings.currentStreak,
          lastStudyDate: settings.lastStudyDate,
        },
        now,
        APP_TIMEZONE
      )
    : 0
  const longestStreak = Math.max(settings?.longestStreak ?? 0, currentStreak)

  const totalVocabStudied = dailyAgg._sum.vocabStudied ?? 0
  const totalKanjiStudied = dailyAgg._sum.kanjiStudied ?? 0
  const totalCardsStudied = computeTotalStudied({
    cardsStudied: dailyAgg._sum.cardsStudied ?? 0,
    vocabStudied: totalVocabStudied,
    kanjiStudied: totalKanjiStudied,
  })
  const totalTimeSpentSeconds = dailyAgg._sum.timeSpent ?? 0

  let vocabSessions = 0
  let kanjiSessions = 0
  let sessionCardsSum = 0
  let sessionCorrectSum = 0
  let sessionIncorrectSum = 0

  for (const g of sessionGroups) {
    if (g.domain === "VOCAB") vocabSessions += g._count._all
    else if (g.domain === "KANJI") kanjiSessions += g._count._all
    sessionCardsSum += g._sum.totalCards ?? 0
    sessionCorrectSum += g._sum.correctCards ?? 0
    sessionIncorrectSum += g._sum.incorrectCards ?? 0
  }

  const totalSessions = vocabSessions + kanjiSessions

  const dailyCorrect = dailyAgg._sum.cardsCorrect ?? 0
  const dailyIncorrect = dailyAgg._sum.cardsIncorrect ?? 0
  const averageAccuracy =
    dailyCorrect + dailyIncorrect > 0
      ? computeAccuracy(dailyCorrect, dailyIncorrect, totalCardsStudied)
      : computeAccuracy(sessionCorrectSum, sessionIncorrectSum, sessionCardsSum)

  const summarizePeriod = (
    rows: typeof thisWeekStats
  ): WeeklyPeriodMetrics => {
    let cardsStudied = 0
    let vocabStudied = 0
    let kanjiStudied = 0
    let cardsCorrect = 0
    let cardsIncorrect = 0
    let timeSpentSeconds = 0
    let studyDays = 0

    for (const s of rows) {
      const rowTotal = computeTotalStudied(s)
      cardsStudied += rowTotal
      vocabStudied += s.vocabStudied
      kanjiStudied += s.kanjiStudied
      cardsCorrect += s.cardsCorrect
      cardsIncorrect += s.cardsIncorrect
      timeSpentSeconds += s.timeSpent
      if (rowTotal > 0 || s.timeSpent > 0) {
        studyDays += 1
      }
    }

    return {
      cardsStudied,
      vocabStudied,
      kanjiStudied,
      cardsCorrect,
      timeSpentSeconds,
      accuracy: computeAccuracy(cardsCorrect, cardsIncorrect, cardsStudied),
      studyDays,
    }
  }

  const thisWeek = summarizePeriod(thisWeekStats)
  const lastWeek = summarizePeriod(lastWeekStats)

  const calcGrowthPercent = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? 100 : 0
    return Math.round(((curr - prev) / prev) * 100)
  }

  return {
    currentStreak,
    longestStreak,
    lastStudyDate: settings?.lastStudyDate ?? null,
    totalCardsStudied,
    totalVocabStudied,
    totalKanjiStudied,
    totalTimeSpentSeconds,
    totalSessions,
    vocabSessions,
    kanjiSessions,
    averageAccuracy,
    activeDaysTotal,
    weeklyComparison: {
      thisWeek,
      lastWeek,
      growth: {
        cardsStudiedPercent: calcGrowthPercent(
          thisWeek.cardsStudied,
          lastWeek.cardsStudied
        ),
        timeSpentPercent: calcGrowthPercent(
          thisWeek.timeSpentSeconds,
          lastWeek.timeSpentSeconds
        ),
        accuracyDiff: thisWeek.accuracy - lastWeek.accuracy,
      },
    },
  }
})

// ============================================================================
// 2. TAB 1 — HEATMAP HOẠT ĐỘNG 365 NGÀY (SỬA BUG #1: KHÔNG CHIA 60 Ở DAL)
// ============================================================================

export const getHeatmapData = cache(
  async (yearParam?: string): Promise<HeatmapCell[]> => {
    const todayKey = getTodayDateKey()
    let startKey: string
    let endKey: string

    const parsedYear =
      yearParam && yearParam !== "recent" ? Number.parseInt(yearParam, 10) : NaN
    if (Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100) {
      startKey = `${parsedYear}-01-01`
      endKey = `${parsedYear}-12-31`
    } else {
      endKey = todayKey
      startKey = addDaysToDateKey(todayKey, -364)
    }

    const stats = await prisma.dailyStats.findMany({
      where: {
        date: {
          gte: startKey,
          lte: endKey,
        },
      },
      select: {
        date: true,
        cardsStudied: true,
        vocabStudied: true,
        kanjiStudied: true,
        timeSpent: true,
      },
    })

    const statsMap = new Map(stats.map((s) => [s.date, s]))
    const dateKeys = listDateKeysInclusive(startKey, endKey)

    return dateKeys.map((dateKey) => {
      const stat = statsMap.get(dateKey)
      const vocabStudied = stat?.vocabStudied ?? 0
      const kanjiStudied = stat?.kanjiStudied ?? 0
      const count = stat ? computeTotalStudied(stat) : 0
      // Giữ nguyên đơn vị GIÂY từ DB (DailyStats.timeSpent), UI chỉ định dạng 1 lần duy nhất
      const timeSpentSeconds = stat?.timeSpent ?? 0

      return {
        date: dateKey,
        count,
        vocabStudied,
        kanjiStudied,
        timeSpentSeconds,
        level: computeHeatmapLevel(count),
      }
    })
  }
)

// ============================================================================
// 3. TAB 2 — TIẾN ĐỘ THEO NGÀY TÁCH 2 MẢNG (SỬA BUG #2: "all" KHÔNG FALLBACK 30D)
// ============================================================================

export const getDailyStats = cache(
  async (rangeInput: StatsTimeRange | string = "30d"): Promise<DailyStatsPoint[]> => {
    const range = normalizeStatsTimeRange(rangeInput)
    const todayKey = getTodayDateKey()

    if (range === "all") {
      // SỬA BUG #2: Khi chọn "all", truy vấn toàn bộ lịch sử KHÔNG giới hạn ngày bắt đầu
      const allStats = await prisma.dailyStats.findMany({
        orderBy: { date: "asc" },
      })

      return allStats.map((stat) => {
        const cardsStudied = computeTotalStudied(stat)
        return {
          id: stat.id,
          date: stat.date,
          cardsStudied,
          vocabStudied: stat.vocabStudied,
          kanjiStudied: stat.kanjiStudied,
          cardsCorrect: stat.cardsCorrect,
          cardsIncorrect: stat.cardsIncorrect,
          timeSpentSeconds: stat.timeSpent,
          newCardsSeen: stat.newCardsSeen,
          reviewCards: stat.reviewCards,
          streak: stat.streak,
          accuracy: computeAccuracy(
            stat.cardsCorrect,
            stat.cardsIncorrect,
            cardsStudied
          ),
        }
      })
    }

    const daysCount = range === "7d" ? 7 : range === "90d" ? 90 : 30
    const fromKey = addDaysToDateKey(todayKey, -(daysCount - 1))

    const rows = await prisma.dailyStats.findMany({
      where: {
        date: {
          gte: fromKey,
          lte: todayKey,
        },
      },
      orderBy: { date: "asc" },
    })

    const rowMap = new Map(rows.map((r) => [r.date, r]))
    const dateKeys = listDateKeysInclusive(fromKey, todayKey)

    return dateKeys.map((dateKey) => {
      const stat = rowMap.get(dateKey)
      if (!stat) {
        return {
          id: `empty-${dateKey}`,
          date: dateKey,
          cardsStudied: 0,
          vocabStudied: 0,
          kanjiStudied: 0,
          cardsCorrect: 0,
          cardsIncorrect: 0,
          timeSpentSeconds: 0,
          newCardsSeen: 0,
          reviewCards: 0,
          streak: 0,
          accuracy: 0,
        }
      }

      const cardsStudied = computeTotalStudied(stat)
      return {
        id: stat.id,
        date: stat.date,
        cardsStudied,
        vocabStudied: stat.vocabStudied,
        kanjiStudied: stat.kanjiStudied,
        cardsCorrect: stat.cardsCorrect,
        cardsIncorrect: stat.cardsIncorrect,
        timeSpentSeconds: stat.timeSpent,
        newCardsSeen: stat.newCardsSeen,
        reviewCards: stat.reviewCards,
        streak: stat.streak,
        accuracy: computeAccuracy(
          stat.cardsCorrect,
          stat.cardsIncorrect,
          cardsStudied
        ),
      }
    })
  }
)

// ============================================================================
// 4. TAB 2 — PHÂN BỐ TRẠNG THÁI SRS THEO MẢNG (dùng deriveCardStatus)
// ============================================================================

export const getSrsDistributionAllDomains = cache(
  async (): Promise<SrsDistributionByDomain> => {
    const now = new Date()

    const [srsRows, totalCards, totalKanjis, totalCompounds] =
      await Promise.all([
        prisma.srsProgress.findMany({
          select: {
            itemType: true,
            repetitions: true,
            intervalDays: true,
            lastReviewedAt: true,
            dueAt: true,
          },
        }),
        prisma.card.count(),
        prisma.kanji.count(),
        prisma.compound.count(),
      ])

    const makeEmptyCounts = (): Record<CardStatus, number> => ({
      New: 0,
      Learning: 0,
      Review: 0,
      Mastered: 0,
    })

    const vocabCounts = makeEmptyCounts()
    const kanjiCounts = makeEmptyCounts()
    let vocabTracked = 0
    let kanjiTracked = 0
    let vocabDueTracked = 0
    let kanjiDueTracked = 0

    for (const row of srsRows) {
      const derivedStatus = deriveCardStatus({
        repetitions: row.repetitions,
        intervalDays: row.intervalDays,
        lastReviewedAt: row.lastReviewedAt,
      })
      const isDueNow = row.dueAt.getTime() <= now.getTime()

      if (row.itemType === "CARD") {
        vocabTracked += 1
        vocabCounts[derivedStatus] += 1
        if (isDueNow) vocabDueTracked += 1
      } else {
        kanjiTracked += 1
        kanjiCounts[derivedStatus] += 1
        if (isDueNow) kanjiDueTracked += 1
      }
    }

    const totalVocabItems = totalCards
    const totalKanjiItems = totalKanjis + totalCompounds

    // Những mục chưa có bản ghi SrsProgress được tính vào trạng thái "New"
    const untrackedVocab = Math.max(0, totalVocabItems - vocabTracked)
    const untrackedKanji = Math.max(0, totalKanjiItems - kanjiTracked)

    vocabCounts.New += untrackedVocab
    kanjiCounts.New += untrackedKanji

    const allCounts: Record<CardStatus, number> = {
      New: vocabCounts.New + kanjiCounts.New,
      Learning: vocabCounts.Learning + kanjiCounts.Learning,
      Review: vocabCounts.Review + kanjiCounts.Review,
      Mastered: vocabCounts.Mastered + kanjiCounts.Mastered,
    }

    const buildSummary = (
      domain: SrsDomainFilter,
      counts: Record<CardStatus, number>,
      totalItems: number,
      trackedItems: number,
      dueCount: number
    ): SrsDomainSummary => {
      const distribution: SrsDistributionItem[] = (
        ["New", "Learning", "Review", "Mastered"] as const
      ).map((status) => ({
        status,
        name: SRS_STATUS_META[status].name,
        value: counts[status],
        color: SRS_STATUS_META[status].color,
      }))

      const effectiveTotal = Math.max(
        totalItems,
        counts.New + counts.Learning + counts.Review + counts.Mastered
      )
      const masteredRate =
        effectiveTotal > 0
          ? Math.round((counts.Mastered / effectiveTotal) * 100)
          : 0

      return {
        domain,
        totalItems: effectiveTotal,
        trackedItems,
        dueCount,
        masteredRate,
        distribution,
      }
    }

    return {
      all: buildSummary(
        "all",
        allCounts,
        totalVocabItems + totalKanjiItems,
        vocabTracked + kanjiTracked,
        vocabDueTracked + kanjiDueTracked + untrackedVocab + untrackedKanji
      ),
      vocab: buildSummary(
        "vocab",
        vocabCounts,
        totalVocabItems,
        vocabTracked,
        vocabDueTracked + untrackedVocab
      ),
      kanji: buildSummary(
        "kanji",
        kanjiCounts,
        totalKanjiItems,
        kanjiTracked,
        kanjiDueTracked + untrackedKanji
      ),
    }
  }
)

export const getSrsDistribution = cache(
  async (domain: SrsDomainFilter = "all"): Promise<SrsDistributionItem[]> => {
    const allDomains = await getSrsDistributionAllDomains()
    return allDomains[domain].distribution
  }
)

// ============================================================================
// 5. TAB 2 — HIỆU SUẤT THEO 9 CHẾ ĐỘ HỌC (StudyMode)
// ============================================================================

export const getModePerformance = cache(
  async (): Promise<ModePerformanceItem[]> => {
    const grouped = await prisma.studySession.groupBy({
      by: ["mode"],
      _count: { _all: true },
      _sum: {
        totalCards: true,
        correctCards: true,
        incorrectCards: true,
        duration: true,
      },
      _avg: {
        score: true,
      },
    })

    const map = new Map(grouped.map((g) => [g.mode, g]))

    return ALL_STUDY_MODES.map(({ mode, domain }) => {
      const g = map.get(mode)
      const totalSessions = g?._count._all ?? 0
      const totalCards = g?._sum.totalCards ?? 0
      const correctCards = g?._sum.correctCards ?? 0
      const incorrectCards = g?._sum.incorrectCards ?? 0
      const totalDurationSeconds = g?._sum.duration ?? 0
      const averageScore = Math.round(g?._avg.score ?? 0)
      const accuracy =
        totalCards > 0 || correctCards + incorrectCards > 0
          ? computeAccuracy(correctCards, incorrectCards, totalCards)
          : averageScore

      return {
        mode,
        domain,
        totalSessions,
        totalCards,
        correctCards,
        incorrectCards,
        accuracy,
        averageScore,
        totalDurationSeconds,
      }
    })
  }
)

// ============================================================================
// 6. TAB 2 — TOP 5 BỘ THẺ TỪ VỰNG & TOP 5 BÀI HỌC KANJI
// ============================================================================

export const getTopVocabSets = cache(
  async (limit = 5): Promise<TopVocabSetItem[]> => {
    const sets = await prisma.studySet.findMany({
      select: {
        id: true,
        name: true,
        cardCount: true,
        _count: {
          select: {
            cards: true,
            studySessions: true,
          },
        },
        cards: {
          select: {
            srsProgress: {
              select: {
                repetitions: true,
                intervalDays: true,
                lastReviewedAt: true,
              },
            },
          },
        },
      },
    })

    const scored = sets.map((set) => {
      const cardCount = set._count.cards || set.cardCount
      let learnedCount = 0
      let masteredCount = 0

      for (const card of set.cards) {
        if (!card.srsProgress) continue
        const status = deriveCardStatus(card.srsProgress)
        if (status !== "New") learnedCount += 1
        if (status === "Mastered") masteredCount += 1
      }

      const progressPercent =
        cardCount > 0 ? Math.round((learnedCount / cardCount) * 100) : 0
      const masteredPercent =
        cardCount > 0 ? Math.round((masteredCount / cardCount) * 100) : 0

      return {
        id: set.id,
        name: set.name,
        cardCount,
        learnedCount,
        masteredCount,
        sessionCount: set._count.studySessions,
        progressPercent,
        masteredPercent,
      }
    })

    scored.sort((a, b) => {
      // Ưu tiên bộ thẻ có hoạt động học thực tế (số phiên + số thẻ đã học), sau đó đến tiến độ & quy mô
      const aActivity = a.sessionCount * 10 + a.learnedCount
      const bActivity = b.sessionCount * 10 + b.learnedCount
      if (bActivity !== aActivity) return bActivity - aActivity
      if (b.progressPercent !== a.progressPercent) {
        return b.progressPercent - a.progressPercent
      }
      return b.cardCount - a.cardCount
    })

    return scored.slice(0, Math.max(1, limit))
  }
)

export const getTopKanjiLessons = cache(
  async (limit = 5): Promise<TopKanjiLessonItem[]> => {
    const lessons = await prisma.lesson.findMany({
      select: {
        id: true,
        code: true,
        title: true,
        jlptLevel: true,
        orderIndex: true,
        _count: {
          select: {
            studySessions: true,
          },
        },
        kanjis: {
          select: {
            kanji: {
              select: {
                isLearned: true,
              },
            },
          },
        },
      },
    })

    const scored = lessons.map((lesson) => {
      const totalKanjis = lesson.kanjis.length
      let learnedKanjis = 0
      for (const lk of lesson.kanjis) {
        if (lk.kanji.isLearned) learnedKanjis += 1
      }
      const progressPercent =
        totalKanjis > 0 ? Math.round((learnedKanjis / totalKanjis) * 100) : 0

      return {
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        totalKanjis,
        learnedKanjis,
        sessionCount: lesson._count.studySessions,
        progressPercent,
      }
    })

    scored.sort((a, b) => {
      if (b.progressPercent !== a.progressPercent) {
        return b.progressPercent - a.progressPercent
      }
      if (b.sessionCount !== a.sessionCount) {
        return b.sessionCount - a.sessionCount
      }
      if (b.learnedKanjis !== a.learnedKanjis) {
        return b.learnedKanjis - a.learnedKanjis
      }
      if (b.totalKanjis !== a.totalKanjis) {
        return b.totalKanjis - a.totalKanjis
      }
      return a.orderIndex - b.orderIndex
    })

    return scored.slice(0, Math.max(1, limit)).map((item) => ({
      id: item.id,
      code: item.code,
      title: item.title,
      jlptLevel: item.jlptLevel,
      totalKanjis: item.totalKanjis,
      learnedKanjis: item.learnedKanjis,
      sessionCount: item.sessionCount,
      progressPercent: item.progressPercent,
    }))
  }
)

// ============================================================================
// 7. TAB 3 — LỊCH SỬ PHIÊN HỌC (LỌC DOMAIN & 9 STUDY MODE, PHÂN TRANG)
// ============================================================================

export const getStudySessionsHistory = cache(
  async (
    options: {
      page?: number
      limit?: number
      domain?: SessionDomainFilter | string
      mode?: string
      setId?: string
    } = {}
  ): Promise<StudySessionsHistoryResult> => {
    const page = Math.max(1, Math.floor(options.page ?? 1))
    const limit = Math.min(100, Math.max(1, Math.floor(options.limit ?? 10)))

    const domainFilter: StudyDomain | undefined =
      options.domain === "VOCAB" || options.domain === "KANJI"
        ? options.domain
        : undefined

    const modeFilter: StudyMode | undefined =
      options.mode &&
      options.mode !== "all" &&
      VALID_STUDY_MODE_SET.has(options.mode)
        ? (options.mode as StudyMode)
        : undefined

    const where: Prisma.StudySessionWhereInput = {
      ...(domainFilter ? { domain: domainFilter } : {}),
      ...(modeFilter ? { mode: modeFilter } : {}),
      ...(options.setId ? { studySetId: options.setId } : {}),
    }

    const [total, rows] = await Promise.all([
      prisma.studySession.count({ where }),
      prisma.studySession.findMany({
        where,
        orderBy: { startedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          studySet: {
            select: { id: true, name: true },
          },
          lesson: {
            select: { id: true, code: true, title: true },
          },
          quizSet: {
            select: { id: true, title: true },
          },
        },
      }),
    ])

    const sessions: StudySessionHistoryItem[] = rows.map((row) => {
      let targetLabel = "Luyện tập tổng hợp"
      let targetHref: string | null = null

      if (row.studySet) {
        targetLabel = row.studySet.name
        targetHref = `/sets/${row.studySet.id}`
      } else if (row.lesson) {
        targetLabel = `${row.lesson.code} · ${row.lesson.title}`
        targetHref = `/kanji?tab=lesson&group=${row.lesson.id}`
      } else if (row.quizSet) {
        targetLabel = row.quizSet.title
        targetHref = "/kanji/quiz"
      } else if (row.scopeLabel && row.scopeLabel.trim().length > 0) {
        targetLabel = row.scopeLabel.trim()
      }

      return {
        id: row.id,
        domain: row.domain,
        mode: row.mode,
        startedAt: row.startedAt.toISOString(),
        endedAt: row.endedAt ? row.endedAt.toISOString() : null,
        duration: row.duration,
        totalCards: row.totalCards,
        correctCards: row.correctCards,
        incorrectCards: row.incorrectCards,
        score: row.score,
        scopeLabel: row.scopeLabel,
        targetLabel,
        targetHref,
        studySet: row.studySet,
        lesson: row.lesson,
        quizSet: row.quizSet,
      }
    })

    return {
      sessions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    }
  }
)

// ============================================================================
// TƯƠNG THÍCH NGƯỢC CHO `src/types/dashboard.ts` (Single-user)
// ============================================================================

export const getDashboardStats = cache(async () => {
  const now = new Date()
  const todayKey = getTodayDateKey(now)

  const [
    dailyToday,
    settings,
    dueCardsCount,
    totalSetsCount,
    totalCardsCount,
    masteredCardsCount,
    recentSessions,
    weeklyDailyStats,
    modeAccuracies,
  ] = await Promise.all([
    prisma.dailyStats.findUnique({ where: { date: todayKey } }),
    prisma.appSettings.findUnique({ where: { id: APP_SETTINGS_ID } }),
    prisma.srsProgress.count({ where: { dueAt: { lte: now } } }),
    prisma.studySet.count(),
    prisma.card.count(),
    prisma.srsProgress.count({ where: { status: "Mastered" } }),
    prisma.studySession.findMany({
      orderBy: { startedAt: "desc" },
      take: 5,
      include: {
        studySet: { select: { id: true, name: true } },
      },
    }),
    getDailyStats("7d"),
    getModePerformance(),
  ])

  const cardTarget = settings?.dailyCardTarget ?? 20
  const timeTargetMinutes = settings?.dailyTimeTarget ?? 15
  const cardsStudiedToday = dailyToday ? computeTotalStudied(dailyToday) : 0
  const cardsCorrectToday = dailyToday?.cardsCorrect ?? 0
  const cardsIncorrectToday = dailyToday?.cardsIncorrect ?? 0
  const timeSpentTodaySeconds = dailyToday?.timeSpent ?? 0
  const timeSpentTodayMinutes = Math.round(timeSpentTodaySeconds / 60)

  const currentStreak = settings
    ? effectiveCurrentStreak(
        {
          currentStreak: settings.currentStreak,
          lastStudyDate: settings.lastStudyDate,
        },
        now,
        APP_TIMEZONE
      )
    : 0
  const longestStreak = Math.max(settings?.longestStreak ?? 0, currentStreak)

  const dayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
  const weeklyChart = weeklyDailyStats.map((item) => {
    const [y, m, d] = item.date.split("-").map(Number)
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    return {
      date: item.date,
      dayName: dayNames[dow] ?? "",
      cardsStudied: item.cardsStudied,
      vocabStudied: item.vocabStudied,
      kanjiStudied: item.kanjiStudied,
      cardsCorrect: item.cardsCorrect,
      timeSpent: Math.round(item.timeSpentSeconds / 60),
      accuracy: item.accuracy,
    }
  })

  return {
    cardsStudiedToday,
    cardsCorrectToday,
    cardsIncorrectToday,
    timeSpentTodaySeconds,
    accuracyToday: computeAccuracy(
      cardsCorrectToday,
      cardsIncorrectToday,
      cardsStudiedToday
    ),
    currentStreak,
    longestStreak,
    dailyGoal: {
      cardTarget,
      timeTargetMinutes,
      cardProgress: Math.min(
        100,
        Math.round((cardsStudiedToday / cardTarget) * 100)
      ),
      timeProgressMinutes: Math.min(
        100,
        Math.round((timeSpentTodayMinutes / timeTargetMinutes) * 100)
      ),
      isCardTargetMet: cardsStudiedToday >= cardTarget,
      isTimeTargetMet: timeSpentTodayMinutes >= timeTargetMinutes,
    },
    dueCardsCount,
    totalSetsCount,
    totalCardsCount,
    masteredCardsCount,
    recentSessions,
    weeklyChart,
    modeAccuracies: modeAccuracies.map((m) => ({
      mode: m.mode,
      totalSessions: m.totalSessions,
      totalCards: m.totalCards,
      correctCards: m.correctCards,
      accuracy: m.accuracy,
      totalDuration: m.totalDurationSeconds,
    })),
  }
})
