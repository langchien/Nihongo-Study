"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import {
  Brain,
  Database,
  Keyboard,
  Moon,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  resetAppSettingsAction,
  updateAppSettingsAction,
} from "@/actions/settings"
import { useAppSettings } from "@/components/providers/app-settings-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useTTS } from "@/hooks/useTTS"
import type { NormalizedAppSettings } from "@/lib/settings-defaults"
import {
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
  TTS_RATE_MAX,
  TTS_RATE_MIN,
  type FontSizeSetting,
  type JapaneseFontSetting,
  type ThemeMode,
} from "@/schemas/settings"
import { SettingsAppearanceTab } from "./settings-appearance-tab"
import { SettingsDataTab } from "./settings-data-tab"
import { SettingsLearningTab } from "./settings-learning-tab"
import { SettingsShortcutsTab } from "./settings-shortcuts-tab"

interface SettingsDraft {
  theme: ThemeMode
  fontSize: FontSizeSetting
  japaneseFont: JapaneseFontSetting
  dailyCardTarget: number
  dailyTimeTarget: number
  requeueHardEnabled: boolean
  autoPlayAudio: boolean
  ttsRate: number
  ttsVoice: string
  keyboardShortcuts: boolean
}

function toDraft(source: NormalizedAppSettings): SettingsDraft {
  return {
    theme: source.theme,
    fontSize: source.fontSize,
    japaneseFont: source.japaneseFont,
    dailyCardTarget: source.dailyCardTarget,
    dailyTimeTarget: source.dailyTimeTarget,
    requeueHardEnabled: source.requeueHardEnabled,
    autoPlayAudio: source.autoPlayAudio,
    ttsRate: source.ttsRate,
    ttsVoice: source.ttsVoice,
    keyboardShortcuts: source.keyboardShortcuts,
  }
}

function applyHtmlPreview(
  fontSize: FontSizeSetting,
  japaneseFont: JapaneseFontSetting
) {
  if (typeof document === "undefined") return
  document.documentElement.dataset.fontSize = fontSize
  document.documentElement.dataset.jpFont = japaneseFont
}

export interface SettingsClientProps {
  initialSettings: NormalizedAppSettings
}

