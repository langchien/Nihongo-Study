import { beforeEach, describe, expect, it, vi } from "vitest"

const mockDailyStatsFindMany = vi.hoisted(() => vi.fn())

vi.mock("@/lib/prisma", () => ({
  prisma: {
    dailyStats: {
      findMany: mockDailyStatsFindMany,
    },
  },
}))

import { formatDurationFromSeconds } from "@/components/stats/stats-formatters"
import { normalizeVietnamese } from "@/lib/dal/search"
import {
  getDailyStats,
  getHeatmapData,
  normalizeStatsTimeRange,
} from "@/lib/dal/stats"
import {
  buildKanjiMistakeQuizHref,
  buildVocabMistakeStudyHref,
  type KanjiMistakeRow,
  type VocabMistakeRow,
} from "@/lib/mistakes/helpers"

function makeVocabRow(
  overrides: Partial<VocabMistakeRow> = {}
): VocabMistakeRow {
  return {
    id: "m-1",
    cardId: "card-1",
    studySetId: "set-1",
    studySetName: "Minna Bài 1",
    term: "電車",
    reading: "でんしゃ",
    definition: "Tàu điện",
    jlptLevel: "N5",
    wordType: "Noun",
    status: "ACTIVE",
    wrongCount: 3,
    correctCount: 1,
    accuracy: 25,
    lastWrongAtMs: Date.now(),
    lastWrongAtLabel: "25/12/2026",
    ...overrides,
  }
}

function makeKanjiRow(
  overrides: Partial<KanjiMistakeRow> = {}
): KanjiMistakeRow {
  return {
    id: "km-1",
    itemType: "KANJI",
    status: "ACTIVE",
    kanjiId: "k-1",
    compoundId: null,
    wrongCount: 2,
    lastWrongAtMs: Date.now(),
    lastWrongAtLabel: "25/12/2026",
    displaySurface: "電",
    hanViet: "ĐIỆN",
    meaningVi: "Điện, tia chớp",
    jlptLevel: "N5",
    ...overrides,
  }
}

describe("Phase 4 Bug-Fix #1: Stats duration & Heatmap (không chia 60 hai lần)", () => {
  beforeEach(() => {
    mockDailyStatsFindMany.mockReset()
  })

  it("formatDurationFromSeconds định dạng chính xác từ giây sang tiếng Việt (chỉ chia 60 đúng 1 lần)", () => {
    expect(formatDurationFromSeconds(0)).toBe("0 phút")
    expect(formatDurationFromSeconds(0, { zeroAsSeconds: true })).toBe("0 giây")
    expect(formatDurationFromSeconds(45)).toBe("45 giây")
    expect(formatDurationFromSeconds(60)).toBe("1 phút")
    expect(formatDurationFromSeconds(135, { detailed: true })).toBe(
      "2 phút 15 giây"
    )
    // 1800 giây = 30 phút (nếu chia 60 hai lần sẽ sai thành 1 phút hoặc 0 phút)
    expect(formatDurationFromSeconds(1800)).toBe("30 phút")
    expect(formatDurationFromSeconds(1800, { detailed: true })).toBe("30 phút")
    expect(formatDurationFromSeconds(3600)).toBe("1 giờ")
    expect(formatDurationFromSeconds(5400)).toBe("1 giờ 30 phút")
  })

  it("getHeatmapData giữ nguyên timeSpentSeconds (giây) từ DB và tách vocabStudied/kanjiStudied", async () => {
    mockDailyStatsFindMany.mockResolvedValueOnce([
      {
        date: "2026-03-10",
        cardsStudied: 25,
        vocabStudied: 15,
        kanjiStudied: 10,
        timeSpent: 1800, // 30 phút tính bằng giây trong DailyStats
      },
    ])

    const cells = await getHeatmapData("2026")
    const target = cells.find((c) => c.date === "2026-03-10")

    expect(target).toBeDefined()
    expect(target?.count).toBe(25)
    expect(target?.vocabStudied).toBe(15)
    expect(target?.kanjiStudied).toBe(10)
    // DAL phải giữ nguyên đơn vị GIÂY (1800), không chia 60 sớm
    expect(target?.timeSpentSeconds).toBe(1800)
    // Khi UI định dạng đúng 1 lần -> đúng "30 phút"
    expect(
      formatDurationFromSeconds(target!.timeSpentSeconds, { detailed: true })
    ).toBe("30 phút")
  })
})

