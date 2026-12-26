import { z } from "zod"

import { MAX_LESSON_FOLDER_DEPTH } from "@/lib/kanji/lesson-folders/tree"
import { MIN_EASE } from "@/lib/srs/sm2"
import {
  ISO_DATE_SCHEMA,
  LEARN_KANJI_BACKUP_FORMAT,
  LEARN_KANJI_SCHEMA_VERSION_V1,
  LEARN_KANJI_SCHEMA_VERSION_V2,
  finiteNumberSchema,
  intSchema,
  nonEmptyString,
} from "./schema-primitives"

export const lessonFolderPathArraySchema = z
  .array(nonEmptyString("Tên thư mục bài học"), {
    error: "Đường dẫn thư mục bài học phải là mảng chuỗi.",
  })
  .min(1, { error: "Đường dẫn thư mục bài học phải có ít nhất 1 cấp." })
  .max(MAX_LESSON_FOLDER_DEPTH, {
    error: `Đường dẫn thư mục bài học tối đa ${MAX_LESSON_FOLDER_DEPTH} cấp.`,
  })

export const backupLessonFolderSchema = z.object({
  path: lessonFolderPathArraySchema,
  orderIndex: intSchema("orderIndex"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

export const backupLessonSchemaV1 = z.object({
  code: nonEmptyString("Mã bài học (code)"),
  title: nonEmptyString("Tiêu đề bài học (title)"),
  jlptLevel: z
    .string({ error: "jlptLevel phải là chuỗi hoặc null." })
    .nullable(),
  orderIndex: intSchema("orderIndex"),
  createdAt: ISO_DATE_SCHEMA,
  updatedAt: ISO_DATE_SCHEMA,
})

export const backupLessonSchemaV2 = backupLessonSchemaV1.extend({
  folderPath: lessonFolderPathArraySchema.nullable(),
})

export const backupRadicalSchema = z.object({
  symbol: nonEmptyString("Ký hiệu bộ thủ (symbol)"),
  nameVi: nonEmptyString("Tên bộ thủ (nameVi)"),
  meaningVi: nonEmptyString("Nghĩa bộ thủ (meaningVi)"),
  variantOfSymbol: z
    .string({ error: "variantOfSymbol phải là chuỗi hoặc null." })
    .nullable(),
})

export const backupTopicSchema = z.object({
  name: nonEmptyString("Tên chủ đề (name)"),
})

export const backupKanjiLessonLinkSchema = z.object({
  lessonCode: nonEmptyString("Mã bài học (lessonCode)"),
  orderIndex: intSchema("orderIndex"),
})

export const backupKanjiRadicalLinkSchema = z.object({
  radicalSymbol: nonEmptyString("Ký hiệu bộ thủ (radicalSymbol)"),
  isPrimary: z.boolean({ error: "isPrimary phải là boolean (true/false)." }),
})

export const backupKanjiSchema = z.object({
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

export const backupCompoundKanjiLinkSchema = z.object({
  kanjiCharacter: nonEmptyString("Chữ Hán (kanjiCharacter)"),
  position: intSchema("position", { min: 0 }),
})

export const backupCompoundSchema = z.object({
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

export const backupQuizOptionSchema = z.object({
  label: nonEmptyString("Nội dung phương án (label)"),
  isCorrect: z.boolean({ error: "isCorrect phải là boolean (true/false)." }),
  rationale: z.string({ error: "rationale phải là chuỗi ký tự." }),
})

export const backupQuizQuestionSchema = z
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

export const backupQuizSetSchema = z.object({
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

export function validateKanjiItemReference(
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

export type LearnKanjiBackupV1 = z.infer<typeof learnKanjiBackupV1Schema>
export type LearnKanjiBackupV2 = z.infer<typeof learnKanjiBackupV2Schema>
export type BackupLessonFolder = z.infer<typeof backupLessonFolderSchema>
