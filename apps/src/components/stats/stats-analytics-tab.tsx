"use client"

import * as React from "react"
import Link from "next/link"
import {
  Activity,
  BookOpen,
  Brain,
  ExternalLink,
  Languages,
  Layers,
  Loader2,
  TrendingUp,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type {
  DailyStatsPoint,
  ModePerformanceItem,
  SrsDistributionByDomain,
  SrsDomainFilter,
  StatsTimeRange,
  TopKanjiLessonItem,
  TopVocabSetItem,
} from "@/lib/dal/stats"
import {
  DOMAIN_LABELS,
  STUDY_MODE_META,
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

const SRS_DOMAIN_OPTIONS: { label: string; val: SrsDomainFilter }[] = [
  { label: "Tất cả", val: "all" },
  { label: "Từ vựng", val: "vocab" },
  { label: "Kanji & Từ ghép", val: "kanji" },
]

// ============================================================================
// CUSTOM TOOLTIPS (Hỗ trợ mượt Light/Dark mode & Recharts v3)
// ============================================================================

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

// ============================================================================
// SUB-COMPONENTS TAB 2
// ============================================================================

interface StatsDailySplitChartProps {
  dailyStats: DailyStatsPoint[]
  timeRange: StatsTimeRange
  isPending: boolean
  onTimeRangeChange: (range: StatsTimeRange) => void
}

function StatsDailySplitChart({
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

interface StatsSrsDonutCardProps {
  srsByDomain: SrsDistributionByDomain
}

function StatsSrsDonutCard({ srsByDomain }: StatsSrsDonutCardProps) {
  const [domainFilter, setDomainFilter] =
    React.useState<SrsDomainFilter>("all")

  const current = srsByDomain[domainFilter]
  const hasData = current.distribution.some((item) => item.value > 0)

  return (
    <div className="border-border bg-card flex flex-col justify-between gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
              <Brain className="size-4 text-purple-500" />
              <span>Phân bố trạng thái SRS</span>
            </h4>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Tổng {current.totalItems.toLocaleString("vi-VN")} mục · Thuần
              thục{" "}
              <strong className="text-emerald-500">
                {current.masteredRate}%
              </strong>{" "}
              · Đến hạn:{" "}
              <strong className="text-foreground">
                {current.dueCount.toLocaleString("vi-VN")}
              </strong>
            </p>
          </div>
        </div>

        {/* Bộ lọc chọn mảng: Tất cả | Từ vựng | Kanji & Từ ghép */}
        <div className="bg-muted/50 border-border flex w-fit items-center gap-1 rounded-xl border p-1">
          {SRS_DOMAIN_OPTIONS.map((opt) => (
            <Button
              key={opt.val}
              variant={domainFilter === opt.val ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setDomainFilter(opt.val)}
              className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="h-56 w-full">
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={current.distribution}
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={84}
                paddingAngle={3}
                dataKey="value"
              >
                {current.distribution.map((entry) => (
                  <Cell key={entry.status} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  borderColor: "var(--border)",
                  color: "var(--popover-foreground)",
                  borderRadius: "0.75rem",
                  fontSize: "12px",
                }}
                formatter={(val: unknown, name: unknown) => [
                  `${Number(val ?? 0).toLocaleString("vi-VN")} mục`,
                  String(name ?? ""),
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="text-muted-foreground flex h-full items-center justify-center text-xs">
            Chưa có học liệu nào trong mảng này.
          </div>
        )}
      </div>

      {/* Bảng tóm tắt 4 trạng thái */}
      <div className="grid grid-cols-2 gap-2">
        {current.distribution.map((item) => {
          const pct =
            current.totalItems > 0
              ? Math.round((item.value / current.totalItems) * 100)
              : 0
          return (
            <div
              key={item.status}
              className="border-border/60 bg-muted/25 flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </span>
              <span className="text-muted-foreground font-mono text-[11px]">
                <strong className="text-foreground">
                  {item.value.toLocaleString("vi-VN")}
                </strong>{" "}
                ({pct}%)
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface StatsModePerformanceCardProps {
  modePerformance: ModePerformanceItem[]
}

function StatsModePerformanceCard({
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

      {/* Tóm tắt gọn số phiên của 9 chế độ */}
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

interface TopVocabSetsCardProps {
  topSets: TopVocabSetItem[]
}

function TopVocabSetsCard({ topSets }: TopVocabSetsCardProps) {
  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
            <Layers className="size-4 text-blue-500" />
            <span>Top 5 Bộ thẻ Từ vựng</span>
          </h4>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Xếp hạng theo số lượt học và mức độ hoàn thành thẻ
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg text-xs"
          render={<Link href="/library" />}
          nativeButton={false}
        >
          <span>Thư viện</span>
          <ExternalLink data-icon="inline-end" className="size-3" />
        </Button>
      </div>

      {topSets.length > 0 ? (
        <div className="flex flex-col gap-3">
          {topSets.map((set, index) => (
            <Link
              key={set.id}
              href={`/sets/${set.id}`}
              className="border-border/60 hover:bg-muted/40 flex flex-col gap-2 rounded-2xl border p-3.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="bg-primary/10 text-primary flex size-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
                    {index + 1}
                  </span>
                  <span className="text-foreground truncate text-sm font-semibold">
                    {set.name}
                  </span>
                </div>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {set.sessionCount} phiên
                </Badge>
              </div>

              <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all"
                  style={{ width: `${Math.min(100, set.progressPercent)}%` }}
                />
              </div>

              <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="size-3" />
                  Đã học {set.learnedCount}/{set.cardCount} thẻ · Thuần thục{" "}
                  <strong className="text-emerald-500">
                    {set.masteredCount}
                  </strong>
                </span>
                <span className="text-foreground font-mono font-semibold">
                  {set.progressPercent}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground flex h-44 items-center justify-center text-xs">
          Chưa có bộ thẻ từ vựng nào.
        </div>
      )}
    </div>
  )
}

interface TopKanjiLessonsCardProps {
  topLessons: TopKanjiLessonItem[]
}

function TopKanjiLessonsCard({ topLessons }: TopKanjiLessonsCardProps) {
  return (
    <div className="border-border bg-card flex flex-col gap-4 rounded-3xl border p-6 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-foreground flex items-center gap-2 text-sm font-bold">
            <Languages className="size-4 text-amber-500" />
            <span>Top 5 Bài học Kanji</span>
          </h4>
          <p className="text-muted-foreground mt-0.5 text-xs">
            Xếp hạng theo tỷ lệ chữ Hán đã học (isLearned) & số lượt ôn
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 rounded-lg text-xs"
          render={<Link href="/kanji" />}
          nativeButton={false}
        >
          <span>Kho Kanji</span>
          <ExternalLink data-icon="inline-end" className="size-3" />
        </Button>
      </div>

      {topLessons.length > 0 ? (
        <div className="flex flex-col gap-3">
          {topLessons.map((lesson, index) => (
            <Link
              key={lesson.id}
              href={`/kanji?tab=lesson&group=${lesson.id}`}
              className="border-border/60 hover:bg-muted/40 flex flex-col gap-2 rounded-2xl border p-3.5 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-xs font-bold text-amber-600 dark:text-amber-400">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground font-mono text-[11px] font-semibold">
                        {lesson.code}
                      </span>
                      {lesson.jlptLevel && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          {lesson.jlptLevel}
                        </Badge>
                      )}
                    </div>
                    <p className="text-foreground truncate text-sm font-semibold">
                      {lesson.title}
                    </p>
                  </div>
                </div>
                <Badge variant="secondary" className="shrink-0 text-[11px]">
                  {lesson.sessionCount} phiên
                </Badge>
              </div>

              <div className="bg-muted h-1.5 w-full overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{ width: `${Math.min(100, lesson.progressPercent)}%` }}
                />
              </div>

              <div className="text-muted-foreground flex items-center justify-between text-[11px]">
                <span>
                  Đã học{" "}
                  <strong className="text-foreground">
                    {lesson.learnedKanjis}/{lesson.totalKanjis}
                  </strong>{" "}
                  chữ Hán
                </span>
                <span className="text-foreground font-mono font-semibold">
                  {lesson.progressPercent}%
                </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground flex h-44 items-center justify-center text-xs">
          Chưa có bài học Kanji nào.
        </div>
      )}
    </div>
  )
}

// ============================================================================
// MAIN TAB 2 COMPONENT
// ============================================================================

export interface StatsAnalyticsTabProps {
  dailyStats: DailyStatsPoint[]
  timeRange: StatsTimeRange
  isDailyPending: boolean
  onTimeRangeChange: (range: StatsTimeRange) => void
  srsByDomain: SrsDistributionByDomain
  modePerformance: ModePerformanceItem[]
  topVocabSets: TopVocabSetItem[]
  topKanjiLessons: TopKanjiLessonItem[]
}

export function StatsAnalyticsTab({
  dailyStats,
  timeRange,
  isDailyPending,
  onTimeRangeChange,
  srsByDomain,
  modePerformance,
  topVocabSets,
  topKanjiLessons,
}: StatsAnalyticsTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <StatsDailySplitChart
        dailyStats={dailyStats}
        timeRange={timeRange}
        isPending={isDailyPending}
        onTimeRangeChange={onTimeRangeChange}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StatsSrsDonutCard srsByDomain={srsByDomain} />
        <StatsModePerformanceCard modePerformance={modePerformance} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TopVocabSetsCard topSets={topVocabSets} />
        <TopKanjiLessonsCard topLessons={topKanjiLessons} />
      </div>
    </div>
  )
}
