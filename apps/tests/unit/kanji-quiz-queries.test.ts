import { describe, expect, it } from "vitest"

import {
  parseQuizSearchParams,
  resolveQuizSearchParams,
} from "@/components/kanji/quiz/resolve-quiz-search-params"
import {
  assembleScopedCompounds,
  collectMissingKanjiIds,
  mapKanjiToInput,
  type RawScopedCompoundSelection,
} from "@/lib/kanji/quiz/queries"
import type { QuizKanjiInput } from "@/lib/kanji/quiz/types"
import type { QuizWorkspaceData } from "@/lib/kanji/scope"

function makeKanji(
  id: string,
  character: string,
  hanViet: string
): QuizKanjiInput {
  return {
    id,
    character,
    hanViet,
    meaningVi: `Nghĩa ${hanViet}`,
    mnemonic: `Mẹo nhớ ${character}`,
    similarKanjis: [],
    lessonIds: ["lesson-1"],
    radicals: [
      {
        radicalId: `rad-${id}`,
        symbol: character,
        nameVi: hanViet,
        meaningVi: `Nghĩa bộ ${hanViet}`,
        isPrimary: true,
        baseRadicalId: `rad-${id}`,
      },
    ],
  }
}

describe("mapKanjiToInput", () => {
  it("maps lessons and resolves baseRadicalId from variantOfId with fallback to radical.id", () => {
    const mapped = mapKanjiToInput({
      id: "k-1",
      character: "河",
      hanViet: "HÀ",
      meaningVi: "Con sông",
      mnemonic: "Có nước và khả năng chảy",
      similarKanjis: ["何"],
      lessons: [{ lessonId: "l-1" }, { lessonId: "l-2" }],
      radicals: [
        {
          isPrimary: true,
          radical: {
            id: "rad-sanzui",
            symbol: "氵",
            nameVi: "Chấm thủy",
            meaningVi: "Nước",
            variantOfId: "rad-water",
          },
        },
        {
          isPrimary: false,
          radical: {
            id: "rad-kou",
            symbol: "口",
            nameVi: "Khẩu",
            meaningVi: "Miệng",
            variantOfId: null,
          },
        },
      ],
    })

    expect(mapped.lessonIds).toEqual(["l-1", "l-2"])
    expect(
      mapped.radicals.map((r) => ({
        radicalId: r.radicalId,
        baseRadicalId: r.baseRadicalId,
      }))
    ).toEqual([
      { radicalId: "rad-sanzui", baseRadicalId: "rad-water" },
      { radicalId: "rad-kou", baseRadicalId: "rad-kou" },
    ])
  })
})

describe("collectMissingKanjiIds", () => {
  it("returns empty array when all compound kanjis are already present (onlyLearned = false)", () => {
    const k1 = makeKanji("k-1", "学", "HỌC")
    const k2 = makeKanji("k-2", "校", "HIỆU")
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])
    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: "c-1",
        word: "学校",
        hanViet: "HỌC HIỆU",
        meaningVi: "Trường học",
        note: null,
        kanjis: [
          { position: 0, kanjiId: "k-1" },
          { position: 1, kanjiId: "k-2" },
        ],
      },
    ]

    expect(collectMissingKanjiIds(rawCompounds, map)).toEqual([])
  })

  it("collects deduplicated missing kanjiIds for mixed learned and unlearned compounds", () => {
    const learned = makeKanji("k-1", "学", "HỌC")
    const map = new Map<string, QuizKanjiInput>([[learned.id, learned]])
    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: "c-1",
        word: "学校",
        hanViet: "HỌC HIỆU",
        meaningVi: "Trường học",
        note: null,
        kanjis: [
          { position: 0, kanjiId: "k-1" },
          { position: 1, kanjiId: "k-2" },
        ],
      },
      {
        id: "c-2",
        word: "校長",
        hanViet: "HIỆU TRƯỞNG",
        meaningVi: "Hiệu trưởng",
        note: null,
        kanjis: [
          { position: 0, kanjiId: "k-2" },
          { position: 1, kanjiId: "k-3" },
        ],
      },
    ]

    expect(collectMissingKanjiIds(rawCompounds, map)).toEqual(["k-2", "k-3"])
  })
})

