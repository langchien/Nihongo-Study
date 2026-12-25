"use client"

import * as React from "react"
import Link from "next/link"
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckCircle2,
  Flame,
  Languages,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type {
  CalendarDomainFilter,
  CalendarTodaySummary,
} from "@/lib/dal/calendar"
import { CALENDAR_DOMAIN_OPTIONS } from "./calendar-utils"

interface CalendarHeaderProps {
  todaySummary: CalendarTodaySummary
  domain: CalendarDomainFilter
  isLoading: boolean
  onChangeDomain: (domain: CalendarDomainFilter) => void
}

export function CalendarHeader({
  todaySummary,
  domain,
  isLoading,
  onChangeDomain,
}: CalendarHeaderProps) {
  const {
    totalDue,
    overdueCount,
    vocabDueCount,
    kanjiDueCount,
    cardsStudiedToday,
    dailyCardTarget,
  } = todaySummary

  const progressPct =
    dailyCardTarget > 0
      ? Math.min(100, Math.round((cardsStudiedToday / dailyCardTarget) * 100))
      : 0

  return (
    <div className="flex flex-col gap-5">
      {/* Hàng 1: Tiêu đề + 2 nút hành động ôn tập thực tế */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="text-foreground flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <CalendarIcon className="text-primary size-7 shrink-0" />
            <span>Lịch ôn tập SRS</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
            Hợp nhất lịch lặp lại ngắt quãng SM-2 cho cả Từ vựng và Kanji Hán
            Việt (múi giờ Việt Nam).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {vocabDueCount > 0 ? (
            <Button
              render={<Link href="/study/session/flashcard?mode=due" />}
              nativeButton={false}
              className="h-9 gap-2 rounded-xl bg-sky-600 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600"
            >
              <BookOpen className="size-4" />
              <span>Ôn {vocabDueCount} thẻ Từ vựng đến hạn</span>
            </Button>
          ) : (
            <Button
              disabled
              variant="outline"
              className="h-9 gap-2 rounded-xl px-3.5 text-xs font-semibold"
            >
              <BookOpen className="size-4" />
              <span>Ôn 0 thẻ Từ vựng đến hạn</span>
            </Button>
          )}

          {kanjiDueCount > 0 ? (
            <Button
              render={<Link href="/kanji/flashcards" />}
              nativeButton={false}
              className="h-9 gap-2 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-amber-700 dark:bg-amber-500 dark:text-amber-950 dark:hover:bg-amber-400"
            >
              <Languages className="size-4" />
              <span>Ôn {kanjiDueCount} thẻ Kanji đến hạn</span>
            </Button>
          ) : (
            <Button
              disabled
              variant="outline"
              className="h-9 gap-2 rounded-xl px-3.5 text-xs font-semibold"
            >
              <Languages className="size-4" />
              <span>Ôn 0 thẻ Kanji đến hạn</span>
            </Button>
          )}
        </div>
      </div>

      {/* Hàng 2: Bộ lọc mảng + Tóm tắt tiến độ hôm nay */}
      <div className="border-border bg-card flex flex-col justify-between gap-3 rounded-2xl border p-3.5 shadow-2xs sm:flex-row sm:items-center">
        <Tabs
          value={domain}
          onValueChange={(value) => {
            if (value === "all" || value === "vocab" || value === "kanji") {
              onChangeDomain(value)
            }
          }}
        >
          <TabsList className="h-9 rounded-xl p-1">
            {CALENDAR_DOMAIN_OPTIONS.map((opt) => {
              const badgeCount =
                opt.value === "all"
                  ? totalDue
                  : opt.value === "vocab"
                    ? vocabDueCount
                    : kanjiDueCount

              return (
                <TabsTrigger
                  key={opt.value}
                  value={opt.value}
                  disabled={isLoading}
                  className="gap-1.5 rounded-lg px-3 text-xs font-semibold"
                >
                  <span>{opt.label}</span>
                  <span className="bg-muted-foreground/15 text-foreground rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                    {badgeCount}
                  </span>
                </TabsTrigger>
              )
            })}
          </TabsList>
        </Tabs>

        <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="text-primary size-3.5" />
            <span>
              Đã ôn hôm nay:{" "}
              <strong className="text-foreground tabular-nums">
                {cardsStudiedToday}/{dailyCardTarget}
              </strong>{" "}
              ({progressPct}%)
            </span>
          </div>

          {overdueCount > 0 && (
            <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
              <Flame className="size-3.5" />
              <span>
                Quá hạn:{" "}
                <strong className="tabular-nums">{overdueCount}</strong> thẻ
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
