import { z } from "zod"

import { CARD_STATUSES, JLPT_LEVELS, STUDY_MODES, WORD_TYPES } from "@/types"
import {
  DATE_KEY_SCHEMA,
  LENIENT_DATE_SCHEMA,
  NIHOMEMO_BACKUP_APP,
  nonEmptyString,
} from "./schema-primitives"

const nihoMemoCardSrsSchema = z.object({
  status: z.enum(CARD_STATUSES).optional().default("New"),
  easeFactor: z.number().finite().optional().default(2.5),
  interval: z.number().finite().optional().default(0),
  repetitions: z.number().int().min(0).optional().default(0),
  nextReviewDate: LENIENT_DATE_SCHEMA.optional().nullable(),
  lastReviewDate: LENIENT_DATE_SCHEMA.optional().nullable(),
  correctCount: z.number().int().min(0).optional().default(0),
  incorrectCount: z.number().int().min(0).optional().default(0),
})

const nihoMemoCardSchema = z.object({
  id: z.string().optional(),
  term: z.string({ error: "term phải là chuỗi ký tự." }).default(""),
  reading: z.string().optional().nullable(),
  definition: z
    .string({ error: "definition phải là chuỗi ký tự." })
    .default(""),
  example: z.string().optional().nullable(),
  exampleTranslation: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  audioUrl: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
  jlptLevel: z.enum(JLPT_LEVELS).optional().nullable(),
  wordType: z.enum(WORD_TYPES).optional().nullable(),
  order: z.number().int().min(0).optional().default(0),
  tags: z.array(z.string()).optional().default([]),
  srsData: nihoMemoCardSrsSchema.optional().nullable(),
})

export const nihoMemoBackupSchema = z.object({
  app: z.literal(NIHOMEMO_BACKUP_APP, {
    error: `app phải là "${NIHOMEMO_BACKUP_APP}".`,
  }),
  version: z.string().optional().default("1.0.0"),
  exportedAt: LENIENT_DATE_SCHEMA,
  user: z
    .object({
      settings: z.any().optional(),
    })
    .optional()
    .nullable(),
  folders: z
    .array(
      z.object({
        id: nonEmptyString("ID thư mục NihoMemo"),
        name: nonEmptyString("Tên thư mục NihoMemo"),
        description: z.string().optional().nullable(),
        parentId: z.string().optional().nullable(),
        order: z.number().int().optional().default(0),
      })
    )
    .optional()
    .default([]),
  studySets: z
    .array(
      z.object({
        id: nonEmptyString("ID bộ thẻ NihoMemo"),
        name: nonEmptyString("Tên bộ thẻ NihoMemo"),
        description: z.string().optional().nullable(),
        sourceLanguage: z.string().optional().default("ja"),
        targetLanguage: z.string().optional().default("vi"),
        folderId: z.string().optional().nullable(),
        cardCount: z.number().int().min(0).optional().default(0),
        createdAt: LENIENT_DATE_SCHEMA.optional().nullable(),
        updatedAt: LENIENT_DATE_SCHEMA.optional().nullable(),
        cards: z.array(nihoMemoCardSchema).optional().default([]),
      })
    )
    .optional()
    .default([]),
  tags: z
    .array(
      z.object({
        id: z.string().optional(),
        name: nonEmptyString("Tên nhãn NihoMemo"),
        color: z.string().optional().default("#3B82F6"),
      })
    )
    .optional()
    .default([]),
  studySessions: z
    .array(
      z.object({
        studySetId: z.string().optional().nullable(),
        mode: z.enum(STUDY_MODES).optional().default("Flashcard"),
        startedAt: LENIENT_DATE_SCHEMA,
        endedAt: LENIENT_DATE_SCHEMA.optional().nullable(),
        duration: z.number().int().min(0).optional().default(0),
        totalCards: z.number().int().min(0).optional().default(0),
        correctCards: z.number().int().min(0).optional().default(0),
        incorrectCards: z.number().int().min(0).optional().default(0),
        score: z.number().finite().optional().default(0),
      })
    )
    .optional()
    .default([]),
  dailyStats: z
    .array(
      z.object({
        date: DATE_KEY_SCHEMA,
        cardsStudied: z.number().int().min(0).optional().default(0),
        cardsCorrect: z.number().int().min(0).optional().default(0),
        cardsIncorrect: z.number().int().min(0).optional().default(0),
        timeSpent: z.number().int().min(0).optional().default(0),
        newCardsSeen: z.number().int().min(0).optional().default(0),
        reviewCards: z.number().int().min(0).optional().default(0),
        streak: z.number().int().min(0).optional().default(0),
      })
    )
    .optional()
    .default([]),
  userGoal: z
    .object({
      dailyCardTarget: z.number().int().optional().default(20),
      dailyTimeTarget: z.number().int().optional().default(15),
      currentStreak: z.number().int().min(0).optional().default(0),
      longestStreak: z.number().int().min(0).optional().default(0),
      lastStudyDate: LENIENT_DATE_SCHEMA.optional().nullable(),
    })
    .optional()
    .nullable(),
})

export type NihoMemoBackupPayload = z.infer<typeof nihoMemoBackupSchema>
