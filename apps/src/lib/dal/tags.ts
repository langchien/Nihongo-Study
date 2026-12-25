import { prisma } from "@/lib/prisma"
import type { Prisma } from "@/generated/prisma/client"

export interface TagWithCount {
  id: string
  name: string
  color: string
  cardCount: number
  createdAt: Date
  updatedAt: Date
}

/**
 * Lấy danh sách tất cả nhãn kèm số lượng thẻ
 */
export async function getTags(search?: string): Promise<TagWithCount[]> {
  const where: Prisma.TagWhereInput = {}

  if (search && search.trim()) {
    where.name = { contains: search.trim(), mode: "insensitive" }
  }

  const tags = await prisma.tag.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { cardTags: true },
      },
    },
  })

  return tags.map((tag) => ({
    id: tag.id,
    name: tag.name,
    color: tag.color,
    cardCount: tag._count.cardTags,
    createdAt: tag.createdAt,
    updatedAt: tag.updatedAt,
  }))
}

/**
 * Lấy chi tiết nhãn theo ID
 */
export async function getTagById(id: string): Promise<TagWithCount | null> {
  const tag = await prisma.tag.findUnique({
    where: { id },
    include: {
      _count: {
        select: { cardTags: true },
      },
    },
  })

  if (!tag) return null

  return {
    id: tag.id,
    name: tag.name,
    color: tag.color,
    cardCount: tag._count.cardTags,
    createdAt: tag.createdAt,
    updatedAt: tag.updatedAt,
  }
}

/**
 * Lấy tất cả thẻ được gắn nhãn này xuyên suốt các bộ thẻ
 */
export async function getTagWithCards(id: string) {
  const tag = await prisma.tag.findUnique({
    where: { id },
  })

  if (!tag) return null

  const cardTags = await prisma.cardTag.findMany({
    where: { tagId: id },
    include: {
      card: {
        include: {
          studySet: {
            select: {
              id: true,
              name: true,
            },
          },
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
      },
    },
  })

  const cards = cardTags.map((ct) => {
    const card = ct.card
    const srs = card.srsProgress

    return {
      id: card.id,
      studySetId: card.studySetId,
      studySet: card.studySet,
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
      tags: card.cardTags.map((t) => t.tag),
      srsData: srs
        ? {
            status: srs.status,
            interval: srs.intervalDays,
            repetitions: srs.repetitions,
            easeFactor: srs.ease,
            correctCount: srs.correctCount,
            incorrectCount: srs.incorrectCount,
            nextReview: srs.dueAt,
          }
        : null,
    }
  })

  return {
    tag: {
      id: tag.id,
      name: tag.name,
      color: tag.color,
    },
    total: cards.length,
    cards,
  }
}

/**
 * Tìm kiếm nhãn cho autocomplete
 */
export async function searchTags(query: string, limit: number = 10) {
  const q = query.trim()
  const take = Math.min(20, Math.max(1, limit))

  const tags = await prisma.tag.findMany({
    where: q ? { name: { contains: q, mode: "insensitive" } } : {},
    take,
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { cardTags: true },
      },
    },
  })

  return tags.map((t) => ({
    id: t.id,
    name: t.name,
    color: t.color,
    cardCount: t._count.cardTags,
  }))
}
