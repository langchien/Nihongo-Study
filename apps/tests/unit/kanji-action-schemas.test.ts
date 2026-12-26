import { describe, expect, it } from "vitest"

import {
  completeKanjiSessionSchema,
  gradeKanjiFlashcardSchema,
  kanjiSrsStateSchema,
  loadDeckSchema,
  mistakeIdsSchema,
  recordMistakeSchema,
  scopeFilterSchema,
  setKanjiGroupLearnedSchema,
  snapshotSchema,
  toggleKanjiLearnedSchema,
} from "@/lib/kanji/schemas"

const VALID_SRS = {
  ease: 2.5,
  intervalDays: 6,
  repetitions: 2,
  lapses: 0,
  dueAt: "2026-12-24T08:00:00.000Z",
  lastReviewedAt: "2026-12-18T08:00:00.000Z",
}

describe("kanji/schemas — kanjiSrsStateSchema", () => {
  it("chấp nhận trạng thái SRS hợp lệ và lastReviewedAt = null", () => {
    expect(kanjiSrsStateSchema.safeParse(VALID_SRS).success).toBe(true)
    expect(
      kanjiSrsStateSchema.safeParse({
        ...VALID_SRS,
        lastReviewedAt: null,
        intervalDays: 0,
      }).success
    ).toBe(true)
  })

  it("từ chối ngày không hợp lệ, ease < 1.3, interval âm và count không nguyên", () => {
    const badDue = kanjiSrsStateSchema.safeParse({
      ...VALID_SRS,
      dueAt: "not-a-date",
    })
    expect(badDue.success).toBe(false)
    if (!badDue.success) {
      expect(badDue.error.issues[0]?.message).toBe("Ngày đến hạn không hợp lệ.")
    }

    const badLast = kanjiSrsStateSchema.safeParse({
      ...VALID_SRS,
      lastReviewedAt: "invalid-iso",
    })
    expect(badLast.success).toBe(false)
    if (!badLast.success) {
      expect(badLast.error.issues[0]?.message).toBe(
        "Ngày ôn gần nhất không hợp lệ."
      )
    }

    const belowMin = kanjiSrsStateSchema.safeParse({ ...VALID_SRS, ease: 1.29 })
    expect(belowMin.success).toBe(false)
    if (!belowMin.success) {
      expect(belowMin.error.issues[0]?.message).toBe(
        "Hệ số dễ (ease) tối thiểu là 1.3."
      )
    }

    expect(
      kanjiSrsStateSchema.safeParse({ ...VALID_SRS, ease: 1.3 }).success
    ).toBe(true)
    expect(
      kanjiSrsStateSchema.safeParse({ ...VALID_SRS, ease: Number.NaN }).success
    ).toBe(false)
    expect(
      kanjiSrsStateSchema.safeParse({
        ...VALID_SRS,
        ease: Number.POSITIVE_INFINITY,
      }).success
    ).toBe(false)
    expect(
      kanjiSrsStateSchema.safeParse({ ...VALID_SRS, intervalDays: -1 }).success
    ).toBe(false)
    expect(
      kanjiSrsStateSchema.safeParse({ ...VALID_SRS, repetitions: 1.5 }).success
    ).toBe(false)
    expect(
      kanjiSrsStateSchema.safeParse({ ...VALID_SRS, lapses: -1 }).success
    ).toBe(false)
  })
})

describe("kanji/schemas — gradeKanjiFlashcardSchema & snapshotSchema", () => {
  it("chấp nhận KANJI / COMPOUND hợp lệ, trim itemId và kiểm soát timeSpentSeconds", () => {
    const res = gradeKanjiFlashcardSchema.safeParse({
      itemType: "KANJI",
      itemId: "  k-123  ",
      grade: "GOOD",
      timeSpentSeconds: 15,
    })
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.itemId).toBe("k-123")
    }

    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "COMPOUND",
        itemId: "c-1",
        grade: "AGAIN",
      }).success
    ).toBe(true)

    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "KANJI",
        itemId: "   ",
        grade: "EASY",
      }).success
    ).toBe(false)

    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "RADICAL",
        itemId: "r-1",
        grade: "GOOD",
      }).success
    ).toBe(false)

    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "KANJI",
        itemId: "k-1",
        grade: "GOOD",
        timeSpentSeconds: 3601,
      }).success
    ).toBe(false)
  })

  it("snapshotSchema chấp nhận previous = null hoặc state hợp lệ", () => {
    expect(
      snapshotSchema.safeParse({
        itemType: "KANJI",
        itemId: "k-1",
        previous: null,
      }).success
    ).toBe(true)
    expect(
      snapshotSchema.safeParse({
        itemType: "COMPOUND",
        itemId: "c-1",
        previous: VALID_SRS,
      }).success
    ).toBe(true)
    expect(
      snapshotSchema.safeParse({
        itemType: "KANJI",
        itemId: "",
        previous: null,
      }).success
    ).toBe(false)
  })
})

