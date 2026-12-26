import type {
  CardStatus,
  LearningItemType,
  MistakeStatus,
  Prisma,
  PrismaClient,
} from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import { scheduleNext, type SrsGrade, type SrsState } from "./sm2"
import {
  APP_TIMEZONE,
  computeStreakOnStudy,
  getDateKeyInTimezone,
  type StreakState,
} from "./streak"

export type SrsTransactionClient = Pick<
  Prisma.TransactionClient,
  | "card"
  | "kanji"
  | "compound"
  | "srsProgress"
  | "mistakeBank"
  | "dailyStats"
  | "appSettings"
>

export interface RecordSrsReviewInput {
  itemType: LearningItemType
  itemId: string
  grade: SrsGrade
  /** Thời gian trả lời tính bằng giây (tùy chọn, mặc định 0). */
  timeSpentSeconds?: number
}

export interface SrsMistakeSnapshot {
  wrongCount: number
  lastWrongAt: string
  status: MistakeStatus
}

export interface SrsDailyStatsSnapshot {
  date: string
  wasCreated: boolean
  previousDailyStreak: number
  isVocab: boolean
  isKanji: boolean
  isCorrect: boolean
  isNewItem: boolean
  timeSpentSeconds: number
}

/**
 * Snapshot đầy đủ trước khi chấm điểm, đủ để hoàn tác chính xác cả 4 bảng:
 * `SrsProgress`, `MistakeBank`, `DailyStats` và `AppSettings` (Streak).
 */
export interface SrsReviewSnapshot {
  itemType: LearningItemType
  itemId: string
  studySetId?: string | null
  previousSrs: SrsState | null
  recordedMistake: boolean
  previousMistake: SrsMistakeSnapshot | null
  previousStreak: StreakState
  streakChanged: boolean
  dailyStats: SrsDailyStatsSnapshot
}

export interface RecordSrsReviewResult {
  state: SrsState
  snapshot: SrsReviewSnapshot
  studySetId?: string | null
}

