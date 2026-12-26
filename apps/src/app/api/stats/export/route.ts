import { NextResponse } from "next/server"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs"
import {
  getDailyStats,
  getModePerformance,
  getOverviewKpiSummary,
  getSrsDistributionAllDomains,
  getStudySessionsHistory,
  getTopKanjiLessons,
  getTopVocabSets,
} from "@/lib/dal/stats"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const now = new Date()
    const dateKey = getDateKeyInTimezone(now, APP_TIMEZONE)

    const [
      overview,
      dailyStats,
      srsSummary,
      modePerformance,
      topSets,
      topLessons,
      recentSessionsResult,
    ] = await Promise.all([
      getOverviewKpiSummary(),
      getDailyStats("all"),
      getSrsDistributionAllDomains(),
      getModePerformance(),
      getTopVocabSets(5),
      getTopKanjiLessons(5),
      getStudySessionsHistory({
        page: 1,
        limit: 100,
        domain: "ALL",
        mode: "all",
      }),
    ])

    const exportPayload = {
      exportedAt: now.toISOString(),
      timezone: APP_TIMEZONE,
      overview,
      dailyStats,
      srsSummary,
      modePerformance,
      topSets,
      topLessons,
      recentSessions: recentSessionsResult.sessions,
      recentSessionsPagination: recentSessionsResult.pagination,
    }

    return new NextResponse(JSON.stringify(exportPayload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="nihongo-study-stats-${dateKey}.json"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("[stats] Lỗi GET /api/stats/export:", error)
    return NextResponse.json(
      { error: "Đã xảy ra lỗi máy chủ khi xuất báo cáo thống kê." },
      { status: 500 }
    )
  }
}
