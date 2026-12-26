import { z } from "zod"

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
  "nihongo-v3" | "learn-kanji-v2" | "learn-kanji-v1" | "nihomemo"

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

export const ISO_DATE_SCHEMA = z.iso.datetime({
  offset: true,
  error: "Ngày giờ phải theo định dạng ISO-8601 hợp lệ.",
})

export const LENIENT_DATE_SCHEMA = z
  .string({ error: "Ngày giờ phải là chuỗi ký tự." })
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "Ngày giờ không hợp lệ.",
  })

export const DATE_KEY_SCHEMA = z
  .string({ error: "Ngày thống kê phải là chuỗi YYYY-MM-DD." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "Ngày thống kê phải theo định dạng YYYY-MM-DD.",
  })

export function nonEmptyString(label: string) {
  return z
    .string({ error: `${label} phải là chuỗi ký tự.` })
    .refine((value) => value.trim().length > 0, {
      message: `${label} không được để trống.`,
    })
}

export function intSchema(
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

export function finiteNumberSchema(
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

export function formatZodPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "root"
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === "number") return `${acc}[${segment}]`
    const key = String(segment)
    return acc ? `${acc}.${key}` : key
  }, "")
}
