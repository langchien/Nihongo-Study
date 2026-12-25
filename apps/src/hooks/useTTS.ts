"use client"

import * as React from "react"
import { toast } from "sonner"
import { useOptionalAppSettings } from "@/components/providers/app-settings-provider"

export interface VoiceOption {
  name: string
  lang: string
  voiceURI: string
  default: boolean
}

interface UseTTSOptions {
  defaultRate?: number
  defaultVoiceURI?: string
  pitch?: number
}

export function useTTS(options?: UseTTSOptions) {
  const settings = useOptionalAppSettings()
  const resolvedDefaultRate = options?.defaultRate ?? settings.ttsRate ?? 1.0
  const resolvedDefaultVoice =
    options?.defaultVoiceURI ?? (settings.ttsVoice || undefined)

  const [isPlaying, setIsPlaying] = React.useState(false)
  const [rate, setRate] = React.useState(resolvedDefaultRate)
  const [pitch, setPitch] = React.useState(options?.pitch ?? 1.0)
  const [voices, setVoices] = React.useState<VoiceOption[]>([])
  const [selectedVoiceURI, setSelectedVoiceURI] = React.useState<
    string | undefined
  >(resolvedDefaultVoice)

  // Đồng bộ tức thì khi người dùng cập nhật ttsRate / ttsVoice ở /settings
  React.useEffect(() => {
    setRate(options?.defaultRate ?? settings.ttsRate ?? 1.0)
  }, [options?.defaultRate, settings.ttsRate])

  React.useEffect(() => {
    if (options?.defaultVoiceURI !== undefined) {
      setSelectedVoiceURI(options.defaultVoiceURI)
    } else if (settings.ttsVoice) {
      setSelectedVoiceURI(settings.ttsVoice)
    }
  }, [options?.defaultVoiceURI, settings.ttsVoice])

  // Tải danh sách voice tiếng Nhật
  const updateVoices = React.useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return

    const availableVoices = window.speechSynthesis.getVoices()
    const jaVoices = availableVoices
      .filter((v) => v.lang === "ja-JP" || v.lang.startsWith("ja"))
      .map((v) => ({
        name: v.name,
        lang: v.lang,
        voiceURI: v.voiceURI,
        default: v.default,
      }))

    setVoices(jaVoices)

    // Nếu chưa chọn giọng, tự chọn giọng ja-JP mặc định đầu tiên
    if (jaVoices.length > 0 && !selectedVoiceURI) {
      const defaultJa = jaVoices.find((v) => v.default) || jaVoices[0]
      setSelectedVoiceURI(defaultJa.voiceURI)
    }
  }, [selectedVoiceURI])

  React.useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return

    updateVoices()

    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = updateVoices
    }

    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.onvoiceschanged = null
      }
    }
  }, [updateVoices])

  const speak = React.useCallback(
    (text: string, customRate?: number, customVoiceURI?: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        toast.error("Trình duyệt không hỗ trợ phát âm tiếng Nhật.")
        return
      }

      window.speechSynthesis.cancel()

      const cleanText = text.replace(/<[^>]*>/g, "").trim()
      if (!cleanText) return

      const utterance = new SpeechSynthesisUtterance(cleanText)
      utterance.lang = "ja-JP"
      utterance.rate = customRate ?? rate
      utterance.pitch = pitch

      const allVoices = window.speechSynthesis.getVoices()
      const targetURI = customVoiceURI ?? selectedVoiceURI

      if (targetURI) {
        const found = allVoices.find((v) => v.voiceURI === targetURI)
        if (found) {
          utterance.voice = found
        }
      }

      if (!utterance.voice) {
        const jaVoice = allVoices.find(
          (v) => v.lang === "ja-JP" || v.lang.startsWith("ja")
        )
        if (jaVoice) {
          utterance.voice = jaVoice
        }
      }

      utterance.onstart = () => setIsPlaying(true)
      utterance.onend = () => setIsPlaying(false)
      utterance.onerror = (e) => {
        if (e.error !== "canceled" && e.error !== "interrupted") {
          console.error("TTS error:", e)
        }
        setIsPlaying(false)
      }

      window.speechSynthesis.speak(utterance)
    },
    [rate, pitch, selectedVoiceURI]
  )

  const stop = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
      setIsPlaying(false)
    }
  }, [])

  return {
    speak,
    stop,
    isPlaying,
    rate,
    setRate,
    pitch,
    setPitch,
    voices,
    selectedVoiceURI,
    setSelectedVoiceURI,
    autoPlayAudio: settings.autoPlayAudio,
  }
}
