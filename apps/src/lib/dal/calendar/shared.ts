import type {
  CardStatus,
  LearningItemType,
  Prisma,
} from "@/generated/prisma/client"

export type CalendarDomainFilter = "all" | "vocab" | "kanji"

export interface CalendarMonthDay {
  date: string // YYYY-MM-DD (Asia/Ho_Chi_Minh)
  dueCount: number // Alias của totalCount (tương thích ngược)
  totalCount: number
  vocabCount: number
  kanjiCount: number
  overdueCount: number
  newCount: number
  learningCount: number
  reviewCount: number
  masteredCount: number
}

export interface CalendarMonthData {
  year: number
  month: number
  domain: CalendarDomainFilter
  todayStr: string
  overdueCount: number
  overdueVocabCount: number
  overdueKanjiCount: number
  totalDueInMonth: number
  totalVocabInMonth: number
  totalKanjiInMonth: number
  days: CalendarMonthDay[]
}

export interface CalendarForecastDay {
  date: string // YYYY-MM-DD (Asia/Ho_Chi_Minh)
  dueCount: number // Alias của totalCount
  totalCount: number
  vocabCount: number
  kanjiCount: number
  overdueCount: number
}

export interface CalendarDueItem {
  id: string // SrsProgress.id
  entityId: string // cardId | kanjiId | compoundId
  itemType: LearningItemType
  domain: "vocab" | "kanji"
  primaryText: string
  secondaryText: string | null // Card: reading | Kanji/Compound: hanViet (KHÔNG lộ Kana)
  meaning: string
  jlptLevel: string | null
  sourceLabel: string
  sourceHref: string | null
  studySetId: string | null
  status: CardStatus
  intervalDays: number
  intervalLabel: string
  easeFactor: number
  repetitions: number
  lapses: number
  dueAt: string
  dueDateKey: string
  isOverdue: boolean
}

export interface CalendarDayDetailData {
  dateStr: string
  todayStr: string
  domain: CalendarDomainFilter
  isToday: boolean
  isPast: boolean
  totalCount: number
  overdueCount: number
  vocabCount: number
  kanjiCount: number
  items: CalendarDueItem[]
}

export interface CalendarTodaySummary {
  todayStr: string
  totalDue: number
  overdueCount: number
  dueTodayCount: number
  vocabDueCount: number
  kanjiDueCount: number
  vocabOverdueCount: number
  kanjiOverdueCount: number
  cardsStudiedToday: number
  vocabStudiedToday: number
  kanjiStudiedToday: number
  dailyCardTarget: number
}

export interface CalendarBundleData {
  monthData: CalendarMonthData
  forecast: CalendarForecastDay[]
  todaySummary: CalendarTodaySummary
  selectedDay: CalendarDayDetailData
}

const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function parseDateKey(dateKey: string): {
  year: number
  month: number
  day: number
} {
  const match = DATE_KEY_RE.exec(dateKey.trim())
  if (!match) {
    throw new Error(`Ngày không hợp lệ (cần YYYY-MM-DD): ${dateKey}`)
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  }
}

export function formatDateKey(
  year: number,
  month: number,
  day: number
): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey)
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays))
  return formatDateKey(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate()
  )
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function getStartOfDateInVn(dateKey: string): Date {
  parseDateKey(dateKey)
  return new Date(`${dateKey}T00:00:00.000+07:00`)
}

export function getEndOfDateInVn(dateKey: string): Date {
  parseDateKey(dateKey)
  return new Date(`${dateKey}T23:59:59.999+07:00`)
}

export function getDomainItemTypes(
  domain: CalendarDomainFilter
): LearningItemType[] | undefined {
  if (domain === "vocab") return ["CARD"]
  if (domain === "kanji") return ["KANJI", "COMPOUND"]
  return undefined
}

export function buildDomainWhere(
  domain: CalendarDomainFilter
): Prisma.SrsProgressWhereInput {
  const types = getDomainItemTypes(domain)
  if (!types) return {}
  return { itemType: { in: types } }
}

export function matchesDomain(
  itemType: LearningItemType,
  domain: CalendarDomainFilter
): boolean {
  if (domain === "all") return true
  if (domain === "vocab") return itemType === "CARD"
  return itemType === "KANJI" || itemType === "COMPOUND"
}

export function roundEase(ease: number): number {
  return Math.round(ease * 100) / 100
}
