import { describe, expect, it } from "vitest"

import {
  getKanjiCodePointHex,
  getKanjiSvgPath,
} from "@/lib/kanji/kanjivg/path"

describe("KanjiVG code point and SVG path helpers", () => {
  it("maps standard Kanji characters to 5-digit lowercase hex SVG paths", () => {
    expect(getKanjiCodePointHex("電")).toBe("096fb")
    expect(getKanjiSvgPath("電")).toBe("/kanjivg/096fb.svg")
    expect(getKanjiSvgPath("車")).toBe("/kanjivg/08eca.svg")
    expect(getKanjiSvgPath("話")).toBe("/kanjivg/08a71.svg")
    expect(getKanjiSvgPath("海")).toBe("/kanjivg/06d77.svg")
  })

  it("trims surrounding whitespace before resolving a single Kanji character", () => {
    expect(getKanjiSvgPath(" 電 ")).toBe("/kanjivg/096fb.svg")
  })

  it("handles surrogate-pair CJK characters above U+FFFF", () => {
    // U+20BB7 (𠮷): UTF-16 length is 2, Unicode code point count is 1
    expect(getKanjiCodePointHex("𠮷")).toBe("20bb7")
    expect(getKanjiSvgPath("𠮷")).toBe("/kanjivg/20bb7.svg")
  })

  it("throws on empty, whitespace-only, or multi-character inputs", () => {
    expect(() => getKanjiCodePointHex("")).toThrow(
      /Expected exactly 1 Unicode code point/
    )
    expect(() => getKanjiSvgPath("")).toThrow(
      /Expected exactly 1 Unicode code point/
    )
    expect(() => getKanjiSvgPath("   ")).toThrow(
      /Expected exactly 1 Unicode code point/
    )
    expect(() => getKanjiCodePointHex("電車")).toThrow(
      /Expected exactly 1 Unicode code point/
    )
    expect(() => getKanjiSvgPath("電車")).toThrow(
      /Expected exactly 1 Unicode code point/
    )
  })
})
