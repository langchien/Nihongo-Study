"use client"

import * as React from "react"
import Link from "next/link"
import { BookOpen, CalendarCheck, Languages, Play } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { CalendarDueItem } from "@/lib/dal/calendar"
import { formatShortDateVn } from "./calendar-utils"

interface CalendarDayActionProps {
  isToday: boolean
  selectedDateStr: string
  vocabDueTodayCount: number
  kanjiDueTodayCount: number
  selectedDayItems: CalendarDueItem[]
  onGoToday: () => void
}

const MAX_EARLY_STUDY_IDS = 60

export function CalendarDayAction({
  isToday,
  selectedDateStr,
  vocabDueTodayCount,
  kanjiDueTodayCount,
  selectedDayItems,
  onGoToday,
}: CalendarDayActionProps) {
  if (isToday) {
    return (
      <div className="border-border/50 mt-4 flex flex-col gap-2 border-t pt-4">
        {vocabDueTodayCount > 0 ? (
          <Button
            render={<Link href="/study/session/flashcard?mode=due" />}
            nativeButton={false}
            className="h-10 w-full gap-2 rounded-2xl bg-sky-600 text-xs font-bold text-white shadow-xs hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600"
          >
            <BookOpen className="size-4" />
            <span>Ôn {vocabDueTodayCount} thẻ Từ vựng đến hạn</span>
          </Button>
        ) : (
          <Button
            disabled
            variant="outline"
            className="h-10 w-full gap-2 rounded-2xl text-xs font-semibold"
          >
            <BookOpen className="size-4" />
            <span>Ôn 0 thẻ Từ vựng đến hạn</span>
          </Button>
        )}

        {kanjiDueTodayCount > 0 ? (
          <Button
            render={<Link href="/kanji/flashcards" />}
            nativeButton={false}
            className="h-10 w-full gap-2 rounded-2xl bg-amber-600 text-xs font-bold text-white shadow-xs hover:bg-amber-700 dark:bg-amber-500 dark:text-amber-950 dark:hover:bg-amber-400"
          >
            <Languages className="size-4" />
            <span>Ôn {kanjiDueTodayCount} thẻ Kanji đến hạn</span>
          </Button>
        ) : (
          <Button
            disabled
            variant="outline"
            className="h-10 w-full gap-2 rounded-2xl text-xs font-semibold"
          >
            <Languages className="size-4" />
            <span>Ôn 0 thẻ Kanji đến hạn</span>
          </Button>
        )}
      </div>
    )
  }

  // Ngày khác hôm nay: hỗ trợ ôn trước các thẻ Từ vựng trong ngày dự kiến hoặc quay về Hôm nay
  const vocabCardIds = selectedDayItems
    .filter((item) => item.itemType === "CARD")
    .map((item) => item.entityId)
    .slice(0, MAX_EARLY_STUDY_IDS)

  const earlyStudyHref =
    vocabCardIds.length > 0
      ? `/study/session/flashcard?cardIds=${encodeURIComponent(vocabCardIds.join(","))}&scopeLabel=${encodeURIComponent(`Ôn sớm ngày ${formatShortDateVn(selectedDateStr)}`)}`
      : null

  return (
    <div className="border-border/50 mt-4 flex flex-col gap-2 border-t pt-4">
      {earlyStudyHref && (
        <Button
          render={<Link href={earlyStudyHref} />}
          nativeButton={false}
          variant="secondary"
          className="h-10 w-full gap-2 rounded-2xl text-xs font-semibold"
        >
          <Play className="size-3.5 fill-current" />
          <span>Ôn trước {vocabCardIds.length} thẻ Từ vựng ngày này</span>
        </Button>
      )}

      <Button
        variant="outline"
        onClick={onGoToday}
        className="h-10 w-full gap-2 rounded-2xl text-xs font-semibold"
      >
        <CalendarCheck className="size-4" />
        <span>Quay lại lịch Hôm nay</span>
      </Button>
    </div>
  )
}
