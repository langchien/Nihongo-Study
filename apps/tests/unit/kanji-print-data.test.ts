import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { buildGroupOptions } from "@/components/kanji/learn/print-group-options"
import {
  loadKanjiStrokeMap,
  parseKanjiVgSvgMarkup,
  resolvePrintGroup,
} from "@/lib/kanji/learn/print-data"
import type { LearnKanjiDetail, LearnPageData } from "@/lib/kanji/learn/types"

function makeKanji(
  id: string,
  character: string,
  hanViet: string,
  meaningVi: string
): LearnKanjiDetail {
  return {
    id,
    character,
    hanViet,
    meaningVi,
    mnemonic: `Gợi nhớ ${character}`,
    jlptLevel: "N5",
    isLearned: false,
    radicals: [],
    topics: [],
    lessons: [],
    similarKanjis: [],
    compounds: [],
  }
}

function makeSampleData(): LearnPageData {
  const k1 = makeKanji("k1", "一", "NHẤT", "Một")
  const k2 = makeKanji("k2", "二", "NHỊ", "Hai")
  const k3 = makeKanji("k3", "電", "ĐIỆN", "Điện")

  return {
    totalKanjis: 3,
    totalLearned: 0,
    lessonFolders: [],
    lessons: [
      {
        id: "lesson-1",
        code: "N5-01",
        title: "Bài 1: Số đếm cơ bản",
        jlptLevel: "N5",
        orderIndex: 1,
        folderId: null,
        kanjiIds: ["k2", "missing-id", "k1"],
        learnedCount: 0,
        totalCount: 2,
      },
      {
        id: "lesson-2",
        code: "N5-02",
        title: "Bài 2: Thời tiết",
        jlptLevel: null,
        orderIndex: 2,
        folderId: null,
        kanjiIds: ["k3"],
        learnedCount: 0,
        totalCount: 1,
      },
    ],
    radicals: [
      {
        id: "rad-1",
        symbol: "一",
        nameVi: "Nhất",
        meaningVi: "Một",
        variants: [
          { id: "rad-1-v", symbol: "氵", nameVi: "Thủy", meaningVi: "Nước" },
        ],
        kanjiIds: ["k1", "k2"],
        learnedCount: 0,
        totalCount: 2,
      },
      {
        id: "rad-2",
        symbol: "雨",
        nameVi: "Vũ",
        meaningVi: "Mưa",
        variants: [],
        kanjiIds: ["k3"],
        learnedCount: 0,
        totalCount: 1,
      },
    ],
    topics: [
      {
        id: "topic-1",
        name: "Số đếm & Thời gian",
        kanjiIds: ["k1", "k3"],
        learnedCount: 0,
        totalCount: 2,
      },
    ],
    kanjisById: {
      k1,
      k2,
      k3,
    },
  }
}

describe("resolvePrintGroup", () => {
  it("resolves lesson group preserving kanjiIds order and filtering missing IDs", () => {
    const data = makeSampleData()
    const resolved = resolvePrintGroup(data, "lesson", "lesson-1")

    expect(resolved).not.toBeNull()
    expect(resolved?.tab).toBe("lesson")
    expect(resolved?.groupId).toBe("lesson-1")
    expect(resolved?.badgeLabel).toBe("Bài học")
    expect(resolved?.groupCode).toBe("N5-01")
    expect(resolved?.groupTitle).toBe("N5-01 · Bài 1: Số đếm cơ bản")
    expect(resolved?.groupSubtitle).toBe("N5 · 2 chữ Hán")
    expect(resolved?.jlptLevel).toBe("N5")
    expect(resolved?.suggestedDocumentTitle).toBe(
      "N5-01 - Bài 1 Số đếm cơ bản - Kanji Hán Việt"
    )
    expect(resolved?.kanjis.map((k) => k.id)).toEqual(["k2", "k1"])
  })

  it("resolves radical group with and without variants", () => {
    const data = makeSampleData()
    const withVariants = resolvePrintGroup(data, "radical", "rad-1")

    expect(withVariants).not.toBeNull()
    expect(withVariants?.tab).toBe("radical")
    expect(withVariants?.badgeLabel).toBe("Bộ thủ")
    expect(withVariants?.groupCode).toBe("一")
    expect(withVariants?.groupTitle).toBe("一 · Nhất — Một")
    expect(withVariants?.groupSubtitle).toBe("Biến thể: 氵 · 2 chữ Hán")
    expect(withVariants?.jlptLevel).toBeNull()
    expect(withVariants?.kanjis.map((k) => k.id)).toEqual(["k1", "k2"])

    const withoutVariants = resolvePrintGroup(data, "radical", "rad-2")
    expect(withoutVariants?.groupSubtitle).toBe("1 chữ Hán")
  })

  it("resolves topic group cleanly", () => {
    const data = makeSampleData()
    const resolved = resolvePrintGroup(data, "topic", "topic-1")

    expect(resolved).not.toBeNull()
    expect(resolved?.tab).toBe("topic")
    expect(resolved?.badgeLabel).toBe("Chủ đề")
    expect(resolved?.groupCode).toBeNull()
    expect(resolved?.groupTitle).toBe("Số đếm & Thời gian")
    expect(resolved?.groupSubtitle).toBe("2 chữ Hán")
    expect(resolved?.jlptLevel).toBeNull()
    expect(resolved?.kanjis.map((k) => k.id)).toEqual(["k1", "k3"])
  })

  it("falls back to first group in tab, then across lesson -> radical -> topic", () => {
    const data = makeSampleData()

    expect(resolvePrintGroup(data, "lesson", "nonexistent")?.groupId).toBe(
      "lesson-1"
    )

    const invalidTab = resolvePrintGroup(data, "unknown-tab", undefined)
    expect(invalidTab?.tab).toBe("lesson")
    expect(invalidTab?.groupId).toBe("lesson-1")

    const emptyLessonsData: LearnPageData = {
      ...data,
      lessons: [],
    }
    const fallbackToRadical = resolvePrintGroup(emptyLessonsData, "lesson")
    expect(fallbackToRadical?.tab).toBe("radical")
    expect(fallbackToRadical?.groupId).toBe("rad-1")

    const onlyTopicsData: LearnPageData = {
      ...data,
      lessons: [],
      radicals: [],
    }
    const fallbackToTopic = resolvePrintGroup(onlyTopicsData, "radical")
    expect(fallbackToTopic?.tab).toBe("topic")
    expect(fallbackToTopic?.groupId).toBe("topic-1")
  })

  it("returns null when data has zero groups or zero kanjis", () => {
    const data = makeSampleData()
    expect(
      resolvePrintGroup({
        ...data,
        lessons: [],
        radicals: [],
        topics: [],
      })
    ).toBeNull()

    expect(
      resolvePrintGroup({
        ...data,
        totalKanjis: 0,
        kanjisById: {},
      })
    ).toBeNull()
  })
})

