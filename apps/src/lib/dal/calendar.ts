import { cache } from "react"
import type {
  CardStatus,
  LearningItemType,
  Prisma,
} from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { getAppSettingsSafe } from "@/lib/dal/settings"
import { deriveCardStatus, formatInterval } from "@/lib/srs/sm2"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs/streak"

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

function parseDateKey(dateKey: string): {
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

function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKey(dateKey)
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays))
  return formatDateKey(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate()
  )
}

function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Múi giờ Việt Nam (Asia/Ho_Chi_Minh) cố định UTC+07:00 quanh năm (không có DST).
 */
function getStartOfDateInVn(dateKey: string): Date {
  parseDateKey(dateKey)
  return new Date(`${dateKey}T00:00:00.000+07:00`)
}

function getEndOfDateInVn(dateKey: string): Date {
  parseDateKey(dateKey)
  return new Date(`${dateKey}T23:59:59.999+07:00`)
}

function getDomainItemTypes(
  domain: CalendarDomainFilter
): LearningItemType[] | undefined {
  if (domain === "vocab") return ["CARD"]
  if (domain === "kanji") return ["KANJI", "COMPOUND"]
  return undefined
}

function buildDomainWhere(
  domain: CalendarDomainFilter
): Prisma.SrsProgressWhereInput {
  const types = getDomainItemTypes(domain)
  if (!types) return {}
  return { itemType: { in: types } }
}

function matchesDomain(
  itemType: LearningItemType,
  domain: CalendarDomainFilter
): boolean {
  if (domain === "all") return true
  if (domain === "vocab") return itemType === "CARD"
  return itemType === "KANJI" || itemType === "COMPOUND"
}

function roundEase(ease: number): number {
  return Math.round(ease * 100) / 100
}

/**
 * Tính dữ liệu lịch tháng + dự báo 7 ngày + tổng hợp hôm nay trong 1 lượt đọc nhẹ
 * từ bảng `SrsProgress` dùng chung (theo múi giờ `Asia/Ho_Chi_Minh`).
 */
