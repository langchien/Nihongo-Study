"use client"

import * as React from "react"
import {
  BookOpen,
  Keyboard,
  Languages,
  Navigation,
  Sparkles,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"

interface ShortcutsCheatsheetModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface ShortcutGroup {
  category: string
  icon: React.ElementType
  items: Array<{
    keyLabel: string
    description: string
  }>
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    category: "Điều hướng & Hệ thống (Toàn ứng dụng)",
    icon: Navigation,
    items: [
      {
        keyLabel: "Ctrl + K / ⌘ + K",
        description: "Mở tìm kiếm toàn cục (Command Palette)",
      },
      {
        keyLabel: "Ctrl + B / ⌘ + B",
        description: "Đóng / mở thanh điều hướng bên trái (Sidebar)",
      },
      {
        keyLabel: "D",
        description: "Chuyển nhanh giao diện Sáng / Tối",
      },
      {
        keyLabel: "Alt + J",
        description: "Mở tra từ điển tiếng Nhật nhanh (kèm chữ đang bôi đen)",
      },
      { keyLabel: "?", description: "Mở / đóng bảng tra cứu phím tắt này" },
      { keyLabel: "Esc", description: "Đóng hộp thoại / Hủy thao tác" },
    ],
  },
  {
    category: "Flashcard SM-2 (Từ vựng & Kanji)",
    icon: BookOpen,
    items: [
      {
        keyLabel: "Space",
        description: "Lật thẻ Flashcard / Xác nhận câu trả lời",
      },
      { keyLabel: "1", description: "Chấm SM-2: Quên (Again · <10 phút)" },
      { keyLabel: "2", description: "Chấm SM-2: Khó (Hard)" },
      { keyLabel: "3", description: "Chấm SM-2: Được (Good)" },
      { keyLabel: "4", description: "Chấm SM-2: Dễ (Easy)" },
      { keyLabel: "Z", description: "Hoàn tác lần chấm thẻ gần nhất (Undo)" },
      { keyLabel: "← / →", description: "Chuyển thẻ trước / kế tiếp" },
    ],
  },
  {
    category: "Tiện ích luyện Từ vựng",
    icon: Languages,
    items: [
      { keyLabel: "A", description: "Phát âm tiếng Nhật (Text-to-Speech)" },
      { keyLabel: "S", description: "Bật / tắt xáo trộn ngẫu nhiên (Shuffle)" },
      {
        keyLabel: "R",
        description: "Đảo mặt thuật ngữ / định nghĩa (Reverse)",
      },
    ],
  },
]

export function ShortcutsCheatsheetModal({
  open,
  onOpenChange,
}: ShortcutsCheatsheetModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 text-primary flex size-8 items-center justify-center rounded-lg">
              <Keyboard className="size-4" />
            </div>
            <div>
              <DialogTitle className="flex items-center gap-2 text-base">
                <span>Bảng tra cứu phím tắt hợp nhất</span>
                <Badge variant="outline" className="text-[10px] font-normal">
                  <Sparkles className="text-warning mr-1 size-3" />
                  Học nhanh hơn
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Mọi phím tắt toàn cục tự động tạm dừng khi bạn đang gõ trong ô
                nhập liệu.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-4 flex max-h-[65vh] flex-col gap-5 overflow-y-auto pr-1">
          {SHORTCUT_GROUPS.map((group) => {
            const Icon = group.icon
            return (
              <div key={group.category} className="flex flex-col gap-2">
                <div className="text-foreground flex items-center gap-2 text-xs font-semibold">
                  <Icon className="text-primary size-3.5" />
                  <span>{group.category}</span>
                </div>

                <div className="border-border/60 bg-muted/20 divide-border/40 divide-y rounded-xl border">
                  {group.items.map((item) => (
                    <div
                      key={item.keyLabel}
                      className="hover:bg-muted/40 flex items-center justify-between gap-3 px-3.5 py-2 text-xs transition-colors"
                    >
                      <span className="text-muted-foreground">
                        {item.description}
                      </span>
                      <kbd className="border-border bg-card text-foreground shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold shadow-2xs">
                        {item.keyLabel}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
