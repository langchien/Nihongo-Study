import { z } from "zod"
import { CARD_STATUSES } from "@/types"

export const CardStatusEnum = z.enum(CARD_STATUSES)

export const LearningItemTypeEnum = z.enum(["CARD", "KANJI", "COMPOUND"])

export const SrsGradeEnum = z.enum(["AGAIN", "HARD", "GOOD", "EASY"])

export const MistakeStatusEnum = z.enum(["ACTIVE", "MASTERED"])

/**
 * Schema đầu vào cho hành động chấm điểm SRS thống nhất (CARD, KANJI, COMPOUND).
 */
export const RecordSrsReviewSchema = z.object({
  itemType: LearningItemTypeEnum,
  itemId: z.string().trim().min(1, "Thiếu mã định danh mục học tập."),
  grade: SrsGradeEnum,
  timeSpentSeconds: z
    .number()
    .int("Thời gian học phải là số nguyên.")
    .min(0, "Thời gian học không hợp lệ.")
    .max(3600, "Thời gian cho một thẻ không vượt quá 3600 giây.")
    .optional(),
})

export type RecordSrsReviewBody = z.infer<typeof RecordSrsReviewSchema>

export const SrsStateSchema = z.object({
  status: CardStatusEnum,
  ease: z.number().min(1.3).max(5),
  intervalDays: z.number().min(0).max(36500),
  repetitions: z.number().int().min(0),
  lapses: z.number().int().min(0),
  correctCount: z.number().int().min(0),
  incorrectCount: z.number().int().min(0),
  dueAt: z.string().datetime(),
  lastReviewedAt: z.string().datetime().nullable(),
})

/**
 * Schema xác thực snapshot hoàn tác SRS (`undoSrsReviewAction`).
 */
export const SrsReviewSnapshotSchema = z.object({
  itemType: LearningItemTypeEnum,
  itemId: z.string().trim().min(1),
  studySetId: z.string().nullable().optional(),
  previousSrs: SrsStateSchema.nullable(),
  recordedMistake: z.boolean(),
  previousMistake: z
    .object({
      wrongCount: z.number().int().min(0),
      lastWrongAt: z.string().datetime(),
      status: MistakeStatusEnum,
    })
    .nullable(),
  previousStreak: z.object({
    currentStreak: z.number().int().min(0),
    longestStreak: z.number().int().min(0),
    lastStudyDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
  }),
  streakChanged: z.boolean(),
  dailyStats: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    wasCreated: z.boolean(),
    previousDailyStreak: z.number().int().min(0),
    isVocab: z.boolean(),
    isKanji: z.boolean(),
    isCorrect: z.boolean(),
    isNewItem: z.boolean(),
    timeSpentSeconds: z.number().int().min(0),
  }),
})

export type SrsReviewSnapshotBody = z.infer<typeof SrsReviewSnapshotSchema>

/**
 * Schema tương thích ngược tạm thời cho form/test cũ của mảng Từ vựng (sẽ gỡ ở Phase 2).
 */
export const ReviewCardSchema = z.object({
  cardId: z.string().min(1, "Vui lòng chọn thẻ"),
  rating: z.union([
    z.enum(["again", "hard", "good", "easy"]),
    z.number().int().min(0).max(5),
  ]),
  timeTaken: z.number().int().min(0).default(0),
  isCorrect: z.boolean().optional(),
})

export type ReviewCardBody = z.infer<typeof ReviewCardSchema>
