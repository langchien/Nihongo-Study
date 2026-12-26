import { describe, it, expect, vi } from "vitest"
import { z } from "zod"
import { actionFailure, actionSuccess, zodFailure } from "@/lib/action-result"
import {
  DEFAULT_APP_SETTINGS,
  getAppSettingsFromDb,
  normalizeAppSettings,
  updateAppSettingsInDb,
  updateDailyGoalInDb,
  type AppSettingsDb,
} from "@/lib/dal/settings"
import {
  APP_SETTINGS_ID,
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
  UpdateAppSettingsSchema,
  UpdateDailyGoalSchema,
  normalizeFontSize,
  normalizeJapaneseFont,
  normalizeThemeMode,
} from "@/schemas/settings"

describe("ActionResult & zodFailure (action-result.ts)", () => {
  it("Tạo phản hồi actionSuccess / actionFailure chuẩn", () => {
    expect(actionSuccess({ id: "1" })).toEqual({ ok: true, data: { id: "1" } })
    expect(actionFailure("Lỗi chung")).toEqual({
      ok: false,
      error: "Lỗi chung",
    })
    expect(actionFailure("Lỗi trường", { name: ["Bắt buộc"] })).toEqual({
      ok: false,
      error: "Lỗi trường",
      fieldErrors: { name: ["Bắt buộc"] },
    })
  })

  it("zodFailure gom fieldErrors theo đường dẫn trường và lấy thông điệp đầu tiên", () => {
    const schema = z.object({
      dailyCardTarget: z.number().min(1, "Tối thiểu 1"),
      nested: z.object({ font: z.enum(["noto", "gothic"]) }),
    })
    const parsed = schema.safeParse({
      dailyCardTarget: 0,
      nested: { font: "invalid" },
    })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      const failure = zodFailure(parsed.error)
      expect(failure.ok).toBe(false)
      expect(failure.error).toBe("Tối thiểu 1")
      expect(failure.fieldErrors.dailyCardTarget).toEqual(["Tối thiểu 1"])
      expect(failure.fieldErrors["nested.font"]?.length).toBeGreaterThan(0)
    }
  })
})

describe("AppSettings Schemas & Normalization (schemas/settings.ts)", () => {
  it("UpdateDailyGoalSchema kiểm soát chặt biên 1-500 thẻ và 1-720 phút", () => {
    expect(
      UpdateDailyGoalSchema.safeParse({
        dailyCardTarget: DAILY_CARD_TARGET_MIN,
        dailyTimeTarget: DAILY_TIME_TARGET_MIN,
      }).success
    ).toBe(true)

    expect(
      UpdateDailyGoalSchema.safeParse({
        dailyCardTarget: DAILY_CARD_TARGET_MAX,
        dailyTimeTarget: DAILY_TIME_TARGET_MAX,
      }).success
    ).toBe(true)

    // Vượt biên hoặc không hợp lệ
    expect(
      UpdateDailyGoalSchema.safeParse({ dailyCardTarget: 0 }).success
    ).toBe(false)
    expect(
      UpdateDailyGoalSchema.safeParse({ dailyCardTarget: 501 }).success
    ).toBe(false)
    expect(
      UpdateDailyGoalSchema.safeParse({ dailyTimeTarget: 0 }).success
    ).toBe(false)
    expect(
      UpdateDailyGoalSchema.safeParse({ dailyTimeTarget: 721 }).success
    ).toBe(false)
    expect(
      UpdateDailyGoalSchema.safeParse({ dailyCardTarget: 10.5 }).success
    ).toBe(false)
    // Không truyền trường nào
    expect(UpdateDailyGoalSchema.safeParse({}).success).toBe(false)
  })

  it("UpdateAppSettingsSchema xác thực đầy đủ theme, fontSize, japaneseFont, TTS và phím tắt", () => {
    const valid = UpdateAppSettingsSchema.safeParse({
      theme: "dark",
      fontSize: "lg",
      japaneseFont: "maru",
      dailyCardTarget: 50,
      dailyTimeTarget: 30,
      autoPlayAudio: false,
      ttsRate: 1.25,
      ttsVoice: "ja-JP",
      keyboardShortcuts: true,
      requeueHardEnabled: false,
      customShortcuts: { flip: "Space" },
    })
    expect(valid.success).toBe(true)

    expect(UpdateAppSettingsSchema.safeParse({ fontSize: "xl" }).success).toBe(
      false
    )
    expect(
      UpdateAppSettingsSchema.safeParse({ japaneseFont: "comic" }).success
    ).toBe(false)
    expect(UpdateAppSettingsSchema.safeParse({ ttsRate: 0.2 }).success).toBe(
      false
    )
    expect(UpdateAppSettingsSchema.safeParse({ ttsRate: 2.5 }).success).toBe(
      false
    )
  })

  it("normalizeThemeMode, normalizeFontSize, normalizeJapaneseFont fallback an toàn", () => {
    expect(normalizeThemeMode("dark")).toBe("dark")
    expect(normalizeThemeMode("unknown")).toBe("system")
    expect(normalizeFontSize("lg")).toBe("lg")
    expect(normalizeFontSize(null)).toBe("md")
    expect(normalizeJapaneseFont("gothic")).toBe("gothic")
    expect(normalizeJapaneseFont("invalid")).toBe("noto")
  })
})

describe("AppSettings DAL (lib/dal/settings.ts)", () => {
  it("Đọc và cập nhật singleton AppSettings đúng id = 'default'", async () => {
    const stored = {
      ...DEFAULT_APP_SETTINGS,
      createdAt: new Date(),
      updatedAt: new Date(),
    }

    const mockDb: AppSettingsDb = {
      appSettings: {
        upsert: vi.fn(async ({ where, update }) => {
          expect(where.id).toBe(APP_SETTINGS_ID)
          Object.assign(stored, update)
          return { ...stored }
        }),
      } as unknown as AppSettingsDb["appSettings"],
    }

    const initial = await getAppSettingsFromDb(mockDb)
    expect(initial.id).toBe("default")
    expect(initial.dailyCardTarget).toBe(20)

    const updated = await updateAppSettingsInDb(
      { fontSize: "lg", japaneseFont: "gothic", theme: "dark" },
      mockDb
    )
    expect(normalizeAppSettings(updated)).toMatchObject({
      theme: "dark",
      fontSize: "lg",
      japaneseFont: "gothic",
    })

    const updatedGoal = await updateDailyGoalInDb(
      { dailyCardTarget: 100, dailyTimeTarget: 60 },
      mockDb
    )
    expect(updatedGoal.dailyCardTarget).toBe(100)
    expect(updatedGoal.dailyTimeTarget).toBe(60)
  })
})
