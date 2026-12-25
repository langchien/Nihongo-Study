import {
  APP_SETTINGS_ID,
  type FontSizeSetting,
  type JapaneseFontSetting,
  type ThemeMode,
} from "@/schemas/settings"

export interface NormalizedAppSettings {
  id: string
  theme: ThemeMode
  fontSize: FontSizeSetting
  japaneseFont: JapaneseFontSetting
  dailyCardTarget: number
  dailyTimeTarget: number
  currentStreak: number
  longestStreak: number
  lastStudyDate: string | null
  autoPlayAudio: boolean
  ttsRate: number
  ttsVoice: string
  keyboardShortcuts: boolean
  requeueHardEnabled: boolean
  customShortcuts: Record<string, string> | null
}

export const DEFAULT_APP_SETTINGS: NormalizedAppSettings = {
  id: APP_SETTINGS_ID,
  theme: "system",
  fontSize: "md",
  japaneseFont: "noto",
  dailyCardTarget: 20,
  dailyTimeTarget: 15,
  currentStreak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  autoPlayAudio: true,
  ttsRate: 1.0,
  ttsVoice: "",
  keyboardShortcuts: true,
  requeueHardEnabled: true,
  customShortcuts: null,
}
