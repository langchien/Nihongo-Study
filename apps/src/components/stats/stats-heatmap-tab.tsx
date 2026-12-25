"use client"

import * as React from "react"
import { CalendarDays, Clock, Flame, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { HeatmapCell } from "@/lib/dal/stats"
import {
  formatDateKeyVi,
  formatDurationFromSeconds,
} from "./stats-formatters"

function buildHeatmapYearOptions(): { val: string; label: string }[] {
  const currentYear = new Date().getFullYear()
  return [
    { val: "recent", label: "365 ngày qua" },
    { val: String(currentYear), label: String(currentYear) },
    { val: String(currentYear - 1), label: String(currentYear - 1) },
  ]
}

interface StatsHeatmapHeaderProps {
  totalCards: number
  totalVocab: number
  totalKanji: number
  activeDays: number
  isPending: boolean
  year: string
  onYearChange: (year: string) => void
}

function StatsHeatmapHeader({
  totalCards,
  totalVocab,
  totalKanji,
  activeDays,
  isPending,
  year,
  onYearChange,
}: StatsHeatmapHeaderProps) {
  const yearOptions = React.useMemo(() => buildHeatmapYearOptions(), [])

  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h3 className="text-foreground flex items-center gap-2 text-base font-bold">
          <Flame className="size-4 text-amber-500" />
          <span>Biểu đồ hoạt động 365 ngày (Heatmap)</span>
          {isPending && (
            <Loader2 className="text-primary size-4 animate-spin" />
          )}
        </h3>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Tổng cộng{" "}
          <span className="text-foreground font-semibold">
            {totalCards.toLocaleString("vi-VN")} thẻ
          </span>{" "}
          (Từ vựng: {totalVocab.toLocaleString("vi-VN")} · Kanji:{" "}
          {totalKanji.toLocaleString("vi-VN")}) trong{" "}
          <span className="text-foreground font-semibold">
            {activeDays} ngày
          </span>{" "}
          hoạt động
        </p>
      </div>

      <div className="bg-muted/50 border-border flex items-center gap-1.5 self-start rounded-xl border p-1 sm:self-auto">
        {yearOptions.map((y) => (
          <Button
            key={y.val}
            variant={year === y.val ? "secondary" : "ghost"}
            size="sm"
            onClick={() => onYearChange(y.val)}
            disabled={isPending}
            className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
          >
            {y.label}
          </Button>
        ))}
      </div>
    </div>
  )
}

interface StatsHeatmapLegendProps {
  hoveredCell: HeatmapCell | null
}

/**
 * Thanh thông tin chi tiết khi rê chuột vào từng ô Heatmap + thang mức độ.
 * SỬA BUG #1: `timeSpentSeconds` là đơn vị GIÂY nguyên bản từ DB,
 * được định dạng 1 lần duy nhất qua `formatDurationFromSeconds`.
 */
function StatsHeatmapLegend({ hoveredCell }: StatsHeatmapLegendProps) {
  return (
    <div className="border-border/50 flex flex-col justify-between gap-2 border-t pt-3 text-xs sm:flex-row sm:items-center">
      <div className="text-muted-foreground min-h-5 text-xs">
        {hoveredCell ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-foreground inline-flex items-center gap-1 font-semibold">
              <CalendarDays className="text-muted-foreground size-3.5" />
              {formatDateKeyVi(hoveredCell.date)}
            </span>
            <span className="text-primary font-bold">
              {hoveredCell.count.toLocaleString("vi-VN")} thẻ
            </span>
            <span className="text-muted-foreground">
              (Từ vựng:{" "}
              <strong className="text-foreground">
                {hoveredCell.vocabStudied}
              </strong>{" "}
              · Kanji:{" "}
              <strong className="text-foreground">
                {hoveredCell.kanjiStudied}
              </strong>
              )
            </span>
            <span className="text-muted-foreground inline-flex items-center gap-1">
              <Clock className="size-3" />
              {formatDurationFromSeconds(hoveredCell.timeSpentSeconds, {
                detailed: true,
              })}
            </span>
          </div>
        ) : (
          <span>
            Rê chuột vào từng ô ngày để xem chi tiết số thẻ Từ vựng, Kanji và
            thời lượng học
          </span>
        )}
      </div>

      <div className="text-muted-foreground flex items-center gap-1.5 self-end text-[11px] sm:self-auto">
        <span>Ít</span>
        <div className="bg-muted/50 border-border/50 size-2.5 rounded-[2px] border" />
        <div className="size-2.5 rounded-[2px] bg-emerald-500/30" />
        <div className="size-2.5 rounded-[2px] bg-emerald-500/55" />
        <div className="size-2.5 rounded-[2px] bg-emerald-500/80" />
        <div className="size-2.5 rounded-[2px] bg-emerald-500" />
        <span>Nhiều</span>
      </div>
    </div>
  )
}

export interface StatsHeatmapTabProps {
  heatmapData: HeatmapCell[]
  heatmapYear: string
  isHeatmapPending: boolean
  onYearChange: (year: string) => void
}

