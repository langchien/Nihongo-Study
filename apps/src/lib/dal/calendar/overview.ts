import { cache } from "react"
import { getAppSettingsSafe } from "@/lib/dal/settings"
import { prisma } from "@/lib/prisma"
import { deriveCardStatus } from "@/lib/srs/sm2"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs/streak"
import {
  addDaysToDateKey,
  formatDateKey,
  getDaysInMonth,
  matchesDomain,
  parseDateKey,
  type CalendarDomainFilter,
  type CalendarForecastDay,
  type CalendarMonthData,
  type CalendarMonthDay,
  type CalendarTodaySummary,
} from "./shared"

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

    let summaryVocabDue = 0
    let summaryKanjiDue = 0
    let summaryVocabOverdue = 0
    let summaryKanjiOverdue = 0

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

      if (isDueTodayOrBefore) {
        if (isVocab) {
          summaryVocabDue += 1
          if (isOverdue) summaryVocabOverdue += 1
        } else {
          summaryKanjiDue += 1
          if (isOverdue) summaryKanjiOverdue += 1
        }
      }

      if (!matchesDomain(row.itemType, domain)) {
        continue
      }

      const status = deriveCardStatus({
        repetitions: row.repetitions,
        intervalDays: row.intervalDays,
        lastReviewedAt: row.lastReviewedAt,
      })

      const effectiveDateKey = isOverdue ? todayStr : dueDateKey

      if (isOverdue) {
        overdueCount += 1
        if (isVocab) overdueVocabCount += 1
        else overdueKanjiCount += 1
      }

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