describe("kanji/schemas — scopeFilterSchema & loadDeckSchema", () => {
  it("chấp nhận đủ 6 nguồn lọc scope hợp lệ và từ chối nguồn/field sai", () => {
    expect(scopeFilterSchema.safeParse({ source: "all" }).success).toBe(true)
    expect(
      scopeFilterSchema.safeParse({ source: "lesson", lessonId: "  l-1 " })
        .success
    ).toBe(true)
    expect(
      scopeFilterSchema.safeParse({
        source: "lessons",
        lessonIds: ["l-1", "l-2"],
      }).success
    ).toBe(true)
    expect(
      scopeFilterSchema.safeParse({
        source: "folder",
        folderId: "f-1",
        descendantLessonIds: ["l-1"],
      }).success
    ).toBe(true)
    expect(
      scopeFilterSchema.safeParse({
        source: "radical",
        radicalId: "r-1",
        variantToBaseRadicalMap: { v1: "b1" },
      }).success
    ).toBe(true)
    expect(
      scopeFilterSchema.safeParse({
        source: "topic",
        topicId: "t-1",
        onlyLearned: true,
      }).success
    ).toBe(true)

    expect(scopeFilterSchema.safeParse({ source: "unknown" }).success).toBe(
      false
    )
    expect(
      scopeFilterSchema.safeParse({
        source: "lessons",
        lessonIds: ["l-1", " "],
      }).success
    ).toBe(false)
  })

  it("loadDeckSchema kiểm soát biên limit 1..500, mode và filter", () => {
    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "due",
        filter: "kanji",
        limit: 1,
      }).success
    ).toBe(true)
    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "all",
        filter: "compound",
        limit: 500,
      }).success
    ).toBe(true)
    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "due",
        limit: null,
      }).success
    ).toBe(true)

    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "due",
        limit: 0,
      }).success
    ).toBe(false)
    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "due",
        limit: 501,
      }).success
    ).toBe(false)
    expect(
      loadDeckSchema.safeParse({
        scope: { source: "all" },
        mode: "due",
        filter: "radical",
      }).success
    ).toBe(false)
  })
})

describe("kanji/schemas — recordMistake, learned & session", () => {
  it("recordMistakeSchema kiểm tra chéo itemType với kanjiId/compoundId", () => {
    expect(
      recordMistakeSchema.safeParse({ itemType: "KANJI", kanjiId: "k-1" })
        .success
    ).toBe(true)
    expect(
      recordMistakeSchema.safeParse({ itemType: "COMPOUND", compoundId: "c-1" })
        .success
    ).toBe(true)

    const missingKanji = recordMistakeSchema.safeParse({ itemType: "KANJI" })
    expect(missingKanji.success).toBe(false)
    if (!missingKanji.success) {
      expect(missingKanji.error.issues[0]?.message).toBe(
        "Mục lỗi KANJI phải có đúng kanjiId và không có compoundId."
      )
    }

    const bothIds = recordMistakeSchema.safeParse({
      itemType: "COMPOUND",
      kanjiId: "k-1",
      compoundId: "c-1",
    })
    expect(bothIds.success).toBe(false)
    if (!bothIds.success) {
      expect(bothIds.error.issues[0]?.message).toBe(
        "Mục lỗi COMPOUND phải có đúng compoundId và không có kanjiId."
      )
    }
  })

  it("mistakeIdsSchema, toggleKanjiLearnedSchema, setKanjiGroupLearnedSchema và completeKanjiSessionSchema", () => {
    expect(mistakeIdsSchema.safeParse([]).success).toBe(true)
    expect(mistakeIdsSchema.safeParse(["m-1", "   "]).success).toBe(false)

    expect(
      toggleKanjiLearnedSchema.safeParse({ kanjiId: " k-1 ", isLearned: true })
        .success
    ).toBe(true)
    expect(
      toggleKanjiLearnedSchema.safeParse({ kanjiId: "", isLearned: true })
        .success
    ).toBe(false)

    expect(
      setKanjiGroupLearnedSchema.safeParse({ kanjiIds: [], isLearned: true })
        .success
    ).toBe(false)
    expect(
      setKanjiGroupLearnedSchema.safeParse({
        kanjiIds: ["k-1", "k-2"],
        isLearned: false,
      }).success
    ).toBe(true)

    expect(
      completeKanjiSessionSchema.safeParse({
        mode: "KanjiQuiz",
        lessonId: "l-1",
        scopeLabel: "Bài N5-01",
        duration: 120,
        totalCards: 10,
        correctCards: 8,
        incorrectCards: 2,
        score: 80,
        syncDailyStatsAndStreak: true,
      }).success
    ).toBe(true)
    expect(
      completeKanjiSessionSchema.safeParse({
        mode: "KanjiQuiz",
        duration: 10,
        totalCards: 10,
        correctCards: 10,
        incorrectCards: 0,
        score: 101,
        syncDailyStatsAndStreak: false,
      }).success
    ).toBe(false)
  })
})
