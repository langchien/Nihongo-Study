import { cache } from "react"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs/streak"
import { getDueItemsByDate } from "./calendar/day-items"
import { getCalendarOverview } from "./calendar/overview"
import type {
  CalendarBundleData,
  CalendarDayDetailData,
  CalendarDomainFilter,
  CalendarDueItem,
  CalendarForecastDay,
  CalendarMonthData,
  CalendarMonthDay,
  CalendarTodaySummary,
} from "./calendar/shared"

export {
  getCalendarOverview,
  getDueItemsByDate,
  type CalendarBundleData,
  type CalendarDayDetailData,
  type CalendarDomainFilter,
  type CalendarDueItem,
  type CalendarForecastDay,
  type CalendarMonthData,
  type CalendarMonthDay,
  type CalendarTodaySummary,
}

/**
 * Lấy trọn gói dữ liệu cho lần tải đầu hoặc khi đổi tháng / đổi bộ lọc mảng.
 */
export async function getCalendarBundle(options?: {
  year?: number
  month?: number
  domain?: CalendarDomainFilter
  selectedDateStr?: string
}): Promise<CalendarBundleData> {
  const domain = options?.domain ?? "all"
  const overview = await getCalendarOverview(
    options?.year,
    options?.month,
    domain
  )
  const targetDate = options?.selectedDateStr ?? overview.todaySummary.todayStr
  const selectedDay = await getDueItemsByDate(targetDate, domain)

  return {
    ...overview,
    selectedDay,
  }
}

/**
 * Hàm tương thích ngược (`getCalendarDue`) — đọc từ bảng `SrsProgress` dùng chung.
 */
export const getCalendarDue = cache(
  async (
    yearParam?: number,
    monthParam?: number,
    domain: CalendarDomainFilter = "all"
  ): Promise<CalendarMonthData> => {
    const { monthData } = await getCalendarOverview(
      yearParam,
      monthParam,
      domain
    )
    return monthData
  }
)

/**
 * Hàm tương thích ngược (`getCalendarToday`) — đọc từ bảng `SrsProgress` dùng chung.
 */
export const getCalendarToday = cache(
  async (domain: CalendarDomainFilter = "all") => {
    const [{ forecast, todaySummary }, todayDetail] = await Promise.all([
      getCalendarOverview(undefined, undefined, domain),
      getDueItemsByDate(getDateKeyInTimezone(new Date(), APP_TIMEZONE), domain),
    ])

    return {
      ...todaySummary,
      cards: todayDetail.items,
      items: todayDetail.items,
      forecast,
    }
  }
)
