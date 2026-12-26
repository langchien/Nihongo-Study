"use client"

import * as React from "react"
import { BookOpen, GraduationCap, Navigation } from "lucide-react"
import { Kbd, KbdGroup } from "@/components/ui/kbd"

export interface ShortcutItem {
  action: string
  keys: string[]
}

export interface ShortcutGroup {
  title: string
  icon: React.ComponentType<{ className?: string }>
  items: ShortcutItem[]
}

export const APP_SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: "Toàn cục (Điều hướng & Tiện ích)",
    icon: Navigation,
    items: [
      {
        action: "Mở tìm kiếm toàn cục (Command Palette 2 mảng)",
        keys: ["Ctrl + K", "⌘ + K"],
      },
      {
        action: "Đóng / mở thanh điều hướng bên trái (Sidebar)",
        keys: ["Ctrl + B", "⌘ + B"],
      },
      {
        action: "Chuyển nhanh giao diện Sáng / Tối",
        keys: ["D"],
      },
      {
        action: "Mở tra từ điển tiếng Nhật nổi (kèm chữ đang bôi đen)",
        keys: ["Alt + J"],
      },
      {
        action: "Mở / đóng bảng tra cứu phím tắt nhanh",
        keys: ["?"],
      },
      {
        action: "Đóng hộp thoại / Hủy thao tác hiện tại",
        keys: ["Esc"],
      },
    ],
  },
  {
    title: "Flashcard SM-2 (Từ vựng & Kanji)",
    icon: BookOpen,
    items: [
      { action: "Lật thẻ Flashcard", keys: ["Space"] },
      { action: "Chấm mức 1 — Quên (Again · lặp lại ngay)", keys: ["1"] },
      { action: "Chấm mức 2 — Khó (Hard)", keys: ["2"] },
      { action: "Chấm mức 3 — Được (Good)", keys: ["3"] },
      { action: "Chấm mức 4 — Dễ (Easy)", keys: ["4"] },
      { action: "Hoàn tác lần chấm thẻ gần nhất (Undo)", keys: ["Z"] },
      { action: "Chuyển thẻ trước / thẻ kế tiếp", keys: ["←", "→"] },
      { action: "Đảo chiều mặt thẻ (Reverse)", keys: ["R"] },
      { action: "Bật / tắt xáo trộn thẻ (Shuffle)", keys: ["S"] },
      { action: "Phát âm tiếng Nhật (TTS · mảng Từ vựng)", keys: ["A"] },
    ],
  },
  {
    title: "Học tập & Trắc nghiệm (Learn / Write / Quiz)",
    icon: GraduationCap,
    items: [
      {
        action: "Xác nhận đáp án / Chuyển sang câu tiếp theo",
        keys: ["Enter"],
      },
      { action: "Hiện gợi ý (Hint · không trừ điểm)", keys: ["H"] },
      {
        action: "Chọn nhanh phương án trắc nghiệm 1 – 4",
        keys: ["1", "2", "3", "4"],
      },
    ],
  },
]

export function SettingsShortcutsTable({
  disabled = false,
}: {
  disabled?: boolean
}) {
  return (
    <div
      className={
        disabled
          ? "flex flex-col gap-5 opacity-60 transition-opacity"
          : "flex flex-col gap-5 transition-opacity"
      }
    >
      {APP_SHORTCUT_GROUPS.map((group) => {
        const Icon = group.icon
        return (
          <div key={group.title} className="flex flex-col gap-2">
            <div className="text-foreground flex items-center gap-2 text-xs font-semibold">
              <Icon className="text-primary size-4 shrink-0" />
              <span>{group.title}</span>
            </div>

            <div className="border-border/70 divide-border/50 divide-y overflow-hidden rounded-xl border">
              {group.items.map((item) => (
                <div
                  key={item.action}
                  className="bg-card/50 flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-muted-foreground">{item.action}</span>
                  <KbdGroup className="shrink-0">
                    {item.keys.map((keyLabel) => (
                      <Kbd
                        key={keyLabel}
                        className="border-border bg-muted/80 text-foreground border px-2 font-mono text-[11px]"
                      >
                        {keyLabel}
                      </Kbd>
                    ))}
                  </KbdGroup>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
