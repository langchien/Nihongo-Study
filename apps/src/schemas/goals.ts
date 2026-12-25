import { z } from "zod"
import {
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
} from "./settings"

/**
 * Schema mục tiêu học tập & chuỗi Streak (trích xuất từ singleton AppSettings).
 */
export const UserGoalSchema = z.object({
  id: z.string(),
  dailyCardTarget: z
    .number()
    .int()
    .min(DAILY_CARD_TARGET_MIN, "Mục tiêu tối thiểu 1 thẻ/ngày")
    .max(DAILY_CARD_TARGET_MAX, "Mục tiêu tối đa 500 thẻ/ngày"),
  dailyTimeTarget: z
    .number()
    .int()
    .min(DAILY_TIME_TARGET_MIN, "Mục tiêu tối thiểu 1 phút/ngày")
    .max(DAILY_TIME_TARGET_MAX, "Mục tiêu tối đa 720 phút/ngày"),
  currentStreak: z.number().int(),
  longestStreak: z.number().int(),
  lastStudyDate: z.union([z.date(), z.string()]).nullable().optional(),
})

export type UserGoal = z.infer<typeof UserGoalSchema>

/**
 * Schema cập nhật mục tiêu học tập hàng ngày (biên 1-500 thẻ, 1-720 phút).
 */
export const UpdateGoalSchema = z.object({
  dailyCardTarget: z
    .number()
    .int()
    .min(DAILY_CARD_TARGET_MIN, "Mục tiêu tối thiểu 1 thẻ/ngày")
    .max(DAILY_CARD_TARGET_MAX, "Mục tiêu tối đa 500 thẻ/ngày")
    .optional(),
  dailyTimeTarget: z
    .number()
    .int()
    .min(DAILY_TIME_TARGET_MIN, "Mục tiêu tối thiểu 1 phút/ngày")
    .max(DAILY_TIME_TARGET_MAX, "Mục tiêu tối đa 720 phút/ngày")
    .optional(),
})

export type UpdateGoalBody = z.infer<typeof UpdateGoalSchema>
