"use server"

import {
  actionFailure,
  actionSuccess,
  zodFailure,
} from "@/lib/action-result"
import { getFlashcardDeck } from "@/lib/kanji/flashcards/queries"
import type {
  FlashcardDeckMode,
  FlashcardItemFilter,
  GradeFlashcardInput,
  GradeFlashcardResult,
  LoadFlashcardDeckResult,
  SrsReviewSnapshot,
  UndoFlashcardGradeResult,
} from "@/lib/kanji/flashcards/types"
import {
  gradeKanjiFlashcardSchema,
  loadDeckSchema,
} from "@/lib/kanji/schemas"
import type { ScopeFilterParams } from "@/lib/kanji/scope"
import { revalidateAfterSrsMutation } from "@/lib/revalidate"
import { recordSrsReview, undoSrsReview } from "@/lib/srs/service"
import { SrsReviewSnapshotSchema } from "@/schemas/srs"

export type { LoadFlashcardDeckResult }

/**
 * Server action cho màn cấu hình /kanji/flashcards: lấy bộ thẻ theo phạm vi, chế độ và loại thẻ.
 */
export async function loadFlashcardDeck(input: {
  scope: ScopeFilterParams
  mode: FlashcardDeckMode
  limit?: number | null
  filter?: FlashcardItemFilter
}): Promise<LoadFlashcardDeckResult> {
  const parsed = loadDeckSchema.safeParse({
    ...input,
    limit:
      typeof input?.limit === "number"
        ? Math.floor(input.limit)
        : input?.limit,
  })
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const cards = await getFlashcardDeck({
      scope: parsed.data.scope,
      mode: parsed.data.mode,
      limit: parsed.data.limit ?? undefined,
      filter: parsed.data.filter ?? "all",
    })
    return actionSuccess({ cards })
  } catch (error) {
    console.error("loadFlashcardDeck failed", error)
    return actionFailure("Không tải được bộ thẻ. Vui lòng thử lại.")
  }
}

/**
 * Chấm điểm thẻ Flashcard Kanji/Từ ghép qua service SRS hợp nhất (4 bảng nguyên tử).
 */
export async function gradeFlashcard(
  rawInput: GradeFlashcardInput
): Promise<GradeFlashcardResult> {
  const parsed = gradeKanjiFlashcardSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const { itemType, itemId, grade, timeSpentSeconds } = parsed.data

  try {
    const { state, snapshot } = await recordSrsReview({
      itemType,
      itemId,
      grade,
      timeSpentSeconds,
    })
    revalidateAfterSrsMutation({
      itemType,
      recordedMistake: grade === "AGAIN",
    })
    return actionSuccess({ state, snapshot })
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return actionFailure("Không tìm thấy thẻ cần chấm.")
    }
    console.error("gradeFlashcard failed", error)
    return actionFailure("Không thể lưu kết quả chấm thẻ. Vui lòng thử lại.")
  }
}

/**
 * Hoàn tác nguyên tử lần chấm SRS vừa rồi bằng snapshot đầy đủ từ server.
 */
export async function undoFlashcardGrade(
  rawSnapshot: SrsReviewSnapshot
): Promise<UndoFlashcardGradeResult> {
  const parsed = SrsReviewSnapshotSchema.safeParse(rawSnapshot)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    await undoSrsReview(parsed.data)
    revalidateAfterSrsMutation({
      itemType: parsed.data.itemType,
      recordedMistake: parsed.data.recordedMistake,
      studySetId: parsed.data.studySetId,
    })
    return actionSuccess(undefined)
  } catch (error) {
    console.error("undoFlashcardGrade failed", error)
    return actionFailure(
      "Không thể hoàn tác lần chấm vừa rồi. Vui lòng thử lại."
    )
  }
}
