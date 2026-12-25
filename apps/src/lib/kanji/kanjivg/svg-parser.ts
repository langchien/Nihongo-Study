export interface KanjiVgStrokePath {
  id: string
  d: string
}

export interface KanjiVgStrokeNumber {
  id: string
  transform: string
  label: string
}

export interface ParsedKanjiVgSvg {
  paths: KanjiVgStrokePath[]
  numbers: KanjiVgStrokeNumber[]
}

/**
 * Loại bỏ khai báo XML, comment bản quyền và khối DOCTYPE/ATTLIST nội bộ
 * từ file SVG KanjiVG bằng cách cắt từ thẻ mở `<svg`.
 */
export function extractSvgRootMarkup(raw: string): string | null {
  const svgStart = raw.indexOf("<svg")
  if (svgStart === -1) {
    return null
  }
  const sliced = raw.slice(svgStart).trim()
  if (!sliced.endsWith("</svg>")) {
    const svgEnd = sliced.lastIndexOf("</svg>")
    if (svgEnd === -1) {
      return null
    }
    return sliced.slice(0, svgEnd + "</svg>".length)
  }
  return sliced
}

/**
 * Phân tích chuỗi SVG KanjiVG an toàn trên trình duyệt bằng `DOMParser` (`image/svg+xml`)
 * sau khi loại bỏ khối DOCTYPE DTD.
 */
export function parseKanjiVgSvg(raw: string): ParsedKanjiVgSvg | null {
  const svgMarkup = extractSvgRootMarkup(raw)
  if (!svgMarkup) {
    return null
  }

  const parser = new DOMParser()
  const doc = parser.parseFromString(svgMarkup, "image/svg+xml")
  if (doc.querySelector("parsererror")) {
    return null
  }

  const pathElements = doc.querySelectorAll('[id^="kvg:StrokePaths_"] path')
  const paths: KanjiVgStrokePath[] = []

  pathElements.forEach((el, index) => {
    const d = el.getAttribute("d")?.trim()
    if (!d) return
    paths.push({
      id: el.getAttribute("id") ?? `stroke-${index + 1}`,
      d,
    })
  })

  if (paths.length === 0) {
    return null
  }

  const numberElements = doc.querySelectorAll('[id^="kvg:StrokeNumbers_"] text')
  const numbers: KanjiVgStrokeNumber[] = []

  numberElements.forEach((el, index) => {
    const transform = el.getAttribute("transform")?.trim() ?? ""
    const label = el.textContent?.trim() ?? String(index + 1)
    numbers.push({
      id: `number-${index + 1}`,
      transform,
      label,
    })
  })

  return { paths, numbers }
}
