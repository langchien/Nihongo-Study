import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { extractSvgRootMarkup } from "@/lib/kanji/kanjivg/svg-parser"
import {
  dedupeNonEmptyKanjiIds,
  getBulkLearnedActionState,
} from "@/lib/kanji/learn/bulk-learned"
import {
  parseSimilarKanjisInput,
  validateCompoundInlineEdit,
  validateKanjiInlineEdit,
} from "@/lib/kanji/learn/inline-edit-schema"
import { buildRadicalGroup } from "@/lib/kanji/learn/radical-group"

describe("Kanji Learn pure helpers", () => {
  it("extractSvgRootMarkup strips XML declaration and DOCTYPE DTD block from KanjiVG SVG", () => {
    const svgPath = path.resolve(
      process.cwd(),
      "public",
      "kanjivg",
      "096fb.svg"
    )
    const raw = readFileSync(svgPath, "utf8")
    const stripped = extractSvgRootMarkup(raw)

    expect(stripped).not.toBeNull()
    expect(stripped?.startsWith("<svg")).toBe(true)
    expect(stripped?.endsWith("</svg>")).toBe(true)
    expect(stripped?.includes("<!DOCTYPE")).toBe(false)
    expect(stripped?.includes("<!ATTLIST")).toBe(false)
    expect(stripped?.includes("<?xml")).toBe(false)
    expect(stripped?.includes("kvg:StrokePaths_096fb")).toBe(true)
    expect(stripped?.includes("kvg:StrokeNumbers_096fb")).toBe(true)
  })

  it("extractSvgRootMarkup returns null for non-SVG input", () => {
    expect(extractSvgRootMarkup("<html><body>Not SVG</body></html>")).toBeNull()
  })

  it("buildRadicalGroup merges direct and variant radical kanjis without duplicates", () => {
    const kanjisById = {
      k1: { id: "k1", isLearned: true },
      k2: { id: "k2", isLearned: false },
      k3: { id: "k3", isLearned: true },
    }

    const group = buildRadicalGroup(
      {
        id: "rad-water",
        symbol: "水",
        nameVi: "Thủy",
        meaningVi: "Nước",
        kanjis: [{ kanjiId: "k1" }, { kanjiId: "k2" }],
        variants: [
          {
            id: "rad-water-var",
            symbol: "氵",
            nameVi: "Thủy",
            meaningVi: "Nước",
            kanjis: [{ kanjiId: "k2" }, { kanjiId: "k3" }],
          },
        ],
      },
      kanjisById
    )

    expect(group.kanjiIds).toEqual(["k1", "k2", "k3"])
    expect(group.totalCount).toBe(3)
    expect(group.learnedCount).toBe(2)
    expect(group.variants.map((v) => v.symbol)).toEqual(["氵"])
  })

  it("validateKanjiInlineEdit trims strings, uppercases hanViet, deduplicates similarKanjis and removes self", () => {
    const result = validateKanjiInlineEdit({
      kanjiId: " kanji-1 ",
      character: "電",
      hanViet: "  điện ",
      meaningVi: "  Điện, tia chớp  ",
      mnemonic: "  Trời mưa (雨) đánh xuống ruộng (田) phát ra điện.  ",
      similarKanjisInput: " 雷, 雪 雲\n雷、電，𠮷 ",
    })

    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data).toEqual({
        kanjiId: "kanji-1",
        hanViet: "ĐIỆN",
        meaningVi: "Điện, tia chớp",
        mnemonic: "Trời mưa (雨) đánh xuống ruộng (田) phát ra điện.",
        similarKanjis: ["雷", "雪", "雲", "𠮷"],
      })
    }
  })

  it("validateKanjiInlineEdit accepts array similarKanjisInput and empty input", () => {
    const fromArray = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Chiết tự chữ Điện",
      similarKanjisInput: [" 雷 ", "電", "雪", "雷"],
    })

    expect(fromArray.ok).toBe(true)
    if (fromArray.ok) {
      expect(fromArray.data.similarKanjis).toEqual(["雷", "雪"])
    }

    const emptySimilar = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Chiết tự chữ Điện",
      similarKanjisInput: "   ",
    })

    expect(emptySimilar.ok).toBe(true)
    if (emptySimilar.ok) {
      expect(emptySimilar.data.similarKanjis).toEqual([])
    }
  })

  it("validateKanjiInlineEdit rejects empty required fields", () => {
    const result = validateKanjiInlineEdit({
      kanjiId: " ",
      character: "電",
      hanViet: "   ",
      meaningVi: "",
      mnemonic: " \n ",
      similarKanjisInput: "",
    })

    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.fieldErrors.kanjiId).toBeTruthy()
      expect(result.fieldErrors.hanViet).toBeTruthy()
      expect(result.fieldErrors.meaningVi).toBeTruthy()
      expect(result.fieldErrors.mnemonic).toBeTruthy()
    }
  })

  it("validateKanjiInlineEdit rejects Japanese Kana in any field", () => {
    const kanaMnemonic = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Đọc là でん",
      similarKanjisInput: "",
    })

    expect(kanaMnemonic.ok).toBe(false)
    if (!kanaMnemonic.ok) {
      expect(kanaMnemonic.fieldErrors.mnemonic).toContain(
        "âm đọc tiếng Nhật (Kana)"
      )
    }

    const kanaMeaning = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "デン",
      mnemonic: "Mưa và ruộng",
      similarKanjisInput: "",
    })

    expect(kanaMeaning.ok).toBe(false)
    if (!kanaMeaning.ok) {
      expect(kanaMeaning.fieldErrors.meaningVi).toContain(
        "âm đọc tiếng Nhật (Kana)"
      )
    }

    const kanaSimilar = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Mưa và ruộng",
      similarKanjisInput: "雷, あ",
    })

    expect(kanaSimilar.ok).toBe(false)
    if (!kanaSimilar.ok) {
      expect(kanaSimilar.fieldErrors.similarKanjisInput).toContain(
        "âm đọc tiếng Nhật (Kana)"
      )
    }
  })

  it("validateKanjiInlineEdit rejects invalid non-Han or multi-character tokens in similarKanjisInput", () => {
    const withLatin = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Mưa và ruộng",
      similarKanjisInput: "雷, abc, 123",
    })

    expect(withLatin.ok).toBe(false)
    if (!withLatin.ok) {
      expect(withLatin.fieldErrors.similarKanjisInput).toContain("abc")
      expect(withLatin.fieldErrors.similarKanjisInput).toContain("123")
    }

    const mergedToken = validateKanjiInlineEdit({
      kanjiId: "k1",
      character: "電",
      hanViet: "ĐIỆN",
      meaningVi: "Điện",
      mnemonic: "Mưa và ruộng",
      similarKanjisInput: "雷雪",
    })

    expect(mergedToken.ok).toBe(false)
    if (!mergedToken.ok) {
      expect(mergedToken.fieldErrors.similarKanjisInput).toContain("雷雪")
    }
  })

  it("parseSimilarKanjisInput reports removedSelf and removedDuplicate flags for live preview", () => {
    const parsed = parseSimilarKanjisInput("雷, 電, 雷, 雪", "電")
    expect(parsed.characters).toEqual(["雷", "雪"])
    expect(parsed.invalidTokens).toEqual([])
    expect(parsed.removedSelf).toBe(true)
    expect(parsed.removedDuplicate).toBe(true)
    expect(parsed.hasKana).toBe(false)
  })

  it("validateCompoundInlineEdit trims fields, converts empty note to null, and preserves hanViet casing", () => {
    const withNote = validateCompoundInlineEdit({
      compoundId: " cmp-1 ",
      hanViet: "  Điện xa  ",
      meaningVi: "  Tàu điện  ",
      note: "  Xe chạy bằng điện  ",
    })

    expect(withNote.ok).toBe(true)
    if (withNote.ok) {
      expect(withNote.data).toEqual({
        compoundId: "cmp-1",
        hanViet: "Điện xa",
        meaningVi: "Tàu điện",
        note: "Xe chạy bằng điện",
      })
    }

    const withoutNote = validateCompoundInlineEdit({
      compoundId: "cmp-1",
      hanViet: "Điện xa",
      meaningVi: "Tàu điện",
      note: "   ",
    })

    expect(withoutNote.ok).toBe(true)
    if (withoutNote.ok) {
      expect(withoutNote.data.note).toBeNull()
    }
  })

  it("validateCompoundInlineEdit rejects empty required fields and Japanese Kana", () => {
    const emptyResult = validateCompoundInlineEdit({
      compoundId: "",
      hanViet: " ",
      meaningVi: "",
      note: "",
    })

    expect(emptyResult.ok).toBe(false)
    if (!emptyResult.ok) {
      expect(emptyResult.fieldErrors.compoundId).toBeTruthy()
      expect(emptyResult.fieldErrors.hanViet).toBeTruthy()
      expect(emptyResult.fieldErrors.meaningVi).toBeTruthy()
    }

    const kanaResult = validateCompoundInlineEdit({
      compoundId: "cmp-1",
      hanViet: "でんしゃ",
      meaningVi: "Tàu điện",
      note: "カタカナ",
    })

    expect(kanaResult.ok).toBe(false)
    if (!kanaResult.ok) {
      expect(kanaResult.fieldErrors.hanViet).toContain(
        "âm đọc tiếng Nhật (Kana)"
      )
      expect(kanaResult.fieldErrors.note).toContain("âm đọc tiếng Nhật (Kana)")
    }
  })

  it("dedupeNonEmptyKanjiIds trims, removes empty values, and deduplicates preserving order", () => {
    expect(
      dedupeNonEmptyKanjiIds([" k1 ", "", "k2", "k1", "   ", "k3", " k2 "])
    ).toEqual(["k1", "k2", "k3"])
  })

  it("getBulkLearnedActionState marks remaining unlearned kanjis when group is incomplete", () => {
    const learnedMap: Record<string, boolean> = {
      k1: true,
      k2: false,
      k3: true,
      k4: false,
    }

    const state = getBulkLearnedActionState(["k1", "k2", "k3", "k4"], (id) =>
      Boolean(learnedMap[id])
    )

    expect(state.totalCount).toBe(4)
    expect(state.learnedCount).toBe(2)
    expect(state.isAllLearned).toBe(false)
    expect(state.nextLearned).toBe(true)
    expect(state.changedKanjiIds).toEqual(["k2", "k4"])
  })

  it("getBulkLearnedActionState switches to unmark all when group is 100% learned", () => {
    const learnedMap: Record<string, boolean> = {
      k1: true,
      k2: true,
      k3: true,
    }

    const state = getBulkLearnedActionState(["k1", "k2", "k3"], (id) =>
      Boolean(learnedMap[id])
    )

    expect(state.totalCount).toBe(3)
    expect(state.learnedCount).toBe(3)
    expect(state.isAllLearned).toBe(true)
    expect(state.nextLearned).toBe(false)
    expect(state.changedKanjiIds).toEqual(["k1", "k2", "k3"])
  })

  it("getBulkLearnedActionState handles empty group safely", () => {
    const state = getBulkLearnedActionState([], () => false)

    expect(state.totalCount).toBe(0)
    expect(state.learnedCount).toBe(0)
    expect(state.isAllLearned).toBe(false)
    expect(state.nextLearned).toBe(true)
    expect(state.changedKanjiIds).toEqual([])
  })
})
