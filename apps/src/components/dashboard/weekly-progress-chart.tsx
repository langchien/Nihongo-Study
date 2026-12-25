"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, BarChart3Icon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import type { DashboardWeeklyPoint } from "@/lib/dal/dashboard"

const weeklyChartConfig = {
  vocabStudied: {
    label: "Từ vựng",
    color: "var(--info)",
  },
  kanjiStudied: {
    label: "Kanji & Từ ghép",
    color: "var(--primary)",
  },
} satisfies ChartConfig

export interface WeeklyProgressChartProps {
  data: DashboardWeeklyPoint[]
}

export function WeeklyProgressChart({ data }: WeeklyProgressChartProps) {
  const { totalVocab, totalKanji, hasActivity } = React.useMemo(() => {
    let vocab = 0
    let kanji = 0
    for (const point of data) {
      vocab += point.vocabStudied
      kanji += point.kanjiStudied
    }
    return {
      totalVocab: vocab,
      totalKanji: kanji,
      hasActivity: vocab + kanji > 0,
    }
  }, [data])

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="bg-primary/12 text-primary flex size-8 items-center justify-center rounded-xl [&>svg]:size-4">
            <BarChart3Icon />
          </div>
          <CardTitle className="text-base">
            Hoạt động 7 ngày gần nhất
          </CardTitle>
        </div>
        <CardDescription>
          Số lượt ôn tập mỗi ngày tách riêng Từ vựng &amp; Kanji (giờ Việt Nam)
        </CardDescription>
        <CardAction>
          <Button
            render={<Link href="/stats" />}
            nativeButton={false}
            variant="ghost"
            size="xs"
          >
            <span>Chi tiết</span>
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="secondary" className="tabular-nums">
            Tổng 7 ngày: {totalVocab + totalKanji} lượt
          </Badge>
          <Badge
            variant="outline"
            className="border-border text-muted-foreground tabular-nums"
          >
            Từ vựng: {totalVocab}
          </Badge>
          <Badge
            variant="outline"
            className="border-border text-muted-foreground tabular-nums"
          >
            Kanji &amp; Từ ghép: {totalKanji}
          </Badge>
        </div>

        {hasActivity ? (
          <ChartContainer
            config={weeklyChartConfig}
            className="aspect-auto h-64 w-full"
          >
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                opacity={0.25}
              />
              <XAxis
                dataKey="dayName"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={12}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                fontSize={11}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_label, payload) => {
                      const item = payload?.[0]?.payload as
                        | DashboardWeeklyPoint
                        | undefined
                      if (!item) return ""
                      return `${item.dayName} · ${item.shortDate} (${item.totalStudied} lượt)`
                    }}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="vocabStudied"
                stackId="activity"
                fill="var(--color-vocabStudied)"
                radius={[0, 0, 4, 4]}
                maxBarSize={36}
              />
              <Bar
                dataKey="kanjiStudied"
                stackId="activity"
                fill="var(--color-kanjiStudied)"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ChartContainer>
        ) : (
          <Empty className="border py-10">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BarChart3Icon />
              </EmptyMedia>
              <EmptyTitle>Chưa có hoạt động trong 7 ngày qua</EmptyTitle>
              <EmptyDescription>
                Hoàn thành lượt ôn Flashcard hoặc Trắc nghiệm để biểu đồ tự động
                cập nhật theo ngày.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  render={<Link href="/kanji/flashcards" />}
                  nativeButton={false}
                  size="sm"
                >
                  Ôn Kanji ngay
                </Button>
                <Button
                  render={<Link href="/library" />}
                  nativeButton={false}
                  size="sm"
                  variant="outline"
                >
                  Học bộ thẻ Từ vựng
                </Button>
              </div>
            </EmptyContent>
          </Empty>
        )}
      </CardContent>
    </Card>
  )
}
