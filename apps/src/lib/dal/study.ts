import { cache } from "react"
import { prisma } from "@/lib/prisma"
import type { Prisma, JLPTLevel, CardStatus } from "@/generated/prisma/client"
import type { StartSessionBody } from "@/schemas/session"
import type { SrsState } from "@/lib/srs/sm2"

export interface StudyCardItem {
  id: string
  studySetId: string
  term: string
  reading: string
  definition: string
  example?: string | null
  exampleTranslation?: string | null
  imageUrl?: string | null
  audioUrl?: string | null
  note?: string | null
  jlptLevel?: string | null
  wordType?: string | null
  order: number
  tags: Array<{ id: string; name: string; color: string }>
  srs: SrsState | null
  srsData: {
    id?: string
    status: CardStatus
    easeFactor: number
    interval: number
    repetitions: number
    lapses: number
    correctCount: number
    incorrectCount: number
    nextReviewDate?: Date | null
  }
  studySet?: {
    id: string
    name: string
  } | null
}

function getEndOfToday(now: Date = new Date()): Date {
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  return end
}

function mapProgressRow(
  srs: {
    id: string
    status: CardStatus
    ease: number
    intervalDays: number
    repetitions: number
    lapses: number
    correctCount: number
    incorrectCount: number
    dueAt: Date
    lastReviewedAt: Date | null
  } | null
): Pick<StudyCardItem, "srs" | "srsData"> {
  if (!srs) {
    return {
      srs: null,
      srsData: {
        status: "New",
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        lapses: 0,
        correctCount: 0,
        incorrectCount: 0,
        nextReviewDate: null,
      },
    }
  }

  return {
    srs: {
      status: srs.status,
      ease: srs.ease,
      intervalDays: srs.intervalDays,
      repetitions: srs.repetitions,
      lapses: srs.lapses,
      correctCount: srs.correctCount,
      incorrectCount: srs.incorrectCount,
      dueAt: srs.dueAt.toISOString(),
      lastReviewedAt: srs.lastReviewedAt
        ? srs.lastReviewedAt.toISOString()
        : null,
    },
    srsData: {
      id: srs.id,
      status: srs.status,
      easeFactor: srs.ease,
      interval: srs.intervalDays,
      repetitions: srs.repetitions,
      lapses: srs.lapses,
      correctCount: srs.correctCount,
      incorrectCount: srs.incorrectCount,
      nextReviewDate: srs.dueAt,
    },
  }
}

/**
 * Lấy thông tin bộ thẻ, danh sách Tags và số thẻ đến hạn/lỗi sai phục vụ trang chọn chế độ học
 */
export const getStudySetForStudyPage = cache(async (setId: string) => {
  const endOfToday = getEndOfToday()

  const [set, tags, srsCounts, dueReviewCount, mistakeCount] =
    await Promise.all([
      prisma.studySet.findUnique({
        where: { id: setId },
        include: {
          folder: {
            select: { id: true, name: true },
          },
          _count: {
            select: { cards: true },
          },
        },
      }),
      prisma.tag.findMany({
        select: { id: true, name: true, color: true },
        orderBy: { name: "asc" },
      }),
      prisma.srsProgress.groupBy({
        by: ["status"],
        where: {
          itemType: "CARD",
          card: { studySetId: setId },
        },
        _count: { _all: true },
      }),
      prisma.srsProgress.count({
        where: {
          itemType: "CARD",
          card: { studySetId: setId },
          dueAt: { lte: endOfToday },
          status: { in: ["Learning", "Review"] },
        },
      }),
      prisma.mistakeBank.count({
        where: {
          itemType: "CARD",
          status: "ACTIVE",
          card: { studySetId: setId },
        },
      }),
    ])

  if (!set) return null

  const totalCards = set._count.cards
  const srsMap: Record<string, number> = {
    Mastered: 0,
    Learning: 0,
    Review: 0,
    New: 0,
  }

  for (const item of srsCounts) {
    srsMap[item.status] = item._count._all
  }

  const cardsWithSRS =
    srsMap.Mastered + srsMap.Learning + srsMap.Review + srsMap.New
  const unreviewedNew = Math.max(0, totalCards - cardsWithSRS)
  const effectiveNew = srsMap.New + unreviewedNew

  const percentage =
    totalCards > 0 ? Math.round((srsMap.Mastered / totalCards) * 100) : 0

  return {
    setDetail: {
      id: set.id,
      name: set.name,
      description: set.description,
      cardCount: totalCards,
      dueCount: dueReviewCount + effectiveNew,
      mistakeCount,
      folder: set.folder,
      progress: {
        mastered: srsMap.Mastered,
        learning: srsMap.Learning + srsMap.Review,
        new: effectiveNew,
        percentage,
      },
    },
    tags,
  }
})

