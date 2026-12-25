"use client"

import * as React from "react"

const SHORTCUT_HINTS = [
  { key: "Space", label: "Lật thẻ" },
  { key: "1–4", label: "Quên / Khó / Được / Dễ" },
  { key: "Z", label: "Hoàn tác" },
  { key: "← / →", label: "Xem lại" },
  { key: "A", label: "Phát âm" },
  { key: "S", label: "Trộn" },
  { key: "R", label: "Đảo mặt" },
]

export function FlashcardShortcutsCheatsheet() {
  return (
    <div className="border-border/40 text-muted-foreground mx-auto flex w-full max-w-2xl flex-wrap items-center justify-center gap-3 border-t pt-3 text-[11px]">
      {SHORTCUT_HINTS.map((h) => (
        <span key={h.key}>
          <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-[10px]">
            {h.key}
          </kbd>{" "}
          {h.label}
        </span>
      ))}
    </div>
  )
}
