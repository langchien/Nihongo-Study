"use server"

import { z } from "zod"
import {
  actionFailure,
  actionSuccess,
  zodFailure,
  type ActionResult,
} from "@/lib/action-result"
import {
  getCalendarBundle,
  getCalendarDue,
  getDueItemsByDate,
  type CalendarBundleData,
  type CalendarDayDetailData,
  type CalendarMonthData,
} from "@/lib/dal/calendar"

const domainSchema = z.enum(["all", "vocab", "kanji"]).default("all")
const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Định dạng ngày không hợp lệ (YYYY-MM-DD).")

const calendarDataInputSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  domain: domainSchema.optional(),
  selectedDateStr: dateKeySchema.optional(),
})

const dueItemsByDateInputSchema = z.object({
  dateStr: dateKeySchema,
  domain: domainSchema.optional(),
})

/**
 * Server Action: Lấy dữ liệu lịch tháng + dự báo 7 ngày + tổng hợp hôm nay + chi tiết ngày đang chọn.
 * Dùng khi chuyển tháng hoặc chuyển bộ lọc mảng (`Tất cả | Từ vựng | Kanji & Từ ghép`).
 */
export async function getCalendarDataAction(input: {
  year: number
  month: number
  domain?: "all" | "vocab" | "kanji"
  selectedDateStr?: string
}): Promise<ActionResult<CalendarBundleData>> {
  const parsed = calendarDataInputSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const data = await getCalendarBundle({
      year: parsed.data.year,
      month: parsed.data.month,
      domain: parsed.data.domain ?? "all",
      selectedDateStr: parsed.data.selectedDateStr,
    })
    return actionSuccess(data)
  } catch (error) {
    console.error("[calendar] Lỗi getCalendarDataAction:", error)
    return actionFailure("Không thể tải dữ liệu lịch ôn tập. Vui lòng thử lại.")
  }
}

/**
 * Server Action: Lấy danh sách chi tiết các thẻ đến hạn cho bất kỳ ngày nào được chọn trên lịch.
 */
export async function getDueItemsByDateAction(input: {
  dateStr: string
  domain?: "all" | "vocab" | "kanji"
}): Promise<ActionResult<CalendarDayDetailData>> {
  const parsed = dueItemsByDateInputSchema.safeParse(input)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  try {
    const data = await getDueItemsByDate(
      parsed.data.dateStr,
      parsed.data.domain ?? "all"
    )
    return actionSuccess(data)
  } catch (error) {
    console.error("[calendar] Lỗi getDueItemsByDateAction:", error)
    return actionFailure(
      "Không thể tải danh sách thẻ đến hạn cho ngày đã chọn."
    )
  }
}

/**
 * Wrapper tương thích ngược với hook cũ `useCalendarSRS` (nếu còn tham chiếu).
 */
export async function getCalendarMonthDueAction(
  year: number,
  month: number
): Promise<
  { success: true; data: CalendarMonthData } | { success: false; error: string }
> {
  const parsed = calendarDataInputSchema.safeParse({ year, month })
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Tham số tháng không hợp lệ.",
    }
  }

  try {
    const data = await getCalendarDue(parsed.data.year, parsed.data.month)
    return { success: true, data }
  } catch (error) {
    console.error("[calendar] Lỗi getCalendarMonthDueAction:", error)
    return { success: false, error: "Đã xảy ra lỗi khi tải dữ liệu lịch." }
  }
}
