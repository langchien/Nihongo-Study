import { cache } from "react"
import { prisma } from "@/lib/prisma"
import type {
  Prisma,
  JLPTLevel,
  WordType,
  CardStatus,
} from "@/generated/prisma/client"
import type { SrsState } from "@/lib/srs/sm2"

export interface GetCardsOptions {
  search?: string
  jlptLevel?: string
  wordType?: string
  tagId?: string
  srsStatus?: string
}

function mapCardSrs(
  srs: {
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
): {
  srs: SrsState | null
  srsData: {
    status: CardStatus
    interval: number
    repetitions: number
    easeFactor: number
    nextReview: Date
  } | null
} {
  if (!srs) return { srs: null, srsData: null }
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
      status: srs.status,
      interval: srs.intervalDays,
      repetitions: srs.repetitions,
      easeFactor: srs.ease,
      nextReview: srs.dueAt,
    },
  }
}

/**
 * Lấy danh sách thẻ trong bộ thẻ theo các tiêu chí lọc (Cached per request)
 */
export const getCardsBySetId = cache(
  async (setId: string, options: GetCardsOptions = {}) => {
    const studySet = await prisma.studySet.findUnique({
      where: { id: setId },
      select: { id: true },
    })

    if (!studySet) return null

    const { search = "", jlptLevel, wordType, tagId, srsStatus } = options

    const where: Prisma.CardWhereInput = {
      studySetId: setId,
    }

    if (search.trim()) {
      where.OR = [
        { term: { contains: search.trim(), mode: "insensitive" } },
        { reading: { contains: search.trim(), mode: "insensitive" } },
        { definition: { contains: search.trim(), mode: "insensitive" } },
        { example: { contains: search.trim(), mode: "insensitive" } },
      ]
    }

    if (jlptLevel) {
      where.jlptLevel = jlptLevel as JLPTLevel
    }

    if (wordType) {
      where.wordType = wordType as WordType
    }

    if (tagId) {
      where.cardTags = {
        some: { tagId },
      }
    }

    if (srsStatus) {
      if (srsStatus === "New") {
        where.AND = [
          {
            OR: [
              { srsProgress: { is: null } },
              { srsProgress: { is: { status: "New" } } },
            ],
          },
        ]
      } else {
        where.srsProgress = {
          is: {
            status: srsStatus as CardStatus,
          },
        }
      }
    }

    const cards = await prisma.card.findMany({
      where,
      orderBy: { order: "asc" },
      include: {
        cardTags: {
          include: {
            tag: {
              select: {
                id: true,
                name: true,
                color: true,
              },
            },
          },
        },
        srsProgress: true,
      },
    })

    return cards.map((card) => ({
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
      order: card.order,
      createdAt: card.createdAt,
      updatedAt: card.updatedAt,
      tags: card.cardTags.map((ct) => ct.tag),
      ...mapCardSrs(card.srsProgress),
    }))
  }
)

/**
 * Lấy chi tiết một thẻ học theo ID
 */
export const getCardById = cache(async (cardId: string) => {
  const card = await prisma.card.findUnique({
    where: { id: cardId },
    include: {
      cardTags: {
        include: {
          tag: {
            select: {
              id: true,
              name: true,
              color: true,
            },
          },
        },
      },
      srsProgress: true,
    },
  })

  if (!card) return null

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
    order: card.order,
    createdAt: card.createdAt,
    updatedAt: card.updatedAt,
    tags: card.cardTags.map((ct) => ct.tag),
    ...mapCardSrs(card.srsProgress),
  }
})
