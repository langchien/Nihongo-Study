"use client"

import type {
  DailyStatsPoint,
  ModePerformanceItem,
  SrsDistributionByDomain,
  StatsTimeRange,
  TopKanjiLessonItem,
  TopVocabSetItem,
} from "@/lib/dal/stats"
import {
  ANALYTICS_TIME_RANGES,
  StatsDailySplitChart,
} from "./stats-daily-split-chart"
import { StatsModePerformanceCard } from "./stats-mode-performance-card"
import { StatsSrsDonutCard } from "./stats-srs-donut-card"
import { TopKanjiLessonsCard, TopVocabSetsCard } from "./stats-top-rankings"

export { ANALYTICS_TIME_RANGES }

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