export const getCalendarOverview = cache(
  async (
    yearParam?: number,
    monthParam?: number,
    domain: CalendarDomainFilter = "all"
  ): Promise<{
    monthData: CalendarMonthData
    forecast: CalendarForecastDay[]
    todaySummary: CalendarTodaySummary
  }> => {
    const now = new Date()
    const todayStr = getDateKeyInTimezone(now, APP_TIMEZONE)
    const todayParts = parseDateKey(todayStr)
    const year = yearParam ?? todayParts.year
    const month = monthParam ?? todayParts.month

    const [allSrs, dailyStats, settings] = await Promise.all([
      prisma.srsProgress.findMany({
        select: {
          itemType: true,
          repetitions: true,
          intervalDays: true,
          dueAt: true,
          lastReviewedAt: true,
        },
      }),
      prisma.dailyStats.findUnique({
        where: { date: todayStr },
        select: {
          cardsStudied: true,
          vocabStudied: true,
          kanjiStudied: true,
        },
      }),
      getAppSettingsSafe(),
    ])

    // Khởi tạo đủ các ngày trong tháng đang xem
    const daysInMonth = getDaysInMonth(year, month)
    const daysMap: Record<string, CalendarMonthDay> = {}
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = formatDateKey(year, month, day)
      daysMap[dateStr] = {
        date: dateStr,
        dueCount: 0,
        totalCount: 0,
        vocabCount: 0,
        kanjiCount: 0,
        overdueCount: 0,
        newCount: 0,
        learningCount: 0,
        reviewCount: 0,
        masteredCount: 0,
      }
    }

    // Khởi tạo dự báo 7 ngày tới (từ hôm nay + 6 ngày tiếp)
    const forecastDates: string[] = []
    const forecastMap: Record<string, CalendarForecastDay> = {}
    for (let i = 0; i < 7; i++) {
      const dateStr = addDaysToDateKey(todayStr, i)
      forecastDates.push(dateStr)
      forecastMap[dateStr] = {
        date: dateStr,
        dueCount: 0,
        totalCount: 0,
        vocabCount: 0,
        kanjiCount: 0,
        overdueCount: 0,
      }
    }

    // Tổng hợp Hôm nay (luôn tính đầy đủ cả 2 mảng để nút hành động chính xác)
    let summaryVocabDue = 0
    let summaryKanjiDue = 0
    let summaryVocabOverdue = 0
    let summaryKanjiOverdue = 0

    // Tổng hợp theo bộ lọc domain cho lịch tháng
    let overdueCount = 0
    let overdueVocabCount = 0
    let overdueKanjiCount = 0
    let totalDueInMonth = 0
    let totalVocabInMonth = 0
    let totalKanjiInMonth = 0

    for (const row of allSrs) {
      const dueDateKey = getDateKeyInTimezone(row.dueAt, APP_TIMEZONE)
      const isVocab = row.itemType === "CARD"
      const isOverdue = dueDateKey < todayStr
      const isDueTodayOrBefore = dueDateKey <= todayStr

      // 1. Luôn cộng vào TodaySummary (không phụ thuộc bộ lọc tab)
      if (isDueTodayOrBefore) {
        if (isVocab) {
          summaryVocabDue += 1
          if (isOverdue) summaryVocabOverdue += 1
        } else {
          summaryKanjiDue += 1
          if (isOverdue) summaryKanjiOverdue += 1
        }
      }

      // 2. Lọc theo mảng đang chọn cho lịch tháng & dự báo 7 ngày
      if (!matchesDomain(row.itemType, domain)) {
        continue
      }

      const status = deriveCardStatus({
        repetitions: row.repetitions,
        intervalDays: row.intervalDays,
        lastReviewedAt: row.lastReviewedAt,
      })

      // Quy ước SRS: mọi thẻ quá hạn (< todayStr) được gom dồn vào hôm nay
      const effectiveDateKey = isOverdue ? todayStr : dueDateKey

      if (isOverdue) {
        overdueCount += 1
        if (isVocab) overdueVocabCount += 1
        else overdueKanjiCount += 1
      }

      // Cập nhật ô ngày trong tháng đang xem
      const monthCell = daysMap[effectiveDateKey]
      if (monthCell) {
        monthCell.totalCount += 1
        monthCell.dueCount += 1
        totalDueInMonth += 1

        if (isVocab) {
          monthCell.vocabCount += 1
          totalVocabInMonth += 1
        } else {
          monthCell.kanjiCount += 1
          totalKanjiInMonth += 1
        }

        if (isOverdue) {
          monthCell.overdueCount += 1
        }

        if (status === "New") monthCell.newCount += 1
        else if (status === "Learning") monthCell.learningCount += 1
        else if (status === "Review") monthCell.reviewCount += 1
        else if (status === "Mastered") monthCell.masteredCount += 1
      }

      // Cập nhật dự báo 7 ngày tới
      const forecastCell = forecastMap[effectiveDateKey]
      if (forecastCell) {
        forecastCell.totalCount += 1
        forecastCell.dueCount += 1
        if (isVocab) forecastCell.vocabCount += 1
        else forecastCell.kanjiCount += 1
        if (isOverdue) forecastCell.overdueCount += 1
      }
    }

    const totalOverdueSummary = summaryVocabOverdue + summaryKanjiOverdue
    const totalDueSummary = summaryVocabDue + summaryKanjiDue

    return {
      monthData: {
        year,
        month,
        domain,
        todayStr,
        overdueCount,
        overdueVocabCount,
        overdueKanjiCount,
        totalDueInMonth,
        totalVocabInMonth,
        totalKanjiInMonth,
        days: Object.values(daysMap),
      },
      forecast: forecastDates.map((d) => forecastMap[d]),
      todaySummary: {
        todayStr,
        totalDue: totalDueSummary,
        overdueCount: totalOverdueSummary,
        dueTodayCount: Math.max(0, totalDueSummary - totalOverdueSummary),
        vocabDueCount: summaryVocabDue,
        kanjiDueCount: summaryKanjiDue,
        vocabOverdueCount: summaryVocabOverdue,
        kanjiOverdueCount: summaryKanjiOverdue,
        cardsStudiedToday: dailyStats?.cardsStudied ?? 0,
        vocabStudiedToday: dailyStats?.vocabStudied ?? 0,
        kanjiStudiedToday: dailyStats?.kanjiStudied ?? 0,
        dailyCardTarget: settings.dailyCardTarget,
      },
    }
  }
)

