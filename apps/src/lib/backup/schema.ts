import { z } from "zod"

import {
  learnKanjiBackupV1Schema,
  learnKanjiBackupV2Schema,
  type BackupLessonFolder,
  type LearnKanjiBackupV1,
  type LearnKanjiBackupV2,
} from "./schema-kanji"
import {
  nihoMemoBackupSchema,
  type NihoMemoBackupPayload,
} from "./schema-nihomemo"
import {
  BACKUP_SOURCE_LABELS,
  LEARN_KANJI_BACKUP_FORMAT,
  LEARN_KANJI_SCHEMA_VERSION_V1,
  LEARN_KANJI_SCHEMA_VERSION_V2,
  MAX_BACKUP_BYTES,
  NIHOMEMO_BACKUP_APP,
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  formatZodPath,
  type BackupRestoreMode,
  type BackupSource,
  type BackupSummary,
  type BackupValidationIssue,
} from "./schema-primitives"
import {
  parsedBackupDocumentSchema,
  unifiedBackupV3Schema,
  type ParsedBackupDocument,
  type UnifiedBackupPayloadV3,
} from "./schema-v3"

export {
  BACKUP_SOURCE_LABELS,
  LEARN_KANJI_BACKUP_FORMAT,
  LEARN_KANJI_SCHEMA_VERSION_V1,
  LEARN_KANJI_SCHEMA_VERSION_V2,
  MAX_BACKUP_BYTES,
  NIHOMEMO_BACKUP_APP,
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  formatZodPath,
  learnKanjiBackupV1Schema,
  learnKanjiBackupV2Schema,
  nihoMemoBackupSchema,
  parsedBackupDocumentSchema,
  unifiedBackupV3Schema,
  type BackupLessonFolder,
  type BackupRestoreMode,
  type BackupSource,
  type BackupSummary,
  type BackupValidationIssue,
  type LearnKanjiBackupV1,
  type LearnKanjiBackupV2,
  type NihoMemoBackupPayload,
  type ParsedBackupDocument,
  type UnifiedBackupPayloadV3,
}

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
