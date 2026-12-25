"use client"

import * as React from "react"
import { Play, Square, Volume2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import type { VoiceOption } from "@/hooks/useTTS"

export interface SettingsTtsCardProps {
  autoPlayAudio: boolean
  setAutoPlayAudio: (autoPlay: boolean) => void
  ttsRate: number
  setTtsRate: (rate: number) => void
  ttsVoice: string
  setTtsVoice: (voice: string) => void
  voices: VoiceOption[]
  isPlaying: boolean
  onTestTTS: () => void
  onStopTTS: () => void
}

const BASE_TTS_RATE_OPTIONS = [
  { value: "0.5", label: "0.5x (Rất chậm — nghe rõ từng âm tiết)" },
  { value: "0.75", label: "0.75x (Chậm — phù hợp luyện phát âm chuẩn)" },
  { value: "0.9", label: "0.9x (Chậm vừa phải)" },
  { value: "1", label: "1.0x (Tốc độ tự nhiên tiêu chuẩn)" },
  { value: "1.25", label: "1.25x (Nhanh vừa)" },
  { value: "1.5", label: "1.5x (Nhanh — tăng phản xạ nghe)" },
  { value: "1.75", label: "1.75x (Rất nhanh)" },
  { value: "2", label: "2.0x (Tối đa)" },
]

export function SettingsTtsCard({
  autoPlayAudio,
  setAutoPlayAudio,
  ttsRate,
  setTtsRate,
  ttsVoice,
  setTtsVoice,
  voices,
  isPlaying,
  onTestTTS,
  onStopTTS,
}: SettingsTtsCardProps) {
  const rateString = String(ttsRate)

  const rateOptions = React.useMemo(() => {
    if (BASE_TTS_RATE_OPTIONS.some((opt) => opt.value === rateString)) {
      return BASE_TTS_RATE_OPTIONS
    }
    return [
      ...BASE_TTS_RATE_OPTIONS,
      { value: rateString, label: `${ttsRate}x (Tùy chỉnh)` },
    ].sort((a, b) => Number(a.value) - Number(b.value))
  }, [rateString, ttsRate])

  const voiceOptions = React.useMemo(() => {
    const list = [
      {
        value: "default",
        label: "Tự động chọn giọng tiếng Nhật của hệ thống",
      },
      ...voices.map((v) => ({
        value: v.voiceURI,
        label: `${v.name} (${v.lang})`,
      })),
    ]
    if (ttsVoice && !list.some((item) => item.value === ttsVoice)) {
      list.push({
        value: ttsVoice,
        label: `${ttsVoice} (Đã lưu)`,
      })
    }
    return list
  }, [voices, ttsVoice])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Volume2 className="text-primary size-5" />
          <span>Phát âm &amp; Âm thanh (Text-to-Speech)</span>
        </CardTitle>
        <CardDescription>
          Cấu hình đọc tiếng Nhật qua Web Speech API cho phân hệ Từ vựng &amp;
          Ngữ pháp. Phân hệ Kanji Hán Việt luôn giữ yên lặng để tập trung nhận
          mặt chữ.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-foreground text-sm font-semibold">
              Tự động phát âm khi xem thẻ Từ vựng
            </span>
            <p className="text-muted-foreground text-xs">
              Tự động đọc từ tiếng Nhật khi mở hoặc chuyển sang thẻ mới.
            </p>
          </div>
          <Switch
            checked={autoPlayAudio}
            onCheckedChange={setAutoPlayAudio}
            aria-label="Tự động phát âm khi xem thẻ Từ vựng"
          />
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="ttsRate" className="text-xs font-semibold">
              Tốc độ đọc: {ttsRate}x
            </FieldLabel>
            <Select
              items={rateOptions}
              value={rateString}
              onValueChange={(val) => val && setTtsRate(Number(val))}
            >
              <SelectTrigger id="ttsRate" className="w-full">
                <SelectValue placeholder="Chọn tốc độ đọc" />
              </SelectTrigger>
              <SelectContent>
                {rateOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="ttsVoice" className="text-xs font-semibold">
              Giọng đọc tiếng Nhật (ja-JP)
            </FieldLabel>
            <Select
              items={voiceOptions}
              value={ttsVoice || "default"}
              onValueChange={(val) =>
                setTtsVoice(val === "default" ? "" : (val ?? ""))
              }
            >
              <SelectTrigger id="ttsVoice" className="w-full">
                <SelectValue placeholder="Tự động chọn giọng tiếng Nhật" />
              </SelectTrigger>
              <SelectContent>
                {voiceOptions.map((v) => (
                  <SelectItem key={v.value} value={v.value}>
                    {v.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription className="text-[11px]">
              {voices.length > 0
                ? `Tìm thấy ${voices.length} giọng tiếng Nhật trên trình duyệt này.`
                : "Trình duyệt chưa báo danh sách giọng ja-JP; hệ thống sẽ dùng giọng mặc định khi đọc."}
            </FieldDescription>
          </Field>
        </div>

        <div className="bg-muted/40 border-border/80 flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="text-primary size-4 shrink-0" />
            <span className="font-japanese text-foreground text-xs font-medium">
              Câu mẫu: 「こんにちは、日本語の勉強を始めましょう！」
            </span>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {isPlaying ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onStopTTS}
                className="gap-1.5 text-xs"
              >
                <Square className="size-3.5" />
                <span>Dừng</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onTestTTS}
                className="gap-1.5 text-xs"
              >
                <Play className="size-3.5" />
                <span>Nghe thử giọng</span>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