export function SettingsClient({ initialSettings }: SettingsClientProps) {
  const { settings, setSettings } = useAppSettings()
  const { setTheme: applyNextTheme } = useTheme()
  const { speak, stop, isPlaying, voices } = useTTS()

  const [activeTab, setActiveTab] = React.useState("appearance")
  const [draft, setDraft] = React.useState<SettingsDraft>(() =>
    toDraft(initialSettings)
  )
  const [saving, setSaving] = React.useState(false)
  const [resetting, setResetting] = React.useState(false)

  // Đồng bộ AppSettingsProvider với dữ liệu mới nhất từ server khi mở trang /settings
  React.useEffect(() => {
    setSettings(initialSettings)
    setDraft(toDraft(initialSettings))
  }, [initialSettings, setSettings])

  // Giữ tham chiếu tới bản đã lưu gần nhất để hoàn tác preview khi rời trang mà chưa lưu
  const persistedRef = React.useRef(settings)
  React.useEffect(() => {
    persistedRef.current = settings
  }, [settings])

  React.useEffect(() => {
    return () => {
      applyHtmlPreview(
        persistedRef.current.fontSize,
        persistedRef.current.japaneseFont
      )
    }
  }, [])

  const hasUnsavedChanges = React.useMemo(() => {
    return (
      draft.theme !== settings.theme ||
      draft.fontSize !== settings.fontSize ||
      draft.japaneseFont !== settings.japaneseFont ||
      draft.dailyCardTarget !== settings.dailyCardTarget ||
      draft.dailyTimeTarget !== settings.dailyTimeTarget ||
      draft.requeueHardEnabled !== settings.requeueHardEnabled ||
      draft.autoPlayAudio !== settings.autoPlayAudio ||
      draft.ttsRate !== settings.ttsRate ||
      draft.ttsVoice !== settings.ttsVoice ||
      draft.keyboardShortcuts !== settings.keyboardShortcuts
    )
  }, [draft, settings])

  const handleThemeChange = React.useCallback(
    (nextTheme: ThemeMode) => {
      setDraft((prev) => ({ ...prev, theme: nextTheme }))
      applyNextTheme(nextTheme)
    },
    [applyNextTheme]
  )

  const handleFontSizeChange = React.useCallback(
    (nextFontSize: FontSizeSetting) => {
      setDraft((prev) => {
        applyHtmlPreview(nextFontSize, prev.japaneseFont)
        return { ...prev, fontSize: nextFontSize }
      })
    },
    []
  )

  const handleJapaneseFontChange = React.useCallback(
    (nextJapaneseFont: JapaneseFontSetting) => {
      setDraft((prev) => {
        applyHtmlPreview(prev.fontSize, nextJapaneseFont)
        return { ...prev, japaneseFont: nextJapaneseFont }
      })
    },
    []
  )

  const handleDiscardChanges = React.useCallback(() => {
    const reverted = toDraft(settings)
    setDraft(reverted)
    applyNextTheme(reverted.theme)
    applyHtmlPreview(reverted.fontSize, reverted.japaneseFont)
    toast.info("Đã hoàn tác các thay đổi chưa lưu.")
  }, [applyNextTheme, settings])

  const handleSaveAllSettings = async () => {
    const clampedCards = Math.min(
      DAILY_CARD_TARGET_MAX,
      Math.max(DAILY_CARD_TARGET_MIN, Math.round(draft.dailyCardTarget || 20))
    )
    const clampedMinutes = Math.min(
      DAILY_TIME_TARGET_MAX,
      Math.max(DAILY_TIME_TARGET_MIN, Math.round(draft.dailyTimeTarget || 15))
    )
    const clampedRate = Math.min(
      TTS_RATE_MAX,
      Math.max(TTS_RATE_MIN, Number(draft.ttsRate) || 1.0)
    )

    setSaving(true)
    try {
      const result = await updateAppSettingsAction({
        theme: draft.theme,
        fontSize: draft.fontSize,
        japaneseFont: draft.japaneseFont,
        dailyCardTarget: clampedCards,
        dailyTimeTarget: clampedMinutes,
        requeueHardEnabled: draft.requeueHardEnabled,
        autoPlayAudio: draft.autoPlayAudio,
        ttsRate: clampedRate,
        ttsVoice: draft.ttsVoice,
        keyboardShortcuts: draft.keyboardShortcuts,
      })

      if (!result.ok) {
        toast.error(result.error)
        return
      }

      const saved = result.data
      persistedRef.current = saved
      setSettings(saved)
      setDraft(toDraft(saved))
      applyNextTheme(saved.theme)
      applyHtmlPreview(saved.fontSize, saved.japaneseFont)
      toast.success("Đã lưu cài đặt hệ thống!")
    } catch {
      toast.error("Không thể lưu cài đặt. Vui lòng thử lại.")
    } finally {
      setSaving(false)
    }
  }

  const handleResetDefaults = async () => {
    setResetting(true)
    try {
      const result = await resetAppSettingsAction()
      if (!result.ok) {
        toast.error(result.error)
        return
      }

      const restored = result.data
      persistedRef.current = restored
      setSettings(restored)
      setDraft(toDraft(restored))
      applyNextTheme(restored.theme)
      applyHtmlPreview(restored.fontSize, restored.japaneseFont)
      toast.success(
        "Đã khôi phục cài đặt mặc định. Dữ liệu học tập vẫn được giữ nguyên."
      )
    } catch {
      toast.error("Không thể khôi phục cài đặt mặc định.")
    } finally {
      setResetting(false)
    }
  }

  const handleTestTTS = React.useCallback(() => {
    speak(
      "こんにちは、日本語の勉強を始めましょう！",
      draft.ttsRate,
      draft.ttsVoice || undefined
    )
  }, [draft.ttsRate, draft.ttsVoice, speak])

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-foreground flex items-center gap-2.5 text-2xl font-bold tracking-tight">
              <SettingsIcon className="text-primary size-6" />
              <span>Cài đặt cục bộ</span>
            </h1>
            {hasUnsavedChanges && (
              <Badge variant="outline" className="text-[11px]">
                Có thay đổi chưa lưu
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            Tùy chỉnh giao diện, mục tiêu học tập, phát âm TTS, phím tắt và quản
            lý dữ liệu cục bộ.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {hasUnsavedChanges && (
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscardChanges}
              disabled={saving || resetting}
            >
              <RotateCcw data-icon="inline-start" />
              <span>Hoàn tác</span>
            </Button>
          )}
          <Button
            type="button"
            onClick={handleSaveAllSettings}
            disabled={saving || resetting}
          >
            <Save data-icon="inline-start" />
            <span>{saving ? "Đang lưu..." : "Lưu cài đặt"}</span>
          </Button>
        </div>
      </div>

      {/* 4 Tabs cục bộ */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="flex flex-col gap-6"
      >
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-4">
          <TabsTrigger
            value="appearance"
            className="gap-1.5 py-2 text-xs font-medium"
          >
            <Moon className="size-4" />
            <span>Giao diện</span>
          </TabsTrigger>
          <TabsTrigger
            value="learning"
            className="gap-1.5 py-2 text-xs font-medium"
          >
            <Brain className="size-4" />
            <span>Học tập &amp; TTS</span>
          </TabsTrigger>
          <TabsTrigger
            value="shortcuts"
            className="gap-1.5 py-2 text-xs font-medium"
          >
            <Keyboard className="size-4" />
            <span>Phím tắt</span>
          </TabsTrigger>
          <TabsTrigger
            value="data"
            className="gap-1.5 py-2 text-xs font-medium"
          >
            <Database className="size-4" />
            <span>Dữ liệu</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="appearance">
          <SettingsAppearanceTab
            theme={draft.theme}
            setTheme={handleThemeChange}
            fontSize={draft.fontSize}
            setFontSize={handleFontSizeChange}
            japaneseFont={draft.japaneseFont}
            setJapaneseFont={handleJapaneseFontChange}
          />
        </TabsContent>

        <TabsContent value="learning">
          <SettingsLearningTab
            dailyCardTarget={draft.dailyCardTarget}
            setDailyCardTarget={(dailyCardTarget) =>
              setDraft((prev) => ({ ...prev, dailyCardTarget }))
            }
            dailyTimeTarget={draft.dailyTimeTarget}
            setDailyTimeTarget={(dailyTimeTarget) =>
              setDraft((prev) => ({ ...prev, dailyTimeTarget }))
            }
            requeueHardEnabled={draft.requeueHardEnabled}
            setRequeueHardEnabled={(requeueHardEnabled) =>
              setDraft((prev) => ({ ...prev, requeueHardEnabled }))
            }
            autoPlayAudio={draft.autoPlayAudio}
            setAutoPlayAudio={(autoPlayAudio) =>
              setDraft((prev) => ({ ...prev, autoPlayAudio }))
            }
            ttsRate={draft.ttsRate}
            setTtsRate={(ttsRate) =>
              setDraft((prev) => ({ ...prev, ttsRate }))
            }
            ttsVoice={draft.ttsVoice}
            setTtsVoice={(ttsVoice) =>
              setDraft((prev) => ({ ...prev, ttsVoice }))
            }
            voices={voices}
            isPlaying={isPlaying}
            handleTestTTS={handleTestTTS}
            handleStopTTS={stop}
          />
        </TabsContent>

        <TabsContent value="shortcuts">
          <SettingsShortcutsTab
            keyboardShortcutsEnabled={draft.keyboardShortcuts}
            setKeyboardShortcutsEnabled={(keyboardShortcuts) =>
              setDraft((prev) => ({ ...prev, keyboardShortcuts }))
            }
          />
        </TabsContent>

        <TabsContent value="data">
          <SettingsDataTab
            settings={settings}
            resetting={resetting}
            onResetDefaults={handleResetDefaults}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
