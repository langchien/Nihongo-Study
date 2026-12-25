"use server"

import {
  actionFailure,
  actionSuccess,
  zodFailure,
  type ActionResult,
} from "@/lib/action-result"
import { prisma } from "@/lib/prisma"
import { revalidateAfterSrsMutation } from "@/lib/revalidate"
import {
  recordSrsReview,
  undoSrsReview,
  type RecordSrsReviewInput,
  type SrsReviewSnapshot,
  type SrsState,
} from "@/lib/srs"
import {
  RecordSrsReviewSchema,
  SrsReviewSnapshotSchema,
} from "@/schemas/srs"

export type RecordSrsReviewActionResult = ActionResult<{
  state: SrsState
  snapshot: SrsReviewSnapshot
}>

/**
 * Server Action: Chấm điểm SRS thống nhất cho CARD, KANJI và COMPOUND.
 * Cập nhật nguyên tử 4 bảng: SrsProgress, MistakeBank (khi AGAIN), DailyStats và AppSettings (Streak).
 */
export async function recordSrsReviewAction(
  rawInput: RecordSrsReviewInput
): Promise<RecordSrsReviewActionResult> {
  const parsed = RecordSrsReviewSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const { state, snapshot, studySetId } = await recordSrsReview(
      parsed.data,
      prisma,
      new Date()
    )

    revalidateAfterSrsMutation({
      itemType: parsed.data.itemType,
      recordedMistake: parsed.data.grade === "AGAIN",
      studySetId,
    })

    return actionSuccess({ state, snapshot })
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return actionFailure("Không tìm thấy mục học tập cần chấm điểm.")
    }
    console.error("[srs] Lỗi recordSrsReviewAction:", error)
    return actionFailure(
      "Không thể lưu kết quả chấm điểm SRS. Vui lòng thử lại."
    )
  }
}

/**
 * Server Action: Hoàn tác 1 lượt chấm điểm SRS và khôi phục chính xác cả 4 bảng.
 */
export async function undoSrsReviewAction(
  rawSnapshot: SrsReviewSnapshot
): Promise<ActionResult<void>> {
  const parsed = SrsReviewSnapshotSchema.safeParse(rawSnapshot)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    await undoSrsReview(parsed.data, prisma)

    revalidateAfterSrsMutation({
      itemType: parsed.data.itemType,
      recordedMistake: parsed.data.recordedMistake,
      studySetId: parsed.data.studySetId,
    })

    return actionSuccess(undefined)
  } catch (error) {
    console.error("[srs] Lỗi undoSrsReviewAction:", error)
    return actionFailure(
      "Không thể hoàn tác lần chấm điểm vừa rồi. Vui lòng thử lại."
    )
  }
}
