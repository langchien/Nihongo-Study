import { z } from "zod"

export const APP_SETTINGS_ID = "default" as const

export const THEME_MODES = ["light", "dark", "system"] as const
export type ThemeMode = (typeof THEME_MODES)[number]

export const FONT_SIZES = ["sm", "md", "lg"] as const
export type FontSizeSetting = (typeof FONT_SIZES)[number]

export const JAPANESE_FONTS = ["noto", "gothic", "maru"] as const
export type JapaneseFontSetting = (typeof JAPANESE_FONTS)[number]

export const DAILY_CARD_TARGET_MIN = 1
export const DAILY_CARD_TARGET_MAX = 500
export const DAILY_TIME_TARGET_MIN = 1
export const DAILY_TIME_TARGET_MAX = 720
export const TTS_RATE_MIN = 0.5
export const TTS_RATE_MAX = 2.0

/**
 * Schema cập nhật mục tiêu học tập hàng ngày (biên thống nhất: 1-500 thẻ, 1-720 phút).
 */
export const UpdateDailyGoalSchema = z
  .object({
    dailyCardTarget: z
      .number()
      .int("Số thẻ mục tiêu phải là số nguyên.")
      .min(
        DAILY_CARD_TARGET_MIN,
        `Mục tiêu tối thiểu ${DAILY_CARD_TARGET_MIN} thẻ/ngày.`
      )
      .max(
        DAILY_CARD_TARGET_MAX,
        `Mục tiêu tối đa ${DAILY_CARD_TARGET_MAX} thẻ/ngày.`
      )
      .optional(),
    dailyTimeTarget: z
      .number()
      .int("Thời gian mục tiêu phải là số nguyên.")
      .min(
        DAILY_TIME_TARGET_MIN,
        `Mục tiêu tối thiểu ${DAILY_TIME_TARGET_MIN} phút/ngày.`
      )
      .max(
        DAILY_TIME_TARGET_MAX,
        `Mục tiêu tối đa ${DAILY_TIME_TARGET_MAX} phút/ngày.`
      )
      .optional(),
  })
  .refine(
    (value) =>
      value.dailyCardTarget !== undefined ||
      value.dailyTimeTarget !== undefined,
    {
      message: "Cần cung cấp ít nhất một trường mục tiêu cần cập nhật.",
    }
  )

export type UpdateDailyGoalInput = z.infer<typeof UpdateDailyGoalSchema>

/**
 * Schema cập nhật cấu hình ứng dụng toàn cục (`AppSettings` singleton).
 */
export const UpdateAppSettingsSchema = z.object({
  theme: z.enum(THEME_MODES).optional(),
  fontSize: z.enum(FONT_SIZES).optional(),
  japaneseFont: z.enum(JAPANESE_FONTS).optional(),
  dailyCardTarget: z
    .number()
    .int("Số thẻ mục tiêu phải là số nguyên.")
    .min(
      DAILY_CARD_TARGET_MIN,
      `Mục tiêu tối thiểu ${DAILY_CARD_TARGET_MIN} thẻ/ngày.`
    )
    .max(
      DAILY_CARD_TARGET_MAX,
      `Mục tiêu tối đa ${DAILY_CARD_TARGET_MAX} thẻ/ngày.`
    )
    .optional(),
  dailyTimeTarget: z
    .number()
    .int("Thời gian mục tiêu phải là số nguyên.")
    .min(
      DAILY_TIME_TARGET_MIN,
      `Mục tiêu tối thiểu ${DAILY_TIME_TARGET_MIN} phút/ngày.`
    )
    .max(
      DAILY_TIME_TARGET_MAX,
      `Mục tiêu tối đa ${DAILY_TIME_TARGET_MAX} phút/ngày.`
    )
    .optional(),
  autoPlayAudio: z.boolean().optional(),
  ttsRate: z
    .number()
    .min(TTS_RATE_MIN, `Tốc độ đọc tối thiểu ${TTS_RATE_MIN}x.`)
    .max(TTS_RATE_MAX, `Tốc độ đọc tối đa ${TTS_RATE_MAX}x.`)
    .optional(),
  ttsVoice: z.string().max(200, "Tên giọng đọc quá dài.").optional(),
  keyboardShortcuts: z.boolean().optional(),
  requeueHardEnabled: z.boolean().optional(),
  customShortcuts: z.record(z.string(), z.string()).nullable().optional(),
})

export type UpdateAppSettingsInput = z.infer<typeof UpdateAppSettingsSchema>

export function normalizeThemeMode(
  value: string | null | undefined
): ThemeMode {
  return THEME_MODES.includes(value as ThemeMode)
    ? (value as ThemeMode)
    : "system"
}

export function normalizeFontSize(
  value: string | null | undefined
): FontSizeSetting {
  return FONT_SIZES.includes(value as FontSizeSetting)
    ? (value as FontSizeSetting)
    : "md"
}

export function normalizeJapaneseFont(
  value: string | null | undefined
): JapaneseFontSetting {
  return JAPANESE_FONTS.includes(value as JapaneseFontSetting)
    ? (value as JapaneseFontSetting)
    : "noto"
}
