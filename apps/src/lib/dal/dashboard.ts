import { cache } from "react"
import type {
  JLPTLevel,
  StudyDomain,
  StudyMode,
} from "@/generated/prisma/client"
import { getAppSettings } from "@/lib/dal/settings"
import type { LessonFolderRecord } from "@/lib/kanji/lesson-folders/tree"
import { prisma } from "@/lib/prisma"
import {
  APP_TIMEZONE,
  effectiveCurrentStreak,
  getDateKeyInTimezone,
} from "@/lib/srs/streak"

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
  Flashcard: { label: "Flashcard Từ vựng", shortLabel: "Flashcard", domain: "VOCAB" },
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

const JLPT_ORDER: readonly JLPTLevel[] = ["N5", "N4", "N3", "N2", "N1"]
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

function calculatePercentage(part: number, total: number): number {
  if (total <= 0 || part <= 0) return 0
  if (part >= total) return 100
  return Math.round((part / total) * 100)
}

function getGreetingInTimezone(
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

function buildPastDateKeys(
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

function resolveSessionTarget(session: {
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
      session.domain === "KANJI" ? "Ôn tập Kanji tự do" : "Ôn tập Từ vựng tự do",
    targetHref: session.domain === "KANJI" ? "/kanji/flashcards" : "/library",
  }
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
          date: {
            gte: firstDateKey,
            lte: todayKey,
          },
        },
        orderBy: { date: "asc" },
      }),
      prisma.srsProgress.groupBy({
        by: ["itemType"],
        where: {
          dueAt: { lte: now },
        },
        _count: { _all: true },
      }),
      prisma.srsProgress.count({
        where: {
          itemType: "CARD",
          status: "Mastered",
        },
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
              studySet: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          kanji: {
            select: {
              character: true,
              hanViet: true,
              meaningVi: true,
            },
          },
          compound: {
            select: {
              word: true,
              hanViet: true,
              meaningVi: true,
            },
          },
        },
      }),
      prisma.studySession.groupBy({
        by: ["mode"],
        _count: { _all: true },
        _sum: {
          totalCards: true,
          correctCards: true,
          duration: true,
        },
        _avg: {
          score: true,
        },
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
      prisma.lessonFolder.findMany({
        orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          parentId: true,
          orderIndex: true,
        },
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
            select: {
              kanji: {
                select: {
                  id: true,
                  isLearned: true,
                },
              },
            },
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
          folder: {
            select: { id: true, name: true },
          },
          cards: {
            select: {
              jlptLevel: true,
              srsProgress: {
                select: { status: true },
              },
            },
          },
        },
      }),
      prisma.studySet.count(),
      prisma.card.count(),
    ])

    // 1. Streak thực tế (về 0 nếu quá > 1 ngày chưa học)
    const currentStreak = effectiveCurrentStreak(
      {
        currentStreak: settings.currentStreak,
        lastStudyDate: settings.lastStudyDate,
      },
      now,
      APP_TIMEZONE
    )

    // 2. Daily stats hôm nay & 7 ngày gần nhất (tách Vocab / Kanji)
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

    const weeklyActivity: DashboardWeeklyPoint[] = past7Days.map(
      ({ date, dayName, shortDate }) => {
        const row = statsByDate.get(date)
        const vocabStudied = row?.vocabStudied ?? 0
        const kanjiStudied = row?.kanjiStudied ?? 0
        const totalStudied = Math.max(
          row?.cardsStudied ?? 0,
          vocabStudied + kanjiStudied
        )
        const correct = row?.cardsCorrect ?? 0
        return {
          date,
          dayName,
          shortDate,
          vocabStudied,
          kanjiStudied,
          totalStudied,
          timeSpentMinutes: Math.round((row?.timeSpent ?? 0) / 60),
          accuracyPercent: calculatePercentage(correct, totalStudied),
        }
      }
    )

    // 3. Cần ôn SRS hôm nay tách mảng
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

    // 4. Tiến độ kho Kanji
    const safeTotalKanjis = Math.max(0, totalKanjis)
    const safeLearnedKanjis = Math.max(0, Math.min(learnedKanjis, safeTotalKanjis))

    // 5. Sổ lỗi sai ACTIVE tách mảng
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

    // 6. Top 5 mục hay sai nhất (Kanji/Compound tuyệt đối không chứa Kana)
    const topMistakes: DashboardTopMistake[] = []
    for (const row of topMistakeRows) {
      if (row.itemType === "CARD" && row.card) {
        topMistakes.push({
          id: row.id,
          itemType: "CARD",
          term: row.card.term,
          reading: row.card.reading,
          definition: row.card.definition,
          studySetId: row.card.studySet?.id ?? null,
          studySetName: row.card.studySet?.name ?? null,
          jlptLevel: row.card.jlptLevel,
          wrongCount: row.wrongCount,
          lastWrongAt: row.lastWrongAt.toISOString(),
        })
      } else if (row.itemType === "KANJI" && row.kanji) {
        topMistakes.push({
          id: row.id,
          itemType: "KANJI",
          surface: row.kanji.character,
          hanViet: row.kanji.hanViet,
          meaningVi: row.kanji.meaningVi,
          wrongCount: row.wrongCount,
          lastWrongAt: row.lastWrongAt.toISOString(),
        })
      } else if (row.itemType === "COMPOUND" && row.compound) {
        topMistakes.push({
          id: row.id,
          itemType: "COMPOUND",
          surface: row.compound.word,
          hanViet: row.compound.hanViet,
          meaningVi: row.compound.meaningVi,
          wrongCount: row.wrongCount,
          lastWrongAt: row.lastWrongAt.toISOString(),
        })
      }
    }

    // 7. Hiệu suất theo đủ 9 StudyMode
    const modeRowMap = new Map(modeGroups.map((row) => [row.mode, row]))
    const modePerformance: DashboardModePerformance[] = ALL_STUDY_MODES.map(
      (mode) => {
        const meta = STUDY_MODE_META[mode]
        const agg = modeRowMap.get(mode)
        const totalSessions = agg?._count._all ?? 0
        const modeTotalCards = agg?._sum.totalCards ?? 0
        const modeCorrectCards = agg?._sum.correctCards ?? 0
        const totalDurationSeconds = agg?._sum.duration ?? 0
        const accuracy =
          modeTotalCards > 0
            ? calculatePercentage(modeCorrectCards, modeTotalCards)
            : totalSessions > 0
              ? Math.round(agg?._avg.score ?? 0)
              : 0

        return {
          mode,
          label: meta.label,
          shortLabel: meta.shortLabel,
          domain: meta.domain,
          totalSessions,
          totalCards: modeTotalCards,
          correctCards: modeCorrectCards,
          accuracy,
          totalDurationSeconds,
        }
      }
    )

    // 8. Cây tiến độ bài học Kanji
    const lessons: DashboardLessonProgress[] = lessonRows.map((lesson) => {
      const kanjiIds: string[] = []
      const learnedKanjiIds: string[] = []
      for (const entry of lesson.kanjis) {
        kanjiIds.push(entry.kanji.id)
        if (entry.kanji.isLearned) {
          learnedKanjiIds.push(entry.kanji.id)
        }
      }
      return {
        id: lesson.id,
        code: lesson.code,
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        folderId: lesson.folderId,
        kanjiIds,
        learnedKanjiIds,
        totalKanjis: kanjiIds.length,
        learnedKanjis: learnedKanjiIds.length,
        percentage: calculatePercentage(learnedKanjiIds.length, kanjiIds.length),
      }
    })

    // 9. 6 Bộ thẻ Từ vựng gần đây (kèm số thẻ, JLPT, tiến độ)
    const recentSets: DashboardRecentSet[] = recentSetRows.map((set) => {
      const jlptSet = new Set<JLPTLevel>()
      let masteredCount = 0
      for (const card of set.cards) {
        if (card.jlptLevel) {
          jlptSet.add(card.jlptLevel)
        }
        if (card.srsProgress?.status === "Mastered") {
          masteredCount += 1
        }
      }
      const jlptLevels = JLPT_ORDER.filter((level) => jlptSet.has(level))
      const actualCardCount =
        set.cards.length > 0 ? set.cards.length : set.cardCount

      return {
        id: set.id,
        name: set.name,
        description: set.description,
        cardCount: actualCardCount,
        masteredCount,
        masteryPercent: calculatePercentage(masteredCount, actualCardCount),
        jlptLevels,
        updatedAt: set.updatedAt.toISOString(),
        folder: set.folder,
      }
    })

    // 10. 5 Phiên học gần nhất (cả 2 StudyDomain)
    const recentSessions: DashboardRecentSession[] = recentSessionRows.map(
      (session) => {
        const meta = STUDY_MODE_META[session.mode]
        const { targetLabel, targetHref } = resolveSessionTarget(session)
        return {
          id: session.id,
          domain: session.domain,
          mode: session.mode,
          modeLabel: meta?.label ?? session.mode,
          targetLabel,
          targetHref,
          startedAt: session.startedAt.toISOString(),
          durationSeconds: session.duration,
          totalCards: session.totalCards,
          correctCards: session.correctCards,
          incorrectCards: session.incorrectCards,
          score: Math.round(session.score),
        }
      }
    )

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
      vocabTotals: {
        totalSets,
        totalCards,
      },
      weeklyActivity,
      modePerformance,
      lessonFolders,
      lessons,
      recentSets,
      recentSessions,
      topMistakes,
    }
  }
)
