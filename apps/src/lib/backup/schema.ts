import { z } from "zod"

import { MAX_LESSON_FOLDER_DEPTH } from "@/lib/kanji/lesson-folders/tree"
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
import {
  CARD_STATUSES,
  JLPT_LEVELS,
  STUDY_MODES,
  WORD_TYPES,
} from "@/types"

export const UNIFIED_BACKUP_FORMAT = "nihongo-unified-backup" as const
export const UNIFIED_BACKUP_SCHEMA_VERSION = 3 as const
export const LEARN_KANJI_BACKUP_FORMAT = "learn-kanji-backup" as const
export const LEARN_KANJI_SCHEMA_VERSION_V1 = 1 as const
export const LEARN_KANJI_SCHEMA_VERSION_V2 = 2 as const
export const NIHOMEMO_BACKUP_APP = "NihoMemo" as const

/** Giới hạn dung lượng file sao lưu tối đa: 50 MB */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024

export type BackupRestoreMode = "replace" | "merge"

export type BackupSource =
  | "nihongo-v3"
  | "learn-kanji-v2"
  | "learn-kanji-v1"
  | "nihomemo"

export const BACKUP_SOURCE_LABELS: Record<BackupSource, string> = {
  "nihongo-v3": "Nihongo Study v3 (Hợp nhất)",
  "learn-kanji-v2": "Learn-Kanji v2",
  "learn-kanji-v1": "Learn-Kanji v1",
  nihomemo: "NihoMemo (Từ vựng)",
}

export interface BackupSummary {
  // Hệ thống dùng chung (3 bảng)
  hasSettings: boolean
  dailyStats: number
  studySessions: number
  // Từ vựng / Ngữ pháp (5 bảng)
  folders: number
  studySets: number
  cards: number
  tags: number
  // Kanji Hán Việt (12 bảng)
  lessonFolders: number
  lessons: number
  radicals: number
  topics: number
  kanjis: number
  learnedKanjis: number
  compounds: number
  quizSets: number
  quizQuestions: number
  // Hợp nhất SRS & Lỗi sai (2 bảng)
  srsProgress: number
  srsVocab: number
  srsKanji: number
  mistakeBank: number
  mistakeVocab: number
  mistakeKanji: number
}

export interface BackupValidationIssue {
  path: string
  message: string
}

const ISO_DATE_SCHEMA = z.iso.datetime({
  offset: true,
  error: "Ngày giờ phải theo định dạng ISO-8601 hợp lệ.",
})

const LENIENT_DATE_SCHEMA = z
  .string({ error: "Ngày giờ phải là chuỗi ký tự." })
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Ngày giờ không hợp lệ.",
  })

const DATE_KEY_SCHEMA = z
  .string({ error: "Ngày thống kê phải là chuỗi YYYY-MM-DD." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "Ngày thống kê phải theo định dạng YYYY-MM-DD.",
  })

function nonEmptyString(label: string) {
  return z
    .string({ error: `${label} phải là chuỗi ký tự.` })
    .refine((value) => value.trim().length > 0, {
      message: `${label} không được để trống.`,
    })
}

function intSchema(
  label: string,
  options?: { min?: number; max?: number }
) {
  let base = z
    .number({ error: `${label} phải là số nguyên.` })
    .int({ error: `${label} phải là số nguyên.` })
  if (options?.min !== undefined) {
    base = base.min(options.min, {
      error: `${label} phải lớn hơn hoặc bằng ${options.min}.`,
    })
  }
  if (options?.max !== undefined) {
    base = base.max(options.max, {
      error: `${label} phải nhỏ hơn hoặc bằng ${options.max}.`,
    })
  }
  return base
}

