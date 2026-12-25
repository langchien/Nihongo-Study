import { z } from "zod"

import { MIN_EASE, SRS_GRADES, type SrsGrade } from "@/lib/srs/sm2"

export const kanjiItemTypeSchema = z.enum(["KANJI", "COMPOUND"])
export const kanjiItemIdSchema = z
  .string()
  .trim()
  .min(1, "Thiếu mã định danh thẻ.")

const srsGradeTuple = SRS_GRADES as unknown as [SrsGrade, ...SrsGrade[]]

export const kanjiSrsStateSchema = z.object({
  ease: z
    .number()
    .finite()
    .min(MIN_EASE, `Hệ số dễ (ease) tối thiểu là ${MIN_EASE}.`),
  intervalDays: z.number().finite().min(0),
  repetitions: z.number().int().min(0),
  lapses: z.number().int().min(0),
  dueAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), "Ngày đến hạn không hợp lệ."),
  lastReviewedAt: z
    .string()
    .refine(
      (v) => !Number.isNaN(Date.parse(v)),
      "Ngày ôn gần nhất không hợp lệ."
    )
    .nullable(),
})

export const gradeKanjiFlashcardSchema = z.object({
  itemType: kanjiItemTypeSchema,
  itemId: kanjiItemIdSchema,
  grade: z.enum(srsGradeTuple),
  timeSpentSeconds: z.number().finite().min(0).max(3600).optional(),
})

export const snapshotSchema = z.object({
  itemType: kanjiItemTypeSchema,
  itemId: kanjiItemIdSchema,
  previous: kanjiSrsStateSchema.nullable(),
})

export const scopeFilterSchema = z.object({
  source: z.enum(["all", "lesson", "lessons", "folder", "radical", "topic"]),
  lessonId: z.string().trim().min(1).optional(),
  lessonIds: z.array(z.string().trim().min(1)).optional(),
  folderId: z.string().trim().min(1).optional(),
  descendantLessonIds: z.array(z.string().trim().min(1)).optional(),
  radicalId: z.string().trim().min(1).optional(),
  topicId: z.string().trim().min(1).optional(),
  onlyLearned: z.boolean().optional(),
  variantToBaseRadicalMap: z.record(z.string(), z.string()).optional(),
})

export const loadDeckSchema = z.object({
  scope: scopeFilterSchema,
  mode: z.enum(["due", "all"]),
  filter: z.enum(["all", "kanji", "compound"]).optional(),
  limit: z.number().int().min(1).max(500).nullish(),
})

export const recordMistakeSchema = z
  .object({
    itemType: kanjiItemTypeSchema,
    kanjiId: z.string().trim().min(1).optional(),
    compoundId: z.string().trim().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.itemType === "KANJI") {
      if (!data.kanjiId || data.compoundId) {
        ctx.addIssue({
          code: "custom",
          path: data.kanjiId ? ["compoundId"] : ["kanjiId"],
          message:
            "Mục lỗi KANJI phải có đúng kanjiId và không có compoundId.",
        })
      }
      return
    }

    if (!data.compoundId || data.kanjiId) {
      ctx.addIssue({
        code: "custom",
        path: data.compoundId ? ["kanjiId"] : ["compoundId"],
        message:
          "Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId.",
      })
    }
  })

export const mistakeIdsSchema = z.array(z.string().trim().min(1))

export const toggleKanjiLearnedSchema = z.object({
  kanjiId: z.string().trim().min(1, "Thiếu mã chữ Hán"),
  isLearned: z.boolean(),
})

export const setKanjiGroupLearnedSchema = z.object({
  kanjiIds: z
    .array(z.string().trim().min(1, "Mã chữ Hán không hợp lệ"))
    .min(1, "Danh sách chữ Hán cần cập nhật đang trống."),
  isLearned: z.boolean(),
})

export const completeKanjiSessionSchema = z.object({
  mode: z.enum(["KanjiFlashcard", "KanjiQuiz", "GeminiQuiz"]),
  lessonId: z.string().trim().min(1).nullish(),
  quizSetId: z.string().trim().min(1).nullish(),
  scopeLabel: z.string().trim().max(200).nullish(),
  duration: z.number().finite().min(0),
  totalCards: z.number().int().min(0),
  correctCards: z.number().int().min(0),
  incorrectCards: z.number().int().min(0),
  score: z.number().finite().min(0).max(100),
  syncDailyStatsAndStreak: z.boolean(),
})

export type KanjiItemTypeInput = z.infer<typeof kanjiItemTypeSchema>
export type GradeKanjiFlashcardInput = z.infer<typeof gradeKanjiFlashcardSchema>
export type ScopeFilterInput = z.infer<typeof scopeFilterSchema>
export type LoadDeckInput = z.infer<typeof loadDeckSchema>
export type RecordMistakeSchemaInput = z.infer<typeof recordMistakeSchema>
export type ToggleKanjiLearnedInput = z.infer<typeof toggleKanjiLearnedSchema>
export type SetKanjiGroupLearnedInput = z.infer<
  typeof setKanjiGroupLearnedSchema
>
export type CompleteKanjiSessionInput = z.infer<
  typeof completeKanjiSessionSchema
>
