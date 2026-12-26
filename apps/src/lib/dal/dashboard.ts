import { cache } from "react"
import { getAppSettings } from "@/lib/dal/settings"
import { prisma } from "@/lib/prisma"
import {
  APP_TIMEZONE,
  effectiveCurrentStreak,
  getDateKeyInTimezone,
} from "@/lib/srs/streak"
import {
  buildLessonProgressList,
  buildModePerformance,
  buildRecentSessions,
  buildRecentSets,
  buildTopMistakes,
  buildWeeklyActivity,
} from "./dashboard/transformers"
import {
  ALL_STUDY_MODES,
  STUDY_MODE_META,
  buildPastDateKeys,
  calculatePercentage,
  getGreetingInTimezone,
  type DashboardDailyGoal,
  type DashboardKanjiSummary,
  type DashboardLessonProgress,
  type DashboardMistakesSummary,
  type DashboardModePerformance,
  type DashboardRecentSession,
  type DashboardRecentSet,
  type DashboardSrsDueSummary,
  type DashboardTodaySummary,
  type DashboardTopMistake,
  type DashboardWeeklyPoint,
  type UnifiedDashboardData,
} from "./dashboard/types"

export {
  ALL_STUDY_MODES,
  STUDY_MODE_META,
  type DashboardDailyGoal,
  type DashboardKanjiSummary,
  type DashboardLessonProgress,
  type DashboardMistakesSummary,
  type DashboardModePerformance,
  type DashboardRecentSession,
  type DashboardRecentSet,
  type DashboardSrsDueSummary,
  type DashboardTodaySummary,
  type DashboardTopMistake,
  type DashboardWeeklyPoint,
  type UnifiedDashboardData,
}

/**
 * Tổng hợp toàn bộ số liệu cho Trang chủ `/` (Dashboard hợp nhất Từ vựng & Kanji)
 * trong một lần `Promise.all`, memoize theo từng request RSC.
 */