function finiteNumberSchema(
  label: string,
  options?: { min?: number; max?: number }
) {
  let base = z
    .number({ error: `${label} phải là số thực hữu hạn.` })
    .finite({ error: `${label} phải là số thực hữu hạn.` })
  if (options?.min !== undefined) {
    base = base.min(options.min, {
      error: `${label} phải lớn hơn hoặc bằng ${options.min}.`,
    })
  }
  if (options?.max !== undefined) {
    base = base.max(options.max, {
      error: `${label} phải nhỏ hơn hoặc bằng ${options.max}.`,
    })
  }
  return base
}

// ========================================================
// SCHEMAS PHÂN HỆ KANJI (dùng chung cho v1, v2 và v3)
// ========================================================

const lessonFolderPathArraySchema = z
  .array(nonEmptyString("Tên thư mục bài học"), {
    error: "Đường dẫn thư mục bài học phải là mảng chuỗi.",
  })
  .min(1, { error: "Đường dẫn thư mục bài học phải có ít nhất 1 cấp." })
  .max(MAX_LESSON_FOLDER_DEPTH, {
    error: `Đường dẫn thư mục bài học tối đa ${MAX_LESSON_FOLDER_DEPTH} cấp.`,
  })

const backupLessonFolderSchema = z.object({
  path: lessonFolderPathArraySchema,
  orderIndex: intSchema("orderIndex"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupLessonSchemaV1 = z.object({
  code: nonEmptyString("Mã bài học (code)"),
  title: nonEmptyString("Tiêu đề bài học (title)"),
  jlptLevel: z
    .string({ error: "jlptLevel phải là chuỗi hoặc null." })
    .nullable(),
  orderIndex: intSchema("orderIndex"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

const backupLessonSchemaV2 = backupLessonSchemaV1.extend({
  folderPath: lessonFolderPathArraySchema.nullable(),
})

const backupRadicalSchema = z.object({
  symbol: nonEmptyString("Ký hiệu bộ thủ (symbol)"),
  nameVi: nonEmptyString("Tên bộ thủ (nameVi)"),
  meaningVi: nonEmptyString("Nghĩa bộ thủ (meaningVi)"),
  variantOfSymbol: z
    .string({ error: "variantOfSymbol phải là chuỗi hoặc null." })
    .nullable(),
})

const backupTopicSchema = z.object({
  name: nonEmptyString("Tên chủ đề (name)"),
})

const backupKanjiLessonLinkSchema = z.object({
  lessonCode: nonEmptyString("Mã bài học (lessonCode)"),
  orderIndex: intSchema("orderIndex"),
})

const backupKanjiRadicalLinkSchema = z.object({
  radicalSymbol: nonEmptyString("Ký hiệu bộ thủ (radicalSymbol)"),
  isPrimary: z.boolean({ error: "isPrimary phải là boolean (true/false)." }),
})

const backupKanjiSchema = z.object({
  character: nonEmptyString("Chữ Hán (character)"),
  hanViet: nonEmptyString("Âm Hán Việt (hanViet)"),
  meaningVi: nonEmptyString("Nghĩa tiếng Việt (meaningVi)"),
  mnemonic: z.string({ error: "mnemonic phải là chuỗi ký tự." }),
  jlptLevel: z
    .string({ error: "jlptLevel phải là chuỗi hoặc null." })
    .nullable(),
  similarKanjis: z.array(
    z.string({ error: "Phần tử trong similarKanjis phải là chuỗi." }),
    { error: "similarKanjis phải là mảng chuỗi." }
  ),
  isLearned: z.boolean({ error: "isLearned phải là boolean (true/false)." }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  lessonLinks: z.array(backupKanjiLessonLinkSchema, {
    error: "lessonLinks phải là mảng liên kết bài học.",
  }),
  radicalLinks: z.array(backupKanjiRadicalLinkSchema, {
    error: "radicalLinks phải là mảng liên kết bộ thủ.",
  }),
  topicNames: z.array(nonEmptyString("Tên chủ đề (topicNames)"), {
    error: "topicNames phải là mảng tên chủ đề.",
  }),
})

const backupCompoundKanjiLinkSchema = z.object({
  kanjiCharacter: nonEmptyString("Chữ Hán (kanjiCharacter)"),
  position: intSchema("position", { min: 0 }),
})

const backupCompoundSchema = z.object({
  word: nonEmptyString("Từ ghép (word)"),
  hanViet: nonEmptyString("Âm Hán Việt (hanViet)"),
  meaningVi: nonEmptyString("Nghĩa tiếng Việt (meaningVi)"),
  note: z.string({ error: "note phải là chuỗi hoặc null." }).nullable(),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  kanjiLinks: z.array(backupCompoundKanjiLinkSchema, {
    error: "kanjiLinks phải là mảng liên kết chữ Hán.",
  }),
})

const backupQuizOptionSchema = z.object({
  label: nonEmptyString("Nội dung phương án (label)"),
  isCorrect: z.boolean({ error: "isCorrect phải là boolean (true/false)." }),
  rationale: z.string({ error: "rationale phải là chuỗi ký tự." }),
})

const backupQuizQuestionSchema = z
  .object({
    orderIndex: intSchema("orderIndex", { min: 0 }),
    prompt: nonEmptyString("Nội dung câu hỏi (prompt)"),
    hint: z.string({ error: "hint phải là chuỗi hoặc null." }).nullable(),
    options: z
      .array(backupQuizOptionSchema, {
        error: "options phải là mảng 4 phương án.",
      })
      .length(4, {
        error: "Mỗi câu hỏi phải có đúng 4 phương án lựa chọn.",
      }),
    targetKanjiChar: z
      .string({ error: "targetKanjiChar phải là chuỗi hoặc null." })
      .nullable(),
    targetCompoundWord: z
      .string({ error: "targetCompoundWord phải là chuỗi hoặc null." })
      .nullable(),
    createdAt: ISO_DATE_SCHEMA,
  })
  .superRefine((question, ctx) => {
    if (question.options.length !== 4) return
    const correctCount = question.options.reduce(
      (sum, opt) => sum + (opt.isCorrect ? 1 : 0),
      0
    )
    if (correctCount !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message:
          correctCount === 0
            ? "Câu hỏi phải có đúng 1 phương án đúng (hiện đang có 0)."
            : `Câu hỏi chỉ được có đúng 1 phương án đúng (hiện đang có ${correctCount}).`,
      })
    }
  })

const backupQuizSetSchema = z.object({
  key: z.string().optional().nullable(),
  title: nonEmptyString("Tiêu đề bộ đề (title)"),
  description: z
    .string({ error: "description phải là chuỗi hoặc null." })
    .nullable(),
  lessonCode: z
    .string({ error: "lessonCode phải là chuỗi hoặc null." })
    .nullable(),
  tags: z.array(z.string({ error: "Phần tử trong tags phải là chuỗi." }), {
    error: "tags phải là mảng chuỗi.",
  }),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
  questions: z.array(backupQuizQuestionSchema, {
    error: "questions phải là mảng câu hỏi.",
  }),
})

function validateKanjiItemReference(
  item: {
    itemType: "KANJI" | "COMPOUND"
    kanjiCharacter: string | null
    compoundWord: string | null
  },
  ctx: z.RefinementCtx,
  label: string
) {
  if (item.itemType === "KANJI") {
    if (!item.kanjiCharacter || item.kanjiCharacter.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["kanjiCharacter"],
        message: `${label} loại KANJI phải có kanjiCharacter không rỗng.`,
      })
    }
    if (item.compoundWord !== null) {
      ctx.addIssue({
        code: "custom",
        path: ["compoundWord"],
        message: `${label} loại KANJI phải có compoundWord là null.`,
      })
    }
    return
  }

  if (!item.compoundWord || item.compoundWord.trim().length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["compoundWord"],
      message: `${label} loại COMPOUND phải có compoundWord không rỗng.`,
    })
  }
  if (item.kanjiCharacter !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["kanjiCharacter"],
      message: `${label} loại COMPOUND phải có kanjiCharacter là null.`,
    })
  }
}

