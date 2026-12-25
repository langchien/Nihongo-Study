"use client"

import * as React from "react"

interface CalendarDayStatsProps {
  totalCount: number
  overdueCount: number
  vocabCount: number
  kanjiCount: number
  isToday: boolean
}

export function CalendarDayStats({
  totalCount,
  overdueCount,
  vocabCount,
  kanjiCount,
  isToday,
}: CalendarDayStatsProps) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <div className="bg-muted/30 border-border/50 rounded-2xl border p-3">
        <span className="text-muted-foreground text-[11px] font-medium">
          Tổng thẻ đến hạn
        </span>
        <div className="text-foreground mt-0.5 text-xl font-black tabular-nums">
          {totalCount}
        </div>
        {isToday && overdueCount > 0 ? (
          <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
            Gồm {overdueCount} thẻ quá hạn
          </span>
        ) : (
          <span className="text-muted-foreground text-[10px]">
            {isToday ? "Không có thẻ quá hạn" : "Theo lịch SM-2"}
          </span>
        )}
      </div>

      <div className="bg-muted/30 border-border/50 flex flex-col justify-between rounded-2xl border p-3">
        <span className="text-muted-foreground text-[11px] font-medium">
          Phân bổ theo mảng
        </span>
        <div className="mt-1 flex flex-col gap-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sky-700 dark:text-sky-300">
              <span className="size-2 rounded-full bg-sky-500" />
              Từ vựng
            </span>
            <strong className="text-foreground tabular-nums">
              {vocabCount}
            </strong>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
              <span className="size-2 rounded-full bg-amber-500" />
              Kanji
            </span>
            <strong className="text-foreground tabular-nums">
              {kanjiCount}
            </strong>
          </div>
        </div>
      </div>
    </div>
  )
}
