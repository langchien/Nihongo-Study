"use client"

import * as React from "react"
import { BookOpenCheck, Clock, Flame, Target } from "lucide-react"
import type { HeatmapCell, OverviewKpiSummary } from "@/lib/dal/stats"
import { StatsKpiCard } from "./stats-kpi-card"
import { StatsHeatmapTab } from "./stats-heatmap-tab"
import { formatDurationFromSeconds } from "./stats-formatters"

export interface StatsOverviewTabProps {
  overview: OverviewKpiSummary
  heatmapData: HeatmapCell[]
  heatmapYear: string
  isHeatmapPending: boolean
  onYearChange: (year: string) => void
}

export function StatsOverviewTab({
  overview,
  heatmapData,
  heatmapYear,
  isHeatmapPending,
  onYearChange,
}: StatsOverviewTabProps) {
  const { weeklyComparison } = overview

  return (
    <div className="flex flex-col gap-6">
      {/* Khối 1: 4 thẻ KPI Tổng quan toàn thời gian */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border-border bg-card rounded-3xl border p-5 shadow-2xs">
          <StatsKpiCard
            label="Streak hiện tại"
            value={overview.currentStreak}
            unit="ngày"
            icon={<Flame className="size-4 text-amber-500" />}
            valueClassName="text-amber-500"
            previousSubtext={
              <span>
                Kỷ lục dài nhất:{" "}
                <strong className="text-foreground">
                  {overview.longestStreak} ngày
                </strong>
              </span>
            }
          />
        </div>

        <div className="border-border bg-card rounded-3xl border p-5 shadow-2xs">
          <StatsKpiCard
            label="Tổng thẻ đã học"
            value={overview.totalCardsStudied.toLocaleString("vi-VN")}
            unit="thẻ"
            icon={<BookOpenCheck className="text-primary size-4" />}
            previousSubtext={
              <span>
                Từ vựng:{" "}
                <strong className="text-foreground">
                  {overview.totalVocabStudied.toLocaleString("vi-VN")}
                </strong>{" "}
                · Kanji:{" "}
                <strong className="text-foreground">
                  {overview.totalKanjiStudied.toLocaleString("vi-VN")}
                </strong>
              </span>
            }
          />
        </div>

        <div className="border-border bg-card rounded-3xl border p-5 shadow-2xs">
          <StatsKpiCard
            label="Tổng thời gian học"
            value={formatDurationFromSeconds(overview.totalTimeSpentSeconds)}
            icon={<Clock className="size-4 text-blue-500" />}
            previousSubtext={
              <span>
                Hoạt động trong{" "}
                <strong className="text-foreground">
                  {overview.activeDaysTotal} ngày
                </strong>
              </span>
            }
          />
        </div>

        <div className="border-border bg-card rounded-3xl border p-5 shadow-2xs">
          <StatsKpiCard
            label="Độ chính xác & Phiên học"
            value={`${overview.averageAccuracy}%`}
            icon={<Target className="size-4 text-emerald-500" />}
            valueClassName="text-emerald-500"
            previousSubtext={
              <span>
                <strong className="text-foreground">
                  {overview.totalSessions.toLocaleString("vi-VN")} phiên
                </strong>{" "}
                (Từ vựng: {overview.vocabSessions} · Kanji:{" "}
                {overview.kanjiSessions})
              </span>
            }
          />
        </div>
      </div>

      {/* Khối 2: So sánh 7 ngày qua vs Tuần trước */}
      <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
          <h3 className="text-foreground text-sm font-bold">
            Hiệu suất 7 ngày qua so với tuần trước
          </h3>
          <span className="text-muted-foreground text-xs">
            Tự động tổng hợp cả Từ vựng & Kanji theo múi giờ Việt Nam
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsKpiCard
            label="Thẻ đã học 7 ngày qua"
            value={weeklyComparison.thisWeek.cardsStudied.toLocaleString(
              "vi-VN"
            )}
            unit="thẻ"
            growthPercent={weeklyComparison.growth.cardsStudiedPercent}
            previousSubtext={
              <span>
                Từ vựng: {weeklyComparison.thisWeek.vocabStudied} · Kanji:{" "}
                {weeklyComparison.thisWeek.kanjiStudied} (Tuần trước:{" "}
                {weeklyComparison.lastWeek.cardsStudied})
              </span>
            }
          />

          <StatsKpiCard
            label="Thời gian học 7 ngày"
            value={formatDurationFromSeconds(
              weeklyComparison.thisWeek.timeSpentSeconds
            )}
            growthPercent={weeklyComparison.growth.timeSpentPercent}
            previousSubtext={`Tuần trước: ${formatDurationFromSeconds(
              weeklyComparison.lastWeek.timeSpentSeconds
            )}`}
          />

          <StatsKpiCard
            label="Tỷ lệ chính xác 7 ngày"
            value={`${weeklyComparison.thisWeek.accuracy}%`}
            growthDiff={weeklyComparison.growth.accuracyDiff}
            previousSubtext={`Tuần trước: ${weeklyComparison.lastWeek.accuracy}%`}
            valueClassName="text-emerald-500"
          />

          <StatsKpiCard
            label="Số ngày có học"
            value={weeklyComparison.thisWeek.studyDays}
            unit="/ 7 ngày"
            previousSubtext={`Tuần trước: ${weeklyComparison.lastWeek.studyDays} / 7 ngày`}
          />
        </div>
      </div>

      {/* Khối 3: Biểu đồ Heatmap 365 ngày */}
      <StatsHeatmapTab
        heatmapData={heatmapData}
        heatmapYear={heatmapYear}
        isHeatmapPending={isHeatmapPending}
        onYearChange={onYearChange}
      />
    </div>
  )
}