const legacyMistakeBankItemSchema = z
  .object({
    itemType: z.enum(["KANJI", "COMPOUND"], {
      error: 'itemType phải là "KANJI" hoặc "COMPOUND".',
    }),
    kanjiCharacter: z
      .string({ error: "kanjiCharacter phải là chuỗi hoặc null." })
      .nullable(),
    compoundWord: z
      .string({ error: "compoundWord phải là chuỗi hoặc null." })
      .nullable(),
    wrongCount: intSchema("wrongCount", { min: 1 }),
    lastWrongAt: ISO_DATE_SCHEMA,
    status: z.enum(["ACTIVE", "MASTERED"], {
      error: 'status phải là "ACTIVE" hoặc "MASTERED".',
    }),
  })
  .superRefine((item, ctx) =>
    validateKanjiItemReference(item, ctx, "Mục mistakeBank")
  )

const legacyFlashcardSrsItemSchema = z
  .object({
    itemType: z.enum(["KANJI", "COMPOUND"], {
      error: 'itemType phải là "KANJI" hoặc "COMPOUND".',
    }),
    kanjiCharacter: z
      .string({ error: "kanjiCharacter phải là chuỗi hoặc null." })
      .nullable(),
    compoundWord: z
      .string({ error: "compoundWord phải là chuỗi hoặc null." })
      .nullable(),
    ease: finiteNumberSchema("ease", { min: MIN_EASE }),
    intervalDays: finiteNumberSchema("intervalDays", { min: 0 }),
    repetitions: intSchema("repetitions", { min: 0 }),
    lapses: intSchema("lapses", { min: 0 }),
    dueAt: ISO_DATE_SCHEMA,
    lastReviewedAt: ISO_DATE_SCHEMA.nullable(),
    createdAt: ISO_DATE_SCHEMA,
    updatedAt: ISO_DATE_SCHEMA,
  })
  .superRefine((item, ctx) =>
    validateKanjiItemReference(item, ctx, "Mục flashcardSrs")
  )

