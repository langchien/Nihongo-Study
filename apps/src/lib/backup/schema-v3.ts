import { z } from "zod"

import { MIN_EASE } from "@/lib/srs/sm2"
import {
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
  FONT_SIZES,
  JAPANESE_FONTS,
  THEME_MODES,
  TTS_RATE_MAX,
  TTS_RATE_MIN,
} from "@/schemas/settings"
import { CARD_STATUSES, JLPT_LEVELS, STUDY_MODES, WORD_TYPES } from "@/types"
import {
  backupCompoundSchema,
  backupKanjiSchema,
  backupLessonFolderSchema,
  backupLessonSchemaV2,
  backupQuizSetSchema,
  backupRadicalSchema,
  backupTopicSchema,
  learnKanjiBackupV1Schema,
  learnKanjiBackupV2Schema,
  validateKanjiItemReference,
} from "./schema-kanji"
import { nihoMemoBackupSchema } from "./schema-nihomemo"
import {
  DATE_KEY_SCHEMA,
  ISO_DATE_SCHEMA,
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  finiteNumberSchema,
  intSchema,
  nonEmptyString,
} from "./schema-primitives"

const backupAppSettingsSchema = z.object({
  theme: z.enum(THEME_MODES),
  fontSize: z.enum(FONT_SIZES),
  japaneseFont: z.enum(JAPANESE_FONTS),
  dailyCardTarget: intSchema("dailyCardTarget", {
    min: DAILY_CARD_TARGET_MIN,
    max: DAILY_CARD_TARGET_MAX,
  }),
  dailyTimeTarget: intSchema("dailyTimeTarget", {
    min: DAILY_TIME_TARGET_MIN,
    max: DAILY_TIME_TARGET_MAX,
  }),
  currentStreak: intSchema("currentStreak", { min: 0 }),
  longestStreak: intSchema("longestStreak", { min: 0 }),
  lastStudyDate: DATE_KEY_SCHEMA.nullable(),
  autoPlayAudio: z.boolean(),
  ttsRate: finiteNumberSchema("ttsRate", {
    min: TTS_RATE_MIN,
    max: TTS_RATE_MAX,
  }),
  ttsVoice: z.string(),
  keyboardShortcuts: z.boolean(),
  requeueHardEnabled: z.boolean(),
  customShortcuts: z.record(z.string(), z.string()).nullable(),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupDailyStatsSchema = z.object({
  date: DATE_KEY_SCHEMA,
  cardsStudied: intSchema("cardsStudied", { min: 0 }),
  vocabStudied: intSchema("vocabStudied", { min: 0 }),
  kanjiStudied: intSchema("kanjiStudied", { min: 0 }),
  cardsCorrect: intSchema("cardsCorrect", { min: 0 }),
  cardsIncorrect: intSchema("cardsIncorrect", { min: 0 }),
  timeSpent: intSchema("timeSpent", { min: 0 }),
  newCardsSeen: intSchema("newCardsSeen", { min: 0 }),
  reviewCards: intSchema("reviewCards", { min: 0 }),
  streak: intSchema("streak", { min: 0 }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupStudySessionSchema = z.object({
  domain: z.enum(["VOCAB", "KANJI"]),
  mode: z.enum(STUDY_MODES),
  studySetKey: z.string().nullable(),
  lessonCode: z.string().nullable(),
  quizSetKey: z.string().nullable(),
  scopeLabel: z.string().nullable(),
  startedAt: ISO_DATE_SCHEMA,
  endedAt: ISO_DATE_SCHEMA.nullable(),
  duration: intSchema("duration", { min: 0 }),
  totalCards: intSchema("totalCards", { min: 0 }),
  correctCards: intSchema("correctCards", { min: 0 }),
  incorrectCards: intSchema("incorrectCards", { min: 0 }),
  score: finiteNumberSchema("score"),
  createdAt: ISO_DATE_SCHEMA,
})

const backupVocabFolderSchema = z.object({
  key: nonEmptyString("Khóa thư mục từ vựng (key)"),
  path: z
    .array(nonEmptyString("Tên thư mục từ vựng"))
    .min(1, { error: "Đường dẫn thư mục từ vựng phải có ít nhất 1 cấp." }),
  description: z.string().nullable(),
  order: intSchema("order"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupTagSchema = z.object({
  name: nonEmptyString("Tên nhãn (name)"),
  color: nonEmptyString("Màu nhãn (color)"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupCardSchema = z.object({
  term: nonEmptyString("Từ vựng (term)"),
  reading: z.string(),
  definition: nonEmptyString("Nghĩa (definition)"),
  example: z.string().nullable(),
  exampleTranslation: z.string().nullable(),
  imageUrl: z.string().nullable(),
  audioUrl: z.string().nullable(),
  note: z.string().nullable(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  wordType: z.enum(WORD_TYPES).nullable(),
  order: intSchema("order", { min: 0 }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  tagNames: z.array(nonEmptyString("Tên nhãn (tagNames)")),
})

const backupStudySetSchema = z.object({
  key: nonEmptyString("Khóa bộ thẻ (key)"),
  name: nonEmptyString("Tên bộ thẻ (name)"),
  description: z.string().nullable(),
  sourceLanguage: nonEmptyString("Ngôn ngữ nguồn"),
  targetLanguage: nonEmptyString("Ngôn ngữ đích"),
  folderKey: z.string().nullable(),
  folderPath: z.array(nonEmptyString("Tên thư mục từ vựng")).nullable(),
  cardCount: intSchema("cardCount", { min: 0 }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  cards: z.array(backupCardSchema),
})

const backupCardRefSchema = z.object({
  studySetKey: nonEmptyString("studySetKey"),
  order: intSchema("order", { min: 0 }),
  term: nonEmptyString("term"),
  reading: z.string().optional(),
})

function validateUnifiedItemReference(
  item: {
    itemType: "CARD" | "KANJI" | "COMPOUND"
    cardRef: { studySetKey: string; order: number; term: string } | null
    kanjiCharacter: string | null
    compoundWord: string | null
  },
  ctx: z.RefinementCtx,
  label: string
) {
  if (item.itemType === "CARD") {
    if (!item.cardRef) {
      ctx.addIssue({
        code: "custom",
        path: ["cardRef"],
        message: `${label} loại CARD phải có cardRef.`,
      })
    }
    if (item.kanjiCharacter !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["kanjiCharacter"],
        message: `${label} loại CARD phải có kanjiCharacter là null.`,
      })
    }
    if (item.compoundWord !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["compoundWord"],
        message: `${label} loại CARD phải có compoundWord là null.`,
      })
    }
    return
  }

  if (item.cardRef !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["cardRef"],
      message: `${label} loại ${item.itemType} phải có cardRef là null.`,
    })
  }
  validateKanjiItemReference(
    {
      itemType: item.itemType,
      kanjiCharacter: item.kanjiCharacter,
      compoundWord: item.compoundWord,
    },
    ctx,
    label
  )
}

const backupSrsProgressSchema = z
  .object({
    itemType: z.enum(["CARD", "KANJI", "COMPOUND"]),
    cardRef: backupCardRefSchema.nullable(),
    kanjiCharacter: z.string().nullable(),
    compoundWord: z.string().nullable(),
    status: z.enum(CARD_STATUSES),
    ease: finiteNumberSchema("ease", { min: MIN_EASE }),
    intervalDays: finiteNumberSchema("intervalDays", { min: 0 }),
    repetitions: intSchema("repetitions", { min: 0 }),
    lapses: intSchema("lapses", { min: 0 }),
    correctCount: intSchema("correctCount", { min: 0 }),
    incorrectCount: intSchema("incorrectCount", { min: 0 }),
    dueAt: ISO_DATE_SCHEMA,
    lastReviewedAt: ISO_DATE_SCHEMA.nullable(),
    createdAt: ISO_DATE_SCHEMA,
    updatedAt: ISO_DATE_SCHEMA,
  })
  .superRefine((item, ctx) =>
    validateUnifiedItemReference(item, ctx, "Mục srsProgress")
  )

const backupMistakeBankSchema = z
  .object({
    itemType: z.enum(["CARD", "KANJI", "COMPOUND"]),
    cardRef: backupCardRefSchema.nullable(),
    kanjiCharacter: z.string().nullable(),
    compoundWord: z.string().nullable(),
    wrongCount: intSchema("wrongCount", { min: 1 }),
    lastWrongAt: ISO_DATE_SCHEMA,
    status: z.enum(["ACTIVE", "MASTERED"]),
    createdAt: ISO_DATE_SCHEMA.optional(),
    updatedAt: ISO_DATE_SCHEMA.optional(),
  })
  .superRefine((item, ctx) =>
    validateUnifiedItemReference(item, ctx, "Mục mistakeBank")
  )

export const unifiedBackupV3Schema = z.object({
  format: z.literal(UNIFIED_BACKUP_FORMAT),
  schemaVersion: z.literal(UNIFIED_BACKUP_SCHEMA_VERSION),
  exportedAt: ISO_DATE_SCHEMA,
  // Nhóm 1: Hệ thống dùng chung (3 bảng)
  settings: backupAppSettingsSchema.nullable(),
  dailyStats: z.array(backupDailyStatsSchema),
  studySessions: z.array(backupStudySessionSchema),
  // Nhóm 2: Từ vựng / Ngữ pháp (5 bảng: folders, tags, studySets -> cards -> cardTags)
  folders: z.array(backupVocabFolderSchema),
  tags: z.array(backupTagSchema),
  studySets: z.array(backupStudySetSchema),
  // Nhóm 3: Kanji Hán Việt (12 bảng)
  lessonFolders: z.array(backupLessonFolderSchema),
  lessons: z.array(backupLessonSchemaV2),
  radicals: z.array(backupRadicalSchema),
  topics: z.array(backupTopicSchema),
  kanjis: z.array(backupKanjiSchema),
  compounds: z.array(backupCompoundSchema),
  quizSets: z.array(backupQuizSetSchema),
  // Nhóm 4: 2 bảng lõi hợp nhất
  srsProgress: z.array(backupSrsProgressSchema),
  mistakeBank: z.array(backupMistakeBankSchema),
})

export const parsedBackupDocumentSchema = z.discriminatedUnion("source", [
  z.object({
    source: z.literal("nihongo-v3"),
    payload: unifiedBackupV3Schema,
  }),
  z.object({
    source: z.literal("learn-kanji-v2"),
    payload: learnKanjiBackupV2Schema,
  }),
  z.object({
    source: z.literal("learn-kanji-v1"),
    payload: learnKanjiBackupV1Schema,
  }),
  z.object({
    source: z.literal("nihomemo"),
    payload: nihoMemoBackupSchema,
  }),
])

export type UnifiedBackupPayloadV3 = z.infer<typeof unifiedBackupV3Schema>
export type ParsedBackupDocument = z.infer<typeof parsedBackupDocumentSchema>
