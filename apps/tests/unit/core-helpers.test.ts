import { describe, expect, it } from "vitest"
import { z } from "zod"

import {
  actionFailure,
  actionSuccess,
  zodFailure,
} from "@/lib/action-result"
import { computeLessonOrderIndex } from "@/lib/import/lesson-order"
import {
  filterQuizScope,
  type ScopedCompoundItem,
  type ScopedKanjiItem,
} from "@/lib/kanji/scope"
import { isEditableTarget } from "@/lib/keyboard"
import {
  buildKanjiMistakeQuizHref,
  buildVocabMistakeStudyHref,
  matchesNormalizedSearch,
  normalizeVietnameseText,
  type KanjiMistakeRow,
  type VocabMistakeRow,
} from "@/lib/mistakes/helpers"

describe("action-result helpers", () => {
  it("tạo đúng ActionResult cho thành công, thất bại và lỗi Zod", () => {
    expect(actionSuccess({ id: "1" })).toEqual({ ok: true, data: { id: "1" } })
    expect(actionFailure("Lỗi mạng")).toEqual({ ok: false, error: "Lỗi mạng" })
    expect(
      actionFailure("Lỗi field", { name: ["Bắt buộc"] })
    ).toEqual({
      ok: false,
      error: "Lỗi field",
      fieldErrors: { name: ["Bắt buộc"] },
    })

    const schema = z.object({
      name: z.string().min(2, "Tên quá ngắn"),
      count: z.number().min(1, "Tối thiểu 1"),
    })
    const parsed = schema.safeParse({ name: "a", count: 0 })
    expect(parsed.success).toBe(false)
    if (!parsed.success) {
      expect(zodFailure(parsed.error)).toEqual({
        ok: false,
        error: "Tên quá ngắn",
        fieldErrors: {
          name: ["Tên quá ngắn"],
          count: ["Tối thiểu 1"],
        },
      })
    }
  })
})

describe("keyboard.isEditableTarget", () => {
  it("nhận diện chính xác input, textarea, select, contenteditable và role=textbox", () => {
    expect(isEditableTarget(null)).toBe(false)
    expect(isEditableTarget({ tagName: "DIV" } as unknown as EventTarget)).toBe(
      false
    )
    expect(
      isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: "textarea" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "DIV",
        isContentEditable: true,
      } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "DIV",
        getAttribute: (name: string) => (name === "role" ? "textbox" : null),
      } as unknown as EventTarget)
    ).toBe(true)
    expect(
      isEditableTarget({
        tagName: "SPAN",
        closest: (selector: string) =>
          selector.includes("contenteditable") ? {} : null,
      } as unknown as EventTarget)
    ).toBe(true)
  })
})

describe("lesson-order.computeLessonOrderIndex", () => {
  it("sắp xếp tự nhiên N5 < N4 < N3 < N2 < N1 < khác theo số bài", () => {
    const n5_01 = computeLessonOrderIndex("N5-01", "N5")
    const n5_02 = computeLessonOrderIndex("N5-02", "N5")
    const n4_11 = computeLessonOrderIndex("N4-11", "n4")
    const n3_21 = computeLessonOrderIndex("N3-21", "N3")
    const other = computeLessonOrderIndex("CUSTOM-05", null)
    const noDigit = computeLessonOrderIndex("INTRO", "N5")

    expect(n5_01).toBe(1)
    expect(n5_02).toBe(2)
    expect(n4_11).toBe(10011)
    expect(n3_21).toBe(20021)
    expect(other).toBe(90005)
    expect(noDigit).toBe(9999)
    expect(n5_01).toBeLessThan(n5_02)
    expect(n5_02).toBeLessThan(n4_11)
    expect(n4_11).toBeLessThan(n3_21)
    expect(n3_21).toBeLessThan(other)
  })
})

