"use server"

import { updateDailyGoalAction } from "@/actions/settings"
import type { NormalizedAppSettings } from "@/lib/dal/settings"
import type { UpdateGoalBody } from "@/schemas/goals"

export type LegacyGoalActionResponse =
  | { success: true; data: NormalizedAppSettings }
  | { success: false; error: string }

/**
 * Wrapper tương thích cho các màn hình cũ còn gọi `updateGoalAction`.
 * Toàn bộ logic chuẩn hóa nằm ở `updateDailyGoalAction` trong `@/actions/settings`.
 */
export async function updateGoalAction(
  input: UpdateGoalBody
): Promise<LegacyGoalActionResponse> {
  const result = await updateDailyGoalAction(input)
  if (!result.ok) {
    return { success: false, error: result.error }
  }
  return { success: true, data: result.data }
}
