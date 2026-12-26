import { cache } from "react"
import type { CardStatus } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { deriveCardStatus } from "@/lib/srs"
import {
  ALL_STUDY_MODES,
  SRS_STATUS_META,
  computeAccuracy,
  type ModePerformanceItem,
  type SrsDistributionByDomain,
  type SrsDistributionItem,
  type SrsDomainFilter,
  type SrsDomainSummary,
  type TopKanjiLessonItem,
  type TopVocabSetItem,
} from "./shared"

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
