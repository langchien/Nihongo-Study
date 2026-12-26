import type { Prisma } from "@/generated/prisma/client"
import type { BackupRestoreMode } from "@/lib/backup/schema"
import { MIN_EASE } from "@/lib/srs/sm2"

export type MistakeState = {
  wrongCount: number
  lastWrongAt: Date
  status: "ACTIVE" | "MASTERED"
}

export async function upsertSrsProgressItemTx(
  tx: Prisma.TransactionClient,
  mode: BackupRestoreMode,
  item: {
    itemType: "CARD" | "KANJI" | "COMPOUND"
    cardId: string | null
    kanjiId: string | null
    compoundId: string | null
    status: "New" | "Learning" | "Review" | "Mastered"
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
  },
  existingLastReviewedByKey: Map<string, Date | null>
): Promise<boolean> {
  const targetKey =
    item.itemType === "CARD"
      ? `CARD:${item.cardId}`
      : item.itemType === "KANJI"
        ? `KANJI:${item.kanjiId}`
        : `COMPOUND:${item.compoundId}`

  if (mode === "merge") {
    const existingLastReviewed = existingLastReviewedByKey.get(targetKey)
    if (
      existingLastReviewed &&
      (!item.lastReviewedAt || existingLastReviewed > item.lastReviewedAt)
    ) {
      return false
    }
  }

  const where =
    item.itemType === "CARD"
      ? { cardId: item.cardId! }
      : item.itemType === "KANJI"
        ? { kanjiId: item.kanjiId! }
        : { compoundId: item.compoundId! }

  await tx.srsProgress.upsert({
    where,
    create: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      status: item.status,
      ease: Math.max(MIN_EASE, item.ease),
      intervalDays: Math.max(0, item.intervalDays),
      repetitions: Math.max(0, item.repetitions),
      lapses: Math.max(0, item.lapses),
      correctCount: Math.max(0, item.correctCount),
      incorrectCount: Math.max(0, item.incorrectCount),
      dueAt: item.dueAt,
      lastReviewedAt: item.lastReviewedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    },
    update: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      status: item.status,
      ease: Math.max(MIN_EASE, item.ease),
      intervalDays: Math.max(0, item.intervalDays),
      repetitions: Math.max(0, item.repetitions),
      lapses: Math.max(0, item.lapses),
      correctCount: Math.max(0, item.correctCount),
      incorrectCount: Math.max(0, item.incorrectCount),
      dueAt: item.dueAt,
      lastReviewedAt: item.lastReviewedAt,
      updatedAt: item.updatedAt,
    },
  })

  if (mode === "merge") {
    existingLastReviewedByKey.set(targetKey, item.lastReviewedAt)
  }
  return true
}

export async function loadExistingSrsMap(
  tx: Prisma.TransactionClient
): Promise<Map<string, Date | null>> {
  const rows = await tx.srsProgress.findMany({
    select: {
      itemType: true,
      cardId: true,
      kanjiId: true,
      compoundId: true,
      lastReviewedAt: true,
    },
  })
  const map = new Map<string, Date | null>()
  for (const row of rows) {
    const key =
      row.itemType === "CARD"
        ? `CARD:${row.cardId}`
        : row.itemType === "KANJI"
          ? `KANJI:${row.kanjiId}`
          : `COMPOUND:${row.compoundId}`
    map.set(key, row.lastReviewedAt)
  }
  return map
}

export async function loadExistingMistakeMap(
  tx: Prisma.TransactionClient
): Promise<Map<string, MistakeState>> {
  const rows = await tx.mistakeBank.findMany({
    select: {
      itemType: true,
      cardId: true,
      kanjiId: true,
      compoundId: true,
      wrongCount: true,
      lastWrongAt: true,
      status: true,
    },
  })
  const map = new Map<string, MistakeState>()
  for (const row of rows) {
    const key =
      row.itemType === "CARD"
        ? `CARD:${row.cardId}`
        : row.itemType === "KANJI"
          ? `KANJI:${row.kanjiId}`
          : `COMPOUND:${row.compoundId}`
    map.set(key, {
      wrongCount: row.wrongCount,
      lastWrongAt: row.lastWrongAt,
      status: row.status,
    })
  }
  return map
}

export async function upsertMistakeItemTx(
  tx: Prisma.TransactionClient,
  mode: BackupRestoreMode,
  item: {
    itemType: "CARD" | "KANJI" | "COMPOUND"
    cardId: string | null
    kanjiId: string | null
    compoundId: string | null
    wrongCount: number
    lastWrongAt: Date
    status: "ACTIVE" | "MASTERED"
    createdAt?: Date
    updatedAt?: Date
  },
  existingMap: Map<string, MistakeState>
) {
  const targetKey =
    item.itemType === "CARD"
      ? `CARD:${item.cardId}`
      : item.itemType === "KANJI"
        ? `KANJI:${item.kanjiId}`
        : `COMPOUND:${item.compoundId}`

  let nextWrongCount = item.wrongCount
  let nextLastWrongAt = item.lastWrongAt
  let nextStatus: "ACTIVE" | "MASTERED" = item.status

  if (mode === "merge") {
    const existing = existingMap.get(targetKey)
    if (existing) {
      nextWrongCount = Math.max(existing.wrongCount, item.wrongCount)
      const incomingTime = item.lastWrongAt.getTime()
      const existingTime = existing.lastWrongAt.getTime()
      if (incomingTime > existingTime) {
        nextLastWrongAt = item.lastWrongAt
        nextStatus = item.status
      } else if (incomingTime < existingTime) {
        nextLastWrongAt = existing.lastWrongAt
        nextStatus = existing.status
      } else {
        nextLastWrongAt = existing.lastWrongAt
        nextStatus =
          existing.status === "ACTIVE" || item.status === "ACTIVE"
            ? "ACTIVE"
            : "MASTERED"
      }
    }
  }

  const where =
    item.itemType === "CARD"
      ? { cardId: item.cardId! }
      : item.itemType === "KANJI"
        ? { kanjiId: item.kanjiId! }
        : { compoundId: item.compoundId! }

  await tx.mistakeBank.upsert({
    where,
    create: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
      ...(item.createdAt ? { createdAt: item.createdAt } : {}),
      ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    },
    update: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
      ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    },
  })

  if (mode === "merge") {
    existingMap.set(targetKey, {
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
    })
  }
}
