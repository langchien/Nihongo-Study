import type {
  CardStatus,
  JLPTLevel,
  LearningItemType,
  StudyDomain,
  StudyMode,
} from "@/generated/prisma/client"
import {
  ALL_STUDY_MODES,
  JLPT_ORDER,
  STUDY_MODE_META,
  calculatePercentage,
  resolveSessionTarget,
  type DashboardLessonProgress,
  type DashboardModePerformance,
  type DashboardRecentSession,
  type DashboardRecentSet,
  type DashboardTopMistake,
  type DashboardWeeklyPoint,
} from "./types"

type PastDayKey = { date: string; dayName: string; shortDate: string }

type DailyStatRow = {
  date: string
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
  cardsCorrect: number
  timeSpent: number
}

export function buildWeeklyActivity(
  past7Days: readonly PastDayKey[],
  statsByDate: ReadonlyMap<string, DailyStatRow>
): DashboardWeeklyPoint[] {
  return past7Days.map(({ date, dayName, shortDate }) => {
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
  })
}

type TopMistakeRow = {
  id: string
  itemType: LearningItemType
  wrongCount: number
  lastWrongAt: Date
  card: {
    term: string
    reading: string
    definition: string
    jlptLevel: JLPTLevel | null
    studySet: { id: string; name: string } | null
  } | null
  kanji: {
    character: string
    hanViet: string
    meaningVi: string
  } | null
  compound: {
    word: string
    hanViet: string
    meaningVi: string
  } | null
}

export function buildTopMistakes(
  rows: readonly TopMistakeRow[]
): DashboardTopMistake[] {
  const topMistakes: DashboardTopMistake[] = []
  for (const row of rows) {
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
  return topMistakes
}

type ModeGroupRow = {
  mode: StudyMode
  _count: { _all: number }
  _sum: {
    totalCards: number | null
    correctCards: number | null
    duration: number | null
  }
  _avg: { score: number | null }
}

export function buildModePerformance(
  modeGroups: readonly ModeGroupRow[]
): DashboardModePerformance[] {
  const modeRowMap = new Map(modeGroups.map((row) => [row.mode, row]))
  return ALL_STUDY_MODES.map((mode) => {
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
  })
}

type LessonRow = {
  id: string
  code: string
  title: string
  jlptLevel: string | null
  folderId: string | null
  kanjis: Array<{ kanji: { id: string; isLearned: boolean } }>
}

export function buildLessonProgressList(
  lessonRows: readonly LessonRow[]
): DashboardLessonProgress[] {
  return lessonRows.map((lesson) => {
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
}

type RecentSetRow = {
  id: string
  name: string
  description: string | null
  cardCount: number
  updatedAt: Date
  folder: { id: string; name: string } | null
  cards: Array<{
    jlptLevel: JLPTLevel | null
    srsProgress: { status: CardStatus } | null
  }>
}

export function buildRecentSets(
  recentSetRows: readonly RecentSetRow[]
): DashboardRecentSet[] {
  return recentSetRows.map((set) => {
    const jlptSet = new Set<JLPTLevel>()
    let masteredCount = 0
    for (const card of set.cards) {
      if (card.jlptLevel) jlptSet.add(card.jlptLevel)
      if (card.srsProgress?.status === "Mastered") masteredCount += 1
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
}

type RecentSessionRow = {
  id: string
  domain: StudyDomain
  mode: StudyMode
  scopeLabel: string | null
  startedAt: Date
  duration: number
  totalCards: number
  correctCards: number
  incorrectCards: number
  score: number
  studySet: { id: string; name: string } | null
  lesson: { id: string; code: string; title: string } | null
  quizSet: { id: string; title: string } | null
}

export function buildRecentSessions(
  rows: readonly RecentSessionRow[]
): DashboardRecentSession[] {
  return rows.map((session) => {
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
  })
}
