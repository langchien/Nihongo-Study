"use client"

import * as React from "react"
import Link from "next/link"
import {
  BookOpenIcon,
  ClockIcon,
  LanguagesIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import type { DashboardRecentSession } from "@/lib/dal/dashboard"
import { APP_TIMEZONE } from "@/lib/srs/streak"

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  if (safe === 0) return "< 1 phút"
  if (safe < 60) return `${safe} giây`
  const mins = Math.floor(safe / 60)
  const remSec = safe % 60
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60)
    const remMin = mins % 60
    return remMin > 0 ? `${hrs}g ${remMin}p` : `${hrs} giờ`
  }
  return remSec > 0 && mins < 10 ? `${mins}p ${remSec}s` : `${mins} phút`
}

function formatSessionDate(isoDate: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: APP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  }).format(date)
}

export interface RecentSessionCardProps {
  session: DashboardRecentSession
}

export function RecentSessionCard({ session }: RecentSessionCardProps) {
  const isKanji = session.domain === "KANJI"
  const scoreVariant =
    session.score >= 80
      ? "success"
      : session.score >= 50
        ? "warning"
        : "destructive"

  const inner = (
    <div className="border-border bg-card hover:border-primary/40 flex h-full flex-col justify-between gap-3 rounded-2xl border p-4 shadow-2xs transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="secondary"
              className={
                isKanji
                  ? "bg-primary/12 text-primary border-transparent text-[10px]"
                  : "bg-info-subtle text-info-foreground border-transparent text-[10px]"
              }
            >
              {isKanji ? (
                <LanguagesIcon data-icon="inline-start" />
              ) : (
                <BookOpenIcon data-icon="inline-start" />
              )}
              <span>{isKanji ? "Kanji" : "Từ vựng"}</span>
            </Badge>
            <Badge variant="outline" className="text-[10px]">
              {session.modeLabel}
            </Badge>
          </div>
          <p className="text-foreground truncate text-xs font-semibold">
            {session.targetLabel}
          </p>
        </div>

        <Badge variant={scoreVariant} className="shrink-0 tabular-nums">
          {session.score}%
        </Badge>
      </div>

      <div className="border-border/60 text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px] tabular-nums">
        <span>{formatSessionDate(session.startedAt)}</span>
        <span className="inline-flex items-center gap-2">
          <span>
            {session.correctCards}/{session.totalCards} đúng
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1">
            <ClockIcon className="size-3" />
            <span>{formatDuration(session.durationSeconds)}</span>
          </span>
        </span>
      </div>
    </div>
  )

  if (session.targetHref) {
    return (
      <Link href={session.targetHref} className="block h-full">
        {inner}
      </Link>
    )
  }

  return inner
}