function rowToSrsState(row: {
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

function stateToDbFields(state: SrsState) {
  return {
    status: state.status,
    ease: state.ease,
    intervalDays: state.intervalDays,
    repetitions: state.repetitions,
    lapses: state.lapses,
    correctCount: state.correctCount,
    incorrectCount: state.incorrectCount,
    dueAt: new Date(state.dueAt),
    lastReviewedAt: state.lastReviewedAt
      ? new Date(state.lastReviewedAt)
      : null,
  }
}

function buildItemWhere(itemType: LearningItemType, itemId: string) {
  if (itemType === "CARD") {
    return { cardId: itemId } as const
  }
  if (itemType === "KANJI") {
    return { kanjiId: itemId } as const
  }
  return { compoundId: itemId } as const
}

function buildItemLinkFields(itemType: LearningItemType, itemId: string) {
  if (itemType === "CARD") {
    return { itemType: "CARD" as const, cardId: itemId }
  }
  if (itemType === "KANJI") {
    return { itemType: "KANJI" as const, kanjiId: itemId }
  }
  return { itemType: "COMPOUND" as const, compoundId: itemId }
}

async function verifyItemExistsTx(
  tx: SrsTransactionClient,
  itemType: LearningItemType,
  itemId: string
): Promise<{ studySetId?: string | null }> {
  if (itemType === "CARD") {
    const card = await tx.card.findUnique({
      where: { id: itemId },
      select: { id: true, studySetId: true },
    })
    if (!card) throw new Error("NOT_FOUND")
    return { studySetId: card.studySetId }
  }

  if (itemType === "KANJI") {
    const kanji = await tx.kanji.findUnique({
      where: { id: itemId },
      select: { id: true },
    })
    if (!kanji) throw new Error("NOT_FOUND")
    return {}
  }

  const compound = await tx.compound.findUnique({
    where: { id: itemId },
    select: { id: true },
  })
  if (!compound) throw new Error("NOT_FOUND")
  return {}
}

/**
 * Ghi nhận 1 lượt ôn tập SRS nguyên tử trên cùng 1 Prisma transaction client,
 * cập nhật đồng bộ 4 bảng:
 * 1. `SrsProgress` (SM-2 chuẩn + `deriveCardStatus`)
 * 2. `MistakeBank` (khi rating === `AGAIN`)
 * 3. `AppSettings` (Streak chuẩn múi giờ `Asia/Ho_Chi_Minh`)
 * 4. `DailyStats` (tách `vocabStudied` / `kanjiStudied`, đúng/sai, thời gian, mới/ôn)
 */
export async function recordSrsReviewTx(
  tx: SrsTransactionClient,
  input: RecordSrsReviewInput,
  now: Date = new Date()
): Promise<RecordSrsReviewResult> {
  const itemId = input.itemId.trim()
  if (!itemId) {
    throw new Error("NOT_FOUND")
  }

  const safeTimeSpent = Math.max(0, Math.round(input.timeSpentSeconds ?? 0))
  const { studySetId = null } = await verifyItemExistsTx(
    tx,
    input.itemType,
    itemId
  )

  const itemWhere = buildItemWhere(input.itemType, itemId)
  const itemLinks = buildItemLinkFields(input.itemType, itemId)

  // 1. Đọc & cập nhật SrsProgress
  const existingSrsRow = await tx.srsProgress.findUnique({
    where: itemWhere,
  })
  const previousSrs = existingSrsRow ? rowToSrsState(existingSrsRow) : null
  const nextSrs = scheduleNext(previousSrs, input.grade, now)
  const dbFields = stateToDbFields(nextSrs)

  const savedSrs = await tx.srsProgress.upsert({
    where: itemWhere,
    create: {
      ...itemLinks,
      ...dbFields,
    },
    update: {
      itemType: input.itemType,
      ...dbFields,
    },
  })

  // 2. Cập nhật MistakeBank khi chấm AGAIN
  const recordedMistake = input.grade === "AGAIN"
  let previousMistake: SrsMistakeSnapshot | null = null

  if (recordedMistake) {
    const existingMistake = await tx.mistakeBank.findUnique({
      where: itemWhere,
      select: {
        wrongCount: true,
        lastWrongAt: true,
        status: true,
      },
    })

    if (existingMistake) {
      previousMistake = {
        wrongCount: existingMistake.wrongCount,
        lastWrongAt: existingMistake.lastWrongAt.toISOString(),
        status: existingMistake.status,
      }
    }

    await tx.mistakeBank.upsert({
      where: itemWhere,
      create: {
        ...itemLinks,
        wrongCount: 1,
        lastWrongAt: now,
        status: "ACTIVE",
      },
      update: {
        itemType: input.itemType,
        wrongCount: { increment: 1 },
        lastWrongAt: now,
        status: "ACTIVE",
      },
    })
  }

  // 3. Cập nhật Streak trong AppSettings (múi giờ Asia/Ho_Chi_Minh)
  const todayDateKey = getDateKeyInTimezone(now, APP_TIMEZONE)

  const settingsRow = await tx.appSettings.upsert({
    where: { id: APP_SETTINGS_ID },
    create: { id: APP_SETTINGS_ID },
    update: {},
    select: {
      currentStreak: true,
      longestStreak: true,
      lastStudyDate: true,
    },
  })

  const previousStreak: StreakState = {
    currentStreak: settingsRow.currentStreak,
    longestStreak: settingsRow.longestStreak,
    lastStudyDate: settingsRow.lastStudyDate,
  }

  const nextStreak = computeStreakOnStudy(previousStreak, todayDateKey)

  if (nextStreak.changed) {
    await tx.appSettings.update({
      where: { id: APP_SETTINGS_ID },
      data: {
        currentStreak: nextStreak.currentStreak,
        longestStreak: nextStreak.longestStreak,
        lastStudyDate: nextStreak.lastStudyDate,
      },
    })
  }

  // 4. Cập nhật DailyStats (tách vocabStudied / kanjiStudied)
  const isVocab = input.itemType === "CARD"
  const isKanji = input.itemType === "KANJI" || input.itemType === "COMPOUND"
  const isCorrect = input.grade !== "AGAIN"
  const isNewItem = previousSrs === null || previousSrs.status === "New"

  const existingDaily = await tx.dailyStats.findUnique({
    where: { date: todayDateKey },
    select: {
      id: true,
      streak: true,
    },
  })

  await tx.dailyStats.upsert({
    where: { date: todayDateKey },
    create: {
      date: todayDateKey,
      cardsStudied: 1,
      vocabStudied: isVocab ? 1 : 0,
      kanjiStudied: isKanji ? 1 : 0,
      cardsCorrect: isCorrect ? 1 : 0,
      cardsIncorrect: isCorrect ? 0 : 1,
      timeSpent: safeTimeSpent,
      newCardsSeen: isNewItem ? 1 : 0,
      reviewCards: isNewItem ? 0 : 1,
      streak: nextStreak.currentStreak,
    },
    update: {
      cardsStudied: { increment: 1 },
      ...(isVocab ? { vocabStudied: { increment: 1 } } : {}),
      ...(isKanji ? { kanjiStudied: { increment: 1 } } : {}),
      ...(isCorrect
        ? { cardsCorrect: { increment: 1 } }
        : { cardsIncorrect: { increment: 1 } }),
      ...(safeTimeSpent > 0 ? { timeSpent: { increment: safeTimeSpent } } : {}),
      ...(isNewItem
        ? { newCardsSeen: { increment: 1 } }
        : { reviewCards: { increment: 1 } }),
      streak: nextStreak.currentStreak,
    },
  })

  return {
    state: rowToSrsState(savedSrs),
    studySetId,
    snapshot: {
      itemType: input.itemType,
      itemId,
      studySetId,
      previousSrs,
      recordedMistake,
      previousMistake,
      previousStreak,
      streakChanged: nextStreak.changed,
      dailyStats: {
        date: todayDateKey,
        wasCreated: !existingDaily,
        previousDailyStreak: existingDaily?.streak ?? 0,
        isVocab,
        isKanji,
        isCorrect,
        isNewItem,
        timeSpentSeconds: safeTimeSpent,
      },
    },
  }
}

/**
 * Bao bọc `recordSrsReviewTx` trong `db.$transaction` để đảm bảo nguyên tử.
 */
export async function recordSrsReview(
  input: RecordSrsReviewInput,
  db: PrismaClient = prisma,
  now: Date = new Date()
): Promise<RecordSrsReviewResult> {
  return db.$transaction((tx) => recordSrsReviewTx(tx, input, now))
}

/**
 * Hoàn tác chính xác 1 lượt chấm SRS trên cùng 1 Prisma transaction client,
 * khôi phục đồng bộ cả 4 bảng (`SrsProgress`, `MistakeBank`, `DailyStats`, `AppSettings`).
 */
export async function undoSrsReviewTx(
  tx: SrsTransactionClient,
  snapshot: SrsReviewSnapshot
): Promise<void> {
  const itemId = snapshot.itemId.trim()
  const itemWhere = buildItemWhere(snapshot.itemType, itemId)
  const itemLinks = buildItemLinkFields(snapshot.itemType, itemId)

  // 1. Khôi phục SrsProgress
  if (snapshot.previousSrs === null) {
    await tx.srsProgress.deleteMany({ where: itemWhere })
  } else {
    const dbFields = stateToDbFields(snapshot.previousSrs)
    await tx.srsProgress.upsert({
      where: itemWhere,
      create: {
        ...itemLinks,
        ...dbFields,
      },
      update: {
        itemType: snapshot.itemType,
        ...dbFields,
      },
    })
  }

  // 2. Khôi phục MistakeBank nếu lần chấm trước có ghi lỗi
  if (snapshot.recordedMistake) {
    if (snapshot.previousMistake === null) {
      await tx.mistakeBank.deleteMany({ where: itemWhere })
    } else {
      await tx.mistakeBank.upsert({
        where: itemWhere,
        create: {
          ...itemLinks,
          wrongCount: snapshot.previousMistake.wrongCount,
          lastWrongAt: new Date(snapshot.previousMistake.lastWrongAt),
          status: snapshot.previousMistake.status,
        },
        update: {
          itemType: snapshot.itemType,
          wrongCount: snapshot.previousMistake.wrongCount,
          lastWrongAt: new Date(snapshot.previousMistake.lastWrongAt),
          status: snapshot.previousMistake.status,
        },
      })
    }
  }

  // 3. Khôi phục DailyStats
  const dailyMeta = snapshot.dailyStats
  const currentDaily = await tx.dailyStats.findUnique({
    where: { date: dailyMeta.date },
  })

  let remainingCardsStudiedToday = 0

  if (currentDaily) {
    const nextCardsStudied = Math.max(0, currentDaily.cardsStudied - 1)
    remainingCardsStudiedToday = nextCardsStudied

    if (nextCardsStudied === 0 && dailyMeta.wasCreated) {
      await tx.dailyStats.delete({ where: { date: dailyMeta.date } })
    } else {
      await tx.dailyStats.update({
        where: { date: dailyMeta.date },
        data: {
          cardsStudied: nextCardsStudied,
          vocabStudied: dailyMeta.isVocab
            ? Math.max(0, currentDaily.vocabStudied - 1)
            : currentDaily.vocabStudied,
          kanjiStudied: dailyMeta.isKanji
            ? Math.max(0, currentDaily.kanjiStudied - 1)
            : currentDaily.kanjiStudied,
          cardsCorrect: dailyMeta.isCorrect
            ? Math.max(0, currentDaily.cardsCorrect - 1)
            : currentDaily.cardsCorrect,
          cardsIncorrect: !dailyMeta.isCorrect
            ? Math.max(0, currentDaily.cardsIncorrect - 1)
            : currentDaily.cardsIncorrect,
          timeSpent: Math.max(
            0,
            currentDaily.timeSpent - dailyMeta.timeSpentSeconds
          ),
          newCardsSeen: dailyMeta.isNewItem
            ? Math.max(0, currentDaily.newCardsSeen - 1)
            : currentDaily.newCardsSeen,
          reviewCards: !dailyMeta.isNewItem
            ? Math.max(0, currentDaily.reviewCards - 1)
            : currentDaily.reviewCards,
          ...(nextCardsStudied === 0
            ? { streak: dailyMeta.previousDailyStreak }
            : {}),
        },
      })
    }
  }

  // 4. Khôi phục Streak trong AppSettings nếu đây là lượt học duy nhất làm đổi Streak hôm nay
  if (snapshot.streakChanged && remainingCardsStudiedToday === 0) {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: {
        id: APP_SETTINGS_ID,
        currentStreak: snapshot.previousStreak.currentStreak,
        longestStreak: snapshot.previousStreak.longestStreak,
        lastStudyDate: snapshot.previousStreak.lastStudyDate,
      },
      update: {
        currentStreak: snapshot.previousStreak.currentStreak,
        longestStreak: snapshot.previousStreak.longestStreak,
        lastStudyDate: snapshot.previousStreak.lastStudyDate,
      },
    })
  }
}

/**
 * Bao bọc `undoSrsReviewTx` trong `db.$transaction`.
 */
export async function undoSrsReview(
  snapshot: SrsReviewSnapshot,
  db: PrismaClient = prisma
): Promise<void> {
  return db.$transaction((tx) => undoSrsReviewTx(tx, snapshot))
}
