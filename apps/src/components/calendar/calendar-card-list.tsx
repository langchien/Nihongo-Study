"use client"

import * as React from "react"
import { Skeleton } from "@/components/ui/skeleton"
import type { CalendarDueItem } from "@/lib/dal/calendar"
import { CalendarCardItem } from "./calendar-card-item"
import { CalendarDayEmpty } from "./calendar-day-empty"

interface CalendarCardListProps {
  items: CalendarDueItem[]
  isLoading: boolean
  isPast: boolean
  isToday: boolean
}

export function CalendarCardList({
  items,
  isLoading,
  isPast,
  isToday,
}: CalendarCardListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="border-border/50 bg-muted/20 flex flex-col gap-2 rounded-2xl border p-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-16 rounded-md" />
              <Skeleton className="h-4 w-14 rounded-md" />
            </div>
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-3.5 w-full rounded-md" />
          </div>
        ))}
      </div>
    )
  }

  if (!items || items.length === 0) {
    return <CalendarDayEmpty isPast={isPast} isToday={isToday} />
  }

  return (
    <div className="flex max-h-[380px] flex-col gap-2 overflow-y-auto pr-1">
      {items.map((item) => (
        <CalendarCardItem key={item.id} item={item} />
      ))}
    </div>
  )
}
