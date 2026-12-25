"use client"

import * as React from "react"
import type { UnifiedDashboardData } from "@/lib/dal/dashboard"
import { DashboardGoalDialog } from "./dashboard-goal-dialog"
import { DashboardKanjiLessonTree } from "./dashboard-kanji-lesson-tree"
import { DashboardKpiGrid } from "./dashboard-kpi-grid"
import { DashboardPerformanceCharts } from "./dashboard-performance-charts"
import { DashboardRecentSessions } from "./dashboard-recent-sessions"
import { DashboardRecentSets } from "./dashboard-recent-sets"
import { DashboardTopMistakes } from "./dashboard-top-mistakes"
import { DashboardWelcomeBanner } from "./dashboard-welcome-banner"

export interface DashboardViewProps {
  data: UnifiedDashboardData
}

export function DashboardView({ data }: DashboardViewProps) {
  const [goalDialogOpen, setGoalDialogOpen] = React.useState(false)

  return (
    <div className="flex flex-col gap-7 pb-10">
      {/* 1. Welcome Banner + Streak thực tế + Mục tiêu ngày */}
      <DashboardWelcomeBanner
        greeting={data.greeting}
        streak={data.streak}
        dailyGoal={data.dailyGoal}
        srsDue={data.srsDue}
        onOpenGoalDialog={() => setGoalDialogOpen(true)}
      />

      {/* 2. 4 KPI hợp nhất */}
      <DashboardKpiGrid
        today={data.today}
        dailyGoal={data.dailyGoal}
        srsDue={data.srsDue}
        kanjiProgress={data.kanjiProgress}
        mistakes={data.mistakes}
        onOpenGoalDialog={() => setGoalDialogOpen(true)}
      />

      {/* 3. 2 Biểu đồ Recharts: 7 ngày tách 2 mảng + Hiệu suất 9 StudyMode */}
      <DashboardPerformanceCharts
        weeklyActivity={data.weeklyActivity}
        modePerformance={data.modePerformance}
      />

      {/* 4. Cây tiến độ bài học Kanji + Top 5 mục hay sai nhất */}
      <section
        aria-label="Tiến độ Kanji và Sổ lỗi sai nổi bật"
        className="grid grid-cols-1 gap-6 lg:grid-cols-2"
      >
        <DashboardKanjiLessonTree
          lessons={data.lessons}
          lessonFolders={data.lessonFolders}
        />
        <DashboardTopMistakes
          topMistakes={data.topMistakes}
          summary={data.mistakes}
        />
      </section>

      {/* 5. 6 Bộ thẻ Từ vựng gần đây */}
      <DashboardRecentSets
        recentSets={data.recentSets}
        totalSets={data.vocabTotals.totalSets}
      />

      {/* 6. 5 Phiên học gần nhất */}
      <DashboardRecentSessions sessions={data.recentSessions} />

      {/* Hộp thoại chỉnh Mục tiêu ngày (1-500 thẻ, 1-720 phút) */}
      <DashboardGoalDialog
        open={goalDialogOpen}
        onOpenChange={setGoalDialogOpen}
        initialCardTarget={data.dailyGoal.dailyCardTarget}
        initialTimeTarget={data.dailyGoal.dailyTimeTarget}
      />
    </div>
  )
}
