"use client"

import * as React from "react"
import { CalendarDays } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { formatFullDateVn } from "./calendar-utils"

interface CalendarDayHeaderProps {
  selectedDateStr: string
  isToday: boolean
  isPast: boolean
}

export function CalendarDayHeader({
  selectedDateStr,
  isToday,
  isPast,
}: CalendarDayHeaderProps) {
  const formattedDate = formatFullDateVn(selectedDateStr)

  return (
    <div className="border-border/50 flex items-start justify-between gap-2 border-b pb-3">
      <div className="min-w-0">
        <h3 className="text-foreground flex items-center gap-2 text-base font-bold">
          <CalendarDays className="text-primary size-4 shrink-0" />
          <span>Chi tiết ngày ôn tập</span>
        </h3>
        <p className="text-muted-foreground mt-0.5 text-xs">{formattedDate}</p>
      </div>

      {isToday ? (
        <Badge
          variant="success"
          className="shrink-0 text-[10px] font-bold"
        >
          Hôm nay
        </Badge>
      ) : isPast ? (
        <Badge
          variant="secondary"
          className="shrink-0 text-[10px] font-semibold"
        >
          Đã qua
        </Badge>
      ) : (
        <Badge
          variant="outline"
          className="shrink-0 text-[10px] font-semibold"
        >
          Dự kiến
        </Badge>
      )}
    </div>
  )
}