describe("parseKanjiVgSvgMarkup", () => {
  it("parses real KanjiVG SVG 04e00.svg (1 stroke)", () => {
    const svgPath = path.resolve(
      process.cwd(),
      "public",
      "kanjivg",
      "04e00.svg"
    )
    const raw = readFileSync(svgPath, "utf8")
    const parsed = parseKanjiVgSvgMarkup(raw)

    expect(parsed).not.toBeNull()
    expect(parsed?.paths.length).toBe(1)
    expect(parsed?.paths[0]?.id).toBe("kvg:04e00-s1")
    expect(parsed?.paths[0]?.d.startsWith("M11,54.25")).toBe(true)
    expect(parsed?.numbers.length).toBe(1)
    expect(parsed?.numbers[0]?.label).toBe("1")
    expect(parsed?.numbers[0]?.transform).toBe("matrix(1 0 0 1 4.25 54.13)")
  })

  it("parses real KanjiVG SVG 096fb.svg with nested <g> stroke groups (13 strokes)", () => {
    const svgPath = path.resolve(
      process.cwd(),
      "public",
      "kanjivg",
      "096fb.svg"
    )
    const raw = readFileSync(svgPath, "utf8")
    const parsed = parseKanjiVgSvgMarkup(raw)

    expect(parsed).not.toBeNull()
    expect(parsed?.paths.length).toBe(13)
    expect(parsed?.paths[0]?.id).toBe("kvg:096fb-s1")
    expect(parsed?.paths[12]?.id).toBe("kvg:096fb-s13")
    expect(parsed?.numbers.length).toBe(13)
    expect(parsed?.numbers[0]?.label).toBe("1")
    expect(parsed?.numbers[12]?.label).toBe("13")
  })

  it("handles attributes in arbitrary order and single quotes", () => {
    const customSvg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 109 109">
        <g style='fill:none' id='kvg:StrokePaths_custom'>
          <g id='kvg:custom-inner'>
            <path d='M10,10 L90,10' kvg:type='㇐' id='s-first'/>
            <path d="M50,10 L50,90" />
          </g>
        </g>
        <g id='kvg:StrokeNumbers_custom'>
          <text transform='matrix(1 0 0 1 5 15)'>1</text>
          <text transform="matrix(1 0 0 1 45 15)">2</text>
        </g>
      </svg>
    `
    const parsed = parseKanjiVgSvgMarkup(customSvg)
    expect(parsed).not.toBeNull()
    expect(parsed?.paths).toEqual([
      { id: "s-first", d: "M10,10 L90,10" },
      { id: "stroke-2", d: "M50,10 L50,90" },
    ])
    expect(parsed?.numbers).toEqual([
      { id: "number-1", transform: "matrix(1 0 0 1 5 15)", label: "1" },
      { id: "number-2", transform: "matrix(1 0 0 1 45 15)", label: "2" },
    ])
  })

  it("returns null for malformed markup or SVGs without stroke paths", () => {
    expect(parseKanjiVgSvgMarkup("")).toBeNull()
    expect(parseKanjiVgSvgMarkup("<div>not svg</div>")).toBeNull()
    expect(
      parseKanjiVgSvgMarkup('<svg><g id="kvg:StrokePaths_00001"></g></svg>')
    ).toBeNull()
    expect(
      parseKanjiVgSvgMarkup(
        '<svg><g id="kvg:StrokePaths_00001"><path id="s1"/></g></svg>'
      )
    ).toBeNull()
    expect(
      parseKanjiVgSvgMarkup(
        '<svg><g id="kvg:StrokePaths_00001"><path d="M0,0 L10,10"/>'
      )
    ).toBeNull()
  })
})

describe("loadKanjiStrokeMap", () => {
  it("loads and deduplicates existing KanjiVG files and maps missing ones to null", async () => {
    const strokeMap = await loadKanjiStrokeMap(["一", "電", "一", "𠮷"])

    expect(Object.keys(strokeMap)).toEqual(["一", "電", "𠮷"])
    expect(strokeMap["一"]?.paths.length).toBe(1)
    expect(strokeMap["電"]?.paths.length).toBe(13)
    expect(strokeMap["𠮷"]).toBeNull()
  })

  it("uses custom svgDir and handles invalid files gracefully", async () => {
    const tempDir = mkdtempSync(path.join(os.tmpdir(), "kanjivg-print-test-"))
    try {
      const realOne = readFileSync(
        path.resolve(process.cwd(), "public", "kanjivg", "04e00.svg"),
        "utf8"
      )
      writeFileSync(path.join(tempDir, "04e00.svg"), realOne, "utf8")
      writeFileSync(path.join(tempDir, "04e8c.svg"), "<svg><bad></svg>", "utf8")

      const strokeMap = await loadKanjiStrokeMap(
        ["一", "二", "三", "invalid"],
        tempDir
      )
      expect(strokeMap["一"]?.paths.length).toBe(1)
      expect(strokeMap["二"]).toBeNull()
      expect(strokeMap["三"]).toBeNull()
      expect(strokeMap["invalid"]).toBeNull()
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it("returns empty object for empty character array", async () => {
    expect(await loadKanjiStrokeMap([])).toEqual({})
  })
})

describe("buildGroupOptions", () => {
  it("returns flat lesson labels without prefix when lessonFolders is empty", () => {
    const data = makeSampleData()
    expect(buildGroupOptions(data, "lesson")).toEqual([
      { id: "lesson-1", label: "N5-01 · Bài 1: Số đếm cơ bản", count: 2 },
      { id: "lesson-2", label: "N5-02 · Bài 2: Thời tiết", count: 1 },
    ])
  })

  it("orders lessons in DFS tree order and prefixes nested folder pathLabel", () => {
    const base = makeSampleData()
    const data: LearnPageData = {
      ...base,
      lessonFolders: [
        { id: "f-n5", name: "N5", parentId: null, orderIndex: 0 },
        { id: "f-week1", name: "Tuần 1", parentId: "f-n5", orderIndex: 0 },
        { id: "f-n4", name: "N4", parentId: null, orderIndex: 1 },
      ],
      lessons: [
        {
          id: "l-root",
          code: "EXT-01",
          title: "Bài ngoài thư mục",
          jlptLevel: null,
          orderIndex: 0,
          folderId: null,
          kanjiIds: ["k1"],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: "l-orphan",
          code: "EXT-02",
          title: "Bài folder mồ côi",
          jlptLevel: null,
          orderIndex: 1,
          folderId: "missing-folder",
          kanjiIds: ["k2"],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: "l-n4",
          code: "N4-01",
          title: "Bài N4 đầu tiên",
          jlptLevel: "N4",
          orderIndex: 2,
          folderId: "f-n4",
          kanjiIds: ["k3"],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: "l-n5-direct",
          code: "N5-00",
          title: "Giới thiệu",
          jlptLevel: "N5",
          orderIndex: 0,
          folderId: "f-n5",
          kanjiIds: ["k1"],
          learnedCount: 0,
          totalCount: 1,
        },
        {
          id: "l-n5-w1",
          code: "N5-01",
          title: "Số đếm",
          jlptLevel: "N5",
          orderIndex: 1,
          folderId: "f-week1",
          kanjiIds: ["k1", "k2"],
          learnedCount: 0,
          totalCount: 2,
        },
        {
          id: "l-empty",
          code: "N5-99",
          title: "Bài trống",
          jlptLevel: "N5",
          orderIndex: 9,
          folderId: "f-week1",
          kanjiIds: ["does-not-exist"],
          learnedCount: 0,
          totalCount: 0,
        },
      ],
    }

    expect(buildGroupOptions(data, "lesson")).toEqual([
      { id: "l-n5-direct", label: "[N5] N5-00 · Giới thiệu", count: 1 },
      { id: "l-n5-w1", label: "[N5 / Tuần 1] N5-01 · Số đếm", count: 2 },
      { id: "l-n4", label: "[N4] N4-01 · Bài N4 đầu tiên", count: 1 },
      { id: "l-root", label: "EXT-01 · Bài ngoài thư mục", count: 1 },
      { id: "l-orphan", label: "EXT-02 · Bài folder mồ côi", count: 1 },
    ])
  })
})
