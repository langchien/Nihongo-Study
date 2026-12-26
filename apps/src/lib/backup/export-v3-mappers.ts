import type {
  CardStatus,
  LearningItemType,
  MistakeStatus,
} from "@/generated/prisma/client"
import type { UnifiedBackupPayloadV3 } from "@/lib/backup/schema"
import { MIN_EASE } from "@/lib/srs/sm2"

type ExportSrsRow = {
  itemType: LearningItemType
  status: CardStatus
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  correctCount: number
  incorrectCount: number
  dueAt: Date
  lastReviewedAt: Date | null
  createdAt: Date
  updatedAt: Date
  card: {
    id: string
    studySetId: string
    order: number
    term: string
    reading: string
  } | null
  kanji: { character: string } | null
  compound: { word: string } | null
}

type ExportMistakeRow = {
  itemType: LearningItemType
  wrongCount: number
  lastWrongAt: Date
  status: MistakeStatus
  createdAt: Date
  updatedAt: Date
  card: {
    id: string
    studySetId: string
    order: number
    term: string
    reading: string
  } | null
  kanji: { character: string } | null
  compound: { word: string } | null
}

export function mapExportedSrsProgress(
  rows: readonly ExportSrsRow[],
  studySetKeyById: ReadonlyMap<string, string>
): UnifiedBackupPayloadV3["srsProgress"] {
  const exportedSrs: UnifiedBackupPayloadV3["srsProgress"] = []

  for (const row of rows) {
    const baseMetrics = {
      status: row.status,
      ease: Math.max(MIN_EASE, row.ease),
      intervalDays: Math.max(0, row.intervalDays),
      repetitions: Math.max(0, row.repetitions),
      lapses: Math.max(0, row.lapses),
      correctCount: Math.max(0, row.correctCount),
      incorrectCount: Math.max(0, row.incorrectCount),
      dueAt: row.dueAt.toISOString(),
      lastReviewedAt: row.lastReviewedAt
        ? row.lastReviewedAt.toISOString()
        : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }

    if (row.itemType === "CARD") {
      if (!row.card) continue
      const studySetKey = studySetKeyById.get(row.card.studySetId)
      if (!studySetKey) continue
      exportedSrs.push({
        itemType: "CARD",
        cardRef: {
          studySetKey,
          order: row.card.order,
          term: row.card.term,
          reading: row.card.reading,
        },
        kanjiCharacter: null,
        compoundWord: null,
        ...baseMetrics,
      })
    } else if (row.itemType === "KANJI") {
      if (!row.kanji) continue
      exportedSrs.push({
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        ...baseMetrics,
      })
    } else {
      if (!row.compound) continue
      exportedSrs.push({
        itemType: "COMPOUND",
        cardRef: null,
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        ...baseMetrics,
      })
    }
  }

  return exportedSrs
}

export function mapExportedMistakeBank(
  rows: readonly ExportMistakeRow[],
  studySetKeyById: ReadonlyMap<string, string>
): UnifiedBackupPayloadV3["mistakeBank"] {
  const exportedMistakes: UnifiedBackupPayloadV3["mistakeBank"] = []

  for (const row of rows) {
    const base = {
      wrongCount: Math.max(1, row.wrongCount),
      lastWrongAt: row.lastWrongAt.toISOString(),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }

    if (row.itemType === "CARD") {
      if (!row.card) continue
      const studySetKey = studySetKeyById.get(row.card.studySetId)
      if (!studySetKey) continue
      exportedMistakes.push({
        itemType: "CARD",
        cardRef: {
          studySetKey,
          order: row.card.order,
          term: row.card.term,
          reading: row.card.reading,
        },
        kanjiCharacter: null,
        compoundWord: null,
        ...base,
      })
    } else if (row.itemType === "KANJI") {
      if (!row.kanji) continue
      exportedMistakes.push({
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        ...base,
      })
    } else {
      if (!row.compound) continue
      exportedMistakes.push({
        itemType: "COMPOUND",
        cardRef: null,
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        ...base,
      })
    }
  }

  return exportedMistakes
}
