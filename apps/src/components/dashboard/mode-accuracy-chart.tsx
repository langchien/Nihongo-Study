"use client"

import * as React from "react"
import { BrainIcon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import type { DashboardModePerformance } from "@/lib/dal/dashboard"

const modeChartConfig = {
  accuracy: {
    label: "Độ chính xác (%)",
    color: "var(--primary)",
  },
  vocab: {
    label: "Từ vựng (6 chế độ)",
    color: "var(--info)",
  },
  kanji: {
    label: "Kanji (3 chế độ)",
    color: "var(--primary)",
  },
} satisfies ChartConfig

interface ModeTooltipPayloadItem {
  payload?: DashboardModePerformance
}

function ModeAccuracyTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: readonly ModeTooltipPayloadItem[]
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]?.payload
  if (!item) return null

  return (
    <div className="border-border bg-background flex min-w-44 flex-col gap-1.5 rounded-xl border px-3 py-2 text-xs shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <span className="text-foreground font-semibold">{item.label}</span>
        <Badge variant="outline" className="text-[10px]">
          {item.domain === "KANJI" ? "Kanji" : "Từ vựng"}
        </Badge>
      </div>
      {item.totalSessions > 0 ? (
        <div className="text-muted-foreground flex flex-col gap-0.5 tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span>Độ chính xác</span>
            <strong className="text-foreground font-semibold">
              {item.accuracy}%
            </strong>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span>Số phiên học</span>
            <span className="text-foreground">{item.totalSessions} phiên</span>
          </div>
          {item.totalCards > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <span>Trả lời đúng</span>
              <span className="text-foreground">
                {item.correctCards}/{item.totalCards}
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        <span className="text-muted-foreground">Chưa có phiên học nào</span>
      )}
    </div>
  )
}

export interface ModeAccuracyChartProps {
  data: DashboardModePerformance[]
}

export function ModeAccuracyChart({ data }: ModeAccuracyChartProps) {
  const activeModesCount = React.useMemo(
    () => data.filter((item) => item.totalSessions > 0).length,
    [data]
  )

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="bg-info-subtle text-info-foreground flex size-8 items-center justify-center rounded-xl [&>svg]:size-4">
            <BrainIcon />
          </div>
          <CardTitle className="text-base">Hiệu suất 9 chế độ học</CardTitle>
        </div>
        <CardDescription>
          Tỷ lệ chính xác trung bình trên 6 chế độ Từ vựng &amp; 3 chế độ Kanji
        </CardDescription>
        <CardAction>
          <Badge variant="secondary" className="tabular-nums">
            {activeModesCount}/9 đã học
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="text-muted-foreground flex items-center gap-1.5">
            <span
              className="inline-block size-2.5 rounded-xs"
              style={{ backgroundColor: "var(--info)" }}
            />
            <span>Từ vựng (6)</span>
          </div>
          <div className="text-muted-foreground flex items-center gap-1.5">
            <span
              className="inline-block size-2.5 rounded-xs"
              style={{ backgroundColor: "var(--primary)" }}
            />
            <span>Kanji (3)</span>
          </div>
        </div>

        {activeModesCount > 0 ? (
          <ChartContainer
            config={modeChartConfig}
            className="aspect-auto h-72 w-full"
          >
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid
                horizontal={false}
                strokeDasharray="3 3"
                opacity={0.25}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tickLine={false}
                axisLine={false}
                fontSize={11}
                tickFormatter={(value: number) => `${value}%`}
              />
              <YAxis
                type="category"
                dataKey="shortLabel"
                tickLine={false}
                axisLine={false}
                width={82}
                fontSize={11}
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                content={<ModeAccuracyTooltip />}
              />
              <Bar dataKey="accuracy" radius={[0, 6, 6, 0]} barSize={16}>
                {data.map((entry) => (
                  <Cell
                    key={entry.mode}
                    fill={
                      entry.totalSessions === 0
                        ? "var(--muted)"
                        : entry.domain === "KANJI"
                          ? "var(--primary)"
                          : "var(--info)"
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
        ) : (
          <Empty className="border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BrainIcon />
              </EmptyMedia>
              <EmptyTitle>Chưa có dữ liệu hiệu suất</EmptyTitle>
              <EmptyDescription>
                Hoàn thành ít nhất 1 phiên học ở bất kỳ chế độ Từ vựng hoặc
                Kanji nào để xem tỷ lệ chính xác theo từng chế độ.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
    </Card>
  )
}
