"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import type {
  CalendarDomainFilter,
  CalendarForecastDay,
} from "@/lib/dal/calendar"
import {
  CALENDAR_DAY_SHORT,
  formatShortDateVn,
  getDayOfWeekUtc,
} from "./calendar-utils"

interface CalendarForecastItemProps {
  item: CalendarForecastDay
  isToday: boolean
  isSelected: boolean
  domain: CalendarDomainFilter
  maxDayTotal: number
  onSelect: (date: string) => void
}

export function CalendarForecastItem({
  item,
  isToday,
  isSelected,
  domain,
  maxDayTotal,
  onSelect,
}: CalendarForecastItemProps) {
  const hasDue = item.totalCount > 0
  const dayLabel = CALENDAR_DAY_SHORT[getDayOfWeekUtc(item.date)] ?? ""
  const dateShort = formatShortDateVn(item.date)

  const vocabPct =
    maxDayTotal > 0 ? Math.round((item.vocabCount / maxDayTotal) * 100) : 0
  const kanjiPct =
    maxDayTotal > 0 ? Math.round((item.kanjiCount / maxDayTotal) * 100) : 0

  return (
    <button
      type="button"
      onClick={() => onSelect(item.date)}
      className={cn(
        "flex cursor-pointer flex-col items-center justify-between gap-2 rounded-2xl border p-3 text-center transition-all",
        isSelected
          ? "border-primary bg-primary/10 ring-primary/30 shadow-xs ring-1"
          : isToday
            ? "border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-500"
            : "border-border/60 bg-muted/20 hover:border-border hover:bg-muted/40"
      )}
    >
      <div className="flex w-full items-center justify-between text-[11px]">
        <span
          className={cn(
            "font-bold",
            isToday
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-muted-foreground"
          )}
        >
          {isToday ? "Hôm nay" : dayLabel}
        </span>
        <span className="text-muted-foreground text-[10px] tabular-nums">
          {dateShort}
        </span>
      </div>

      <div className="flex flex-col items-center">
        <span
          className={cn(
            "text-xl leading-none font-black tabular-nums",
            hasDue && isToday && "text-emerald-600 dark:text-emerald-400",
            hasDue && !isToday && "text-foreground",
            !hasDue && "text-muted-foreground/50"
          )}
        >
          {item.totalCount}
        </span>
        <span className="text-muted-foreground mt-0.5 text-[10px]">thẻ</span>
      </div>

      {/* Thanh phân tách tỷ trọng Từ vựng / Kanji */}
      <div className="flex w-full flex-col gap-1">
        <div className="bg-muted flex h-1.5 w-full overflow-hidden rounded-full">
          {item.vocabCount > 0 && (
            <div
              className="h-full bg-sky-500 transition-all"
              style={{ width: `${Math.max(vocabPct, 10)}%` }}
            />
          )}
          {item.kanjiCount > 0 && (
            <div
              className="h-full bg-amber-500 transition-all"
              style={{ width: `${Math.max(kanjiPct, 10)}%` }}
            />
          )}
        </div>

        {domain === "all" && hasDue ? (
          <div className="flex items-center justify-center gap-2 text-[10px] font-semibold tabular-nums">
            <span className="text-sky-600 dark:text-sky-400">
              TV {item.vocabCount}
            </span>
            <span className="text-muted-foreground/40">·</span>
            <span className="text-amber-600 dark:text-amber-400">
              KJ {item.kanjiCount}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground/70 text-[10px]">
            {item.overdueCount > 0
              ? `Gồm ${item.overdueCount} quá hạn`
              : hasDue
                ? domain === "vocab"
                  ? "Từ vựng"
                  : "Kanji & Từ ghép"
                : "Trống"}
          </span>
        )}
      </div>
    </button>
  )
}
