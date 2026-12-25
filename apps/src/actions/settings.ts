"use server"

import {
  actionFailure,
  actionSuccess,
  zodFailure,
  type ActionResult,
} from "@/lib/action-result"
import {
  getAppSettingsFromDb,
  normalizeAppSettings,
  resetAppSettingsInDb,
  updateAppSettingsInDb,
  updateDailyGoalInDb,
  type NormalizedAppSettings,
} from "@/lib/dal/settings"
import { revalidateAfterSettingsMutation } from "@/lib/revalidate"
import {
  UpdateAppSettingsSchema,
  UpdateDailyGoalSchema,
  type UpdateAppSettingsInput,
  type UpdateDailyGoalInput,
} from "@/schemas/settings"

/**
 * Server Action: Đọc cấu hình toàn cục `AppSettings` (singleton).
 */
export async function getAppSettingsAction(): Promise<
  ActionResult<NormalizedAppSettings>
> {
  try {
    const settings = await getAppSettingsFromDb()
    return actionSuccess(normalizeAppSettings(settings))
  } catch (error) {
    console.error("[settings] Lỗi getAppSettingsAction:", error)
    return actionFailure("Không thể tải cài đặt ứng dụng. Vui lòng thử lại.")
  }
}

/**
 * Server Action: Cập nhật cấu hình toàn cục `AppSettings`.
 */
export async function updateAppSettingsAction(
  rawInput: UpdateAppSettingsInput
): Promise<ActionResult<NormalizedAppSettings>> {
  const parsed = UpdateAppSettingsSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const updated = await updateAppSettingsInDb(parsed.data)
    revalidateAfterSettingsMutation()
    return actionSuccess(normalizeAppSettings(updated))
  } catch (error) {
    console.error("[settings] Lỗi updateAppSettingsAction:", error)
    return actionFailure("Không thể lưu cài đặt ứng dụng. Vui lòng thử lại.")
  }
}

/**
 * Server Action: Cập nhật mục tiêu học tập hàng ngày (1-500 thẻ, 1-720 phút).
 */
export async function updateDailyGoalAction(
  rawInput: UpdateDailyGoalInput
): Promise<ActionResult<NormalizedAppSettings>> {
  const parsed = UpdateDailyGoalSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const updated = await updateDailyGoalInDb(parsed.data)
    revalidateAfterSettingsMutation()
    return actionSuccess(normalizeAppSettings(updated))
  } catch (error) {
    console.error("[settings] Lỗi updateDailyGoalAction:", error)
    return actionFailure("Không thể cập nhật mục tiêu ngày. Vui lòng thử lại.")
  }
}

/**
 * Server Action: Khôi phục cấu hình `AppSettings` về giá trị mặc định
 * (giữ nguyên chuỗi Streak và toàn bộ dữ liệu học tập).
 */
export async function resetAppSettingsAction(): Promise<
  ActionResult<NormalizedAppSettings>
> {
  try {
    const updated = await resetAppSettingsInDb()
    revalidateAfterSettingsMutation()
    return actionSuccess(normalizeAppSettings(updated))
  } catch (error) {
    console.error("[settings] Lỗi resetAppSettingsAction:", error)
    return actionFailure(
      "Không thể khôi phục cài đặt mặc định. Vui lòng thử lại."
    )
  }
}
