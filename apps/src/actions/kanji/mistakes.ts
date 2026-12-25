"use server"

import {
  actionFailure,
  actionSuccess,
  type ActionResult,
  zodFailure,
} from "@/lib/action-result"
import {
  markMistakesMasteredInDb,
  upsertMistakeInTx,
} from "@/lib/kanji/mistakes/service"
import { mistakeIdsSchema, recordMistakeSchema } from "@/lib/kanji/schemas"
import { prisma } from "@/lib/prisma"
import { revalidateAfterMistakeMutation } from "@/lib/revalidate"

export interface RecordKanjiMistakeInput {
  itemType: "KANJI" | "COMPOUND"
  kanjiId?: string
  compoundId?: string
}

export async function recordKanjiMistake(
  rawInput: RecordKanjiMistakeInput
): Promise<ActionResult<{ id: string; wrongCount: number }>> {
  const parsedInput = recordMistakeSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    return zodFailure(parsedInput.error)
  }

  const input = parsedInput.data
  const now = new Date()

  try {
    let row: { id: string; wrongCount: number }
    if (input.itemType === "KANJI") {
      if (!input.kanjiId) {
        return actionFailure(
          "Mục lỗi KANJI phải có đúng kanjiId và không có compoundId."
        )
      }
      row = await upsertMistakeInTx(
        prisma,
        { itemType: "KANJI", kanjiId: input.kanjiId },
        now
      )
    } else {
      if (!input.compoundId) {
        return actionFailure(
          "Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId."
        )
      }
      row = await upsertMistakeInTx(
        prisma,
        { itemType: "COMPOUND", compoundId: input.compoundId },
        now
      )
    }

    revalidateAfterMistakeMutation()
    return actionSuccess({ id: row.id, wrongCount: row.wrongCount })
  } catch (error) {
    console.error("recordKanjiMistake failed", error)
    return actionFailure(
      "Không thể ghi nhận mục vào Sổ từ sai. Vui lòng thử lại."
    )
  }
}

export async function markKanjiMistakesMastered(
  ids: string[]
): Promise<ActionResult<{ count: number }>> {
  const parsedIds = mistakeIdsSchema.safeParse(ids)
  if (!parsedIds.success) {
    return zodFailure(parsedIds.error)
  }

  const uniqueIds = Array.from(new Set(parsedIds.data))
  if (uniqueIds.length === 0) {
    return actionSuccess({ count: 0 })
  }

  try {
    const result = await markMistakesMasteredInDb(prisma, uniqueIds)
    revalidateAfterMistakeMutation()
    return actionSuccess({ count: result.count })
  } catch (error) {
    console.error("markKanjiMistakesMastered failed", error)
    return actionFailure(
      "Không thể cập nhật trạng thái Sổ từ sai. Vui lòng thử lại."
    )
  }
}