export const getUnifiedDashboardData = cache(
  async (): Promise<UnifiedDashboardData> => {
    const now = new Date()
    const todayKey = getDateKeyInTimezone(now, APP_TIMEZONE)
    const past7Days = buildPastDateKeys(todayKey, 7)
    const firstDateKey = past7Days[0]?.date ?? todayKey

    const [
      settings,
      past7StatsRows,
      dueGroups,
      vocabMasteredCount,
      totalKanjis,
      learnedKanjis,
      totalCompounds,
      mistakeGroups,
      topMistakeRows,
      modeGroups,
      recentSessionRows,
      lessonFolders,
      lessonRows,
      recentSetRows,
      totalSets,
      totalCards,
    ] = await Promise.all([
      getAppSettings(),
      prisma.dailyStats.findMany({
        where: {
          date: { gte: firstDateKey, lte: todayKey },
        },
        orderBy: { date: "asc" },
      }),
      prisma.srsProgress.groupBy({
        by: ["itemType"],
        where: { dueAt: { lte: now } },
        _count: { _all: true },
      }),
      prisma.srsProgress.count({
        where: { itemType: "CARD", status: "Mastered" },
      }),
      prisma.kanji.count(),
      prisma.kanji.count({ where: { isLearned: true } }),
      prisma.compound.count(),
      prisma.mistakeBank.groupBy({
        by: ["status", "itemType"],
        _count: { _all: true },
      }),
      prisma.mistakeBank.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ wrongCount: "desc" }, { lastWrongAt: "desc" }],
        take: 5,
        select: {
          id: true,
          itemType: true,
          wrongCount: true,
          lastWrongAt: true,
          card: {
            select: {
              term: true,
              reading: true,
              definition: true,
              jlptLevel: true,
              studySet: { select: { id: true, name: true } },
            },
          },
          kanji: {
            select: { character: true, hanViet: true, meaningVi: true },
          },
          compound: { select: { word: true, hanViet: true, meaningVi: true } },
        },
      }),
      prisma.studySession.groupBy({
        by: ["mode"],
        _count: { _all: true },
        _sum: { totalCards: true, correctCards: true, duration: true },
        _avg: { score: true },
      }),
      prisma.studySession.findMany({
        orderBy: { startedAt: "desc" },
        take: 5,
        select: {
          id: true,
          domain: true,
          mode: true,
          scopeLabel: true,
          startedAt: true,
          duration: true,
          totalCards: true,
          correctCards: true,
          incorrectCards: true,
          score: true,
          studySet: { select: { id: true, name: true } },
          lesson: { select: { id: true, code: true, title: true } },
          quizSet: { select: { id: true, title: true } },
        },
      }),
      prisma.lessonFolder.findMany({
        orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
        select: { id: true, name: true, parentId: true, orderIndex: true },
      }),
      prisma.lesson.findMany({
        orderBy: [{ orderIndex: "asc" }, { code: "asc" }],
        select: {
          id: true,
          code: true,
          title: true,
          jlptLevel: true,
          folderId: true,
          kanjis: {
            select: { kanji: { select: { id: true, isLearned: true } } },
          },
        },
      }),
      prisma.studySet.findMany({
        orderBy: { updatedAt: "desc" },
        take: 6,
        select: {
          id: true,
          name: true,
          description: true,
          cardCount: true,
          updatedAt: true,
          folder: { select: { id: true, name: true } },
          cards: {
            select: {
              jlptLevel: true,
              srsProgress: { select: { status: true } },
            },
          },
        },
      }),
      prisma.studySet.count(),
      prisma.card.count(),
    ])

    const currentStreak = effectiveCurrentStreak(
      {
        currentStreak: settings.currentStreak,
        lastStudyDate: settings.lastStudyDate,
      },
      now,
      APP_TIMEZONE
    )

    const statsByDate = new Map(past7StatsRows.map((row) => [row.date, row]))
    const todayStat = statsByDate.get(todayKey)

    const vocabStudiedToday = todayStat?.vocabStudied ?? 0
    const kanjiStudiedToday = todayStat?.kanjiStudied ?? 0
    const totalStudiedToday = Math.max(
      todayStat?.cardsStudied ?? 0,
      vocabStudiedToday + kanjiStudiedToday
    )
    const cardsCorrectToday = todayStat?.cardsCorrect ?? 0
    const cardsIncorrectToday = todayStat?.cardsIncorrect ?? 0
    const timeSpentTodaySeconds = todayStat?.timeSpent ?? 0
    const timeSpentTodayMinutes = Math.round(timeSpentTodaySeconds / 60)

    const dailyCardTarget = Math.max(1, settings.dailyCardTarget)
    const dailyTimeTarget = Math.max(1, settings.dailyTimeTarget)

    let vocabDue = 0
    let kanjiCharDue = 0
    let compoundDue = 0
    for (const group of dueGroups) {
      const count = group._count._all
      if (group.itemType === "CARD") vocabDue += count
      else if (group.itemType === "KANJI") kanjiCharDue += count
      else if (group.itemType === "COMPOUND") compoundDue += count
    }
    const kanjiDue = kanjiCharDue + compoundDue

    const safeTotalKanjis = Math.max(0, totalKanjis)
    const safeLearnedKanjis = Math.max(
      0,
      Math.min(learnedKanjis, safeTotalKanjis)
    )

    let activeVocab = 0
    let activeKanji = 0
    let activeCompound = 0
    let masteredTotal = 0
    for (const group of mistakeGroups) {
      const count = group._count._all
      if (group.status === "MASTERED") {
        masteredTotal += count
      } else if (group.status === "ACTIVE") {
        if (group.itemType === "CARD") activeVocab += count
        else if (group.itemType === "KANJI") activeKanji += count
        else if (group.itemType === "COMPOUND") activeCompound += count
      }
    }
    const activeKanjiGroup = activeKanji + activeCompound

    const lessons = buildLessonProgressList(lessonRows)

    return {
      greeting: getGreetingInTimezone(now, APP_TIMEZONE),
      streak: {
        current: currentStreak,
        longest: settings.longestStreak,
        lastStudyDate: settings.lastStudyDate,
        studiedToday:
          settings.lastStudyDate === todayKey || totalStudiedToday > 0,
      },
      dailyGoal: {
        dailyCardTarget,
        dailyTimeTarget,
        cardProgressPercent: calculatePercentage(
          totalStudiedToday,
          dailyCardTarget
        ),
        timeProgressPercent: calculatePercentage(
          timeSpentTodayMinutes,
          dailyTimeTarget
        ),
        isCardTargetMet: totalStudiedToday >= dailyCardTarget,
        isTimeTargetMet: timeSpentTodayMinutes >= dailyTimeTarget,
      },
      today: {
        dateKey: todayKey,
        totalStudied: totalStudiedToday,
        vocabStudied: vocabStudiedToday,
        kanjiStudied: kanjiStudiedToday,
        cardsCorrect: cardsCorrectToday,
        cardsIncorrect: cardsIncorrectToday,
        accuracyPercent: calculatePercentage(
          cardsCorrectToday,
          cardsCorrectToday + cardsIncorrectToday
        ),
        timeSpentSeconds: timeSpentTodaySeconds,
        timeSpentMinutes: timeSpentTodayMinutes,
      },
      srsDue: {
        totalDue: vocabDue + kanjiDue,
        vocabDue,
        kanjiDue,
        kanjiCharDue,
        compoundDue,
        vocabMasteredCount,
      },
      kanjiProgress: {
        totalKanjis: safeTotalKanjis,
        learnedKanjis: safeLearnedKanjis,
        unlearnedKanjis: safeTotalKanjis - safeLearnedKanjis,
        learnedPercent: calculatePercentage(safeLearnedKanjis, safeTotalKanjis),
        totalCompounds,
        totalLessons: lessons.length,
      },
      mistakes: {
        activeTotal: activeVocab + activeKanjiGroup,
        activeVocab,
        activeKanjiGroup,
        activeKanji,
        activeCompound,
        masteredTotal,
      },
      vocabTotals: { totalSets, totalCards },
      weeklyActivity: buildWeeklyActivity(past7Days, statsByDate),
      modePerformance: buildModePerformance(modeGroups),
      lessonFolders,
      lessons,
      recentSets: buildRecentSets(recentSetRows),
      recentSessions: buildRecentSessions(recentSessionRows),
      topMistakes: buildTopMistakes(topMistakeRows),
    }
  }
)