function getUtcDayOfWeek(dateKey: string): number {
  const [y, m, d] = dateKey.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

function getDayAndMonth(dateKey: string): { day: number; month: number } {
  const [, m, d] = dateKey.split("-").map(Number)
  return { day: d, month: m }
}

export function StatsHeatmapTab({
  heatmapData,
  heatmapYear,
  isHeatmapPending,
  onYearChange,
}: StatsHeatmapTabProps) {
  const [hoveredCell, setHoveredCell] = React.useState<HeatmapCell | null>(null)
  const dayLabels = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]

  const { weeks, totalCards, totalVocab, totalKanji, activeDays } =
    React.useMemo(() => {
      if (!heatmapData || heatmapData.length === 0) {
        return {
          weeks: [] as (HeatmapCell | null)[][],
          totalCards: 0,
          totalVocab: 0,
          totalKanji: 0,
          activeDays: 0,
        }
      }

      const builtWeeks: (HeatmapCell | null)[][] = []
      let currentWeek: (HeatmapCell | null)[] = []

      const firstDow = getUtcDayOfWeek(heatmapData[0].date)
      for (let i = 0; i < firstDow; i++) {
        currentWeek.push(null)
      }

      let sumCards = 0
      let sumVocab = 0
      let sumKanji = 0
      let countActive = 0

      for (const item of heatmapData) {
        sumCards += item.count
        sumVocab += item.vocabStudied
        sumKanji += item.kanjiStudied
        if (item.count > 0 || item.timeSpentSeconds > 0) {
          countActive += 1
        }
        currentWeek.push(item)
        if (currentWeek.length === 7) {
          builtWeeks.push(currentWeek)
          currentWeek = []
        }
      }

      if (currentWeek.length > 0) {
        while (currentWeek.length < 7) {
          currentWeek.push(null)
        }
        builtWeeks.push(currentWeek)
      }

      return {
        weeks: builtWeeks,
        totalCards: sumCards,
        totalVocab: sumVocab,
        totalKanji: sumKanji,
        activeDays: countActive,
      }
    }, [heatmapData])

  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <StatsHeatmapHeader
        totalCards={totalCards}
        totalVocab={totalVocab}
        totalKanji={totalKanji}
        activeDays={activeDays}
        isPending={isHeatmapPending}
        year={heatmapYear}
        onYearChange={onYearChange}
      />

      {/* Lưới Heatmap cuộn ngang */}
      <div
        className={`overflow-x-auto pt-1 pb-2 transition-opacity ${
          isHeatmapPending ? "opacity-50" : ""
        }`}
      >
        <div className="inline-flex min-w-[750px] flex-col gap-1.5">
          {/* Header Tháng */}
          <div className="flex items-center gap-1.5">
            <div className="w-8 shrink-0" />
            {weeks.map((week, weekIdx) => {
              const firstValidCell = week.find((c) => c !== null) ?? null
              let monthLabel = ""
              if (firstValidCell) {
                const { day, month } = getDayAndMonth(firstValidCell.date)
                if (day <= 7) {
                  monthLabel = `T${month}`
                }
              }
              return (
                <div
                  key={weekIdx}
                  className="text-muted-foreground w-3 shrink-0 text-center text-[10px] font-semibold"
                >
                  {monthLabel}
                </div>
              )
            })}
          </div>

          {/* Các hàng thứ trong tuần (0 = CN đến 6 = T7) */}
          {[0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => (
            <div key={dayOfWeek} className="flex items-center gap-1.5">
              <span className="text-muted-foreground w-8 shrink-0 text-[10px] font-medium">
                {dayLabels[dayOfWeek]}
              </span>

              {weeks.map((week, weekIdx) => {
                const cell = week[dayOfWeek]
                if (!cell) {
                  return (
                    <div
                      key={weekIdx}
                      className="size-3 shrink-0 rounded-[3px] opacity-0"
                    />
                  )
                }

                let bgClass = "bg-muted/50 border-border/50"
                if (cell.level === 1) {
                  bgClass = "bg-emerald-500/30 border-emerald-500/40"
                } else if (cell.level === 2) {
                  bgClass = "bg-emerald-500/55 border-emerald-500/60"
                } else if (cell.level === 3) {
                  bgClass = "bg-emerald-500/80 border-emerald-500/90"
                } else if (cell.level === 4) {
                  bgClass = "bg-emerald-500 border-emerald-400"
                }

                const tooltipText = `${formatDateKeyVi(cell.date)}: ${cell.count} thẻ (Từ vựng: ${cell.vocabStudied} · Kanji: ${cell.kanjiStudied}) — ${formatDurationFromSeconds(cell.timeSpentSeconds, { detailed: true })}`

                return (
                  <div
                    key={weekIdx}
                    role="gridcell"
                    tabIndex={0}
                    title={tooltipText}
                    aria-label={tooltipText}
                    onMouseEnter={() => setHoveredCell(cell)}
                    onMouseLeave={() => setHoveredCell(null)}
                    onFocus={() => setHoveredCell(cell)}
                    onBlur={() => setHoveredCell(null)}
                    className={`size-3 shrink-0 cursor-pointer rounded-[3px] border transition-transform hover:scale-125 focus-visible:scale-125 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${bgClass}`}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>

      <StatsHeatmapLegend hoveredCell={hoveredCell} />
    </div>
  )
}
