"use client"

import * as React from "react"
import { BarChart3 } from "lucide-react"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  fetchStatsDailyAction,
  fetchStatsHeatmapAction,
  fetchStatsSessionsAction,
} from "@/actions/stats"
import type {
  DailyStatsPoint,
  HeatmapCell,
  ModePerformanceItem,
  OverviewKpiSummary,
  SessionDomainFilter,
  SrsDistributionByDomain,
  StatsTimeRange,
  StudySessionsHistoryResult,
  TopKanjiLessonItem,
  TopVocabSetItem,
} from "@/lib/dal/stats"
import {
  KANJI_MODES,
  StatsAnalyticsTab,
  StatsExportMenu,
  StatsOverviewTab,
  StatsSessionsTab,
  VOCAB_MODES,
} from "@/components/stats"

export interface StatsClientProps {
  initialOverview: OverviewKpiSummary
  initialHeatmapData: HeatmapCell[]
  initialDailyStats: DailyStatsPoint[]
  initialSrsByDomain: SrsDistributionByDomain
  initialModePerformance: ModePerformanceItem[]
  initialTopVocabSets: TopVocabSetItem[]
  initialTopKanjiLessons: TopKanjiLessonItem[]
  initialSessionsData: StudySessionsHistoryResult
}

export function StatsClient({
  initialOverview,
  initialHeatmapData,
  initialDailyStats,
  initialSrsByDomain,
  initialModePerformance,
  initialTopVocabSets,
  initialTopKanjiLessons,
  initialSessionsData,
}: StatsClientProps) {
  const [activeTab, setActiveTab] = React.useState("overview")

  // Tab 1: Heatmap
  const [heatmapData, setHeatmapData] =
    React.useState<HeatmapCell[]>(initialHeatmapData)
  const [heatmapYear, setHeatmapYear] = React.useState("recent")
  const [isHeatmapPending, startHeatmapTransition] = React.useTransition()

  // Tab 2: Analytics time range ("7d" | "30d" | "90d" | "all")
  const [dailyStats, setDailyStats] =
    React.useState<DailyStatsPoint[]>(initialDailyStats)
  const [timeRange, setTimeRange] = React.useState<StatsTimeRange>("30d")
  const [isDailyPending, startDailyTransition] = React.useTransition()

  // Tab 3: Session history filters & pagination
  const [sessionsData, setSessionsData] =
    React.useState<StudySessionsHistoryResult>(initialSessionsData)
  const [sessionPage, setSessionPage] = React.useState(1)
  const [selectedDomain, setSelectedDomain] =
    React.useState<SessionDomainFilter>("ALL")
  const [selectedModeFilter, setSelectedModeFilter] = React.useState("all")
  const [isSessionPending, startSessionTransition] = React.useTransition()

  // Export JSON
  const [isExporting, setIsExporting] = React.useState(false)

  const handleYearChange = React.useCallback((year: string) => {
    setHeatmapYear(year)
    startHeatmapTransition(async () => {
      const res = await fetchStatsHeatmapAction(year)
      if (res.ok) {
        setHeatmapData(res.data)
      } else {
        toast.error(res.error || "Không thể tải dữ liệu biểu đồ nhiệt.")
      }
    })
  }, [])

  const handleTimeRangeChange = React.useCallback((range: StatsTimeRange) => {
    setTimeRange(range)
    startDailyTransition(async () => {
      const res = await fetchStatsDailyAction(range)
      if (res.ok) {
        setDailyStats(res.data)
      } else {
        toast.error(res.error || "Không thể tải dữ liệu theo khoảng thời gian.")
      }
    })
  }, [])

  const loadSessions = React.useCallback(
    (page: number, domain: SessionDomainFilter, mode: string) => {
      startSessionTransition(async () => {
        const res = await fetchStatsSessionsAction({
          page,
          limit: 10,
          domain,
          mode,
        })
        if (res.ok) {
          setSessionsData(res.data)
        } else {
          toast.error(res.error || "Không thể tải lịch sử phiên học.")
        }
      })
    },
    []
  )

  const handleDomainChange = React.useCallback(
    (domain: SessionDomainFilter) => {
      setSelectedDomain(domain)
      // Nếu mode đang chọn không thuộc domain mới, reset mode về "all"
      let nextMode = selectedModeFilter
      if (
        domain === "VOCAB" &&
        selectedModeFilter !== "all" &&
        !VOCAB_MODES.includes(
          selectedModeFilter as (typeof VOCAB_MODES)[number]
        )
      ) {
        nextMode = "all"
        setSelectedModeFilter("all")
      } else if (
        domain === "KANJI" &&
        selectedModeFilter !== "all" &&
        !KANJI_MODES.includes(
          selectedModeFilter as (typeof KANJI_MODES)[number]
        )
      ) {
        nextMode = "all"
        setSelectedModeFilter("all")
      }

      setSessionPage(1)
      loadSessions(1, domain, nextMode)
    },
    [loadSessions, selectedModeFilter]
  )

  const handleModeChange = React.useCallback(
    (mode: string) => {
      setSelectedModeFilter(mode)
      setSessionPage(1)
      loadSessions(1, selectedDomain, mode)
    },
    [loadSessions, selectedDomain]
  )

  const handlePageChange = React.useCallback(
    (newPage: number) => {
      setSessionPage(newPage)
      loadSessions(newPage, selectedDomain, selectedModeFilter)
    },
    [loadSessions, selectedDomain, selectedModeFilter]
  )

  const handleExportData = React.useCallback(async () => {
    setIsExporting(true)
    try {
      const res = await fetch("/api/stats/export", { cache: "no-store" })
      if (!res.ok) {
        throw new Error("Không thể tải xuống báo cáo thống kê.")
      }

      const disposition = res.headers.get("Content-Disposition") ?? ""
      const filenameMatch = /filename="([^"]+)"/.exec(disposition)
      const fallbackDate = new Date().toISOString().split("T")[0]
      const filename =
        filenameMatch?.[1] ?? `nihongo-study-stats-${fallbackDate}.json`

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(link)
      toast.success("Đã tải xuống báo cáo thống kê JSON thành công!")
    } catch (error) {
      console.error("[stats] Lỗi xuất JSON:", error)
      toast.error("Có lỗi xảy ra khi xuất báo cáo thống kê.")
    } finally {
      setIsExporting(false)
    }
  }, [])

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* Header trang Thống kê */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-foreground flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <BarChart3 className="text-primary size-7" />
            <span>Thống kê & Báo cáo học tập</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-xs sm:text-sm">
            Theo dõi hiệu suất học Từ vựng & Kanji Hán Việt, chuỗi ngày liên tục
            và phân tích tiến độ SM-2.
          </p>
        </div>

        <StatsExportMenu
          onExport={handleExportData}
          isExporting={isExporting}
        />
      </div>

      {/* 3 Tabs Điều hướng */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          if (typeof val === "string") setActiveTab(val)
        }}
        className="flex flex-col gap-6"
      >
        <TabsList className="bg-muted/60 border-border h-auto w-fit flex-wrap rounded-2xl border p-1">
          <TabsTrigger
            value="overview"
            className="rounded-xl px-4 py-2 text-xs font-semibold"
          >
            📊 Tổng quan 365 ngày
          </TabsTrigger>
          <TabsTrigger
            value="analytics"
            className="rounded-xl px-4 py-2 text-xs font-semibold"
          >
            📈 Phân tích chi tiết
          </TabsTrigger>
          <TabsTrigger
            value="history"
            className="rounded-xl px-4 py-2 text-xs font-semibold"
          >
            📜 Lịch sử phiên học
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: TỔNG QUAN 365 NGÀY */}
        <TabsContent value="overview" className="m-0">
          <StatsOverviewTab
            overview={initialOverview}
            heatmapData={heatmapData}
            heatmapYear={heatmapYear}
            isHeatmapPending={isHeatmapPending}
            onYearChange={handleYearChange}
          />
        </TabsContent>

        {/* TAB 2: PHÂN TÍCH CHI TIẾT */}
        <TabsContent value="analytics" className="m-0">
          <StatsAnalyticsTab
            dailyStats={dailyStats}
            timeRange={timeRange}
            isDailyPending={isDailyPending}
            onTimeRangeChange={handleTimeRangeChange}
            srsByDomain={initialSrsByDomain}
            modePerformance={initialModePerformance}
            topVocabSets={initialTopVocabSets}
            topKanjiLessons={initialTopKanjiLessons}
          />
        </TabsContent>

        {/* TAB 3: LỊCH SỬ PHIÊN HỌC */}
        <TabsContent value="history" className="m-0">
          <StatsSessionsTab
            sessionsData={sessionsData}
            sessionPage={sessionPage}
            selectedDomain={selectedDomain}
            selectedModeFilter={selectedModeFilter}
            isSessionPending={isSessionPending}
            onDomainChange={handleDomainChange}
            onModeChange={handleModeChange}
            onPageChange={handlePageChange}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
