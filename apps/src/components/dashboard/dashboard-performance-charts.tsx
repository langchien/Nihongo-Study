"use client"

import * as React from "react"
import type {
  DashboardModePerformance,
  DashboardWeeklyPoint,
} from "@/lib/dal/dashboard"
import { ModeAccuracyChart } from "./mode-accuracy-chart"
import { WeeklyProgressChart } from "./weekly-progress-chart"

export interface DashboardPerformanceChartsProps {
  weeklyActivity: DashboardWeeklyPoint[]
  modePerformance: DashboardModePerformance[]
}

export function DashboardPerformanceCharts({
  weeklyActivity,
  modePerformance,
}: DashboardPerformanceChartsProps) {
  return (
    <section
      aria-label="Biểu đồ hoạt động và hiệu suất"
      className="grid grid-cols-1 gap-6 lg:grid-cols-5"
    >
      <WeeklyProgressChart data={weeklyActivity} />
      <ModeAccuracyChart data={modePerformance} />
    </section>
  )
}
