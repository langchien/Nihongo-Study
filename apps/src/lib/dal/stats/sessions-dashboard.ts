import { cache } from "react"
import type { Prisma, StudyDomain, StudyMode } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { APP_TIMEZONE, effectiveCurrentStreak } from "@/lib/srs"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import { getModePerformance } from "./analytics"
import { getDailyStats } from "./overview-heatmap"
import {
  VALID_STUDY_MODE_SET,
  computeAccuracy,
  computeTotalStudied,
  getTodayDateKey,
  type SessionDomainFilter,
  type StudySessionHistoryItem,
  type StudySessionsHistoryResult,
} from "./shared"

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
