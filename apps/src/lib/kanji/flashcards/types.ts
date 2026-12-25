import type { ActionResult } from "@/lib/action-result"
import type {
  ScopedCompoundItem,
  ScopedKanjiItem,
  ScopeFilterParams,
} from "@/lib/kanji/scope"
import type { SrsGrade, SrsReviewSnapshot, SrsState } from "@/lib/srs"

export type { SrsGrade, SrsReviewSnapshot, SrsState }

export type FlashcardItemType = "KANJI" | "COMPOUND"

export type FlashcardDeckMode = "due" | "all"

export type FlashcardItemFilter = "all" | "kanji" | "compound"

/** Snapshot nhẹ phía client để đồng bộ reducer và hiển thị hoàn tác tức thì. */
export interface FlashcardLocalSnapshot {
  itemType: FlashcardItemType
  /** kanjiId hoặc compoundId (cuid) */
  itemId: string
  previous: SrsState | null
}

export type FlashcardItem =
  | {
      key: string
      itemType: "KANJI"
      kanji: ScopedKanjiItem
      srs?: SrsState | null
    }
  | {
      key: string
      itemType: "COMPOUND"
      compound: ScopedCompoundItem
      srs?: SrsState | null
    }

export interface GradeFlashcardInput {
  itemType: FlashcardItemType
  itemId: string
  grade: SrsGrade
  timeSpentSeconds?: number
}

export type LoadFlashcardDeckResult = ActionResult<{ cards: FlashcardItem[] }>

export type GradeFlashcardResult = ActionResult<{
  state: SrsState
  snapshot: SrsReviewSnapshot
}>

export type UndoFlashcardGradeResult = ActionResult<void>

export interface GetFlashcardDeckParams {
  scope?: ScopeFilterParams
  mode: FlashcardDeckMode
  limit?: number | null
  filter?: FlashcardItemFilter
}

export interface FlashcardStats {
  dueCount: number
  newCount: number
  learnedTotal: number
  learnedKanjiCount: number
  learnedCompoundCount: number
}
