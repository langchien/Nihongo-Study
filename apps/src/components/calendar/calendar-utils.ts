import type { CardStatus, LearningItemType } from "@/generated/prisma/client"
import type {
  CalendarDomainFilter,
  CalendarMonthData,
  CalendarMonthDay,
} from "@/lib/dal/calendar"

export const CALENDAR_MONTH_NAMES = [
  "Tháng 1",
  "Tháng 2",
  "Tháng 3",
  "Tháng 4",
  "Tháng 5",
  "Tháng 6",
  "Tháng 7",
  "Tháng 8",
  "Tháng 9",
  "Tháng 10",
  "Tháng 11",
  "Tháng 12",
] as const

export const CALENDAR_DAY_SHORT = [
  "CN",
  "T2",
  "T3",
  "T4",
  "T5",
  "T6",
  "T7",
] as const

export const CALENDAR_DAY_FULL = [
  "Chủ nhật",
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
] as const

export const CALENDAR_DOMAIN_OPTIONS: ReadonlyArray<{
  value: CalendarDomainFilter
  label: string
}> = [
  { value: "all", label: "Tất cả" },
  { value: "vocab", label: "Từ vựng" },
  { value: "kanji", label: "Kanji & Từ ghép" },
] as const

export const SRS_STATUS_META: Record<
  CardStatus,
  { label: string; className: string }
> = {
  New: {
    label: "Mới",
    className:
      "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  Learning: {
    label: "Đang học",
    className:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  Review: {
    label: "Ôn tập",
    className:
      "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
  Mastered: {
    label: "Thuần thục",
    className:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
}

export const ITEM_TYPE_META: Record<
  LearningItemType,
  { label: string; className: string }
> = {
  CARD: {
    label: "Từ vựng",
    className:
      "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  KANJI: {
    label: "Chữ Hán",
    className:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  COMPOUND: {
    label: "Từ ghép",
    className:
      "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  },
}

export interface CalendarGridCell {
  dateStr: string
  dayNum: number
  isCurrentMonth: boolean
  isToday: boolean
  isPast: boolean
  totalCount: number
  vocabCount: number
  kanjiCount: number
  overdueCount: number
}

export function parseDateKeyParts(dateStr: string): {
  year: number
  month: number
  day: number
} {
  const [y, m, d] = dateStr.split("-").map(Number)
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  }
}

export function getDayOfWeekUtc(dateStr: string): number {
  const { year, month, day } = parseDateKeyParts(dateStr)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function formatShortDateVn(dateStr: string): string {
  const { month, day } = parseDateKeyParts(dateStr)
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}`
}

export function formatFullDateVn(dateStr: string): string {
  const { year, month, day } = parseDateKeyParts(dateStr)
  const dow = CALENDAR_DAY_FULL[getDayOfWeekUtc(dateStr)] ?? ""
  return `${dow}, ${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`
}

export function buildCalendarGridCells(
  year: number,
  month: number,
  todayStr: string,
  monthData: CalendarMonthData
): CalendarGridCell[] {
  const daysDict: Record<string, CalendarMonthDay> = {}
  for (const d of monthData.days) {
    daysDict[d.date] = d
  }

  const firstDayDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const prevMonthDays = new Date(Date.UTC(year, month - 1, 0)).getUTCDate()

  const cells: CalendarGridCell[] = []

  // 1. Các ô cuối tháng trước
  for (let i = firstDayDow - 1; i >= 0; i--) {
    const dayNum = prevMonthDays - i
    const prevMonth = month === 1 ? 12 : month - 1
    const prevYear = month === 1 ? year - 1 : year
    const dateStr = `${prevYear}-${String(prevMonth).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`
    cells.push({
      dateStr,
      dayNum,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isPast: dateStr < todayStr,
      totalCount: 0,
      vocabCount: 0,
      kanjiCount: 0,
      overdueCount: 0,
    })
  }

  // 2. Các ô trong tháng đang xem
  for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`
    const info = daysDict[dateStr]
    cells.push({
      dateStr,
      dayNum,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isPast: dateStr < todayStr,
      totalCount: info?.totalCount ?? 0,
      vocabCount: info?.vocabCount ?? 0,
      kanjiCount: info?.kanjiCount ?? 0,
      overdueCount: info?.overdueCount ?? 0,
    })
  }

  // 3. Các ô đầu tháng sau (lấp đủ 5 hoặc 6 hàng)
  const totalCells = cells.length > 35 ? 42 : 35
  const remaining = totalCells - cells.length
  for (let dayNum = 1; dayNum <= remaining; dayNum++) {
    const nextMonth = month === 12 ? 1 : month + 1
    const nextYear = month === 12 ? year + 1 : year
    const dateStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`
    cells.push({
      dateStr,
      dayNum,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isPast: dateStr < todayStr,
      totalCount: 0,
      vocabCount: 0,
      kanjiCount: 0,
      overdueCount: 0,
    })
  }

  return cells
}
