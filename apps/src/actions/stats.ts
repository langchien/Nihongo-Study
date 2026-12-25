"use server"

import {
  actionFailure,
  actionSuccess,
  type ActionResult,
} from "@/lib/action-result"
import {
  getDailyStats,
  getHeatmapData,
  getStudySessionsHistory,
  normalizeStatsTimeRange,
  type DailyStatsPoint,
  type HeatmapCell,
  type SessionDomainFilter,
  type StatsTimeRange,
  type StudySessionsHistoryResult,
} from "@/lib/dal/stats"
import type { ActionResponse } from "./sets"
import type {
  DailyStatsResponse,
  HeatmapDataResponse,
  SessionsHistoryResponse,
} from "@/schemas/stats"

// ============================================================================
// SERVER ACTIONS MỚI (Chuẩn ActionResult<T>, Single-user, Hợp nhất 2 mảng)
// ============================================================================

/**
 * Lấy dữ liệu Heatmap 365 ngày theo năm hoặc 365 ngày gần nhất
 */
export async function fetchStatsHeatmapAction(
  year?: string
): Promise<ActionResult<HeatmapCell[]>> {
  try {
    const data = await getHeatmapData(
      !year || year === "recent" ? undefined : year
    )
    return actionSuccess(data)
  } catch (error) {
    console.error("[stats] Lỗi fetchStatsHeatmapAction:", error)
    return actionFailure("Đã xảy ra lỗi khi tải dữ liệu biểu đồ nhiệt.")
  }
}

/**
 * Lấy dữ liệu tiến độ theo ngày hỗ trợ đầy đủ "7d" | "30d" | "90d" | "all"
 * (Sửa bug cũ #2: "all" không fallback thành 30 ngày)
 */
export async function fetchStatsDailyAction(
  range: StatsTimeRange | string
): Promise<ActionResult<DailyStatsPoint[]>> {
  try {
    const normalizedRange = normalizeStatsTimeRange(range)
    const data = await getDailyStats(normalizedRange)
    return actionSuccess(data)
  } catch (error) {
    console.error("[stats] Lỗi fetchStatsDailyAction:", error)
    return actionFailure("Đã xảy ra lỗi khi tải dữ liệu thống kê theo ngày.")
  }
}

/**
 * Lấy lịch sử phiên học có lọc theo mảng (ALL | VOCAB | KANJI), 9 StudyMode và phân trang
 */
export async function fetchStatsSessionsAction(params: {
  page?: number
  limit?: number
  domain?: SessionDomainFilter | string
  mode?: string
}): Promise<ActionResult<StudySessionsHistoryResult>> {
  try {
    const result = await getStudySessionsHistory({
      page: params.page ?? 1,
      limit: params.limit ?? 10,
      domain: params.domain ?? "ALL",
      mode: params.mode ?? "all",
    })
    return actionSuccess(result)
  } catch (error) {
    console.error("[stats] Lỗi fetchStatsSessionsAction:", error)
    return actionFailure("Đã xảy ra lỗi khi tải lịch sử phiên học.")
  }
}

// ============================================================================
// WRAPPERS TƯƠNG THÍCH NGƯỢC (giữ typecheck an toàn cho src/hooks/stats)
// ============================================================================

export async function getHeatmapDataAction(
  year?: string
): Promise<ActionResponse<HeatmapDataResponse>> {
  try {
    const cells = await getHeatmapData(
      !year || year === "recent" ? undefined : year
    )
    return {
      success: true,
      data: cells.map((c) => ({
        date: c.date,
        count: c.count,
        level: c.level,
        timeSpent: c.timeSpentSeconds,
      })),
    }
  } catch (error) {
    console.error("[stats] Lỗi getHeatmapDataAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi khi tải dữ liệu biểu đồ nhiệt.",
    }
  }
}

export async function getDailyStatsAction(
  timeRange: string
): Promise<ActionResponse<DailyStatsResponse[]>> {
  try {
    const range = normalizeStatsTimeRange(timeRange)
    const rows = await getDailyStats(range)
    return {
      success: true,
      data: rows.map((r) => ({
        id: r.id,
        userId: "local",
        date: r.date,
        cardsStudied: r.cardsStudied,
        cardsCorrect: r.cardsCorrect,
        cardsIncorrect: r.cardsIncorrect,
        timeSpent: r.timeSpentSeconds,
        newCardsSeen: r.newCardsSeen,
        reviewCards: r.reviewCards,
        streak: r.streak,
        accuracy: r.accuracy,
      })),
    }
  } catch (error) {
    console.error("[stats] Lỗi getDailyStatsAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi khi tải dữ liệu thống kê theo ngày.",
    }
  }
}

export async function getSessionsHistoryAction(
  page: number,
  limit: number,
  mode?: string
): Promise<ActionResponse<SessionsHistoryResponse>> {
  try {
    const result = await getStudySessionsHistory({ page, limit, mode })
    return {
      success: true,
      data: result as unknown as SessionsHistoryResponse,
    }
  } catch (error) {
    console.error("[stats] Lỗi getSessionsHistoryAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi khi tải lịch sử phiên học.",
    }
  }
}
