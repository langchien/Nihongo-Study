import { describe, expect, it } from "vitest"

import type { LessonFolderRecord } from "@/lib/kanji/lesson-folders/tree"
import {
  completeKanjiSessionSchema,
  gradeKanjiFlashcardSchema,
  recordMistakeSchema,
  scopeFilterSchema,
} from "@/lib/kanji/schemas"
import {
  filterQuizScope,
  type QuizLessonOption,
  type ScopedCompoundItem,
  type ScopedKanjiItem,
} from "@/lib/kanji/scope"

function makeKanji(
  overrides: Partial<ScopedKanjiItem> &
    Pick<ScopedKanjiItem, "id" | "character">
): ScopedKanjiItem {
  return {
    hanViet: "HÁN",
    meaningVi: "Nghĩa",
    mnemonic: "Chiết tự",
    similarKanjis: [],
    lessonIds: [],
    isLearned: false,
    topicIds: [],
    baseRadicalIds: [],
    radicals: [],
    ...overrides,
  }
}

function makeCompound(
  id: string,
  word: string,
  kanjiIds: string[]
): ScopedCompoundItem {
  return {
    id,
    word,
    hanViet: word,
    meaningVi: `Nghĩa ${word}`,
    note: null,
    kanjiIds,
  }
}

const KANJIS: ScopedKanjiItem[] = [
  makeKanji({
    id: "k-hai",
    character: "海",
    hanViet: "HẢI",
    meaningVi: "Biển",
    lessonIds: ["l1"],
    topicIds: ["t-nature"],
    baseRadicalIds: ["rad-water"],
    isLearned: true,
  }),
  makeKanji({
    id: "k-thuy",
    character: "水",
    hanViet: "THỦY",
    meaningVi: "Nước",
    lessonIds: ["l1", "l2"],
    topicIds: ["t-nature"],
    baseRadicalIds: ["rad-water"],
    isLearned: false,
  }),
  makeKanji({
    id: "k-dien",
    character: "電",
    hanViet: "ĐIỆN",
    meaningVi: "Điện",
    lessonIds: ["l2"],
    topicIds: ["t-tech"],
    baseRadicalIds: ["rad-rain"],
    isLearned: true,
  }),
  makeKanji({
    id: "k-xa",
    character: "車",
    hanViet: "XA",
    meaningVi: "Xe",
    lessonIds: ["l3"],
    topicIds: ["t-tech", "t-travel"],
    baseRadicalIds: ["rad-cart"],
    isLearned: false,
  }),
]

const COMPOUNDS: ScopedCompoundItem[] = [
  makeCompound("c-haisan", "海産", ["k-hai"]),
  makeCompound("c-haithuy", "海水", ["k-hai", "k-thuy"]),
  makeCompound("c-densha", "電車", ["k-dien", "k-xa"]),
  makeCompound("c-suisha", "水車", ["k-thuy", "k-xa"]),
  makeCompound("c-orphan", "不明", []),
]

const VARIANT_TO_BASE_RADICAL_MAP: Record<string, string> = {
  "rad-water-var": "rad-water",
  "rad-water-dot": "rad-water",
}