const learnKanjiBaseShape = {
  format: z.literal(LEARN_KANJI_BACKUP_FORMAT, {
    error: `Định dạng file không hợp lệ (format phải là "${LEARN_KANJI_BACKUP_FORMAT}").`,
  }),
  exportedAt: ISO_DATE_SCHEMA,
  radicals: z.array(backupRadicalSchema, {
    error: "radicals phải là mảng bộ thủ.",
  }),
  topics: z.array(backupTopicSchema, { error: "topics phải là mảng chủ đề." }),
  kanjis: z.array(backupKanjiSchema, { error: "kanjis phải là mảng chữ Hán." }),
  compounds: z.array(backupCompoundSchema, {
    error: "compounds phải là mảng từ ghép.",
  }),
  quizSets: z.array(backupQuizSetSchema, {
    error: "quizSets phải là mảng bộ đề.",
  }),
  mistakeBank: z.array(legacyMistakeBankItemSchema, {
    error: "mistakeBank phải là mảng sổ từ sai.",
  }),
  flashcardSrs: z.array(legacyFlashcardSrsItemSchema, {
    error: "flashcardSrs phải là mảng trạng thái SRS.",
  }),
}

export const learnKanjiBackupV1Schema = z.object({
  ...learnKanjiBaseShape,
  schemaVersion: z.literal(LEARN_KANJI_SCHEMA_VERSION_V1),
  lessons: z.array(backupLessonSchemaV1, {
    error: "lessons phải là mảng bài học.",
  }),
})

export const learnKanjiBackupV2Schema = z.object({
  ...learnKanjiBaseShape,
  schemaVersion: z.literal(LEARN_KANJI_SCHEMA_VERSION_V2),
  lessonFolders: z.array(backupLessonFolderSchema, {
    error: "lessonFolders phải là mảng thư mục bài học.",
  }),
  lessons: z.array(backupLessonSchemaV2, {
    error: "lessons phải là mảng bài học.",
  }),
})

