"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import type {
  CalendarDomainFilter,
  CalendarForecastDay,
} from "@/lib/dal/calendar"
import { CalendarForecastItem } from "./calendar-forecast-item"

interface CalendarForecastBarProps {
  forecast: CalendarForecastDay[]
  todayStr: string
  domain: CalendarDomainFilter
  selectedDateStr: string
  onSelectDate: (date: string) => void
}

export function CalendarForecastBar({
  forecast,
  todayStr,
  domain,
  selectedDateStr,
  onSelectDate,
}: CalendarForecastBarProps) {
  if (!forecast || forecast.length === 0) {
    return null
  }

  let totalForecast = 0
  let totalVocab = 0
  let totalKanji = 0
  let maxDayTotal = 0

  for (const item of forecast) {
    totalForecast += item.totalCount
    totalVocab += item.vocabCount
    totalKanji += item.kanjiCount
    if (item.totalCount > maxDayTotal) {
      maxDayTotal = item.totalCount
    }
  }

  return (
    <div className="border-border bg-card flex flex-col gap-3.5 rounded-3xl border p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-muted-foreground flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
          <Clock className="text-primary size-3.5" />
          <span>Dự báo lịch ôn 7 ngày tới</span>
        </h2>

        <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-[11px]">
          <span>
            Tổng cộng:{" "}
            <strong className="text-foreground tabular-nums">
              {totalForecast}
            </strong>{" "}
            thẻ
          </span>
          {domain === "all" && (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-sky-500" />
                Từ vựng:{" "}
                <strong className="text-foreground tabular-nums">
                  {totalVocab}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-amber-500" />
                Kanji:{" "}
                <strong className="text-foreground tabular-nums">
                  {totalKanji}
                </strong>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {forecast.map((item) => (
          <CalendarForecastItem
            key={item.date}
            item={item}
            isToday={item.date === todayStr}
            isSelected={selectedDateStr === item.date}
            domain={domain}
            maxDayTotal={maxDayTotal}
            onSelect={onSelectDate}
          />
        ))}
      </div>
    </div>
  )
}