describe("filterQuizScope", () => {
  it("returns all kanjis and all compounds (including unlinked) when source is all without onlyLearned", () => {
    const result = filterQuizScope(KANJIS, COMPOUNDS, { source: "all" })
    expect(result.kanjis.map((k) => k.id)).toEqual([
      "k-hai",
      "k-thuy",
      "k-dien",
      "k-xa",
    ])
    expect(result.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-densha",
      "c-suisha",
      "c-orphan",
    ])
  })

  it("filters learned kanjis and linked compounds when source is all with onlyLearned: true", () => {
    const result = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "all",
      onlyLearned: true,
    })
    expect(result.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-dien"])
    expect(result.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-densha",
    ])
  })

  it("filters by single lesson and combines with onlyLearned", () => {
    const allInL1 = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lesson",
      lessonId: "l1",
    })
    expect(allInL1.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-thuy"])
    expect(allInL1.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-suisha",
    ])

    const learnedInL1 = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lesson",
      lessonId: "l1",
      onlyLearned: true,
    })
    expect(learnedInL1.kanjis.map((k) => k.id)).toEqual(["k-hai"])
    expect(learnedInL1.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
    ])

    const missingLesson = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lesson",
      lessonId: "",
    })
    expect(missingLesson.kanjis).toEqual([])
    expect(missingLesson.compounds).toEqual([])
  })

  it("filters by multiple lessons, deduplicates shared kanjis, and handles empty selection", () => {
    const res = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lessons",
      lessonIds: ["l1", "l2"],
    })
    expect(res.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-thuy", "k-dien"])
    expect(res.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-densha",
      "c-suisha",
    ])

    const learnedRes = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lessons",
      lessonIds: ["l1", "l2"],
      onlyLearned: true,
    })
    expect(learnedRes.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-dien"])

    const empty = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "lessons",
      lessonIds: [],
    })
    expect(empty.kanjis).toEqual([])
    expect(empty.compounds).toEqual([])
  })

  it("filters by radical and normalizes variant radicalId via variantToBaseRadicalMap", () => {
    const viaVariant = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "radical",
      radicalId: "rad-water-var",
      variantToBaseRadicalMap: VARIANT_TO_BASE_RADICAL_MAP,
    })
    expect(viaVariant.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-thuy"])
    expect(viaVariant.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-suisha",
    ])

    const viaBase = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "radical",
      radicalId: "rad-water",
      variantToBaseRadicalMap: VARIANT_TO_BASE_RADICAL_MAP,
      onlyLearned: true,
    })
    expect(viaBase.kanjis.map((k) => k.id)).toEqual(["k-hai"])
    expect(viaBase.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
    ])

    const withoutMap = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "radical",
      radicalId: "rad-water-var",
    })
    expect(withoutMap.kanjis).toEqual([])
    expect(withoutMap.compounds).toEqual([])

    const missingRadical = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "radical",
      radicalId: undefined,
    })
    expect(missingRadical.kanjis).toEqual([])
  })

  it("filters by topic and combines with onlyLearned", () => {
    const tech = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "topic",
      topicId: "t-tech",
    })
    expect(tech.kanjis.map((k) => k.id)).toEqual(["k-dien", "k-xa"])
    expect(tech.compounds.map((c) => c.id)).toEqual(["c-densha", "c-suisha"])

    const learnedTravel = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "topic",
      topicId: "t-travel",
      onlyLearned: true,
    })
    expect(learnedTravel.kanjis).toEqual([])
    expect(learnedTravel.compounds).toEqual([])

    const emptyTopic = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "topic",
      topicId: "",
    })
    expect(emptyTopic.kanjis).toEqual([])
    expect(emptyTopic.compounds).toEqual([])
  })

  it("filters by folder using descendantLessonIds or computing from lessonFolders + lessons", () => {
    const folders: LessonFolderRecord[] = [
      { id: "f-root", name: "JLPT N5", parentId: null, orderIndex: 0 },
      { id: "f-sub", name: "Thiên nhiên", parentId: "f-root", orderIndex: 0 },
      { id: "f-empty", name: "Trống", parentId: null, orderIndex: 1 },
    ]
    const lessons: Pick<QuizLessonOption, "id" | "folderId">[] = [
      { id: "l1", folderId: "f-sub" },
      { id: "l2", folderId: "f-root" },
      { id: "l3", folderId: null },
    ]

    const viaTree = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "folder",
      folderId: "f-root",
      lessonFolders: folders,
      lessons,
    })
    expect(viaTree.kanjis.map((k) => k.id)).toEqual([
      "k-hai",
      "k-thuy",
      "k-dien",
    ])
    expect(viaTree.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-densha",
      "c-suisha",
    ])

    const viaTreeLearned = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "folder",
      folderId: "f-root",
      lessonFolders: folders,
      lessons,
      onlyLearned: true,
    })
    expect(viaTreeLearned.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-dien"])
    expect(viaTreeLearned.compounds.map((c) => c.id)).toEqual([
      "c-haisan",
      "c-haithuy",
      "c-densha",
    ])

    const viaExplicit = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "folder",
      folderId: "f-root",
      descendantLessonIds: ["l1"],
      lessonFolders: folders,
      lessons,
    })
    expect(viaExplicit.kanjis.map((k) => k.id)).toEqual(["k-hai", "k-thuy"])

    const emptyFolder = filterQuizScope(KANJIS, COMPOUNDS, {
      source: "folder",
      folderId: "f-empty",
      lessonFolders: folders,
      lessons,
    })
    expect(emptyFolder.kanjis).toEqual([])
    expect(emptyFolder.compounds).toEqual([])
  })
})

describe("kanji schemas", () => {
  it("accepts folder source in scopeFilterSchema", () => {
    expect(
      scopeFilterSchema.safeParse({
        source: "folder",
        folderId: "f-n5",
        descendantLessonIds: ["l1", "l2"],
        onlyLearned: true,
      }).success
    ).toBe(true)
  })

  it("validates recordMistakeSchema requires matching id for itemType", () => {
    expect(
      recordMistakeSchema.safeParse({ itemType: "KANJI", kanjiId: "k1" })
        .success
    ).toBe(true)
    expect(
      recordMistakeSchema.safeParse({
        itemType: "KANJI",
        kanjiId: "k1",
        compoundId: "c1",
      }).success
    ).toBe(false)
    expect(
      recordMistakeSchema.safeParse({ itemType: "COMPOUND", compoundId: "c1" })
        .success
    ).toBe(true)
    expect(
      recordMistakeSchema.safeParse({ itemType: "COMPOUND" }).success
    ).toBe(false)
  })

  it("validates gradeKanjiFlashcardSchema and completeKanjiSessionSchema", () => {
    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "KANJI",
        itemId: "k1",
        grade: "GOOD",
      }).success
    ).toBe(true)
    expect(
      gradeKanjiFlashcardSchema.safeParse({
        itemType: "KANJI",
        itemId: "k1",
        grade: "INVALID",
      }).success
    ).toBe(false)

    expect(
      completeKanjiSessionSchema.safeParse({
        mode: "KanjiQuiz",
        lessonId: "l1",
        quizSetId: null,
        scopeLabel: "N5-01",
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
        mode: "Flashcard",
        duration: 10,
        totalCards: 1,
        correctCards: 1,
        incorrectCards: 0,
        score: 100,
        syncDailyStatsAndStreak: false,
      }).success
    ).toBe(false)
  })
})
