import { cache } from "react"
import { getAppSettings } from "@/lib/dal/settings"
import { APP_TIMEZONE, effectiveCurrentStreak } from "@/lib/srs/streak"

/**
 * Lấy mục tiêu học tập hàng ngày & Streak thực tế từ singleton AppSettings (Cached per request).
 */
export const getDailyGoal = cache(async () => {
  const settings = await getAppSettings()
  const currentStreak = effectiveCurrentStreak(
    {
      currentStreak: settings.currentStreak,
      lastStudyDate: settings.lastStudyDate,
    },
    new Date(),
    APP_TIMEZONE
  )

  return {
    id: settings.id,
    dailyCardTarget: settings.dailyCardTarget,
    dailyTimeTarget: settings.dailyTimeTarget,
    currentStreak,
    longestStreak: settings.longestStreak,
    lastStudyDate: settings.lastStudyDate,
  }
})
