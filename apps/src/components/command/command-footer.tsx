"use client"

import * as React from "react"
import { ArrowRight } from "lucide-react"
import { Kbd } from "@/components/ui/kbd"

export function CommandFooter() {
  return (
    <div className="border-border/60 bg-muted/30 text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-[11px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1">
          <Kbd className="h-4 min-w-4 px-1 text-[10px]">↑</Kbd>
          <Kbd className="h-4 min-w-4 px-1 text-[10px]">↓</Kbd>
          <span>chọn</span>
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <Kbd className="h-4 px-1 text-[10px]">Enter</Kbd>
          <span>mở</span>
        </span>
        <span aria-hidden="true">·</span>
        <span className="inline-flex items-center gap-1">
          <Kbd className="h-4 px-1 text-[10px]">Esc</Kbd>
          <span>đóng</span>
        </span>
      </div>
      <div className="flex items-center gap-1">
        <span>Nihongo Study Search</span>
        <ArrowRight className="size-3" />
      </div>
    </div>
  )
}
