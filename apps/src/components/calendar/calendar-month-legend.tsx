"use client"

import * as React from "react"
import type { CalendarDomainFilter } from "@/lib/dal/calendar"

interface CalendarMonthLegendProps {
  totalDueInMonth: number
  totalVocabInMonth: number
  totalKanjiInMonth: number
  domain: CalendarDomainFilter
}

export function CalendarMonthLegend({
  totalDueInMonth,
  totalVocabInMonth,
  totalKanjiInMonth,
  domain,
}: CalendarMonthLegendProps) {
  return (
    <div className="border-border/50 text-muted-foreground flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-emerald-500" />
          <span>Hôm nay</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-sky-500" />
          <span>Từ vựng</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-amber-500" />
          <span>Kanji & Từ ghép</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="bg-primary size-2.5 rounded-full" />
          <span>Đang chọn</span>
        </div>
      </div>

      <span className="text-foreground font-semibold tabular-nums">
        Tháng này: {totalDueInMonth} thẻ
        {domain === "all" && totalDueInMonth > 0 && (
          <span className="text-muted-foreground font-normal">
            {" "}
            ({totalVocabInMonth} Từ vựng · {totalKanjiInMonth} Kanji)
          </span>
        )}
      </span>
    </div>
  )
}
