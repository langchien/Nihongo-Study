"use client"

import * as React from "react"
import { Activity } from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import type { ModePerformanceItem } from "@/lib/dal/stats"
import {
  DOMAIN_LABELS,
  STUDY_MODE_META,
  formatDurationFromSeconds,
} from "./stats-formatters"

interface ModeChartRow extends ModePerformanceItem {
  label: string
  shortLabel: string
  icon: string
  color: string
}

interface ModeTooltipProps {
  active?: boolean
  payload?: { payload?: ModeChartRow }[]
}

function ModePerformanceTooltip({ active, payload }: ModeTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null

  return (
    <div className="border-border bg-popover text-popover-foreground flex min-w-48 flex-col gap-1.5 rounded-xl border p-3 text-xs shadow-lg">
      <div className="border-border/60 flex items-center justify-between gap-2 border-b pb-1.5">
        <span className="font-bold">
          {row.icon} {row.label}
        </span>
        <Badge variant="outline" className="text-[10px]">
          {DOMAIN_LABELS[row.domain]}
        </Badge>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Độ chính xác</span>
        <span className="font-bold text-emerald-500">{row.accuracy}%</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Số phiên học</span>
        <span className="font-mono font-semibold">
          {row.totalSessions.toLocaleString("vi-VN")}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Số câu / thẻ</span>
        <span className="font-mono font-semibold">
          {row.correctCards.toLocaleString("vi-VN")} /{" "}
          {row.totalCards.toLocaleString("vi-VN")}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">Tổng thời lượng</span>
        <span className="font-medium">
          {formatDurationFromSeconds(row.totalDurationSeconds)}
        </span>
      </div>
    </div>
  )
}

export interface StatsModePerformanceCardProps {
  modePerformance: ModePerformanceItem[]
}

export function StatsModePerformanceCard({
  modePerformance,
}: StatsModePerformanceCardProps) {
  const chartData: ModeChartRow[] = React.useMemo(
    () =>
      modePerformance.map((item) => {
        const meta = STUDY_MODE_META[item.mode]
        return {
          ...item,
          label: meta.label,
          shortLabel: meta.shortLabel,
          icon: meta.icon,
          color: meta.color,
        }
      }),
    [modePerformance]
  )

  const hasSessions = chartData.some((item) => item.totalSessions > 0)

  return (
    <div className="border-border bg-card flex flex-col justify-between gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
            <Activity className="size-4 text-emerald-500" />
            <span>Hiệu suất theo 9 chế độ học</span>
          </h4>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Tỷ lệ chính xác (%) trên đủ 6 chế độ Từ vựng & 3 chế độ Kanji
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <Badge variant="outline" className="text-[10px]">
            6 Từ vựng
          </Badge>
          <Badge variant="secondary" className="text-[10px]">
            3 Kanji
          </Badge>
        </div>
      </div>

      <div className="h-72 w-full">
        {hasSessions ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis
                type="number"
                domain={[0, 100]}
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickFormatter={(v) => `${v}%`}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                stroke="var(--muted-foreground)"
                fontSize={11}
                width={84}
                tickLine={false}
              />
              <Tooltip content={<ModePerformanceTooltip />} />
              <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} maxBarSize={18}>
                {chartData.map((entry) => (
                  <Cell
                    key={entry.mode}
                    fill={entry.color}
                    fillOpacity={entry.totalSessions > 0 ? 0.9 : 0.2}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-1 text-center text-xs">
            <span>Chưa có phiên học nào được ghi nhận.</span>
            <span className="text-[11px]">
              Hoàn thành các chế độ Flashcard, Học, Kiểm tra hoặc Quiz Kanji để
              xem phân tích.
            </span>
          </div>
        )}
      </div>

      <div className="border-border/50 flex flex-wrap gap-1.5 border-t pt-3">
        {chartData.map((item) => (
          <span
            key={item.mode}
            className="border-border/60 bg-muted/30 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]"
          >
            <span>{item.icon}</span>
            <span className="text-muted-foreground">{item.shortLabel}:</span>
            <strong className="text-foreground font-mono">
              {item.totalSessions}
            </strong>
          </span>
        ))}
      </div>
    </div>
  )
}
