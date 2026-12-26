import { cache } from "react"
import type {
  AppSettings,
  Prisma,
  PrismaClient,
} from "@/generated/prisma/client"
import { Prisma as PrismaNamespace } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import {
  DEFAULT_APP_SETTINGS,
  type NormalizedAppSettings,
} from "@/lib/settings-defaults"
import {
  APP_SETTINGS_ID,
  normalizeFontSize,
  normalizeJapaneseFont,
  normalizeThemeMode,
  type UpdateAppSettingsInput,
  type UpdateDailyGoalInput,
} from "@/schemas/settings"

export { DEFAULT_APP_SETTINGS, type NormalizedAppSettings }

export type AppSettingsDb = Pick<PrismaClient, "appSettings">

function parseCustomShortcuts(
  raw: Prisma.JsonValue | null | undefined
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null
  }
  const result: Record<string, string> = {}
  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === "string") {
      result[key] = val
    }
  }
  return result
}

export function normalizeAppSettings(row: AppSettings): NormalizedAppSettings {
  return {
    id: row.id,
    theme: normalizeThemeMode(row.theme),
    fontSize: normalizeFontSize(row.fontSize),
    japaneseFont: normalizeJapaneseFont(row.japaneseFont),
    dailyCardTarget: row.dailyCardTarget,
    dailyTimeTarget: row.dailyTimeTarget,
    currentStreak: row.currentStreak,
    longestStreak: row.longestStreak,
    lastStudyDate: row.lastStudyDate ?? null,
    autoPlayAudio: row.autoPlayAudio,
    ttsRate: row.ttsRate,
    ttsVoice: row.ttsVoice,
    keyboardShortcuts: row.keyboardShortcuts,
    requeueHardEnabled: row.requeueHardEnabled,
    customShortcuts: parseCustomShortcuts(row.customShortcuts),
  }
}

/**
 * Đọc (hoặc tự khởi tạo) bản ghi singleton `AppSettings` (`id = "default"`).
 */
export async function getAppSettingsFromDb(
  db: AppSettingsDb = prisma
): Promise<AppSettings> {
  return db.appSettings.upsert({
    where: { id: APP_SETTINGS_ID },
    create: { id: APP_SETTINGS_ID },
    update: {},
  })
}

/**
 * Phiên bản được memoize theo từng request RSC cho Server Components.
 */
export const getAppSettings = cache(async (): Promise<AppSettings> => {
  return getAppSettingsFromDb(prisma)
})

/**
 * Phiên bản an toàn cho RootLayout: trả về giá trị mặc định nếu DB chưa sẵn sàng
 * để tránh làm sập toàn bộ khung HTML / Error Boundary.
 */
export const getAppSettingsSafe = cache(
  async (): Promise<NormalizedAppSettings> => {
    try {
      const row = await getAppSettings()
      return normalizeAppSettings(row)
    } catch (error) {
      console.error(
        "[settings] Không đọc được AppSettings, dùng mặc định:",
        error
      )
      return DEFAULT_APP_SETTINGS
    }
  }
)

/**
 * Cập nhật một phần cấu hình toàn cục trong `AppSettings`.
 */
export async function updateAppSettingsInDb(
  input: UpdateAppSettingsInput,
  db: AppSettingsDb = prisma
): Promise<AppSettings> {
  const updateData: Prisma.AppSettingsUpdateInput = {}
  const createData: Prisma.AppSettingsCreateInput = { id: APP_SETTINGS_ID }

  if (input.theme !== undefined) {
    updateData.theme = input.theme
    createData.theme = input.theme
  }
  if (input.fontSize !== undefined) {
    updateData.fontSize = input.fontSize
    createData.fontSize = input.fontSize
  }
  if (input.japaneseFont !== undefined) {
    updateData.japaneseFont = input.japaneseFont
    createData.japaneseFont = input.japaneseFont
  }
  if (input.dailyCardTarget !== undefined) {
    updateData.dailyCardTarget = input.dailyCardTarget
    createData.dailyCardTarget = input.dailyCardTarget
  }
  if (input.dailyTimeTarget !== undefined) {
    updateData.dailyTimeTarget = input.dailyTimeTarget
    createData.dailyTimeTarget = input.dailyTimeTarget
  }
  if (input.autoPlayAudio !== undefined) {
    updateData.autoPlayAudio = input.autoPlayAudio
    createData.autoPlayAudio = input.autoPlayAudio
  }
  if (input.ttsRate !== undefined) {
    updateData.ttsRate = input.ttsRate
    createData.ttsRate = input.ttsRate
  }
  if (input.ttsVoice !== undefined) {
    updateData.ttsVoice = input.ttsVoice
    createData.ttsVoice = input.ttsVoice
  }
  if (input.keyboardShortcuts !== undefined) {
    updateData.keyboardShortcuts = input.keyboardShortcuts
    createData.keyboardShortcuts = input.keyboardShortcuts
  }
  if (input.requeueHardEnabled !== undefined) {
    updateData.requeueHardEnabled = input.requeueHardEnabled
    createData.requeueHardEnabled = input.requeueHardEnabled
  }
  if (input.customShortcuts !== undefined) {
    const jsonVal =
      input.customShortcuts === null
        ? PrismaNamespace.JsonNull
        : (input.customShortcuts as Prisma.InputJsonValue)
    updateData.customShortcuts = jsonVal
    createData.customShortcuts = jsonVal
  }

  return db.appSettings.upsert({
    where: { id: APP_SETTINGS_ID },
    create: createData,
    update: updateData,
  })
}

/**
 * Cập nhật riêng mục tiêu ngày (`dailyCardTarget` 1-500, `dailyTimeTarget` 1-720).
 */
export async function updateDailyGoalInDb(
  input: UpdateDailyGoalInput,
  db: AppSettingsDb = prisma
): Promise<AppSettings> {
  return updateAppSettingsInDb(input, db)
}

/**
 * Khôi phục các tùy chọn hiển thị, học tập, TTS và phím tắt về giá trị mặc định.
 * Giữ nguyên chuỗi Streak (`currentStreak`, `longestStreak`, `lastStudyDate`) và dữ liệu học.
 */
export async function resetAppSettingsInDb(
  db: AppSettingsDb = prisma
): Promise<AppSettings> {
  return updateAppSettingsInDb(
    {
      theme: DEFAULT_APP_SETTINGS.theme,
      fontSize: DEFAULT_APP_SETTINGS.fontSize,
      japaneseFont: DEFAULT_APP_SETTINGS.japaneseFont,
      dailyCardTarget: DEFAULT_APP_SETTINGS.dailyCardTarget,
      dailyTimeTarget: DEFAULT_APP_SETTINGS.dailyTimeTarget,
      autoPlayAudio: DEFAULT_APP_SETTINGS.autoPlayAudio,
      ttsRate: DEFAULT_APP_SETTINGS.ttsRate,
      ttsVoice: DEFAULT_APP_SETTINGS.ttsVoice,
      keyboardShortcuts: DEFAULT_APP_SETTINGS.keyboardShortcuts,
      requeueHardEnabled: DEFAULT_APP_SETTINGS.requeueHardEnabled,
      customShortcuts: DEFAULT_APP_SETTINGS.customShortcuts,
    },
    db
  )
}
