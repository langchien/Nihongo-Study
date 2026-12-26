import { cache } from "react"
import { prisma } from "@/lib/prisma"
import { APP_TIMEZONE, effectiveCurrentStreak } from "@/lib/srs"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import {
  addDaysToDateKey,
  computeAccuracy,
  computeHeatmapLevel,
  computeTotalStudied,
  getTodayDateKey,
  listDateKeysInclusive,
  normalizeStatsTimeRange,
  type DailyStatsPoint,
  type HeatmapCell,
  type OverviewKpiSummary,
  type StatsTimeRange,
  type WeeklyPeriodMetrics,
} from "./shared"

export const getOverviewKpiSummary = cache(
  async (): Promise<OverviewKpiSummary> => {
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
      recentTwoWeeksStats,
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
          date: { gte: lastWeekStartKey, lte: todayKey },
        },
        select: {
          date: true,
          cardsStudied: true,
          vocabStudied: true,
          kanjiStudied: true,
          cardsCorrect: true,
          cardsIncorrect: true,
          timeSpent: true,
        },
      }),
    ])

    const thisWeekStats = recentTwoWeeksStats.filter(
      (s) => s.date >= thisWeekStartKey
    )
    const lastWeekStats = recentTwoWeeksStats.filter(
      (s) => s.date <= lastWeekEndKey
    )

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
        : computeAccuracy(
            sessionCorrectSum,
            sessionIncorrectSum,
            sessionCardsSum
          )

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
  }
)

export const getHeatmapData = cache(
  async (yearParam?: string): Promise<HeatmapCell[]> => {
    const todayKey = getTodayDateKey()
    let startKey: string
    let endKey: string

    const parsedYear =
      yearParam && yearParam !== "recent" ? Number.parseInt(yearParam, 10) : NaN
    if (
      Number.isInteger(parsedYear) &&
      parsedYear >= 2000 &&
      parsedYear <= 2100
    ) {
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

export const getDailyStats = cache(
  async (
    rangeInput: StatsTimeRange | string = "30d"
  ): Promise<DailyStatsPoint[]> => {
    const range = normalizeStatsTimeRange(rangeInput)
    const todayKey = getTodayDateKey()

    if (range === "all") {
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
