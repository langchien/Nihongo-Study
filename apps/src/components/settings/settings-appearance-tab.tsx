"use client"

import * as React from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import type {
  FontSizeSetting,
  JapaneseFontSetting,
  ThemeMode,
} from "@/schemas/settings"
import { SettingsFontPreferences } from "./settings-font-preferences"
import { SettingsThemeSelector } from "./settings-theme-selector"

export interface SettingsAppearanceTabProps {
  theme: ThemeMode
  setTheme: (theme: ThemeMode) => void
  fontSize: FontSizeSetting
  setFontSize: (fontSize: FontSizeSetting) => void
  japaneseFont: JapaneseFontSetting
  setJapaneseFont: (font: JapaneseFontSetting) => void
}

export function SettingsAppearanceTab({
  theme,
  setTheme,
  fontSize,
  setFontSize,
  japaneseFont,
  setJapaneseFont,
}: SettingsAppearanceTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Giao diện &amp; Kiểu chữ</CardTitle>
        <CardDescription>
          Tùy chỉnh chủ đề sáng/tối, cỡ chữ toàn cục và font hiển thị tiếng Nhật.
          Mọi thay đổi có hiệu lực xem trước tức thì.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <SettingsThemeSelector theme={theme} onThemeChange={setTheme} />

        <Separator />

        <SettingsFontPreferences
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          japaneseFont={japaneseFont}
          onJapaneseFontChange={setJapaneseFont}
        />
      </CardContent>
    </Card>
  )
}