describe("assembleScopedCompounds", () => {
  it("assembles compounds when all kanjis are in map (onlyLearned = false)", () => {
    const k1 = makeKanji("k-1", "学", "HỌC")
    const k2 = makeKanji("k-2", "校", "HIỆU")
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])

    const result = assembleScopedCompounds(
      [
        {
          id: "c-1",
          word: "学校",
          hanViet: "HỌC HIỆU",
          meaningVi: "Trường học",
          note: "Cơ bản",
          kanjis: [
            { position: 0, kanjiId: "k-1" },
            { position: 1, kanjiId: "k-2" },
          ],
        },
      ],
      map
    )

    expect(result).toHaveLength(1)
    expect(result[0]).toEqual({
      id: "c-1",
      word: "学校",
      hanViet: "HỌC HIỆU",
      meaningVi: "Trường học",
      note: "Cơ bản",
      kanjiIds: ["k-1", "k-2"],
      kanjiLinks: [
        { position: 0, kanji: k1 },
        { position: 1, kanji: k2 },
      ],
    })
  })

  it("assembles mixed learned and additionally fetched unlearned kanjis", () => {
    const kLearned = makeKanji("k-1", "学", "HỌC")
    const kFetched = makeKanji("k-2", "生", "SINH")
    const map = new Map<string, QuizKanjiInput>([[kLearned.id, kLearned]])

    const rawCompounds: RawScopedCompoundSelection[] = [
      {
        id: "c-1",
        word: "学生",
        hanViet: "HỌC SINH",
        meaningVi: "Học sinh",
        note: null,
        kanjis: [
          { position: 0, kanjiId: "k-1" },
          { position: 1, kanjiId: "k-2" },
        ],
      },
    ]

    expect(collectMissingKanjiIds(rawCompounds, map)).toEqual(["k-2"])

    map.set(kFetched.id, kFetched)
    const result = assembleScopedCompounds(rawCompounds, map)

    expect(result[0]?.kanjiIds).toEqual(["k-1", "k-2"])
    expect(
      result[0]?.kanjiLinks?.map((link) => ({
        position: link.position,
        id: link.kanji.id,
      }))
    ).toEqual([
      { position: 0, id: "k-1" },
      { position: 1, id: "k-2" },
    ])
  })

  it("preserves position order and deduplicates kanjiIds", () => {
    const k1 = makeKanji("k-1", "日", "NHẬT")
    const k2 = makeKanji("k-2", "本", "BẢN")
    const map = new Map<string, QuizKanjiInput>([
      [k1.id, k1],
      [k2.id, k2],
    ])

    const result = assembleScopedCompounds(
      [
        {
          id: "c-repeat",
          word: "日毎日",
          hanViet: "NHẬT BẢN NHẬT",
          meaningVi: "Thử nghiệm lặp chữ",
          note: null,
          kanjis: [
            { position: 2, kanjiId: "k-1" },
            { position: 0, kanjiId: "k-1" },
            { position: 1, kanjiId: "k-2" },
          ],
        },
      ],
      map
    )

    expect(result[0]?.kanjiIds).toEqual(["k-1", "k-2"])
    expect(
      result[0]?.kanjiLinks?.map((link) => ({
        position: link.position,
        id: link.kanji.id,
      }))
    ).toEqual([
      { position: 0, id: "k-1" },
      { position: 1, id: "k-2" },
      { position: 2, id: "k-1" },
    ])
  })

  it("safely skips kanjiLinks whose kanjiId is missing from the map without crashing", () => {
    const k1 = makeKanji("k-1", "水", "THỦY")
    const map = new Map<string, QuizKanjiInput>([[k1.id, k1]])

    const result = assembleScopedCompounds(
      [
        {
          id: "c-missing",
          word: "水道",
          hanViet: "THỦY ĐẠO",
          meaningVi: "Đường nước",
          note: null,
          kanjis: [
            { position: 0, kanjiId: "k-1" },
            { position: 1, kanjiId: "k-missing" },
          ],
        },
      ],
      map
    )

    expect(result[0]?.kanjiIds).toEqual(["k-1", "k-missing"])
    expect(result[0]?.kanjiLinks).toEqual([{ position: 0, kanji: k1 }])
  })
})

