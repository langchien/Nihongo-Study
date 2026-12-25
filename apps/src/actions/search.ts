"use server"

import {
  actionFailure,
  actionSuccess,
  type ActionResult,
} from "@/lib/action-result"
import { globalSearch, type SearchResults } from "@/lib/dal/search"

/**
 * Kết quả Server Action tìm kiếm toàn cục theo chuẩn `ActionResult<SearchResults>`.
 * Đồng thời giữ cờ `success` đồng bộ với `ok` để tương thích ngược với consumer cũ.
 */
export type SearchActionResult =
  | (Extract<ActionResult<SearchResults>, { ok: true }> & {
      success: true
      error?: never
    })
  | (Extract<ActionResult<SearchResults>, { ok: false }> & {
      success: false
      data?: never
    })

const MAX_QUERY_LENGTH = 200

/**
 * Tìm kiếm toàn cục xuyên suốt 2 mảng Kanji Hán Việt & Từ vựng.
 */
export async function globalSearchAction(
  query: string,
  limit: number = 6
): Promise<SearchActionResult> {
  const safeQuery =
    typeof query === "string" ? query.trim().slice(0, MAX_QUERY_LENGTH) : ""
  const safeLimit = Number.isFinite(limit)
    ? Math.min(20, Math.max(1, Math.floor(limit)))
    : 6

  try {
    const results = await globalSearch(safeQuery, safeLimit)
    return {
      ...actionSuccess(results),
      success: true,
    }
  } catch (error) {
    console.error("[search] Lỗi globalSearchAction:", error)
    return {
      ...actionFailure("Đã xảy ra lỗi khi tìm kiếm. Vui lòng thử lại."),
      success: false,
    }
  }
}
