"use client"

import * as React from "react"
import { Keyboard } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Kbd } from "@/components/ui/kbd"
import { Switch } from "@/components/ui/switch"
import { SettingsShortcutsTable } from "./settings-shortcuts-table"

export interface SettingsShortcutsTabProps {
  keyboardShortcutsEnabled: boolean
  setKeyboardShortcutsEnabled: (enabled: boolean) => void
}

export function SettingsShortcutsTab({
  keyboardShortcutsEnabled,
  setKeyboardShortcutsEnabled,
}: SettingsShortcutsTabProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Keyboard className="text-primary size-5" />
              <span>Phím tắt bàn phím</span>
              <Badge
                variant={keyboardShortcutsEnabled ? "secondary" : "outline"}
                className="text-[11px]"
              >
                {keyboardShortcutsEnabled ? "Đang bật" : "Đang tắt"}
              </Badge>
            </CardTitle>
            <CardDescription>
              Bật hoặc tắt phím tắt toàn cục trên toàn ứng dụng. Phím tắt luôn
              tự động tạm dừng khi bạn đang gõ trong ô nhập liệu.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <span className="text-foreground text-xs font-medium">
              Kích hoạt phím tắt
            </span>
            <Switch
              checked={keyboardShortcutsEnabled}
              onCheckedChange={setKeyboardShortcutsEnabled}
              aria-label="Kích hoạt phím tắt toàn cục"
            />
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <SettingsShortcutsTable disabled={!keyboardShortcutsEnabled} />

        <p className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
          <span>Mẹo: Nhấn phím</span>
          <Kbd className="border-border bg-muted text-foreground border px-1.5 font-mono text-[11px]">
            ?
          </Kbd>
          <span>
            ở bất kỳ màn hình nào để bật nhanh bảng tra cứu phím tắt hợp nhất.
          </span>
        </p>
      </CardContent>
    </Card>
  )
}
