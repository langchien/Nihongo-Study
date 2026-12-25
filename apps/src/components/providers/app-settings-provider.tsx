"use client"

import * as React from "react"
import {
  DEFAULT_APP_SETTINGS,
  type NormalizedAppSettings,
} from "@/lib/settings-defaults"
import type { FontSizeSetting, JapaneseFontSetting } from "@/schemas/settings"

interface AppSettingsContextValue {
  settings: NormalizedAppSettings
  setSettings: React.Dispatch<React.SetStateAction<NormalizedAppSettings>>
  updateLocalSettings: (partial: Partial<NormalizedAppSettings>) => void
}

const AppSettingsContext = React.createContext<AppSettingsContextValue | null>(
  null
)

function applyHtmlAppearanceAttributes(
  fontSize: FontSizeSetting,
  japaneseFont: JapaneseFontSetting
) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.dataset.fontSize = fontSize
  root.dataset.jpFont = japaneseFont
}

export function AppSettingsProvider({
  initialSettings,
  children,
}: {
  initialSettings: NormalizedAppSettings
  children: React.ReactNode
}) {
  const [settings, setSettings] =
    React.useState<NormalizedAppSettings>(initialSettings)

  // Đồng bộ khi server re-render với initialSettings mới (sau revalidatePath)
  React.useEffect(() => {
    setSettings(initialSettings)
  }, [initialSettings])

  // Áp dụng thuộc tính fontSize & japaneseFont trực tiếp lên <html>
  React.useEffect(() => {
    applyHtmlAppearanceAttributes(settings.fontSize, settings.japaneseFont)
  }, [settings.fontSize, settings.japaneseFont])

  const updateLocalSettings = React.useCallback(
    (partial: Partial<NormalizedAppSettings>) => {
      setSettings((prev) => ({ ...prev, ...partial }))
    },
    []
  )

  const value = React.useMemo<AppSettingsContextValue>(
    () => ({ settings, setSettings, updateLocalSettings }),
    [settings, updateLocalSettings]
  )

  return (
    <AppSettingsContext value={value}>{children}</AppSettingsContext>
  )
}

export function useAppSettings(): AppSettingsContextValue {
  const ctx = React.use(AppSettingsContext)
  if (!ctx) {
    throw new Error(
      "useAppSettings phải được dùng bên trong AppSettingsProvider."
    )
  }
  return ctx
}

/**
 * Đọc `AppSettings` an toàn trong các hook dùng chung (trả về mặc định nếu ngoài Provider).
 */
export function useOptionalAppSettings(): NormalizedAppSettings {
  const ctx = React.use(AppSettingsContext)
  return ctx?.settings ?? DEFAULT_APP_SETTINGS
}