describe('Phase 4 Bug-Fix #2: Bộ lọc thời gian "all" không fallback về 30 ngày', () => {
  beforeEach(() => {
    mockDailyStatsFindMany.mockReset()
  })

  it("normalizeStatsTimeRange chuẩn hóa đầy đủ 7d, 30d, 90d, all và giá trị legacy", () => {
    expect(normalizeStatsTimeRange("7")).toBe("7d")
    expect(normalizeStatsTimeRange("7d")).toBe("7d")
    expect(normalizeStatsTimeRange("30")).toBe("30d")
    expect(normalizeStatsTimeRange("30d")).toBe("30d")
    expect(normalizeStatsTimeRange("90")).toBe("90d")
    expect(normalizeStatsTimeRange("90d")).toBe("90d")
    expect(normalizeStatsTimeRange("all")).toBe("all")
    expect(normalizeStatsTimeRange("invalid")).toBe("30d")
  })

  it('getDailyStats("all") truy vấn không giới hạn ngày bắt đầu và trả dữ liệu cách đây > 30 ngày', async () => {
    mockDailyStatsFindMany.mockResolvedValueOnce([
      {
        id: "d-old-1",
        date: "2024-01-15",
        cardsStudied: 12,
        vocabStudied: 8,
        kanjiStudied: 4,
        cardsCorrect: 10,
        cardsIncorrect: 2,
        timeSpent: 600,
        newCardsSeen: 5,
        reviewCards: 7,
        streak: 1,
      },
      {
        id: "d-old-2",
        date: "2025-06-20",
        cardsStudied: 30,
        vocabStudied: 20,
        kanjiStudied: 10,
        cardsCorrect: 27,
        cardsIncorrect: 3,
        timeSpent: 1500,
        newCardsSeen: 10,
        reviewCards: 20,
        streak: 5,
      },
    ])

    const rows = await getDailyStats("all")

    expect(mockDailyStatsFindMany).toHaveBeenCalledTimes(1)
    expect(mockDailyStatsFindMany).toHaveBeenCalledWith({
      orderBy: { date: "asc" },
    })
    expect(rows).toHaveLength(2)
    expect(rows[0].date).toBe("2024-01-15")
    expect(rows[0].vocabStudied).toBe(8)
    expect(rows[0].kanjiStudied).toBe(4)
    expect(rows[0].timeSpentSeconds).toBe(600)
    expect(rows[1].date).toBe("2025-06-20")
  })

  it('getDailyStats("7d") truy vấn đúng khoảng 7 ngày và lấp đủ 7 điểm dữ liệu', async () => {
    mockDailyStatsFindMany.mockResolvedValueOnce([])

    const rows = await getDailyStats("7d")

    expect(mockDailyStatsFindMany).toHaveBeenCalledTimes(1)
    const callArg = mockDailyStatsFindMany.mock.calls[0]?.[0] as {
      where?: { date?: { gte?: string; lte?: string } }
    }
    expect(callArg.where?.date?.gte).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(callArg.where?.date?.lte).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(rows).toHaveLength(7)
  })
})

describe("Phase 4 Helpers: normalizeVietnamese & Mistakes URL builders", () => {
  it("normalizeVietnamese bỏ dấu tiếng Việt, chuyển đ/Đ -> d, hạ chữ thường và cắt khoảng trắng", () => {
    expect(normalizeVietnamese("  ĐIỆN THOẠI  ")).toBe("dien thoai")
    expect(normalizeVietnamese("Đường đi Nhật Bản")).toBe("duong di nhat ban")
    expect(normalizeVietnamese("Hán Việt: Thủy, Hỏa, Mộc")).toBe(
      "han viet: thuy, hoa, moc"
    )
    expect(normalizeVietnamese("電車")).toBe("電車")
  })

  it("buildVocabMistakeStudyHref tạo đúng URL /study/session/[mode] với cardIds khử trùng và mode=mistakes", () => {
    expect(buildVocabMistakeStudyHref("flashcard", [])).toBe("")

    const activeHref = buildVocabMistakeStudyHref("write", [
      makeVocabRow({ id: "m-1", cardId: "c-1", status: "ACTIVE" }),
      makeVocabRow({ id: "m-2", cardId: "c-2", status: "ACTIVE" }),
      makeVocabRow({ id: "m-3", cardId: "c-1", status: "ACTIVE" }),
    ])
    const activeUrl = new URL(activeHref, "http://localhost")
    expect(activeUrl.pathname).toBe("/study/session/write")
    expect(activeUrl.searchParams.get("mode")).toBe("mistakes")
    expect(activeUrl.searchParams.get("cardIds")).toBe("c-1,c-2")
    expect(activeUrl.searchParams.get("shuffle")).toBe("true")

    const mixedHref = buildVocabMistakeStudyHref("learn", [
      makeVocabRow({ id: "m-1", cardId: "c-1", status: "ACTIVE" }),
      makeVocabRow({ id: "m-2", cardId: "c-2", status: "MASTERED" }),
    ])
    const mixedUrl = new URL(mixedHref, "http://localhost")
    expect(mixedUrl.pathname).toBe("/study/session/learn")
    expect(mixedUrl.searchParams.get("mode")).toBeNull()
    expect(mixedUrl.searchParams.get("cardIds")).toBe("c-1,c-2")

    // Nhiều hơn 80 thẻ ACTIVE + useAllActiveShortcut => bỏ cardIds, dùng mode=mistakes
    const manyRows = Array.from({ length: 85 }, (_, i) =>
      makeVocabRow({ id: `m-${i}`, cardId: `c-${i}`, status: "ACTIVE" })
    )
    const shortcutHref = buildVocabMistakeStudyHref("flashcard", manyRows, {
      useAllActiveShortcut: true,
    })
    const shortcutUrl = new URL(shortcutHref, "http://localhost")
    expect(shortcutUrl.searchParams.get("mode")).toBe("mistakes")
    expect(shortcutUrl.searchParams.get("cardIds")).toBeNull()
  })

  it("buildKanjiMistakeQuizHref chỉ lọc mục ACTIVE và trả /kanji/quiz khi rỗng", () => {
    expect(buildKanjiMistakeQuizHref([])).toBe("/kanji/quiz")
    expect(
      buildKanjiMistakeQuizHref([
        makeKanjiRow({ id: "km-1", status: "MASTERED" }),
      ])
    ).toBe("/kanji/quiz")

    const href = buildKanjiMistakeQuizHref([
      makeKanjiRow({ id: "km-1", status: "ACTIVE" }),
      makeKanjiRow({ id: "km-2", status: "MASTERED" }),
      makeKanjiRow({ id: "km-3", status: "ACTIVE" }),
    ])
    expect(href).toBe("/kanji/quiz?source=mistakes&ids=km-1%2Ckm-3")
  })
})
