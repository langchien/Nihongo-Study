"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import type {
  CalendarDomainFilter,
  CalendarMonthData,
} from "@/lib/dal/calendar"
import { CALENDAR_DAY_SHORT, type CalendarGridCell } from "./calendar-utils"
import { CalendarMonthNav } from "./calendar-month-nav"
import { CalendarMonthCell } from "./calendar-month-cell"
import { CalendarMonthLegend } from "./calendar-month-legend"

interface CalendarMonthGridProps {
  currentYear: number
  currentMonth: number
  domain: CalendarDomainFilter
  isPending: boolean
  calendarCells: CalendarGridCell[]
  selectedDateStr: string
  monthData: CalendarMonthData
  onSelectDate: (date: string) => void
  onPrevMonth: () => void
  onNextMonth: () => void
  onGoToday: () => void
}

export function CalendarMonthGrid({
  currentYear,
  currentMonth,
  domain,
  isPending,
  calendarCells,
  selectedDateStr,
  monthData,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onGoToday,
}: CalendarMonthGridProps) {
  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-5 shadow-2xs sm:p-6 lg:col-span-2">
      <CalendarMonthNav
        currentYear={currentYear}
        currentMonth={currentMonth}
        isPending={isPending}
        onPrevMonth={onPrevMonth}
        onNextMonth={onNextMonth}
        onGoToday={onGoToday}
      />

      <div
        className={cn(
          "grid grid-cols-7 gap-1.5 text-center transition-opacity",
          isPending && "pointer-events-none opacity-55"
        )}
      >
        {CALENDAR_DAY_SHORT.map((day) => (
          <div
            key={day}
            className="text-muted-foreground py-1 text-xs font-bold uppercase"
          >
            {day}
          </div>
        ))}

        {calendarCells.map((cell, idx) => (
          <CalendarMonthCell
            key={`${cell.dateStr}-${idx}`}
            cell={cell}
            isSelected={cell.dateStr === selectedDateStr}
            domain={domain}
            onSelect={onSelectDate}
          />
        ))}
      </div>

      <CalendarMonthLegend
        totalDueInMonth={monthData.totalDueInMonth}
        totalVocabInMonth={monthData.totalVocabInMonth}
        totalKanjiInMonth={monthData.totalKanjiInMonth}
        domain={domain}
      />
    </div>
  )
}
