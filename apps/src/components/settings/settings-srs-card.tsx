"use client"

import * as React from "react"
import { Brain, Repeat2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
} from "@/schemas/settings"

export interface SettingsSrsCardProps {
  dailyCardTarget: number
  setDailyCardTarget: (cards: number) => void
  dailyTimeTarget: number
  setDailyTimeTarget: (minutes: number) => void
  requeueHardEnabled: boolean
  setRequeueHardEnabled: (enabled: boolean) => void
}

function clampInteger(raw: string, min: number, max: number, fallback: number) {
  const parsed = Number.parseInt(raw, 10)
  if (Number.isNaN(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export function SettingsSrsCard({
  dailyCardTarget,
  setDailyCardTarget,
  dailyTimeTarget,
  setDailyTimeTarget,
  requeueHardEnabled,
  setRequeueHardEnabled,
}: SettingsSrsCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Brain className="text-primary size-5" />
            <span>Mục tiêu ngày &amp; Ôn tập SM-2</span>
          </CardTitle>
          <Badge variant="secondary">SM-2 hợp nhất · 4 mức chấm</Badge>
        </div>
        <CardDescription>
          Thiết lập chỉ tiêu luyện tập hằng ngày và hành vi lặp lại thẻ Khó cho
          cả Flashcard Từ vựng lẫn Flashcard Kanji.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <FieldGroup className="gap-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel
                htmlFor="dailyCardTarget"
                className="text-xs font-semibold"
              >
                Mục tiêu thẻ mỗi ngày ({DAILY_CARD_TARGET_MIN}–
                {DAILY_CARD_TARGET_MAX} thẻ)
              </FieldLabel>
              <Input
                id="dailyCardTarget"
                type="number"
                min={DAILY_CARD_TARGET_MIN}
                max={DAILY_CARD_TARGET_MAX}
                value={dailyCardTarget}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === "") {
                    setDailyCardTarget(DAILY_CARD_TARGET_MIN)
                    return
                  }
                  const parsed = Number.parseInt(val, 10)
                  if (!Number.isNaN(parsed)) {
                    setDailyCardTarget(parsed)
                  }
                }}
                onBlur={(e) =>
                  setDailyCardTarget(
                    clampInteger(
                      e.target.value,
                      DAILY_CARD_TARGET_MIN,
                      DAILY_CARD_TARGET_MAX,
                      20
                    )
                  )
                }
              />
              <FieldDescription className="text-[11px]">
                Tổng số lượt ôn Từ vựng + Kanji mỗi ngày hiển thị trên
                Dashboard.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel
                htmlFor="dailyTimeTarget"
                className="text-xs font-semibold"
              >
                Mục tiêu thời gian mỗi ngày ({DAILY_TIME_TARGET_MIN}–
                {DAILY_TIME_TARGET_MAX} phút)
              </FieldLabel>
              <Input
                id="dailyTimeTarget"
                type="number"
                min={DAILY_TIME_TARGET_MIN}
                max={DAILY_TIME_TARGET_MAX}
                value={dailyTimeTarget}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === "") {
                    setDailyTimeTarget(DAILY_TIME_TARGET_MIN)
                    return
                  }
                  const parsed = Number.parseInt(val, 10)
                  if (!Number.isNaN(parsed)) {
                    setDailyTimeTarget(parsed)
                  }
                }}
                onBlur={(e) =>
                  setDailyTimeTarget(
                    clampInteger(
                      e.target.value,
                      DAILY_TIME_TARGET_MIN,
                      DAILY_TIME_TARGET_MAX,
                      15
                    )
                  )
                }
              />
              <FieldDescription className="text-[11px]">
                Thời lượng tập trung mục tiêu để duy trì thói quen học đều đặn.
              </FieldDescription>
            </Field>
          </div>

          <Separator />

          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Repeat2 className="text-primary size-4 shrink-0" />
                <span className="text-foreground text-sm font-semibold">
                  Lặp lại thẻ Khó ở cuối phiên (Re-queue Hard)
                </span>
              </div>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Khi bật, các thẻ bạn chấm mức <strong>Khó (2)</strong> sẽ tự
                động được đưa về cuối hàng đợi để ôn lại thêm một lần trong cùng
                phiên (áp dụng cho cả Flashcard Từ vựng và Flashcard Kanji). Thẻ{" "}
                <strong>Quên (1)</strong> luôn được lặp lại để đảm bảo ghi nhớ.
              </p>
            </div>
            <Switch
              checked={requeueHardEnabled}
              onCheckedChange={setRequeueHardEnabled}
              aria-label="Lặp lại thẻ Khó ở cuối phiên"
            />
          </div>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