/**
 * Chuẩn bị danh sách thẻ học cho phiên học theo bộ lọc, mục tiêu (`all`/`due`/`mistakes`) và `cardIds`
 */
export async function getCardsForStudySession(
  options: StartSessionBody
): Promise<StudyCardItem[]> {
  const {
    studySetId,
    targetMode = "all",
    cardIds,
    shuffle,
    filterByStatus,
    filterByTags,
    limit,
  } = options

  const andClauses: Prisma.CardWhereInput[] = []

  if (studySetId) {
    andClauses.push({ studySetId })
  }

  if (cardIds && cardIds.length > 0) {
    andClauses.push({ id: { in: cardIds } })
  }

  if (filterByTags && filterByTags.length > 0) {
    andClauses.push({
      cardTags: {
        some: {
          tagId: { in: filterByTags },
        },
      },
    })
  }

  if (targetMode === "due") {
    const endOfToday = getEndOfToday()
    andClauses.push({
      OR: [
        { srsProgress: { is: null } },
        { srsProgress: { is: { status: "New" } } },
        { srsProgress: { is: { dueAt: { lte: endOfToday } } } },
      ],
    })
  } else if (targetMode === "mistakes") {
    andClauses.push({
      mistake: {
        is: {
          itemType: "CARD",
          status: "ACTIVE",
        },
      },
    })
  }

  const cardWhere: Prisma.CardWhereInput =
    andClauses.length > 0 ? { AND: andClauses } : {}

  const rawCards = await prisma.card.findMany({
    where: cardWhere,
    orderBy: { order: "asc" },
    include: {
      cardTags: {
        include: {
          tag: {
            select: { id: true, name: true, color: true },
          },
        },
      },
      srsProgress: true,
      mistake: {
        select: {
          wrongCount: true,
          lastWrongAt: true,
          status: true,
        },
      },
      studySet: {
        select: { id: true, name: true },
      },
    },
  })

  // Sắp xếp ưu tiên cho chế độ mục tiêu khi không shuffle
  const orderedRaw = [...rawCards]
  if (!shuffle) {
    if (targetMode === "due") {
      orderedRaw.sort((a, b) => {
        const aDue = a.srsProgress?.dueAt?.getTime()
        const bDue = b.srsProgress?.dueAt?.getTime()
        const aIsReview =
          a.srsProgress !== null && a.srsProgress.status !== "New"
        const bIsReview =
          b.srsProgress !== null && b.srsProgress.status !== "New"
        // Ưu tiên thẻ đang ôn đến hạn/quá hạn trước, sau đó thẻ mới
        if (aIsReview !== bIsReview) return aIsReview ? -1 : 1
        if (aDue && bDue) return aDue - bDue
        return a.order - b.order
      })
    } else if (targetMode === "mistakes") {
      orderedRaw.sort(
        (a, b) => (b.mistake?.wrongCount ?? 0) - (a.mistake?.wrongCount ?? 0)
      )
    }
  }

  let filteredCards: StudyCardItem[] = orderedRaw.map((c) => ({
    id: c.id,
    studySetId: c.studySetId,
    term: c.term,
    reading: c.reading,
    definition: c.definition,
    example: c.example,
    exampleTranslation: c.exampleTranslation,
    imageUrl: c.imageUrl,
    audioUrl: c.audioUrl,
    note: c.note,
    jlptLevel: c.jlptLevel,
    wordType: c.wordType,
    order: c.order,
    tags: c.cardTags.map((ct) => ct.tag),
    ...mapProgressRow(c.srsProgress),
    studySet: c.studySet,
  }))

  if (filterByStatus && filterByStatus !== "All") {
    filteredCards = filteredCards.filter(
      (c) => c.srsData.status === filterByStatus
    )
  }

  if (shuffle) {
    for (let i = filteredCards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[filteredCards[i], filteredCards[j]] = [
        filteredCards[j],
        filteredCards[i],
      ]
    }
  }

  if (limit && limit > 0) {
    filteredCards = filteredCards.slice(0, limit)
  }

  return filteredCards
}

