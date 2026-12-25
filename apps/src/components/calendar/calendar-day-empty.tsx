"use client"

import * as React from "react"
import { CheckCircle2, History } from "lucide-react"

interface CalendarDayEmptyProps {
  isPast?: boolean
  isToday?: boolean
}

export function CalendarDayEmpty({
  isPast = false,
  isToday = false,
}: CalendarDayEmptyProps) {
  return (
    <div className="border-border/60 bg-muted/10 flex flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-10 text-center">
      {isPast ? (
        <History className="text-muted-foreground mb-2 size-8 opacity-60" />
      ) : (
        <CheckCircle2 className="mb-2 size-8 text-emerald-500 opacity-70" />
      )}
      <p className="text-foreground text-xs font-semibold">
        {isPast
          ? "Ngày đã qua không còn thẻ chờ."
          : isToday
            ? "Bạn đã hoàn thành lịch ôn hôm nay!"
            : "Không có thẻ nào đến hạn vào ngày này."}
      </p>
      <p className="text-muted-foreground mt-1 max-w-[260px] text-[11px] leading-relaxed">
        {isPast
          ? "Mọi thẻ quá hạn từ các ngày trước đã được tự động gộp vào Hôm nay để bạn ưu tiên ôn tập."
          : "Hệ thống SM-2 sẽ tự động xếp lịch khi bạn học thêm thẻ Từ vựng hoặc Kanji mới."}
      </p>
    </div>
  )
}
