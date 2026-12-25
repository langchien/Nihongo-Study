"use server"

import { z } from "zod"
import {
  actionFailure,
  actionSuccess,
  type ActionResult,
  zodFailure,
} from "@/lib/action-result"
import { prisma } from "@/lib/prisma"
import { revalidateAfterMistakeMutation } from "@/lib/revalidate"

const mistakeIdListSchema = z
  .array(z.string().trim().min(1, "Mã mục lỗi sai không hợp lệ."))
  .min(1, "Cần chọn ít nhất một mục lỗi sai.")
  .max(500, "Tối đa 500 mục trong một lần thao tác.")

const updateMistakesStatusSchema = z.object({
  ids: mistakeIdListSchema,
  status: z.enum(["ACTIVE", "MASTERED"]),
})

export type UpdateMistakesStatusInput = z.infer<
  typeof updateMistakesStatusSchema
>

/**
 * Cập nhật trạng thái (ACTIVE <-> MASTERED) đơn lẻ hoặc hàng loạt cho cả KANJI, COMPOUND và CARD.
 */
export async function updateMistakesStatusAction(
  rawInput: UpdateMistakesStatusInput
): Promise<ActionResult<{ count: number; status: "ACTIVE" | "MASTERED" }>> {
  const parsed = updateMistakesStatusSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const uniqueIds = Array.from(new Set(parsed.data.ids))

  try {
    const result = await prisma.mistakeBank.updateMany({
      where: {
        id: { in: uniqueIds },
      },
      data: {
        status: parsed.data.status,
      },
    })

    revalidateAfterMistakeMutation()
    return actionSuccess({
      count: result.count,
      status: parsed.data.status,
    })
  } catch (error) {
    console.error("updateMistakesStatusAction failed:", error)
    return actionFailure(
      "Không thể cập nhật trạng thái Sổ tay lỗi sai. Vui lòng thử lại."
    )
  }
}

/**
 * Đánh dấu nắm chắc (MASTERED) cho danh sách mục lỗi sai.
 */
export async function markMistakesMasteredAction(
  ids: string[]
): Promise<ActionResult<{ count: number; status: "ACTIVE" | "MASTERED" }>> {
  return updateMistakesStatusAction({ ids, status: "MASTERED" })
}

/**
 * Khôi phục về trạng thái cần ôn (ACTIVE) cho danh sách mục lỗi sai.
 */
export async function restoreMistakesActiveAction(
  ids: string[]
): Promise<ActionResult<{ count: number; status: "ACTIVE" | "MASTERED" }>> {
  return updateMistakesStatusAction({ ids, status: "ACTIVE" })
}

/**
 * Xóa bản ghi khỏi Sổ tay lỗi sai (không ảnh hưởng dữ liệu Kanji, Từ ghép hay Thẻ từ vựng gốc).
 */
export async function deleteMistakesAction(
  rawIds: string[]
): Promise<ActionResult<{ count: number }>> {
  const parsed = mistakeIdListSchema.safeParse(rawIds)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const uniqueIds = Array.from(new Set(parsed.data))

  try {
    const result = await prisma.mistakeBank.deleteMany({
      where: {
        id: { in: uniqueIds },
      },
    })

    revalidateAfterMistakeMutation()
    return actionSuccess({ count: result.count })
  } catch (error) {
    console.error("deleteMistakesAction failed:", error)
    return actionFailure(
      "Không thể xóa bản ghi khỏi Sổ tay lỗi sai. Vui lòng thử lại."
    )
  }
}
