import type { Metadata } from "next"
import {
  getDailyStats,
  getHeatmapData,
  getModePerformance,
  getOverviewKpiSummary,
  getSrsDistributionAllDomains,
  getStudySessionsHistory,
  getTopKanjiLessons,
  getTopVocabSets,
} from "@/lib/dal/stats"
import { StatsClient } from "./stats-client"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Thống kê chuyên sâu",
  description:
    "Biểu đồ nhiệt 365 ngày, phân tích tiến độ Từ vựng & Kanji, phân bố SRS và lịch sử phiên học.",
}

export default async function StatisticsPage() {
  const [
    overview,
    heatmapData,
    dailyStats,
    srsByDomain,
    modePerformance,
    topVocabSets,
    topKanjiLessons,
    sessionsData,
  ] = await Promise.all([
    getOverviewKpiSummary(),
    getHeatmapData("recent"),
    getDailyStats("30d"),
    getSrsDistributionAllDomains(),
    getModePerformance(),
    getTopVocabSets(5),
    getTopKanjiLessons(5),
    getStudySessionsHistory({ page: 1, limit: 10, domain: "ALL", mode: "all" }),
  ])

  return (
    <StatsClient
      initialOverview={overview}
      initialHeatmapData={heatmapData}
      initialDailyStats={dailyStats}
      initialSrsByDomain={srsByDomain}
      initialModePerformance={modePerformance}
      initialTopVocabSets={topVocabSets}
      initialTopKanjiLessons={topKanjiLessons}
      initialSessionsData={sessionsData}
    />
  )
}
