"use client"

import * as React from "react"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { FontSizeSetting, JapaneseFontSetting } from "@/schemas/settings"

export interface SettingsFontPreferencesProps {
  fontSize: FontSizeSetting
  onFontSizeChange: (fontSize: FontSizeSetting) => void
  japaneseFont: JapaneseFontSetting
  onJapaneseFontChange: (font: JapaneseFontSetting) => void
}

const FONT_SIZE_OPTIONS: Array<{ value: FontSizeSetting; label: string }> = [
  { value: "sm", label: "Nhỏ gọn — 14px (Thích hợp màn hình nhỏ)" },
  { value: "md", label: "Tiêu chuẩn — 16px (Khuyên dùng)" },
  { value: "lg", label: "Lớn & Rõ nét — 18px (Dễ nhìn chữ Hán nhiều nét)" },
]

const JAPANESE_FONT_OPTIONS: Array<{
  value: JapaneseFontSetting
  label: string
}> = [
  { value: "noto", label: "Noto Sans JP (Chuẩn mực, cân đối)" },
  { value: "gothic", label: "Gothic (Yu Gothic / Meiryo nét hiện đại)" },
  { value: "maru", label: "Maru (Nét bo tròn thân thiện, dễ đọc)" },
]

export function SettingsFontPreferences({
  fontSize,
  onFontSizeChange,
  japaneseFont,
  onJapaneseFontChange,
}: SettingsFontPreferencesProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="fontSize" className="text-xs font-semibold">
            Cỡ chữ toàn ứng dụng
          </FieldLabel>
          <Select
            items={FONT_SIZE_OPTIONS}
            value={fontSize}
            onValueChange={(val) =>
              val && onFontSizeChange(val as FontSizeSetting)
            }
          >
            <SelectTrigger id="fontSize" className="w-full">
              <SelectValue placeholder="Chọn cỡ chữ" />
            </SelectTrigger>
            <SelectContent>
              {FONT_SIZE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription className="text-[11px]">
            Áp dụng tức thì lên thuộc tính <code>data-font-size</code> của
            trang.
          </FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="japaneseFont" className="text-xs font-semibold">
            Font chữ tiếng Nhật
          </FieldLabel>
          <Select
            items={JAPANESE_FONT_OPTIONS}
            value={japaneseFont}
            onValueChange={(val) =>
              val && onJapaneseFontChange(val as JapaneseFontSetting)
            }
          >
            <SelectTrigger id="japaneseFont" className="w-full">
              <SelectValue placeholder="Chọn font tiếng Nhật" />
            </SelectTrigger>
            <SelectContent>
              {JAPANESE_FONT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription className="text-[11px]">
            Áp dụng tức thì lên biến font <code>data-jp-font</code> cho chữ Hán
            và từ vựng.
          </FieldDescription>
        </Field>
      </div>

      {/* Xem trước trực tiếp */}
      <div className="bg-muted/30 border-border/70 flex flex-col gap-2 rounded-xl border p-4">
        <span className="text-muted-foreground text-[11px] font-semibold tracking-wide uppercase">
          Xem trước hiển thị trực tiếp
        </span>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="font-japanese text-foreground text-2xl font-semibold tracking-wide">
            電車・日本語の勉強
          </p>
          <span className="text-muted-foreground text-xs">
            ĐIỆN XA · Học tiếng Nhật mỗi ngày
          </span>
        </div>
      </div>
    </div>
  )
}