describe("resolveQuizSearchParams", () => {
  const workspace: QuizWorkspaceData = {
    kanjis: [],
    compounds: [],
    lessons: [
      {
        id: "l1",
        code: "N5-01",
        title: "Bài 1",
        jlptLevel: "N5",
        folderId: "f1",
        kanjiCount: 4,
      },
      {
        id: "l2",
        code: "N5-02",
        title: "Bài 2",
        jlptLevel: "N5",
        folderId: "f1",
        kanjiCount: 4,
      },
    ],
    lessonFolders: [{ id: "f1", name: "N5", parentId: null, orderIndex: 0 }],
    radicals: [
      {
        id: "rad-water",
        symbol: "水",
        nameVi: "Thủy",
        meaningVi: "Nước",
        kanjiCount: 2,
      },
    ],
    allRadicals: [],
    topics: [{ id: "t1", name: "Thiên nhiên", kanjiCount: 2 }],
    quizSets: [
      {
        id: "qs1",
        title: "Bộ đề 1",
        description: null,
        lessonCode: "N5-01",
        tags: [],
        questions: [],
      },
    ],
    variantToBaseRadicalMap: { "rad-sanzui": "rad-water" },
  }

  it("parses and resolves lessons, lesson, folder, radical variant, topic, gemini and mistakes params", () => {
    const lessonsParsed = parseQuizSearchParams({
      source: "lessons",
      id: "l1,N5-02",
    })
    expect(lessonsParsed.parsedLessonIds).toEqual(["l1", "N5-02"])
    expect(
      resolveQuizSearchParams({
        ...lessonsParsed,
        workspace,
        mistakeRows: [],
      })
    ).toEqual({
      initialSource: "lessons",
      initialLessonIds: ["l1", "l2"],
      initialMistakeSelection: null,
    })

    expect(
      resolveQuizSearchParams({
        rawSource: "radical",
        rawId: "rad-sanzui",
        workspace,
        mistakeRows: [],
      })
    ).toEqual({
      initialSource: "radical",
      initialTargetId: "rad-water",
      initialMistakeSelection: null,
    })

    expect(
      resolveQuizSearchParams({
        rawSource: "folder",
        rawId: "f1",
        workspace,
        mistakeRows: [],
      })
    ).toEqual({
      initialSource: "folder",
      initialTargetId: "f1",
      initialMistakeSelection: null,
    })

    expect(
      resolveQuizSearchParams({
        rawSource: "gemini",
        rawId: "qs1",
        workspace,
        mistakeRows: [],
      })
    ).toEqual({
      initialSource: "gemini",
      initialTargetId: "qs1",
      initialMistakeSelection: null,
    })

    const mistakesResolved = resolveQuizSearchParams({
      rawSource: "mistakes",
      workspace,
      mistakeRows: [
        {
          id: "m1",
          itemType: "KANJI",
          kanjiId: "k1",
          compoundId: null,
          kanji: { character: "水", hanViet: "THỦY" },
          compound: null,
        },
      ],
    })
    expect(mistakesResolved.initialSource).toBe("mistakes")
    expect(mistakesResolved.initialMistakeSelection?.kanjiIds).toEqual(["k1"])
  })
})