describe("mistakes/helpers", () => {
  it("bỏ dấu tiếng Việt (kể cả đ/Đ) và tìm kiếm không phân biệt dấu", () => {
    expect(normalizeVietnameseText("  ĐIỆN — Đường phố  ")).toBe(
      "dien — duong pho"
    )
    expect(
      matchesNormalizedSearch(["電", "ĐIỆN", "Tàu điện"], "dien")
    ).toBe(true)
    expect(
      matchesNormalizedSearch(["電", "ĐIỆN", "Tàu điện"], "tau dien")
    ).toBe(true)
    expect(matchesNormalizedSearch(["電", "ĐIỆN"], "電")).toBe(true)
    expect(matchesNormalizedSearch(["電", "ĐIỆN"], "   ")).toBe(true)
    expect(matchesNormalizedSearch(["電", "ĐIỆN"], "bien")).toBe(false)
  })

  it("tạo đúng URL ôn nhanh Từ vựng và Quiz lỗi sai Kanji", () => {
    const vocabRow = (
      id: string,
      status: "ACTIVE" | "MASTERED"
    ): VocabMistakeRow => ({
      id: `m-${id}`,
      cardId: `c-${id}`,
      studySetId: "s-1",
      studySetName: "Bài 1",
      term: "私",
      reading: "わたし",
      definition: "Tôi",
      jlptLevel: "N5",
      wordType: "Noun",
      status,
      wrongCount: 2,
      correctCount: 1,
      accuracy: 33,
      lastWrongAtMs: 1,
      lastWrongAtLabel: "hôm nay",
    })

    expect(buildVocabMistakeStudyHref("flashcard", [])).toBe("")
    const activeHref = buildVocabMistakeStudyHref("learn", [
      vocabRow("1", "ACTIVE"),
      vocabRow("2", "ACTIVE"),
    ])
    expect(activeHref).toContain("/study/session/learn")
    expect(activeHref).toContain("mode=mistakes")
    expect(activeHref).toContain("cardIds=c-1%2Cc-2")

    const kanjiRow = (
      id: string,
      status: "ACTIVE" | "MASTERED"
    ): KanjiMistakeRow => ({
      id,
      itemType: "KANJI",
      status,
      kanjiId: `k-${id}`,
      compoundId: null,
      wrongCount: 3,
      lastWrongAtMs: 1,
      lastWrongAtLabel: "hôm nay",
      displaySurface: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      jlptLevel: "N5",
    })

    expect(buildKanjiMistakeQuizHref([kanjiRow("1", "MASTERED")])).toBe(
      "/kanji/quiz"
    )
    expect(
      buildKanjiMistakeQuizHref([
        kanjiRow("m1", "ACTIVE"),
        kanjiRow("m2", "MASTERED"),
        kanjiRow("m3", "ACTIVE"),
      ])
    ).toBe("/kanji/quiz?source=mistakes&ids=m1%2Cm3")
  })
})

describe("kanji/scope.filterQuizScope (bao gồm folder & onlyLearned)", () => {
  const kanjis: ScopedKanjiItem[] = [
    {
      id: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Mưa và ruộng",
      similarKanjis: [],
      isLearned: true,
      lessonIds: ["l1"],
      radicals: [
        {
          radicalId: "r-rain",
          symbol: "雨",
          nameVi: "Vũ",
          meaningVi: "Mưa",
          isPrimary: true,
          baseRadicalId: "r-rain",
        },
      ],
      topicIds: ["t1"],
      baseRadicalIds: ["r-rain"],
    },
    {
      id: "k2",
      character: "海",
      hanViet: "HẢI",
      meaningVi: "Biển",
      mnemonic: "Nước mỗi ngày",
      similarKanjis: [],
      isLearned: false,
      lessonIds: ["l2"],
      radicals: [
        {
          radicalId: "r-water-var",
          symbol: "氵",
          nameVi: "Thủy",
          meaningVi: "Nước",
          isPrimary: true,
          baseRadicalId: "r-water",
        },
      ],
      topicIds: ["t2"],
      baseRadicalIds: ["r-water"],
    },
  ]

  const compounds: ScopedCompoundItem[] = [
    {
      id: "c1",
      word: "電車",
      hanViet: "Điện xa",
      meaningVi: "Tàu điện",
      note: null,
      kanjiIds: ["k1"],
    },
    {
      id: "c2",
      word: "海外",
      hanViet: "Hải ngoại",
      meaningVi: "Nước ngoài",
      note: null,
      kanjiIds: ["k2"],
    },
  ]

  it("lọc theo thư mục bài học lồng nhau và kết hợp onlyLearned", () => {
    const res = filterQuizScope(kanjis, compounds, {
      source: "folder",
      folderId: "f-root",
      lessonFolders: [
        { id: "f-root", name: "N5", parentId: null, orderIndex: 0 },
        { id: "f-sub", name: "Cụm 1", parentId: "f-root", orderIndex: 0 },
      ],
      lessons: [
        { id: "l1", folderId: "f-root" },
        { id: "l2", folderId: "f-sub" },
      ],
    })
    expect(res.kanjis.map((k) => k.id)).toEqual(["k1", "k2"])

    const learnedOnly = filterQuizScope(kanjis, compounds, {
      source: "folder",
      folderId: "f-root",
      descendantLessonIds: ["l1", "l2"],
      onlyLearned: true,
    })
    expect(learnedOnly.kanjis.map((k) => k.id)).toEqual(["k1"])
    expect(learnedOnly.compounds.map((c) => c.id)).toEqual(["c1"])
  })

  it("lọc theo bộ thủ biến thể tự quy đổi về bộ gốc", () => {
    const res = filterQuizScope(kanjis, compounds, {
      source: "radical",
      radicalId: "r-water-var",
      variantToBaseRadicalMap: { "r-water-var": "r-water" },
    })
    expect(res.kanjis.map((k) => k.id)).toEqual(["k2"])
    expect(res.compounds.map((c) => c.id)).toEqual(["c2"])
  })
})
