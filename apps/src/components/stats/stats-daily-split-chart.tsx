"use client"

import * as React from "react"
import { Loader2, TrendingUp } from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Button } from "@/components/ui/button"
import type { DailyStatsPoint, StatsTimeRange } from "@/lib/dal/stats"
import {
  formatDateKeyShort,
  formatDateKeyVi,
  formatDurationFromSeconds,
} from "./stats-formatters"

export const ANALYTICS_TIME_RANGES: { label: string; val: StatsTimeRange }[] = [
  { label: "7 ngày", val: "7d" },
  { label: "30 ngày", val: "30d" },
  { label: "90 ngày", val: "90d" },
  { label: "Tất cả", val: "all" },
]

interface DailyTooltipProps {
  active?: boolean
  payload?: { payload?: DailyStatsPoint }[]
}

function DailyProgressTooltip({ active, payload }: DailyTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const point = payload[0]?.payload
  if (!point) return null

  return (
    <div className="border-border bg-popover text-popover-foreground flex min-w-48 flex-col gap-1.5 rounded-xl border p-3 text-xs shadow-lg">
      <div className="border-border/60 border-b pb-1.5 font-bold">
        Ngày {formatDateKeyVi(point.date)}
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-blue-500">
          <span className="size-2 rounded-full bg-blue-500" />
          Từ vựng
        </span>
        <span className="font-mono font-semibold">
          {point.vocabStudied.toLocaleString("vi-VN")} thẻ
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="inline-flex items-center gap-1.5 text-amber-500">
          <span className="size-2 rounded-full bg-amber-500" />
          Kanji
        </span>
        <span className="font-mono font-semibold">
          {point.kanjiStudied.toLocaleString("vi-VN")} thẻ
        </span>
      </div>
      <div className="border-border/60 mt-0.5 flex flex-col gap-1 border-t pt-1.5 text-[11px]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Tổng cộng</span>
          <span className="font-bold">
            {point.cardsStudied.toLocaleString("vi-VN")} thẻ
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Độ chính xác</span>
          <span className="font-semibold text-emerald-500">
            {point.accuracy}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Thời gian học</span>
          <span className="font-medium">
            {formatDurationFromSeconds(point.timeSpentSeconds, {
              detailed: true,
            })}
          </span>
        </div>
      </div>
    </div>
  )
}

export interface StatsDailySplitChartProps {
  dailyStats: DailyStatsPoint[]
  timeRange: StatsTimeRange
  isPending: boolean
  onTimeRangeChange: (range: StatsTimeRange) => void
}

export function StatsDailySplitChart({
  dailyStats,
  timeRange,
  isPending,
  onTimeRangeChange,
}: StatsDailySplitChartProps) {
  const { hasActivity, totalVocab, totalKanji } = React.useMemo(() => {
    let vocab = 0
    let kanji = 0
    let any = false
    for (const d of dailyStats) {
      vocab += d.vocabStudied
      kanji += d.kanjiStudied
      if (d.cardsStudied > 0 || d.timeSpentSeconds > 0) {
        any = true
      }
    }
    return { hasActivity: any, totalVocab: vocab, totalKanji: kanji }
  }, [dailyStats])

  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-foreground flex items-center gap-2 text-base font-bold">
            <TrendingUp className="text-primary size-4" />
            <span>Tiến độ học theo thời gian (Từ vựng & Kanji)</span>
            {isPending && (
              <Loader2 className="text-primary size-4 animate-spin" />
            )}
          </h3>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Trong khoảng chọn:{" "}
            <span className="font-semibold text-blue-500">
              {totalVocab.toLocaleString("vi-VN")} thẻ Từ vựng
            </span>{" "}
            ·{" "}
            <span className="font-semibold text-amber-500">
              {totalKanji.toLocaleString("vi-VN")} thẻ Kanji
            </span>
          </p>
        </div>

        <div className="bg-muted/50 border-border flex items-center gap-1 self-start rounded-xl border p-1 sm:self-auto">
          {ANALYTICS_TIME_RANGES.map((item) => (
            <Button
              key={item.val}
              variant={timeRange === item.val ? "secondary" : "ghost"}
              size="sm"
              onClick={() => onTimeRangeChange(item.val)}
              disabled={isPending}
              className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <div
        className={`h-72 w-full transition-opacity ${
          isPending ? "opacity-50" : ""
        }`}
      >
        {hasActivity ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={dailyStats}
              margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
            >
              <defs>
                <linearGradient id="vocabGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="kanjiGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis
                dataKey="date"
                stroke="var(--muted-foreground)"
                fontSize={10}
                tickLine={false}
                minTickGap={16}
                tickFormatter={(val: string) =>
                  dailyStats.length > 120
                    ? val.slice(0, 7)
                    : formatDateKeyShort(val)
                }
              />
              <YAxis
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip content={<DailyProgressTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                height={30}
                formatter={(val: string) => (
                  <span className="text-foreground text-xs font-medium">
                    {val === "vocabStudied" ? "Từ vựng" : "Kanji"}
                  </span>
                )}
              />
              <Area
                type="monotone"
                dataKey="vocabStudied"
                name="vocabStudied"
                stroke="#3B82F6"
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#vocabGradient)"
              />
              <Area
                type="monotone"
                dataKey="kanjiStudied"
                name="kanjiStudied"
                stroke="#F59E0B"
                strokeWidth={2.2}
                fillOpacity={1}
                fill="url(#kanjiGradient)"
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-1 text-center text-xs">
            <span>Chưa có dữ liệu học tập trong khoảng thời gian này.</span>
            <span className="text-[11px]">
              Hãy bắt đầu một phiên học Từ vựng hoặc Kanji để xem biểu đồ tiến
              độ.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
