"use client"

import * as React from "react"
import type {
  CalendarDayDetailData,
  CalendarTodaySummary,
} from "@/lib/dal/calendar"
import { CalendarDayHeader } from "./calendar-day-header"
import { CalendarDayStats } from "./calendar-day-stats"
import { CalendarCardList } from "./calendar-card-list"
import { CalendarDayAction } from "./calendar-day-action"

interface CalendarDayDetailPanelProps {
  selectedDateStr: string
  dayDetail: CalendarDayDetailData
  todaySummary: CalendarTodaySummary
  isLoading: boolean
  onGoToday: () => void
}

export function CalendarDayDetailPanel({
  selectedDateStr,
  dayDetail,
  todaySummary,
  isLoading,
  onGoToday,
}: CalendarDayDetailPanelProps) {
  return (
    <div className="border-border bg-card flex flex-col justify-between rounded-3xl border p-5 shadow-2xs sm:p-6">
      <div className="flex flex-col gap-4">
        <CalendarDayHeader
          selectedDateStr={selectedDateStr}
          isToday={dayDetail.isToday}
          isPast={dayDetail.isPast}
        />

        <CalendarDayStats
          totalCount={dayDetail.totalCount}
          overdueCount={dayDetail.overdueCount}
          vocabCount={dayDetail.vocabCount}
          kanjiCount={dayDetail.kanjiCount}
          isToday={dayDetail.isToday}
        />

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-foreground text-xs font-bold">
              Danh sách thẻ đến hạn ({dayDetail.items.length})
            </span>
            {dayDetail.isToday && (
              <span className="text-muted-foreground text-[10px]">
                Ưu tiên quá hạn & khó trước
              </span>
            )}
          </div>

          <CalendarCardList
            items={dayDetail.items}
            isLoading={isLoading}
            isPast={dayDetail.isPast}
            isToday={dayDetail.isToday}
          />
        </div>
      </div>

      <CalendarDayAction
        isToday={dayDetail.isToday}
        selectedDateStr={selectedDateStr}
        vocabDueTodayCount={todaySummary.vocabDueCount}
        kanjiDueTodayCount={todaySummary.kanjiDueCount}
        selectedDayItems={dayDetail.items}
        onGoToday={onGoToday}
      />
    </div>
  )
}
