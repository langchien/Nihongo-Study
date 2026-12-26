/**
 * Chuyển một ký tự Kanji Unicode đơn lẻ sang mã hex KanjiVG viết thường,
 * đệm tối thiểu 5 chữ số hex (VD: "電" -> "096fb").
 */
export function getKanjiCodePointHex(char: string): string {
  const normalized = char.trim()
  const codePoints = Array.from(normalized)

  if (codePoints.length !== 1) {
    throw new Error(
      `Expected exactly 1 Unicode code point, received ${JSON.stringify(char)}`
    )
  }

  const codePoint = codePoints[0].codePointAt(0)
  if (codePoint === undefined) {
    throw new Error(
      `Unable to determine code point for ${JSON.stringify(char)}`
    )
  }

  return codePoint.toString(16).toLowerCase().padStart(5, "0")
}

/**
 * Trả về đường dẫn public cục bộ tới file SVG của một chữ Kanji
 * (VD: "電" -> "/kanjivg/096fb.svg").
 */
export function getKanjiSvgPath(char: string): string {
  return `/kanjivg/${getKanjiCodePointHex(char)}.svg`
}
