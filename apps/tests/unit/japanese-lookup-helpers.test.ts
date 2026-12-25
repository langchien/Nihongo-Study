import { describe, expect, it } from "vitest"

import {
  extractKanjiCharacters,
  kanaToRomaji,
  normalizeLookupQuery,
  parseFuriganaSegments,
  sortLocalVocabCards,
  type LocalVocabCardHit,
} from "@/lib/japanese-lookup-helpers"

describe("japanese-lookup-helpers", () => {
  it("normalizes whitespace in lookup queries", () => {
    expect(normalizeLookupQuery("  電車   駅  ")).toBe("電車 駅")
    expect(normalizeLookupQuery("   ")).toBe("")
  })

  it("extracts unique Kanji characters in order up to the limit", () => {
    expect(extractKanjiCharacters("電車と電気")).toEqual(["電", "車", "気"])
    expect(extractKanjiCharacters("ひらがなカタカナ123")).toEqual([])
    expect(extractKanjiCharacters("一二三四五六七八", 4)).toEqual([
      "一",
      "二",
      "三",
      "四",
    ])
  })

  it("converts Hiragana and Katakana readings to Romaji", () => {
    expect(kanaToRomaji("でんしゃ")).toBe("densha")
    expect(kanaToRomaji("べんきょう")).toBe("benkyou")
    expect(kanaToRomaji("がっこう")).toBe("gakkou")
    expect(kanaToRomaji("コーヒー")).toBe("koohii")
    expect(kanaToRomaji("デン")).toBe("den")
    expect(kanaToRomaji("い.く")).toBe("iku")
    expect(kanaToRomaji("きんえん")).toBe("kin'en")
  })

  it("parses Jotoba furigana markup into ruby segments", () => {
    const parsed = parseFuriganaSegments("[電車|でん|しゃ]は[混|こ]んでた？")
    expect(parsed.japanese).toBe("電車は混んでた？")
    expect(parsed.segments).toEqual([
      { text: "電", reading: "でん" },
      { text: "車", reading: "しゃ" },
      { text: "は" },
      { text: "混", reading: "こ" },
      { text: "んでた？" },
    ])

    const compoundParsed = parseFuriganaSegments("[今日|きょう]は晴れ")
    expect(compoundParsed.japanese).toBe("今日は晴れ")
    expect(compoundParsed.segments).toEqual([
      { text: "今日", reading: "きょう" },
      { text: "は晴れ" },
    ])
  })

  it("sorts local vocab cards with exact term or reading matches first without mutating input", () => {
    const cards: LocalVocabCardHit[] = [
      {
        id: "partial-1",
        term: "電車賃",
        reading: "でんしゃちん",
        definition: "Tiền vé tàu điện",
        jlptLevel: "N3",
        studySet: { id: "set-1", name: "Giao thông" },
      },
      {
        id: "exact-term",
        term: "電車",
        reading: "でんしゃ",
        definition: "Tàu điện",
        jlptLevel: "N5",
        studySet: { id: "set-1", name: "Giao thông" },
      },
      {
        id: "partial-2",
        term: "始発電車",
        reading: "しはつでんしゃ",
        definition: "Chuyến tàu đầu tiên",
        jlptLevel: "N2",
        studySet: { id: "set-2", name: "Đời sống" },
      },
      {
        id: "exact-reading",
        term: "電シャ",
        reading: "電車",
        definition: "Biến thể đọc trùng query",
        jlptLevel: null,
        studySet: { id: "set-3", name: "Khác" },
      },
    ]

    const snapshot = [...cards]
    const sorted = sortLocalVocabCards(cards, "  電車  ")

    expect(sorted.map((c) => c.id)).toEqual([
      "exact-term",
      "exact-reading",
      "partial-1",
      "partial-2",
    ])
    expect(cards).toEqual(snapshot)

    const byReading = sortLocalVocabCards(cards, "でんしゃ")
    expect(byReading.map((c) => c.id)).toEqual([
      "exact-term",
      "partial-1",
      "partial-2",
      "exact-reading",
    ])
  })
})