/**
 * Lấy danh sách thẻ từ vựng thường làm sai từ MistakeBank (itemType = CARD, status = ACTIVE)
 */
export const getMistakeCards = cache(
  async (
    options: {
      studySetId?: string | null
      jlpt?: JLPTLevel | null
      sortBy?: string
    } = {}
  ) => {
    const { studySetId, jlpt, sortBy = "incorrectCount" } = options

    const cardFilter: Prisma.CardWhereInput = {}
    if (studySetId) cardFilter.studySetId = studySetId
    if (jlpt) cardFilter.jlptLevel = jlpt

    const where: Prisma.MistakeBankWhereInput = {
      itemType: "CARD",
      status: "ACTIVE",
      cardId: { not: null },
      ...(Object.keys(cardFilter).length > 0 ? { card: cardFilter } : {}),
    }

    let orderBy: Prisma.MistakeBankOrderByWithRelationInput = {
      wrongCount: "desc",
    }
    if (sortBy === "lastReviewDate") {
      orderBy = { lastWrongAt: "desc" }
    }

    const mistakeItems = await prisma.mistakeBank.findMany({
      where,
      orderBy,
      include: {
        card: {
          include: {
            studySet: {
              select: { id: true, name: true },
            },
            cardTags: {
              include: {
                tag: {
                  select: { id: true, name: true, color: true },
                },
              },
            },
            srsProgress: true,
          },
        },
      },
    })

    const mapped = mistakeItems
      .filter(
        (item): item is typeof item & { card: NonNullable<typeof item.card> } =>
          Boolean(item.card)
      )
      .map((item) => {
        const card = item.card
        const srs = card.srsProgress
        const correctCount = srs?.correctCount ?? 0
        const incorrectCount = Math.max(
          srs?.incorrectCount ?? 0,
          item.wrongCount
        )
        const totalAttempts = correctCount + incorrectCount
        const accuracy =
          totalAttempts > 0
            ? Math.round((correctCount / totalAttempts) * 100)
            : 0

        return {
          id: card.id,
          studySetId: card.studySetId,
          term: card.term,
          reading: card.reading,
          definition: card.definition,
          example: card.example,
          exampleTranslation: card.exampleTranslation,
          imageUrl: card.imageUrl,
          audioUrl: card.audioUrl,
          note: card.note,
          jlptLevel: card.jlptLevel,
          wordType: card.wordType,
          studySet: card.studySet,
          tags: card.cardTags.map((ct) => ct.tag),
          srsData: {
            id: srs?.id ?? item.id,
            status: srs?.status ?? "Learning",
            easeFactor: srs?.ease ?? 2.5,
            interval: srs?.intervalDays ?? 0,
            repetitions: srs?.repetitions ?? 0,
            correctCount,
            incorrectCount,
            lastReviewDate: srs?.lastReviewedAt ?? item.lastWrongAt,
          },
          stats: {
            totalAttempts,
            accuracy,
            incorrectCount: item.wrongCount,
          },
        }
      })

    if (sortBy === "leastAccurate") {
      mapped.sort((a, b) => a.stats.accuracy - b.stats.accuracy)
    }

    return mapped
  }
)
