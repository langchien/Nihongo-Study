import { cache } from "react"
import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

function getEndOfToday(now: Date = new Date()): Date {
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  return end
}

/**
 * Lấy danh sách các thẻ từ vựng cần ôn tập theo SM-2 (SrsProgress, itemType = CARD)
 */
export const getDueCards = cache(
  async (
    options: {
      studySetId?: string | null
      limit?: number
    } = {}
  ) => {
    const { studySetId, limit = 50 } = options
    const cappedLimit = Math.min(200, Math.max(1, limit))
    const endOfToday = getEndOfToday()

    const cardWhere: Prisma.CardWhereInput = studySetId ? { studySetId } : {}

    // 1. Lấy thẻ đã có SrsProgress và đến hạn ôn (dueAt <= endOfToday)
    const dueSrsRows = await prisma.srsProgress.findMany({
      where: {
        itemType: "CARD",
        cardId: { not: null },
        dueAt: { lte: endOfToday },
        status: { not: "Mastered" },
        card: cardWhere,
      },
      orderBy: { dueAt: "asc" },
      take: cappedLimit,
      include: {
        card: {
          include: {
            studySet: { select: { id: true, name: true } },
            cardTags: {
              include: {
                tag: { select: { id: true, name: true, color: true } },
              },
            },
          },
        },
      },
    })

    // 2. Lấy thẻ mới chưa có SrsProgress hoặc status === "New"
    const newCards = await prisma.card.findMany({
      where: {
        ...cardWhere,
        OR: [
          { srsProgress: { is: null } },
          { srsProgress: { is: { status: "New" } } },
        ],
      },
      take: cappedLimit,
      include: {
        studySet: { select: { id: true, name: true } },
        cardTags: {
          include: {
            tag: { select: { id: true, name: true, color: true } },
          },
        },
      },
    })

    const formattedDue = dueSrsRows
      .filter(
        (item): item is typeof item & { card: NonNullable<typeof item.card> } =>
          Boolean(item.card)
      )
      .map((item) => ({
        ...item.card,
        tags: item.card.cardTags.map((ct) => ct.tag),
        srsData: {
          id: item.id,
          status: item.status,
          easeFactor: item.ease,
          interval: item.intervalDays,
          repetitions: item.repetitions,
          lapses: item.lapses,
          nextReviewDate: item.dueAt,
          lastReviewDate: item.lastReviewedAt,
          correctCount: item.correctCount,
          incorrectCount: item.incorrectCount,
        },
        isNew: false,
      }))

    const dueCardIds = new Set(formattedDue.map((c) => c.id))
    const formattedNew = newCards
      .filter((card) => !dueCardIds.has(card.id))
      .map((card) => ({
        ...card,
        tags: card.cardTags.map((ct) => ct.tag),
        srsData: {
          status: "New" as const,
          easeFactor: 2.5,
          interval: 0,
          repetitions: 0,
          lapses: 0,
          nextReviewDate: null,
          lastReviewDate: null,
          correctCount: 0,
          incorrectCount: 0,
        },
        isNew: true,
      }))

    return {
      dueCount: formattedDue.length,
      newCount: formattedNew.length,
      reviewCount: formattedDue.length,
      cards: [...formattedDue, ...formattedNew].slice(0, cappedLimit),
    }
  }
)

/**
 * Đếm số lượng thẻ từ vựng đến hạn ôn tập và phân bố theo nhóm
 */
export const getDueCount = cache(async (studySetId?: string | null) => {
  const endOfToday = getEndOfToday()
  const cardWhere: Prisma.CardWhereInput = studySetId ? { studySetId } : {}

  const [dueReviewCount, newCardsCount, learningCount, masteredCount] =
    await Promise.all([
      prisma.srsProgress.count({
        where: {
          itemType: "CARD",
          cardId: { not: null },
          dueAt: { lte: endOfToday },
          status: { in: ["Learning", "Review"] },
          card: cardWhere,
        },
      }),
      prisma.card.count({
        where: {
          ...cardWhere,
          OR: [
            { srsProgress: { is: null } },
            { srsProgress: { is: { status: "New" } } },
          ],
        },
      }),
      prisma.srsProgress.count({
        where: {
          itemType: "CARD",
          cardId: { not: null },
          status: "Learning",
          card: cardWhere,
        },
      }),
      prisma.srsProgress.count({
        where: {
          itemType: "CARD",
          cardId: { not: null },
          status: "Mastered",
          card: cardWhere,
        },
      }),
    ])

  return {
    totalDue: dueReviewCount + newCardsCount,
    dueReviewCount,
    newCardsCount,
    learningCount,
    masteredCount,
  }
})

/**
 * Lấy trạng thái SRS chi tiết của một thẻ cụ thể
 */
export const getCardSRSStatus = cache(async (cardId: string) => {
  const srs = await prisma.srsProgress.findUnique({
    where: { cardId },
  })

  if (!srs) {
    return {
      status: "New" as const,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: null,
      lastReviewDate: null,
      correctCount: 0,
      incorrectCount: 0,
    }
  }

  return {
    id: srs.id,
    status: srs.status,
    easeFactor: srs.ease,
    interval: srs.intervalDays,
    repetitions: srs.repetitions,
    lapses: srs.lapses,
    nextReviewDate: srs.dueAt,
    lastReviewDate: srs.lastReviewedAt,
    correctCount: srs.correctCount,
    incorrectCount: srs.incorrectCount,
  }
})