/**
 * Lấy danh sách chi tiết các thẻ đến hạn cho MỌI ngày được chọn trên lịch
 * (theo múi giờ `Asia/Ho_Chi_Minh`, hỗ trợ lọc `all | vocab | kanji`).
 *
 * - Nếu `dateStr === todayStr`: trả về toàn bộ thẻ quá hạn + đến hạn hôm nay (`dueAt <= cuối ngày hôm nay`).
 * - Nếu `dateStr > todayStr`: trả về toàn bộ thẻ đến hạn trong đúng ngày `dateStr`.
 * - Nếu `dateStr < todayStr`: trả về rỗng (vì thẻ quá hạn đã được gom vào hôm nay).
 */
export async function getDueItemsByDate(
  dateStr: string,
  domain: CalendarDomainFilter = "all"
): Promise<CalendarDayDetailData> {
  const now = new Date()
  const todayStr = getDateKeyInTimezone(now, APP_TIMEZONE)
  parseDateKey(dateStr)

  const isToday = dateStr === todayStr
  const isPast = dateStr < todayStr

  if (isPast) {
    return {
      dateStr,
      todayStr,
      domain,
      isToday: false,
      isPast: true,
      totalCount: 0,
      overdueCount: 0,
      vocabCount: 0,
      kanjiCount: 0,
      items: [],
    }
  }

  const dueAtFilter: Prisma.DateTimeFilter = isToday
    ? { lte: getEndOfDateInVn(todayStr) }
    : {
        gte: getStartOfDateInVn(dateStr),
        lte: getEndOfDateInVn(dateStr),
      }

  const rows = await prisma.srsProgress.findMany({
    where: {
      ...buildDomainWhere(domain),
      dueAt: dueAtFilter,
    },
    orderBy: [{ dueAt: "asc" }, { ease: "asc" }],
    include: {
      card: {
        select: {
          id: true,
          studySetId: true,
          term: true,
          reading: true,
          definition: true,
          jlptLevel: true,
          studySet: {
            select: { id: true, name: true },
          },
        },
      },
      kanji: {
        select: {
          id: true,
          character: true,
          hanViet: true,
          meaningVi: true,
          jlptLevel: true,
          lessons: {
            orderBy: { lesson: { orderIndex: "asc" } },
            take: 1,
            select: {
              lesson: {
                select: { id: true, code: true, title: true },
              },
            },
          },
        },
      },
      compound: {
        select: {
          id: true,
          word: true,
          hanViet: true,
          meaningVi: true,
          kanjis: {
            orderBy: { position: "asc" },
            take: 1,
            select: {
              kanji: {
                select: {
                  lessons: {
                    orderBy: { lesson: { orderIndex: "asc" } },
                    take: 1,
                    select: {
                      lesson: {
                        select: { id: true, code: true, title: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  const items: CalendarDueItem[] = []
  let overdueCount = 0
  let vocabCount = 0
  let kanjiCount = 0

  for (const row of rows) {
    const dueDateKey = getDateKeyInTimezone(row.dueAt, APP_TIMEZONE)
    const isOverdue = dueDateKey < todayStr
    const status = deriveCardStatus({
      repetitions: row.repetitions,
      intervalDays: row.intervalDays,
      lastReviewedAt: row.lastReviewedAt,
    })

    if (row.itemType === "CARD" && row.card) {
      vocabCount += 1
      if (isOverdue) overdueCount += 1

      items.push({
        id: row.id,
        entityId: row.card.id,
        itemType: "CARD",
        domain: "vocab",
        primaryText: row.card.term,
        secondaryText: row.card.reading || null,
        meaning: row.card.definition,
        jlptLevel: row.card.jlptLevel ?? null,
        sourceLabel: row.card.studySet?.name ?? "Bộ thẻ từ vựng",
        sourceHref: row.card.studySetId ? `/sets/${row.card.studySetId}` : null,
        studySetId: row.card.studySetId,
        status,
        intervalDays: row.intervalDays,
        intervalLabel: formatInterval(row.intervalDays),
        easeFactor: roundEase(row.ease),
        repetitions: row.repetitions,
        lapses: row.lapses,
        dueAt: row.dueAt.toISOString(),
        dueDateKey,
        isOverdue,
      })
    } else if (row.itemType === "KANJI" && row.kanji) {
      kanjiCount += 1
      if (isOverdue) overdueCount += 1

      const firstLesson = row.kanji.lessons[0]?.lesson ?? null
      items.push({
        id: row.id,
        entityId: row.kanji.id,
        itemType: "KANJI",
        domain: "kanji",
        primaryText: row.kanji.character,
        // Bất biến Kanji Hán Việt: chỉ hiển thị âm Hán Việt, tuyệt đối KHÔNG lộ Kana
        secondaryText: row.kanji.hanViet,
        meaning: row.kanji.meaningVi,
        jlptLevel: row.kanji.jlptLevel ?? null,
        sourceLabel: firstLesson
          ? `${firstLesson.code} · ${firstLesson.title}`
          : "Kho chữ Hán",
        sourceHref: firstLesson
          ? `/kanji?tab=lesson&group=${encodeURIComponent(firstLesson.id)}`
          : "/kanji",
        studySetId: null,
        status,
        intervalDays: row.intervalDays,
        intervalLabel: formatInterval(row.intervalDays),
        easeFactor: roundEase(row.ease),
        repetitions: row.repetitions,
        lapses: row.lapses,
        dueAt: row.dueAt.toISOString(),
        dueDateKey,
        isOverdue,
      })
    } else if (row.itemType === "COMPOUND" && row.compound) {
      kanjiCount += 1
      if (isOverdue) overdueCount += 1

      const firstLesson =
        row.compound.kanjis[0]?.kanji.lessons[0]?.lesson ?? null
      items.push({
        id: row.id,
        entityId: row.compound.id,
        itemType: "COMPOUND",
        domain: "kanji",
        primaryText: row.compound.word,
        // Bất biến Kanji Hán Việt: chỉ hiển thị âm Hán Việt, tuyệt đối KHÔNG lộ Kana
        secondaryText: row.compound.hanViet,
        meaning: row.compound.meaningVi,
        jlptLevel: null,
        sourceLabel: firstLesson
          ? `${firstLesson.code} · ${firstLesson.title}`
          : "Kho từ ghép Kanji",
        sourceHref: firstLesson
          ? `/kanji?tab=lesson&group=${encodeURIComponent(firstLesson.id)}`
          : "/kanji/flashcards",
        studySetId: null,
        status,
        intervalDays: row.intervalDays,
        intervalLabel: formatInterval(row.intervalDays),
        easeFactor: roundEase(row.ease),
        repetitions: row.repetitions,
        lapses: row.lapses,
        dueAt: row.dueAt.toISOString(),
        dueDateKey,
        isOverdue,
      })
    }
  }

  return {
    dateStr,
    todayStr,
    domain,
    isToday,
    isPast: false,
    totalCount: items.length,
    overdueCount,
    vocabCount,
    kanjiCount,
    items,
  }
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
