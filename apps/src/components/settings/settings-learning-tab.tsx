"use client"

import * as React from "react"
import type { VoiceOption } from "@/hooks/useTTS"
import { SettingsSrsCard } from "./settings-srs-card"
import { SettingsTtsCard } from "./settings-tts-card"

export interface SettingsLearningTabProps {
  dailyCardTarget: number
  setDailyCardTarget: (cards: number) => void
  dailyTimeTarget: number
  setDailyTimeTarget: (minutes: number) => void
  requeueHardEnabled: boolean
  setRequeueHardEnabled: (enabled: boolean) => void
  autoPlayAudio: boolean
  setAutoPlayAudio: (autoPlay: boolean) => void
  ttsRate: number
  setTtsRate: (rate: number) => void
  ttsVoice: string
  setTtsVoice: (voice: string) => void
  voices: VoiceOption[]
  isPlaying: boolean
  handleTestTTS: () => void
  handleStopTTS: () => void
}

export function SettingsLearningTab({
  dailyCardTarget,
  setDailyCardTarget,
  dailyTimeTarget,
  setDailyTimeTarget,
  requeueHardEnabled,
  setRequeueHardEnabled,
  autoPlayAudio,
  setAutoPlayAudio,
  ttsRate,
  setTtsRate,
  ttsVoice,
  setTtsVoice,
  voices,
  isPlaying,
  handleTestTTS,
  handleStopTTS,
}: SettingsLearningTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <SettingsSrsCard
        dailyCardTarget={dailyCardTarget}
        setDailyCardTarget={setDailyCardTarget}
        dailyTimeTarget={dailyTimeTarget}
        setDailyTimeTarget={setDailyTimeTarget}
        requeueHardEnabled={requeueHardEnabled}
        setRequeueHardEnabled={setRequeueHardEnabled}
      />

      <SettingsTtsCard
        autoPlayAudio={autoPlayAudio}
        setAutoPlayAudio={setAutoPlayAudio}
        ttsRate={ttsRate}
        setTtsRate={setTtsRate}
        ttsVoice={ttsVoice}
        setTtsVoice={setTtsVoice}
        voices={voices}
        isPlaying={isPlaying}
        onTestTTS={handleTestTTS}
        onStopTTS={handleStopTTS}
      />
    </div>
  )
}
