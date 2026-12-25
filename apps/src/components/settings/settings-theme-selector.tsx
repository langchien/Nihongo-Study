"use client"

import * as React from "react"
import { Laptop, Moon, Sun, type LucideIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { ThemeMode } from "@/schemas/settings"

export interface SettingsThemeSelectorProps {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
}

interface ThemeOption {
  value: ThemeMode
  label: string
  description: string
  icon: LucideIcon
  iconClassName: string
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    value: "light",
    label: "Chế độ Sáng",
    description: "Nền sáng rõ nét ban ngày",
    icon: Sun,
    iconClassName: "text-warning",
  },
  {
    value: "dark",
    label: "Chế độ Tối",
    description: "Dịu mắt khi học ban đêm",
    icon: Moon,
    iconClassName: "text-primary",
  },
  {
    value: "system",
    label: "Theo Hệ thống",
    description: "Tự động theo thiết bị",
    icon: Laptop,
    iconClassName: "text-muted-foreground",
  },
]

export function SettingsThemeSelector({
  theme,
  onThemeChange,
}: SettingsThemeSelectorProps) {
  return (
    <div
      role="group"
      aria-label="Chọn chủ đề giao diện"
      className="grid grid-cols-1 gap-3 sm:grid-cols-3"
    >
      {THEME_OPTIONS.map((item) => {
        const Icon = item.icon
        const isSelected = theme === item.value

        return (
          <Button
            key={item.value}
            type="button"
            variant="outline"
            aria-pressed={isSelected}
            onClick={() => onThemeChange(item.value)}
            className={cn(
              "h-auto flex-col items-center gap-1.5 rounded-xl p-4 text-center whitespace-normal transition-all",
              isSelected &&
                "border-primary bg-primary/5 ring-primary/20 ring-2 hover:bg-primary/10"
            )}
          >
            <Icon className={cn("size-6", item.iconClassName)} />
            <span className="text-foreground text-xs font-semibold">
              {item.label}
            </span>
            <span className="text-muted-foreground text-[11px] font-normal">
              {item.description}
            </span>
          </Button>
        )
      })}
    </div>
  )
}
