"use client"

import * as React from "react"
import Link from "next/link"
import {
  CalendarIcon,
  FlameIcon,
  LayersIcon,
  LibraryIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type {
  DashboardDailyGoal,
  DashboardSrsDueSummary,
  UnifiedDashboardData,
} from "@/lib/dal/dashboard"

export interface DashboardWelcomeBannerProps {
  greeting: string
  streak: UnifiedDashboardData["streak"]
  dailyGoal: DashboardDailyGoal
  srsDue: DashboardSrsDueSummary
  onOpenGoalDialog: () => void
}

export function DashboardWelcomeBanner({
  greeting,
  streak,
  dailyGoal,
  srsDue,
  onOpenGoalDialog,
}: DashboardWelcomeBannerProps) {
  const hasActiveStreak = streak.current > 0

  return (
    <section
      aria-label="Chào mừng và mục tiêu ngày"
      className="border-border from-primary/10 via-card to-card relative overflow-hidden rounded-3xl border bg-gradient-to-br p-5 shadow-xs sm:p-7"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex max-w-2xl flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className="bg-primary/15 text-primary border-transparent font-semibold"
            >
              <SparklesIcon data-icon="inline-start" />
              <span>Nihongo Study · Tổng quan</span>
            </Badge>

            {hasActiveStreak ? (
              <Badge
                variant="warning"
                className="font-semibold"
                title={
                  streak.studiedToday
                    ? "Bạn đã giữ vững chuỗi học hôm nay"
                    : "Hãy học thêm 1 lượt hôm nay để giữ chuỗi!"
                }
              >
                <FlameIcon
                  data-icon="inline-start"
                  className="fill-current"
                />
                <span>Chuỗi {streak.current} ngày liên tiếp</span>
              </Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">
                <FlameIcon data-icon="inline-start" />
                <span>Chưa có chuỗi ngày · Học ngay hôm nay</span>
              </Badge>
            )}

            {streak.longest > 0 ? (
              <Badge variant="outline" className="text-muted-foreground">
                <TrophyIcon data-icon="inline-start" />
                <span>Kỷ lục {streak.longest} ngày</span>
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
              {greeting}! Sẵn sàng chinh phục tiếng Nhật hôm nay?
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {srsDue.totalDue > 0
                ? `Bạn có ${srsDue.totalDue} mục SRS cần ôn tập (${srsDue.vocabDue} Từ vựng, ${srsDue.kanjiDue} Kanji & Từ ghép).`
                : "Tất cả thẻ SRS đến hạn đã được xử lý — bạn có thể học chữ Hán mới hoặc luyện bộ thẻ từ vựng."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <div className="border-border/80 bg-background/70 inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs">
              <TargetIcon className="text-primary size-3.5 shrink-0" />
              <span className="text-muted-foreground">Mục tiêu ngày:</span>
              <span className="text-foreground font-semibold tabular-nums">
                {dailyGoal.dailyCardTarget} thẻ · {dailyGoal.dailyTimeTarget}{" "}
                phút
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenGoalDialog}
              className="rounded-xl text-xs"
            >
              <SlidersHorizontalIcon data-icon="inline-start" />
              <span>Chỉnh mục tiêu</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end xl:flex-row">
          <Button
            render={<Link href="/kanji/flashcards" />}
            nativeButton={false}
            size="default"
            className="rounded-xl"
          >
            <LayersIcon data-icon="inline-start" />
            <span>Ôn Kanji SRS</span>
          </Button>

          <Button
            render={<Link href="/calendar" />}
            nativeButton={false}
            variant="outline"
            size="default"
            className="rounded-xl"
          >
            <CalendarIcon data-icon="inline-start" />
            <span>Lịch ôn tập</span>
          </Button>

          <Button
            render={<Link href="/library" />}
            nativeButton={false}
            variant="secondary"
            size="default"
            className="rounded-xl"
          >
            <LibraryIcon data-icon="inline-start" />
            <span>Thư viện Từ vựng</span>
          </Button>
        </div>
      </div>
    </section>
  )
}