// ========================================================
// SCHEMA TƯƠNG THÍCH NGƯỢC NIHOMEMO BACKUP JSON
// ========================================================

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
  definition: z.string({ error: "definition phải là chuỗi ký tự." }).default(""),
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

// ========================================================
// SCHEMA HỢP NHẤT NIHONGO STUDY V3 (ĐỦ 22 BẢNG, NATURAL KEYS)
// ========================================================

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
export type LearnKanjiBackupV1 = z.infer<typeof learnKanjiBackupV1Schema>
export type LearnKanjiBackupV2 = z.infer<typeof learnKanjiBackupV2Schema>
export type NihoMemoBackupPayload = z.infer<typeof nihoMemoBackupSchema>
export type ParsedBackupDocument = z.infer<typeof parsedBackupDocumentSchema>
export type BackupLessonFolder = z.infer<typeof backupLessonFolderSchema>

export type ParseBackupResult =
  | {
      ok: true
      document: ParsedBackupDocument
      source: BackupSource
      formatLabel: string
      exportedAt: string
      summary: BackupSummary
    }
  | { ok: false; errors: BackupValidationIssue[] }

export function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "root"
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === "number") return `${acc}[${segment}]`
    const key = String(segment)
    return acc ? `${acc}.${key}` : key
  }, "")
}

export function summarizeBackupDocument(
  document: ParsedBackupDocument
): BackupSummary {
  if (document.source === "nihongo-v3") {
    const p = document.payload
    const cards = p.studySets.reduce((sum, s) => sum + s.cards.length, 0)
    const learnedKanjis = p.kanjis.reduce(
      (sum, k) => sum + (k.isLearned ? 1 : 0),
      0
    )
    const quizQuestions = p.quizSets.reduce(
      (sum, q) => sum + q.questions.length,
      0
    )
    let srsVocab = 0
    let srsKanji = 0
    for (const s of p.srsProgress) {
      if (s.itemType === "CARD") srsVocab += 1
      else srsKanji += 1
    }
    let mistakeVocab = 0
    let mistakeKanji = 0
    for (const m of p.mistakeBank) {
      if (m.itemType === "CARD") mistakeVocab += 1
      else mistakeKanji += 1
    }

    return {
      hasSettings: p.settings !== null,
      dailyStats: p.dailyStats.length,
      studySessions: p.studySessions.length,
      folders: p.folders.length,
      studySets: p.studySets.length,
      cards,
      tags: p.tags.length,
      lessonFolders: p.lessonFolders.length,
      lessons: p.lessons.length,
      radicals: p.radicals.length,
      topics: p.topics.length,
      kanjis: p.kanjis.length,
      learnedKanjis,
      compounds: p.compounds.length,
      quizSets: p.quizSets.length,
      quizQuestions,
      srsProgress: p.srsProgress.length,
      srsVocab,
      srsKanji,
      mistakeBank: p.mistakeBank.length,
      mistakeVocab,
      mistakeKanji,
    }
  }

  if (
    document.source === "learn-kanji-v2" ||
    document.source === "learn-kanji-v1"
  ) {
    const p = document.payload
    const learnedKanjis = p.kanjis.reduce(
      (sum, k) => sum + (k.isLearned ? 1 : 0),
      0
    )
    const quizQuestions = p.quizSets.reduce(
      (sum, q) => sum + q.questions.length,
      0
    )
    return {
      hasSettings: false,
      dailyStats: 0,
      studySessions: 0,
      folders: 0,
      studySets: 0,
      cards: 0,
      tags: 0,
      lessonFolders:
        document.source === "learn-kanji-v2"
          ? document.payload.lessonFolders.length
          : 0,
      lessons: p.lessons.length,
      radicals: p.radicals.length,
      topics: p.topics.length,
      kanjis: p.kanjis.length,
      learnedKanjis,
      compounds: p.compounds.length,
      quizSets: p.quizSets.length,
      quizQuestions,
      srsProgress: p.flashcardSrs.length,
      srsVocab: 0,
      srsKanji: p.flashcardSrs.length,
      mistakeBank: p.mistakeBank.length,
      mistakeVocab: 0,
      mistakeKanji: p.mistakeBank.length,
    }
  }

  // nihomemo
  const p = document.payload
  let cards = 0
  let srsVocab = 0
  for (const s of p.studySets) {
    cards += s.cards.length
    for (const c of s.cards) {
      if (c.srsData) srsVocab += 1
    }
  }

  return {
    hasSettings: Boolean(p.user?.settings || p.userGoal),
    dailyStats: p.dailyStats.length,
    studySessions: p.studySessions.length,
    folders: p.folders.length,
    studySets: p.studySets.length,
    cards,
    tags: p.tags.length,
    lessonFolders: 0,
    lessons: 0,
    radicals: 0,
    topics: 0,
    kanjis: 0,
    learnedKanjis: 0,
    compounds: 0,
    quizSets: 0,
    quizQuestions: 0,
    srsProgress: srsVocab,
    srsVocab,
    srsKanji: 0,
    mistakeBank: 0,
    mistakeVocab: 0,
    mistakeKanji: 0,
  }
}

