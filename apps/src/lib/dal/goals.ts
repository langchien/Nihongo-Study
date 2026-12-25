import { cache } from "react"
import { getAppSettings } from "@/lib/dal/settings"

/**
 * Lấy mục tiêu học tập hàng ngày & Streak từ singleton AppSettings (Cached per request).
 */
export const getDailyGoal = cache(async () => {
  const settings = await getAppSettings()
  return {
    id: settings.id,
    dailyCardTarget: settings.dailyCardTarget,
    dailyTimeTarget: settings.dailyTimeTarget,
    currentStreak: settings.currentStreak,
    longestStreak: settings.longestStreak,
    lastStudyDate: settings.lastStudyDate,
  }
})
