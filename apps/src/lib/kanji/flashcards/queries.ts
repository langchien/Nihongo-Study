import { cache } from "react"

import type { CardStatus } from "@/generated/prisma/client"
import { loadQuizWorkspaceData } from "@/lib/kanji/quiz/queries"
import { filterQuizScope, type ScopeFilterParams } from "@/lib/kanji/scope"
import { prisma } from "@/lib/prisma"
import { isDue } from "@/lib/srs/sm2"

import type {
  FlashcardDeckMode,
  FlashcardItem,
  FlashcardItemFilter,
  FlashcardStats,
  GetFlashcardDeckParams,
  SrsState,
} from "./types"

export type {
  FlashcardDeckMode,
  FlashcardItemFilter,
  FlashcardStats,
  GetFlashcardDeckParams,
}

function mapRowToSrsState(row: {
  status: CardStatus
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  correctCount: number
  incorrectCount: number
  dueAt: Date
  lastReviewedAt: Date | null
}): SrsState {
  return {
    status: row.status,
    ease: row.ease,
    intervalDays: row.intervalDays,
    repetitions: row.repetitions,
    lapses: row.lapses,
    correctCount: row.correctCount,
    incorrectCount: row.incorrectCount,
    dueAt: row.dueAt.toISOString(),
    lastReviewedAt: row.lastReviewedAt
      ? row.lastReviewedAt.toISOString()
      : null,
  }
}

function shuffleItems<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}

/**
 * Lấy bộ thẻ Flashcard từ chữ Hán đã học + từ ghép gắn với chữ Hán đã học,
 * kèm trạng thái SRS hiện tại từ bảng hợp nhất `SrsProgress`.
 *
 * - `mode = "due"`: thẻ đến hạn (ưu tiên quá hạn lâu nhất trước) + thẻ mới chưa từng ôn.
 * - `mode = "all"`: toàn bộ thẻ trong phạm vi, xáo trộn ngẫu nhiên.
 */
export async function getFlashcardDeck(
  params: GetFlashcardDeckParams
): Promise<FlashcardItem[]> {
  const scope: ScopeFilterParams = params.scope ?? { source: "all" }
  const filter: FlashcardItemFilter = params.filter ?? "all"
  const now = new Date()

  const workspace = await loadQuizWorkspaceData({
    onlyLearned: true,
    includeQuizSets: false,
  })

  const scoped = filterQuizScope(workspace.kanjis, workspace.compounds, scope)
  const kanjis = filter === "compound" ? [] : scoped.kanjis
  const compounds = filter === "kanji" ? [] : scoped.compounds

  if (kanjis.length === 0 && compounds.length === 0) {
    return []
  }

  const orClauses: Array<
    | { itemType: "KANJI"; kanjiId: { in: string[] } }
    | { itemType: "COMPOUND"; compoundId: { in: string[] } }
  > = []

  if (kanjis.length > 0) {
    orClauses.push({
      itemType: "KANJI",
      kanjiId: { in: kanjis.map((k) => k.id) },
    })
  }
  if (compounds.length > 0) {
    orClauses.push({
      itemType: "COMPOUND",
      compoundId: { in: compounds.map((c) => c.id) },
    })
  }

  const srsRows = await prisma.srsProgress.findMany({
    where: {
      itemType: { in: ["KANJI", "COMPOUND"] },
      OR: orClauses,
    },
  })

  const kanjiSrsMap = new Map<string, SrsState>()
  const compoundSrsMap = new Map<string, SrsState>()
  for (const row of srsRows) {
    const state = mapRowToSrsState(row)
    if (row.itemType === "KANJI" && row.kanjiId) {
      kanjiSrsMap.set(row.kanjiId, state)
    } else if (row.itemType === "COMPOUND" && row.compoundId) {
      compoundSrsMap.set(row.compoundId, state)
    }
  }

  const cards: FlashcardItem[] = []
  for (const kanji of kanjis) {
    cards.push({
      key: `kanji-${kanji.id}`,
      itemType: "KANJI",
      kanji,
      srs: kanjiSrsMap.get(kanji.id) ?? null,
    })
  }
  for (const compound of compounds) {
    cards.push({
      key: `compound-${compound.id}`,
      itemType: "COMPOUND",
      compound,
      srs: compoundSrsMap.get(compound.id) ?? null,
    })
  }

  let ordered: FlashcardItem[]
  if (params.mode === "due") {
    const dueReviewed: FlashcardItem[] = []
    const brandNew: FlashcardItem[] = []

    for (const card of cards) {
      if (!card.srs) {
        brandNew.push(card)
      } else if (isDue(card.srs, now)) {
        dueReviewed.push(card)
      }
    }

    dueReviewed.sort(
      (a, b) =>
        new Date(a.srs!.dueAt).getTime() - new Date(b.srs!.dueAt).getTime()
    )

    ordered = [...dueReviewed, ...brandNew]
  } else {
    ordered = shuffleItems(cards)
  }

  const limit = params.limit
  if (typeof limit === "number" && Number.isFinite(limit) && limit > 0) {
    return ordered.slice(0, Math.floor(limit))
  }

  return ordered
}

/**
 * Thống kê tổng quan SRS trên toàn bộ chữ Hán đã học + từ ghép liên kết:
 * - `dueCount`: số thẻ đã từng ôn và hiện đã đến hạn (`dueAt <= now`)
 * - `newCount`: số thẻ chưa từng ôn lần nào
 * - `learnedKanjiCount`: số chữ Hán đã học
 * - `learnedCompoundCount`: số từ ghép liên kết với ít nhất 1 chữ Hán đã học
 * - `learnedTotal`: tổng số thẻ hợp lệ từ nguồn đã học
 */
export const getFlashcardStats = cache(
  async function getFlashcardStats(): Promise<FlashcardStats> {
    const now = new Date()

    const eligibleSrsWhere = {
      itemType: { in: ["KANJI" as const, "COMPOUND" as const] },
      OR: [
        { itemType: "KANJI" as const, kanji: { isLearned: true } },
        {
          itemType: "COMPOUND" as const,
          compound: {
            kanjis: {
              some: {
                kanji: {
                  isLearned: true,
                },
              },
            },
          },
        },
      ],
    }

    const [learnedKanjiCount, learnedCompoundCount, reviewedCount, dueCount] =
      await Promise.all([
        prisma.kanji.count({ where: { isLearned: true } }),
        prisma.compound.count({
          where: {
            kanjis: {
              some: {
                kanji: {
                  isLearned: true,
                },
              },
            },
          },
        }),
        prisma.srsProgress.count({ where: eligibleSrsWhere }),
        prisma.srsProgress.count({
          where: {
            AND: [eligibleSrsWhere, { dueAt: { lte: now } }],
          },
        }),
      ])

    const learnedTotal = learnedKanjiCount + learnedCompoundCount
    const newCount = Math.max(0, learnedTotal - reviewedCount)

    return {
      dueCount,
      newCount,
      learnedTotal,
      learnedKanjiCount,
      learnedCompoundCount,
    }
  }
)