/**
 * Nhận diện đúng định dạng bản sao lưu (`nihongo-v3`, `learn-kanji-v2`, `learn-kanji-v1`, `nihomemo`)
 * và validate bằng schema Zod tương ứng để trả thông báo lỗi tiếng Việt rõ từng trường.
 */
export function detectAndParseBackup(raw: unknown): ParseBackupResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      errors: [
        {
          path: "root",
          message:
            "Nội dung file sao lưu phải là đối tượng JSON hợp lệ (hỗ trợ Nihongo Study v3, Learn-Kanji v1/v2 hoặc NihoMemo).",
        },
      ],
    }
  }

  const record = raw as Record<string, unknown>

  if (record.format === UNIFIED_BACKUP_FORMAT) {
    if (record.schemaVersion !== UNIFIED_BACKUP_SCHEMA_VERSION) {
      return {
        ok: false,
        errors: [
          {
            path: "schemaVersion",
            message: `Phiên bản schema không được hỗ trợ cho "${UNIFIED_BACKUP_FORMAT}" (yêu cầu schemaVersion = ${UNIFIED_BACKUP_SCHEMA_VERSION}).`,
          },
        ],
      }
    }
    const parsed = unifiedBackupV3Schema.safeParse(raw)
    if (!parsed.success) {
      return {
        ok: false,
        errors: parsed.error.issues.map((issue) => ({
          path: formatZodPath(issue.path),
          message: issue.message,
        })),
      }
    }
    const document: ParsedBackupDocument = {
      source: "nihongo-v3",
      payload: parsed.data,
    }
    return {
      ok: true,
      document,
      source: document.source,
      formatLabel: BACKUP_SOURCE_LABELS[document.source],
      exportedAt: parsed.data.exportedAt,
      summary: summarizeBackupDocument(document),
    }
  }

  if (record.format === LEARN_KANJI_BACKUP_FORMAT) {
    if (record.schemaVersion === LEARN_KANJI_SCHEMA_VERSION_V2) {
      const parsed = learnKanjiBackupV2Schema.safeParse(raw)
      if (!parsed.success) {
        return {
          ok: false,
          errors: parsed.error.issues.map((issue) => ({
            path: formatZodPath(issue.path),
            message: issue.message,
          })),
        }
      }
      const document: ParsedBackupDocument = {
        source: "learn-kanji-v2",
        payload: parsed.data,
      }
      return {
        ok: true,
        document,
        source: document.source,
        formatLabel: BACKUP_SOURCE_LABELS[document.source],
        exportedAt: parsed.data.exportedAt,
        summary: summarizeBackupDocument(document),
      }
    }

    if (record.schemaVersion === LEARN_KANJI_SCHEMA_VERSION_V1) {
      const parsed = learnKanjiBackupV1Schema.safeParse(raw)
      if (!parsed.success) {
        return {
          ok: false,
          errors: parsed.error.issues.map((issue) => ({
            path: formatZodPath(issue.path),
            message: issue.message,
          })),
        }
      }
      const document: ParsedBackupDocument = {
        source: "learn-kanji-v1",
        payload: parsed.data,
      }
      return {
        ok: true,
        document,
        source: document.source,
        formatLabel: BACKUP_SOURCE_LABELS[document.source],
        exportedAt: parsed.data.exportedAt,
        summary: summarizeBackupDocument(document),
      }
    }

    return {
      ok: false,
      errors: [
        {
          path: "schemaVersion",
          message: `Phiên bản schema không được hỗ trợ cho "${LEARN_KANJI_BACKUP_FORMAT}" (chỉ hỗ trợ v1 hoặc v2).`,
        },
      ],
    }
  }

  if (record.app === NIHOMEMO_BACKUP_APP) {
    const parsed = nihoMemoBackupSchema.safeParse(raw)
    if (!parsed.success) {
      return {
        ok: false,
        errors: parsed.error.issues.map((issue) => ({
          path: formatZodPath(issue.path),
          message: issue.message,
        })),
      }
    }
    const document: ParsedBackupDocument = {
      source: "nihomemo",
      payload: parsed.data,
    }
    return {
      ok: true,
      document,
      source: document.source,
      formatLabel: BACKUP_SOURCE_LABELS[document.source],
      exportedAt: parsed.data.exportedAt,
      summary: summarizeBackupDocument(document),
    }
  }

  return {
    ok: false,
    errors: [
      {
        path: "format",
        message:
          'Không nhận diện được định dạng sao lưu. Hỗ trợ: "nihongo-unified-backup" (v3), "learn-kanji-backup" (v1/v2) hoặc NihoMemo ("app": "NihoMemo").',
      },
    ],
  }
}

