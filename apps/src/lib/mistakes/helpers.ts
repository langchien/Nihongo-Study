import type {
  JLPTLevel,
  MistakeStatus,
  WordType,
} from "@/generated/prisma/client"
import { buildStudyQueryString } from "@/lib/study/session-params"

export type MistakeTab = "kanji" | "vocab"
export type MistakeStatusFilter = "ACTIVE" | "MASTERED" | "ALL"
export type KanjiMistakeTypeFilter = "ALL" | "KANJI" | "COMPOUND"
export type KanjiMistakeSortMode = "MOST_WRONG" | "RECENT"
export type VocabMistakeSortMode = "MOST_WRONG" | "RECENT" | "LOW_ACCURACY"
export type VocabQuickStudyMode = "flashcard" | "learn" | "write"

export interface KanjiMistakeRow {
  id: string
  itemType: "KANJI" | "COMPOUND"
  status: MistakeStatus
  kanjiId: string | null
  compoundId: string | null
  wrongCount: number
  lastWrongAtMs: number
  lastWrongAtLabel: string
  displaySurface: string
  hanViet: string
  meaningVi: string
  jlptLevel: string | null
}

export interface VocabMistakeRow {
  id: string
  cardId: string
  studySetId: string
  studySetName: string
  term: string
  reading: string
  definition: string
  jlptLevel: JLPTLevel | null
  wordType: WordType | null
  status: MistakeStatus
  wrongCount: number
  correctCount: number
  accuracy: number
  lastWrongAtMs: number
  lastWrongAtLabel: string
}

export interface MistakeStudySetOption {
  id: string
  name: string
  activeCount: number
  totalCount: number
}

export interface UnifiedMistakesPageData {
  kanjiItems: KanjiMistakeRow[]
  vocabItems: VocabMistakeRow[]
  vocabStudySets: MistakeStudySetOption[]
  counts: {
    kanjiActive: number
    kanjiMastered: number
    vocabActive: number
    vocabMastered: number
    totalActive: number
  }
}

export const JLPT_LEVEL_OPTIONS: readonly JLPTLevel[] = [
  "N5",
  "N4",
  "N3",
  "N2",
  "N1",
]

/**
 * Chuẩn hóa chuỗi tiếng Việt bỏ dấu (kể cả đ/Đ -> d) để tìm kiếm không phân biệt dấu.
 */
export function normalizeVietnameseText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
}

/**
 * Kiểm tra từ khóa có khớp bất kỳ trường nào (khớp cả ký tự tiếng Nhật lẫn tiếng Việt không dấu).
 */
export function matchesNormalizedSearch(
  fields: readonly (string | null | undefined)[],
  query: string
): boolean {
  const rawQuery = query.trim().toLowerCase()
  if (!rawQuery) return true

  const normalizedQuery = normalizeVietnameseText(query)

  for (const field of fields) {
    if (!field) continue
    if (field.toLowerCase().includes(rawQuery)) return true
    if (
      normalizedQuery.length > 0 &&
      normalizeVietnameseText(field).includes(normalizedQuery)
    ) {
      return true
    }
  }

  return false
}

/**
 * Tạo URL ôn tập nhanh Từ vựng trỏ tới `/study/session/[mode]` cho đúng tập thẻ đã chọn/lọc.
 */
export function buildVocabMistakeStudyHref(
  mode: VocabQuickStudyMode,
  targetRows: readonly VocabMistakeRow[],
  options?: {
    useAllActiveShortcut?: boolean
    scopeLabel?: string
  }
): string {
  if (targetRows.length === 0) return ""

  const allActive = targetRows.every((row) => row.status === "ACTIVE")
  const cardIds = Array.from(new Set(targetRows.map((row) => row.cardId)))

  const shouldOmitCardIds =
    Boolean(options?.useAllActiveShortcut) && allActive && cardIds.length > 80

  const scopeLabel =
    options?.scopeLabel ??
    (allActive
      ? `Lỗi sai từ vựng (${cardIds.length} thẻ)`
      : `Ôn tập lỗi sai từ vựng (${cardIds.length} thẻ)`)

  const qs = buildStudyQueryString({
    targetMode: allActive ? "mistakes" : undefined,
    cardIds: shouldOmitCardIds ? undefined : cardIds,
    shuffle: true,
    scopeLabel: scopeLabel.slice(0, 120),
  })

  return `/study/session/${mode}${qs}`
}

/**
 * Tạo URL mở trang Trắc nghiệm Kanji với danh sách mục lỗi ACTIVE đã chọn.
 */
export function buildKanjiMistakeQuizHref(
  selectedRows: readonly KanjiMistakeRow[]
): string {
  const activeIds = selectedRows
    .filter((row) => row.status === "ACTIVE")
    .map((row) => row.id)

  if (activeIds.length === 0) return "/kanji/quiz"
  return `/kanji/quiz?source=mistakes&ids=${encodeURIComponent(activeIds.join(","))}`
}
