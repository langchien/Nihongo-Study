"use client"

import * as React from "react"
import Link from "next/link"
import { BookOpen, Clock, FolderOpen, Gauge } from "lucide-react"
import { cn } from "@/lib/utils"
import type { CalendarDueItem } from "@/lib/dal/calendar"
import { ITEM_TYPE_META, SRS_STATUS_META } from "./calendar-utils"

interface CalendarCardItemProps {
  item: CalendarDueItem
}

export function CalendarCardItem({ item }: CalendarCardItemProps) {
  const statusMeta = SRS_STATUS_META[item.status]
  const typeMeta = ITEM_TYPE_META[item.itemType]
  const isKanjiDomain = item.domain === "kanji"

  return (
    <div className="border-border/60 bg-muted/20 hover:bg-muted/40 flex flex-col gap-2 rounded-2xl border p-3 transition-colors">
      {/* Hàng 1: Loại thẻ + JLPT + Trạng thái SM-2 */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
              typeMeta.className
            )}
          >
            {typeMeta.label}
          </span>

          {item.jlptLevel && (
            <span className="border-border bg-background text-muted-foreground inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold">
              {item.jlptLevel}
            </span>
          )}

          {item.isOverdue && (
            <span className="inline-flex items-center rounded-md border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
              Quá hạn
            </span>
          )}
        </div>

        <span
          className={cn(
            "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
            statusMeta.className
          )}
        >
          {statusMeta.label}
        </span>
      </div>

      {/* Hàng 2: Nội dung chính + phụ (Từ vựng: đọc Kana; Kanji/Từ ghép: Hán Việt thuần KHÔNG Kana) */}
      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-baseline gap-2">
          <span
            className={cn(
              "font-japanese text-foreground font-bold",
              item.itemType === "KANJI" ? "text-xl leading-none" : "text-sm"
            )}
          >
            {item.primaryText}
          </span>

          {item.secondaryText &&
            (isKanjiDomain ? (
              <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-amber-700 dark:text-amber-300">
                {item.secondaryText}
              </span>
            ) : (
              <span className="font-japanese text-muted-foreground text-xs">
                ({item.secondaryText})
              </span>
            ))}
        </div>

        <p className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
          {item.meaning}
        </p>
      </div>

      {/* Hàng 3: Nguồn bộ thẻ / bài học + Thông số SM-2 (interval, easeFactor) */}
      <div className="text-muted-foreground border-border/40 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-1.5 text-[10px]">
        <div className="flex min-w-0 items-center gap-1">
          {isKanjiDomain ? (
            <BookOpen className="size-3 shrink-0 text-amber-500" />
          ) : (
            <FolderOpen className="size-3 shrink-0 text-sky-500" />
          )}

          {item.sourceHref ? (
            <Link
              href={item.sourceHref}
              className="hover:text-foreground truncate underline-offset-2 hover:underline"
              title={item.sourceLabel}
            >
              {item.sourceLabel}
            </Link>
          ) : (
            <span className="truncate" title={item.sourceLabel}>
              {item.sourceLabel}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
          <span
            className="inline-flex items-center gap-0.5"
            title="Chu kỳ lặp lại hiện tại"
          >
            <Clock className="size-3" />
            {item.intervalLabel}
          </span>
          <span
            className="inline-flex items-center gap-0.5"
            title="Hệ số dễ (Ease Factor)"
          >
            <Gauge className="size-3" />
            EF {item.easeFactor.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  )
}