export function parseBackupJson(rawText: string): ParseBackupResult {
  if (rawText.trim().length === 0) {
    return {
      ok: false,
      errors: [
        {
          path: "json",
          message: "File sao lưu đang rỗng. Vui lòng chọn file JSON hợp lệ.",
        },
      ],
    }
  }

  let raw: unknown
  try {
    raw = JSON.parse(rawText)
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Cú pháp JSON không hợp lệ."
    return {
      ok: false,
      errors: [
        {
          path: "json",
          message: `Không thể phân tích cú pháp JSON: ${detail}`,
        },
      ],
    }
  }

  return detectAndParseBackup(raw)
}

export const restoreModeSchema = z.enum(["replace", "merge"], {
  error: 'Chế độ khôi phục (mode) phải là "replace" hoặc "merge".',
})

export function parseRestoreRequest(raw: unknown):
  | {
      ok: true
      mode: BackupRestoreMode
      document: ParsedBackupDocument
      summary: BackupSummary
    }
  | { ok: false; errors: BackupValidationIssue[] } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      ok: false,
      errors: [{ path: "body", message: "Yêu cầu khôi phục không hợp lệ." }],
    }
  }
  const obj = raw as Record<string, unknown>
  const parsedMode = restoreModeSchema.safeParse(obj.mode ?? "merge")
  if (!parsedMode.success) {
    return {
      ok: false,
      errors: parsedMode.error.issues.map((issue) => ({
        path: "mode",
        message: issue.message,
      })),
    }
  }

  const parsedBackup = detectAndParseBackup(obj.backup)
  if (!parsedBackup.ok) {
    return parsedBackup
  }

  return {
    ok: true,
    mode: parsedMode.data,
    document: parsedBackup.document,
    summary: parsedBackup.summary,
  }
}
