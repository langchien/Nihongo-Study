import type { Prisma } from "@/generated/prisma/client"
import { prisma } from "@/lib/prisma"
import { deriveCardStatus, formatInterval } from "@/lib/srs/sm2"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs/streak"
import {
  buildDomainWhere,
  getEndOfDateInVn,
  getStartOfDateInVn,
  parseDateKey,
  roundEase,
  type CalendarDayDetailData,
  type CalendarDomainFilter,
  type CalendarDueItem,
} from "./shared"

/**
 * Lấy danh sách chi tiết các thẻ đến hạn cho MỌI ngày được chọn trên lịch
 * (theo múi giờ `Asia/Ho_Chi_Minh`, hỗ trợ lọc `all | vocab | kanji`).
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
          studySet: { select: { id: true, name: true } },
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
              lesson: { select: { id: true, code: true, title: true } },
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
                      lesson: { select: { id: true, code: true, title: true } },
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
