import { cache } from "react"
import { prisma } from "@/lib/prisma"
import type {
  KanjiMistakeRow,
  MistakeStudySetOption,
  UnifiedMistakesPageData,
  VocabMistakeRow,
} from "@/lib/mistakes/helpers"

const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
})

/**
 * Nạp toàn bộ dữ liệu Sổ tay lỗi sai hợp nhất cho cả 3 loại mục (KANJI, COMPOUND, CARD).
 * Bao gồm cả trạng thái ACTIVE và MASTERED để người dùng lọc, đánh dấu nắm chắc hoặc khôi phục.
 */
export const getUnifiedMistakesPageData = cache(
  async (): Promise<UnifiedMistakesPageData> => {
    const [kanjiRawRows, vocabRawRows] = await Promise.all([
      prisma.mistakeBank.findMany({
        where: {
          itemType: { in: ["KANJI", "COMPOUND"] },
        },
        orderBy: [
          { status: "asc" },
          { wrongCount: "desc" },
          { lastWrongAt: "desc" },
        ],
        select: {
          id: true,
          itemType: true,
          status: true,
          kanjiId: true,
          compoundId: true,
          wrongCount: true,
          lastWrongAt: true,
          kanji: {
            select: {
              character: true,
              hanViet: true,
              meaningVi: true,
              jlptLevel: true,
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
      prisma.mistakeBank.findMany({
        where: {
          itemType: "CARD",
          cardId: { not: null },
        },
        orderBy: [
          { status: "asc" },
          { wrongCount: "desc" },
          { lastWrongAt: "desc" },
        ],
        select: {
          id: true,
          status: true,
          cardId: true,
          wrongCount: true,
          lastWrongAt: true,
          card: {
            select: {
              id: true,
              studySetId: true,
              term: true,
              reading: true,
              definition: true,
              jlptLevel: true,
              wordType: true,
              studySet: {
                select: {
                  id: true,
                  name: true,
                },
              },
              srsProgress: {
                select: {
                  correctCount: true,
                  incorrectCount: true,
                },
              },
            },
          },
        },
      }),
    ])

    const kanjiItems: KanjiMistakeRow[] = []
    let kanjiActive = 0
    let kanjiMastered = 0

    for (const row of kanjiRawRows) {
      if (row.itemType === "KANJI" && row.kanji) {
        if (row.status === "ACTIVE") kanjiActive += 1
        else kanjiMastered += 1

        kanjiItems.push({
          id: row.id,
          itemType: "KANJI",
          status: row.status,
          kanjiId: row.kanjiId,
          compoundId: null,
          wrongCount: row.wrongCount,
          lastWrongAtMs: row.lastWrongAt.getTime(),
          lastWrongAtLabel: dateFormatter.format(row.lastWrongAt),
          displaySurface: row.kanji.character,
          hanViet: row.kanji.hanViet,
          meaningVi: row.kanji.meaningVi,
          jlptLevel: row.kanji.jlptLevel,
        })
      } else if (row.itemType === "COMPOUND" && row.compound) {
        if (row.status === "ACTIVE") kanjiActive += 1
        else kanjiMastered += 1

        kanjiItems.push({
          id: row.id,
          itemType: "COMPOUND",
          status: row.status,
          kanjiId: null,
          compoundId: row.compoundId,
          wrongCount: row.wrongCount,
          lastWrongAtMs: row.lastWrongAt.getTime(),
          lastWrongAtLabel: dateFormatter.format(row.lastWrongAt),
          displaySurface: row.compound.word,
          hanViet: row.compound.hanViet,
          meaningVi: row.compound.meaningVi,
          jlptLevel: null,
        })
      }
    }

    const vocabItems: VocabMistakeRow[] = []
    const studySetMap = new Map<string, MistakeStudySetOption>()
    let vocabActive = 0
    let vocabMastered = 0

    for (const row of vocabRawRows) {
      if (!row.card) continue

      const isActive = row.status === "ACTIVE"
      if (isActive) vocabActive += 1
      else vocabMastered += 1

      const card = row.card
      const correctCount = card.srsProgress?.correctCount ?? 0
      const effectiveIncorrect = Math.max(
        card.srsProgress?.incorrectCount ?? 0,
        row.wrongCount
      )
      const totalAttempts = correctCount + effectiveIncorrect
      const accuracy =
        totalAttempts > 0
          ? Math.round((correctCount / totalAttempts) * 100)
          : 0

      vocabItems.push({
        id: row.id,
        cardId: card.id,
        studySetId: card.studySet.id,
        studySetName: card.studySet.name,
        term: card.term,
        reading: card.reading,
        definition: card.definition,
        jlptLevel: card.jlptLevel,
        wordType: card.wordType,
        status: row.status,
        wrongCount: row.wrongCount,
        correctCount,
        accuracy,
        lastWrongAtMs: row.lastWrongAt.getTime(),
        lastWrongAtLabel: dateFormatter.format(row.lastWrongAt),
      })

      const existingSet = studySetMap.get(card.studySet.id)
      if (existingSet) {
        existingSet.totalCount += 1
        if (isActive) existingSet.activeCount += 1
      } else {
        studySetMap.set(card.studySet.id, {
          id: card.studySet.id,
          name: card.studySet.name,
          activeCount: isActive ? 1 : 0,
          totalCount: 1,
        })
      }
    }

    const vocabStudySets = Array.from(studySetMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "vi")
    )

    return {
      kanjiItems,
      vocabItems,
      vocabStudySets,
      counts: {
        kanjiActive,
        kanjiMastered,
        vocabActive,
        vocabMastered,
        totalActive: kanjiActive + vocabActive,
      },
    }
  }
)
