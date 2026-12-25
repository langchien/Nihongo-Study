"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import type { CalendarDomainFilter } from "@/lib/dal/calendar"
import type { CalendarGridCell } from "./calendar-utils"

interface CalendarMonthCellProps {
  cell: CalendarGridCell
  isSelected: boolean
  domain: CalendarDomainFilter
  onSelect: (date: string) => void
}

export function CalendarMonthCell({
  cell,
  isSelected,
  domain,
  onSelect,
}: CalendarMonthCellProps) {
  const hasDue = cell.totalCount > 0

  return (
    <button
      type="button"
      disabled={!cell.isCurrentMonth}
      onClick={() => {
        if (cell.isCurrentMonth) {
          onSelect(cell.dateStr)
        }
      }}
      className={cn(
        "relative flex min-h-[78px] flex-col items-stretch justify-between rounded-2xl border p-2 text-left transition-all sm:min-h-[86px]",
        !cell.isCurrentMonth &&
          "cursor-default border-transparent bg-transparent opacity-30",
        cell.isCurrentMonth && "cursor-pointer",
        cell.isCurrentMonth &&
          (isSelected
            ? "border-primary bg-primary/10 ring-primary shadow-xs ring-1"
            : cell.isToday
              ? "border-emerald-500/50 bg-emerald-500/5 hover:border-emerald-500"
              : "border-border/50 bg-card hover:bg-muted/40")
      )}
    >
      <div className="flex w-full items-center justify-between gap-1">
        <span
          className={cn(
            "text-xs font-bold tabular-nums",
            cell.isToday &&
              "text-emerald-600 underline decoration-2 underline-offset-4 dark:text-emerald-400",
            !cell.isToday && cell.isCurrentMonth && "text-foreground",
            !cell.isToday && !cell.isCurrentMonth && "text-muted-foreground"
          )}
        >
          {cell.dayNum}
        </span>

        {cell.isCurrentMonth && cell.isToday && (
          <span
            className={cn(
              "size-2 rounded-full",
              cell.overdueCount > 0 ? "bg-rose-500" : "bg-emerald-500"
            )}
            title={
              cell.overdueCount > 0
                ? `Có ${cell.overdueCount} thẻ quá hạn`
                : "Hôm nay"
            }
          />
        )}
      </div>

      {cell.isCurrentMonth && hasDue && (
        <div className="mt-1 flex flex-col gap-1">
          <div
            className={cn(
              "inline-flex w-fit items-center justify-center rounded-lg px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
              cell.isToday
                ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950"
                : "bg-primary/12 text-primary"
            )}
          >
            {cell.totalCount} thẻ
          </div>

          {domain === "all" && (cell.vocabCount > 0 || cell.kanjiCount > 0) && (
            <div className="hidden flex-wrap items-center gap-1 sm:flex">
              {cell.vocabCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/12 px-1 py-0.2 text-[9px] font-semibold text-sky-700 tabular-nums dark:text-sky-300">
                  <span className="size-1.5 rounded-full bg-sky-500" />
                  {cell.vocabCount}
                </span>
              )}
              {cell.kanjiCount > 0 && (
                <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/12 px-1 py-0.2 text-[9px] font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                  <span className="size-1.5 rounded-full bg-amber-500" />
                  {cell.kanjiCount}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </button>
  )
}
