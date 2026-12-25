import { describe, expect, it } from "vitest"

import { buildCompoundToMeaningQuestion } from "@/lib/kanji/quiz/generators/compound-to-meaning"
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from "@/lib/kanji/quiz/generators/eligibility"
import { buildFillBlankCompoundQuestion } from "@/lib/kanji/quiz/generators/fill-blank-compound"
import { adaptGeminiQuizSet } from "@/lib/kanji/quiz/generators/gemini-adapter"
import { generateDbQuizQuestions } from "@/lib/kanji/quiz/generators/generate-db-quiz"
import { buildIdentifyRadicalQuestion } from "@/lib/kanji/quiz/generators/identify-radical"
import { buildKanjiToHanVietQuestion } from "@/lib/kanji/quiz/generators/kanji-to-han-viet"
import { buildMatchingPairsQuestion } from "@/lib/kanji/quiz/generators/matching-pairs"
import { buildMeaningToKanjiQuestion } from "@/lib/kanji/quiz/generators/meaning-to-kanji"
import type {
  GeminiQuizSetInput,
  QuizCompoundInput,
  QuizKanjiInput,
  QuizRadicalCatalogItem,
} from "@/lib/kanji/quiz/types"

function makeSeededRng(seed = 42): () => number {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

const SAMPLE_KANJIS: QuizKanjiInput[] = [
  {
    id: "k-den",
    character: "電",
    hanViet: "ĐIỆN",
    meaningVi: "Điện, tia chớp",
    mnemonic:
      "Mưa (雨) rơi xuống cánh đồng (田) kéo theo tia chớp lóe đuôi dài bên dưới → Điện.",
    similarKanjis: ["雷", "雪", "雲"],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-vu",
        symbol: "雨",
        nameVi: "Vũ",
        meaningVi: "Mưa",
        isPrimary: true,
        baseRadicalId: "rad-vu",
      },
    ],
  },
  {
    id: "k-xa",
    character: "車",
    hanViet: "XA",
    meaningVi: "Xe cộ",
    mnemonic: "Hình ảnh chiếc xe nhìn từ trên xuống → Xa.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-xa",
        symbol: "車",
        nameVi: "Xa",
        meaningVi: "Xe",
        isPrimary: true,
        baseRadicalId: "rad-xa",
      },
    ],
  },
  {
    id: "k-thoai",
    character: "話",
    hanViet: "THOẠI",
    meaningVi: "Nói chuyện",
    mnemonic: "Dùng lời nói (言) và cái lưỡi (舌) để trò chuyện → Thoại.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-ngon",
        symbol: "言",
        nameVi: "Ngôn",
        meaningVi: "Lời nói",
        isPrimary: true,
        baseRadicalId: "rad-ngon",
      },
    ],
  },
  {
    id: "k-hai",
    character: "海",
    hanViet: "HẢI",
    meaningVi: "Biển",
    mnemonic: "Nơi nước (氵) lúc nào cũng (毎) dâng đầy → Biển.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-01"],
    radicals: [
      {
        radicalId: "rad-cham-thuy",
        symbol: "氵",
        nameVi: "Thủy",
        meaningVi: "Nước",
        isPrimary: true,
        baseRadicalId: "rad-thuy-root",
      },
    ],
  },
  {
    id: "k-ha",
    character: "河",
    hanViet: "HÀ",
    meaningVi: "Sông",
    mnemonic: "Dòng nước (氵) chảy có thể (可) đi thuyền → Hà.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-02"],
    radicals: [
      {
        radicalId: "rad-thuy-root",
        symbol: "水",
        nameVi: "Thủy",
        meaningVi: "Nước",
        isPrimary: true,
        baseRadicalId: "rad-thuy-root",
      },
    ],
  },
  {
    id: "k-sanh",
    character: "生",
    hanViet: "SINH",
    meaningVi: "Sinh sống, sinh ra",
    mnemonic: "Cây non mọc lên từ mặt đất → Sinh.",
    similarKanjis: [],
    lessonIds: ["lesson-n5-03"],
    radicals: [
      {
        radicalId: "rad-sanh",
        symbol: "生",
        nameVi: "Sinh",
        meaningVi: "Sinh sống",
        isPrimary: true,
        baseRadicalId: "rad-sanh",
      },
    ],
  },
]

const SAMPLE_RADICALS: QuizRadicalCatalogItem[] = [
  {
    id: "rad-vu",
    symbol: "雨",
    nameVi: "Vũ",
    meaningVi: "Mưa",
    baseRadicalId: "rad-vu",
  },
  {
    id: "rad-xa",
    symbol: "車",
    nameVi: "Xa",
    meaningVi: "Xe",
    baseRadicalId: "rad-xa",
  },
  {
    id: "rad-ngon",
    symbol: "言",
    nameVi: "Ngôn",
    meaningVi: "Lời nói",
    baseRadicalId: "rad-ngon",
  },
  {
    id: "rad-cham-thuy",
    symbol: "氵",
    nameVi: "Thủy",
    meaningVi: "Nước",
    baseRadicalId: "rad-thuy-root",
  },
  {
    id: "rad-thuy-root",
    symbol: "水",
    nameVi: "Thủy",
    meaningVi: "Nước",
    baseRadicalId: "rad-thuy-root",
  },
  {
    id: "rad-sanh",
    symbol: "生",
    nameVi: "Sinh",
    meaningVi: "Sinh sống",
    baseRadicalId: "rad-sanh",
  },
]

const SAMPLE_COMPOUNDS: QuizCompoundInput[] = [
  {
    id: "c-1",
    word: "電車",
    hanViet: "Điện xa",
    meaningVi: "Tàu điện",
    note: "Xe chạy bằng điện",
    kanjiLinks: [
      { position: 0, kanji: SAMPLE_KANJIS[0] },
      { position: 1, kanji: SAMPLE_KANJIS[1] },
    ],
  },
  {
    id: "c-2",
    word: "電話",
    hanViet: "Điện thoại",
    meaningVi: "Điện thoại",
    note: "Lời nói truyền qua đường điện",
    kanjiLinks: [
      { position: 0, kanji: SAMPLE_KANJIS[0] },
      { position: 1, kanji: SAMPLE_KANJIS[2] },
    ],
  },
  {
    id: "c-3",
    word: "自動車",
    hanViet: "Tự động xa",
    meaningVi: "Xe ô tô",
    note: "Xe tự chuyển động",
    kanjiLinks: [{ position: 2, kanji: SAMPLE_KANJIS[1] }],
  },
  {
    id: "c-4",
    word: "会話",
    hanViet: "Hội thoại",
    meaningVi: "Cuộc trò chuyện",
    note: "Gặp gỡ và nói chuyện cùng nhau",
    kanjiLinks: [{ position: 1, kanji: SAMPLE_KANJIS[2] }],
  },
  {
    id: "c-5",
    word: "海外",
    hanViet: "Hải ngoại",
    meaningVi: "Nước ngoài",
    note: null,
    kanjiLinks: [{ position: 0, kanji: SAMPLE_KANJIS[3] }],
  },
]

describe("getQuizEligibility", () => {
  it("requires >= 4 kanjis and >= 4 compounds in normal scope and checks advanced type requirements", () => {
    const underLimit = getQuizEligibility({
      scopeKanjiCount: 3,
      scopeCompoundCount: 3,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 5,
    })
    expect(underLimit.canGenerateKanjiTypes).toBe(false)
    expect(underLimit.canGenerateCompoundType).toBe(false)
    expect(underLimit.canGenerateFillBlankType).toBe(false)
    expect(underLimit.canGenerateIdentifyRadicalType).toBe(false)
    expect(underLimit.canGenerateMatchingType).toBe(false)
    expect(underLimit.availableTypes).toEqual([])

    const atLimit = getQuizEligibility({
      scopeKanjiCount: 4,
      scopeCompoundCount: 4,
      scopeFillBlankCompoundCount: 1,
      scopeIdentifyRadicalKanjiCount: 4,
      distinctBaseRadicalCount: 4,
    })
    expect(atLimit.canGenerateKanjiTypes).toBe(true)
    expect(atLimit.canGenerateCompoundType).toBe(true)
    expect(atLimit.canGenerateFillBlankType).toBe(true)
    expect(atLimit.canGenerateIdentifyRadicalType).toBe(true)
    expect(atLimit.canGenerateMatchingType).toBe(true)
    expect(atLimit.availableTypes).toEqual([
      "KANJI_TO_HANVIET",
      "MEANING_TO_KANJI",
      "COMPOUND_TO_MEANING",
      "FILL_BLANK_COMPOUND",
      "IDENTIFY_RADICAL",
      "MATCHING_PAIRS",
    ])

    const notEnoughBaseRadicals = getQuizEligibility({
      scopeKanjiCount: 4,
      scopeCompoundCount: 4,
      scopeFillBlankCompoundCount: 0,
      distinctBaseRadicalCount: 3,
    })
    expect(notEnoughBaseRadicals.canGenerateIdentifyRadicalType).toBe(false)
    expect(notEnoughBaseRadicals.canGenerateFillBlankType).toBe(false)
    expect(notEnoughBaseRadicals.canGenerateMatchingType).toBe(true)
  })

  it("allows mistake drill when >= 1 item is selected and total DB has >= 4 distractors", () => {
    const eligibleKanjiOnly = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 0,
      totalKanjiCount: 4,
      totalCompoundCount: 4,
      scopeFillBlankCompoundCount: 0,
      scopeIdentifyRadicalKanjiCount: 1,
      distinctBaseRadicalCount: 4,
      isMistakeDrill: true,
    })
    expect(eligibleKanjiOnly.canGenerateKanjiTypes).toBe(true)
    expect(eligibleKanjiOnly.canGenerateIdentifyRadicalType).toBe(true)
    expect(eligibleKanjiOnly.canGenerateCompoundType).toBe(false)
    expect(eligibleKanjiOnly.canGenerateFillBlankType).toBe(false)
    expect(eligibleKanjiOnly.canGenerateMatchingType).toBe(false)

    const eligibleCompoundOnly = getQuizEligibility({
      scopeKanjiCount: 0,
      scopeCompoundCount: 1,
      totalKanjiCount: 4,
      totalCompoundCount: 4,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 4,
      isMistakeDrill: true,
    })
    expect(eligibleCompoundOnly.canGenerateCompoundType).toBe(true)
    expect(eligibleCompoundOnly.canGenerateFillBlankType).toBe(true)
    expect(eligibleCompoundOnly.canGenerateMatchingType).toBe(false)

    const notEnoughDb = getQuizEligibility({
      scopeKanjiCount: 1,
      scopeCompoundCount: 1,
      totalKanjiCount: 3,
      totalCompoundCount: 3,
      scopeFillBlankCompoundCount: 1,
      distinctBaseRadicalCount: 3,
      isMistakeDrill: true,
    })
    expect(notEnoughDb.canGenerateKanjiTypes).toBe(false)
    expect(notEnoughDb.canGenerateCompoundType).toBe(false)
    expect(notEnoughDb.canGenerateFillBlankType).toBe(false)
    expect(notEnoughDb.canGenerateIdentifyRadicalType).toBe(false)
  })

  it("computes eligibility input accurately via buildQuizEligibilityInput", () => {
    const input = buildQuizEligibilityInput({
      scopeKanjis: SAMPLE_KANJIS,
      scopeCompounds: SAMPLE_COMPOUNDS,
      allKanjis: SAMPLE_KANJIS,
      allCompounds: SAMPLE_COMPOUNDS,
      allRadicals: SAMPLE_RADICALS,
    })
    expect(input.scopeKanjiCount).toBe(6)
    expect(input.scopeCompoundCount).toBe(5)
    expect(input.scopeFillBlankCompoundCount).toBe(5)
    expect(input.scopeIdentifyRadicalKanjiCount).toBe(6)
    // 6 entries in SAMPLE_RADICALS collapse to 5 distinct baseRadicalIds (氵 & 水 share rad-thuy-root)
    expect(input.distinctBaseRadicalCount).toBe(5)
  })
})

describe("Question generators", () => {
  it("builds KANJI_TO_HANVIET with 4 options, 1 correct, masked hint, and rich rationales", () => {
    const q = buildKanjiToHanVietQuestion(
      SAMPLE_KANJIS[0],
      SAMPLE_KANJIS,
      makeSeededRng(1)
    )
    expect(q).not.toBeNull()
    if (!q) return
    expect(q.source).toBe("DB_GENERATED")
    expect(q.questionType).toBe("KANJI_TO_HANVIET")
    expect(q.targetKanjiId).toBe("k-den")
    expect(q.options).toHaveLength(4)
    expect(q.options.filter((o) => o.isCorrect)).toHaveLength(1)

    expect(q.hint).toBeTruthy()
    expect(q.hint?.toLowerCase().includes("điện")).toBe(false)

    for (const opt of q.options) {
      expect(opt.label.length).toBeGreaterThan(0)
      expect(opt.rationale.length).toBeGreaterThan(0)
      if (opt.isCorrect) {
        expect(opt.rationale).toMatch(/ĐIỆN/)
      } else {
        expect(opt.rationale).toMatch(/chữ「/)
      }
    }
  })

  it("builds MEANING_TO_KANJI prioritizing unimported similarKanjis first", () => {
    const q = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[0],
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(2)
    )
    expect(q).not.toBeNull()
    if (!q) return
    expect(q.questionType).toBe("MEANING_TO_KANJI")
    expect(q.targetKanjiId).toBe("k-den")
    expect(q.options).toHaveLength(4)
    expect(q.options.filter((o) => o.isCorrect)).toHaveLength(1)

    const optionLabels = new Set(q.options.map((o) => o.label))
    expect(optionLabels).toEqual(new Set(["電", "雷", "雪", "雲"]))

    for (const opt of q.options) {
      expect(opt.rationale.length).toBeGreaterThan(0)
      if (!opt.isCorrect) {
        expect(opt.rationale).toMatch(/chưa có trong kho dữ liệu/)
      }
    }
  })

  it("builds MEANING_TO_KANJI falling back through same radical (with variants), same lesson, then any DB kanji", () => {
    const q = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[3],
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(3)
    )
    expect(q).not.toBeNull()
    if (!q) return
    const distractorLabels = q.options
      .filter((o) => !o.isCorrect)
      .map((o) => o.label)

    expect(distractorLabels).toHaveLength(3)
    expect(distractorLabels).toContain("河")
    expect(distractorLabels).not.toContain("生")

    const carQ = buildMeaningToKanjiQuestion(
      SAMPLE_KANJIS[1],
      SAMPLE_KANJIS,
      new Map(SAMPLE_KANJIS.map((k) => [k.character, k])),
      makeSeededRng(4)
    )
    expect(carQ?.hint).toBeTruthy()
    expect(carQ?.hint?.includes("車")).toBe(false)
  })

  it("builds COMPOUND_TO_MEANING with 4 options, hanViet hint, and compound rationales", () => {
    const q = buildCompoundToMeaningQuestion(
      SAMPLE_COMPOUNDS[0],
      SAMPLE_COMPOUNDS,
      makeSeededRng(5)
    )
    expect(q).not.toBeNull()
    if (!q) return
    expect(q.questionType).toBe("COMPOUND_TO_MEANING")
    expect(q.targetCompoundId).toBe("c-1")
    expect(q.options).toHaveLength(4)
    expect(q.options.filter((o) => o.isCorrect)).toHaveLength(1)
    expect(q.hint).toContain("Điện xa")

    for (const opt of q.options) {
      expect(opt.rationale.length).toBeGreaterThan(0)
      if (opt.isCorrect) {
        expect(opt.rationale).toMatch(/電車/)
        expect(opt.rationale).toMatch(/Xe chạy bằng điện/)
      } else {
        expect(opt.rationale).toMatch(/từ ghép「/)
      }
    }
  })

  it("builds FILL_BLANK_COMPOUND masking only DB-linked kanji positions with masked hint and compound mistake target", () => {
    const kanjiByChar = new Map(SAMPLE_KANJIS.map((k) => [k.character, k]))

    const overseasQ = buildFillBlankCompoundQuestion(
      SAMPLE_COMPOUNDS[4],
      SAMPLE_KANJIS,
      kanjiByChar,
      makeSeededRng(11)
    )
    expect(overseasQ).not.toBeNull()
    if (!overseasQ) return
    expect(overseasQ.questionType).toBe("FILL_BLANK_COMPOUND")
    expect(overseasQ.targetCompoundId).toBe("c-5")
    expect(overseasQ.targetKanjiId).toBeUndefined()
    expect(overseasQ.prompt).toContain("[ ? ] 外")
    expect(overseasQ.prompt).toContain("Nước ngoài")
    expect(overseasQ.options).toHaveLength(4)
    expect(overseasQ.options.filter((o) => o.isCorrect)).toHaveLength(1)
    expect(overseasQ.options.find((o) => o.isCorrect)?.label).toBe("海")
    expect(new Set(overseasQ.options.map((o) => o.label)).size).toBe(4)
    expect(overseasQ.hint?.includes("海")).toBe(false)
    expect(overseasQ.hint).toContain("[ ? ] ngoại")

    const trainQ = buildFillBlankCompoundQuestion(
      {
        ...SAMPLE_COMPOUNDS[0],
        kanjiLinks: [{ position: 0, kanji: SAMPLE_KANJIS[0] }],
      },
      SAMPLE_KANJIS,
      kanjiByChar,
      makeSeededRng(12)
    )
    expect(trainQ).not.toBeNull()
    if (!trainQ) return
    expect(trainQ.prompt).toContain("[ ? ] 車")
    expect(trainQ.hint?.includes("電")).toBe(false)
    expect(trainQ.hint).toContain("[ ? ] xa")
    const correctOpt = trainQ.options.find((o) => o.isCorrect)
    expect(correctOpt?.rationale).toContain("電車")
    expect(correctOpt?.rationale).toContain("Xe chạy bằng điện")
    expect(
      trainQ.options.some(
        (o) => !o.isCorrect && o.rationale.includes("chưa có trong kho dữ liệu")
      )
    ).toBe(true)

    const unlinkedQ = buildFillBlankCompoundQuestion(
      {
        id: "c-none",
        word: "日本",
        hanViet: "Nhật bản",
        meaningVi: "Nhật Bản",
        note: null,
      },
      SAMPLE_KANJIS,
      kanjiByChar
    )
    expect(unlinkedQ).toBeNull()
  })

  it("builds IDENTIFY_RADICAL with 4 distinct baseRadicalIds (never placing variant and base together)", () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const q = buildIdentifyRadicalQuestion(
        SAMPLE_KANJIS[0],
        SAMPLE_RADICALS,
        makeSeededRng(seed)
      )
      expect(q).not.toBeNull()
      if (!q) return
      expect(q.questionType).toBe("IDENTIFY_RADICAL")
      expect(q.targetKanjiId).toBe("k-den")
      expect(q.options).toHaveLength(4)
      expect(q.options.filter((o) => o.isCorrect)).toHaveLength(1)
      expect(q.hint).toContain("ĐIỆN")
      expect(q.hint).toContain("Điện, tia chớp")

      const labels = q.options.map((o) => o.label)
      const hasChamThuy = labels.some((l) => l.startsWith("氵"))
      const hasThuyRoot = labels.some((l) => l.startsWith("水"))
      expect(hasChamThuy && hasThuyRoot).toBe(false)
    }

    const haiQ = buildIdentifyRadicalQuestion(
      SAMPLE_KANJIS[3],
      SAMPLE_RADICALS,
      makeSeededRng(20)
    )
    expect(haiQ).not.toBeNull()
    expect(
      haiQ?.options.some((o) => !o.isCorrect && o.label.startsWith("水"))
    ).toBe(false)

    const tooFewRadicals = buildIdentifyRadicalQuestion(
      SAMPLE_KANJIS[0],
      SAMPLE_RADICALS.slice(0, 3)
    )
    expect(tooFewRadicals).toBeNull()
  })

  it("builds MATCHING_PAIRS for 4 kanjis or 4 compounds with independently shuffled right choices", () => {
    const kanjiMatch = buildMatchingPairsQuestion(
      { kind: "KANJI", kanjis: SAMPLE_KANJIS },
      makeSeededRng(31)
    )
    expect(kanjiMatch).not.toBeNull()
    if (!kanjiMatch?.matchingPairs || !kanjiMatch.matchingRightChoices) return
    expect(kanjiMatch.questionType).toBe("MATCHING_PAIRS")
    expect(kanjiMatch.matchingPairs).toHaveLength(4)
    expect(kanjiMatch.matchingRightChoices).toHaveLength(4)
    expect(new Set(kanjiMatch.matchingPairs.map((p) => p.pairId)).size).toBe(4)
    expect(new Set(kanjiMatch.matchingPairs.map((p) => p.pairId))).toEqual(
      new Set(kanjiMatch.matchingRightChoices.map((c) => c.pairId))
    )
    expect(
      kanjiMatch.matchingRightChoices.every(
        (c, idx) => c.pairId === kanjiMatch.matchingPairs?.[idx]?.pairId
      )
    ).toBe(false)
    for (const pair of kanjiMatch.matchingPairs) {
      expect(pair.itemType).toBe("KANJI")
      expect(pair.targetKanjiId).toBeTruthy()
      expect(pair.rationale.length).toBeGreaterThan(0)
    }

    const compoundMatch = buildMatchingPairsQuestion(
      { kind: "COMPOUND", compounds: SAMPLE_COMPOUNDS },
      makeSeededRng(32)
    )
    expect(compoundMatch?.matchingPairs).toHaveLength(4)
    for (const pair of compoundMatch?.matchingPairs ?? []) {
      expect(pair.itemType).toBe("COMPOUND")
      expect(pair.targetCompoundId).toBeTruthy()
    }

    expect(
      buildMatchingPairsQuestion({
        kind: "KANJI",
        kanjis: SAMPLE_KANJIS.slice(0, 3),
      })
    ).toBeNull()
  })

  it("generates balanced questions across all 6 enabled types without Japanese kana", () => {
    const questions = generateDbQuizQuestions({
      targetKanjis: SAMPLE_KANJIS,
      targetCompounds: SAMPLE_COMPOUNDS,
      allRadicals: SAMPLE_RADICALS,
      enabledTypes: [
        "KANJI_TO_HANVIET",
        "MEANING_TO_KANJI",
        "COMPOUND_TO_MEANING",
        "FILL_BLANK_COMPOUND",
        "IDENTIFY_RADICAL",
        "MATCHING_PAIRS",
      ],
      count: 18,
      idPrefix: "b0-",
      rng: makeSeededRng(99),
    })

    expect(questions).toHaveLength(18)
    const generatedTypes = new Set(questions.map((q) => q.questionType))
    expect(generatedTypes).toEqual(
      new Set([
        "KANJI_TO_HANVIET",
        "MEANING_TO_KANJI",
        "COMPOUND_TO_MEANING",
        "FILL_BLANK_COMPOUND",
        "IDENTIFY_RADICAL",
        "MATCHING_PAIRS",
      ])
    )
    expect(new Set(questions.map((q) => q.id)).size).toBe(18)

    const kanaRegex = /[\u3040-\u309F\u30A0-\u30FF]/
    for (const q of questions) {
      expect(kanaRegex.test(q.prompt)).toBe(false)
      expect(kanaRegex.test(q.hint ?? "")).toBe(false)
      expect(q.options).toHaveLength(4)
      for (const opt of q.options) {
        expect(kanaRegex.test(opt.label)).toBe(false)
        expect(kanaRegex.test(opt.rationale)).toBe(false)
      }
      for (const pair of q.matchingPairs ?? []) {
        expect(kanaRegex.test(pair.leftLabel)).toBe(false)
        expect(kanaRegex.test(pair.rightLabel)).toBe(false)
        expect(kanaRegex.test(pair.rationale)).toBe(false)
      }
    }
  })

  it("uses full distractor pool when target pool is restricted (onlyLearned mode)", () => {
    const learnedTargets = SAMPLE_KANJIS.slice(0, 4)
    const learnedIds = new Set(learnedTargets.map((k) => k.id))
    const questions = generateDbQuizQuestions({
      targetKanjis: learnedTargets,
      targetCompounds: SAMPLE_COMPOUNDS,
      distractorKanjis: SAMPLE_KANJIS,
      distractorCompounds: SAMPLE_COMPOUNDS,
      allRadicals: SAMPLE_RADICALS,
      enabledTypes: ["KANJI_TO_HANVIET"],
      count: 4,
      rng: makeSeededRng(7),
    })

    expect(questions).toHaveLength(4)
    for (const q of questions) {
      expect(learnedIds.has(q.targetKanjiId ?? "")).toBe(true)
    }
  })
})

describe("adaptGeminiQuizSet", () => {
  const sampleSet: GeminiQuizSetInput = {
    id: "qs-1",
    title: "Bộ đề N5-01",
    questions: [
      {
        id: "qq-2",
        orderIndex: 2,
        prompt: "Từ ghép 海外 có nghĩa là gì?",
        hint: "Hải ngoại",
        options: [
          { label: "Nước ngoài", isCorrect: true, rationale: "Đúng!" },
          { label: "Biển cả", isCorrect: false, rationale: "Sai." },
          { label: "Trong nước", isCorrect: false, rationale: "Sai." },
          { label: "Bờ biển", isCorrect: false, rationale: "Sai." },
        ],
        targetKanjiChar: null,
        targetCompoundWord: "海外",
        targetKanjiId: null,
        targetCompoundId: null,
      },
      {
        id: "qq-1",
        orderIndex: 1,
        prompt: "Chữ 電 thuộc bộ thủ chính nào?",
        hint: null,
        options: [
          { label: "Vũ (雨)", isCorrect: true, rationale: "Đúng!" },
          { label: "Thủy (水)", isCorrect: false, rationale: "Sai." },
          { label: "Hỏa (火)", isCorrect: false, rationale: "Sai." },
          { label: "Mộc (木)", isCorrect: false, rationale: "Sai." },
        ],
        targetKanjiChar: "電",
        targetCompoundWord: null,
        targetKanjiId: "k-den",
        targetCompoundId: null,
      },
    ],
  }

  it("maps questions in orderIndex order and marks unlinked items", () => {
    const adapted = adaptGeminiQuizSet(sampleSet, { shuffleQuestions: false })
    expect(adapted).toHaveLength(2)
    expect(adapted[0].id).toBe("qq-1")
    expect(adapted[0].source).toBe("GEMINI_IMPORTED")
    expect(adapted[0].targetKanjiId).toBe("k-den")
    expect(adapted[0].unlinkedLabel).toBeUndefined()

    expect(adapted[1].id).toBe("qq-2")
    expect(adapted[1].targetCompoundId).toBeUndefined()
    expect(adapted[1].unlinkedLabel).toContain("海外")
  })

  it("supports shuffling questions when requested", () => {
    const adapted = adaptGeminiQuizSet(sampleSet, {
      shuffleQuestions: true,
      rng: makeSeededRng(7),
    })
    expect(adapted).toHaveLength(2)
    expect(new Set(adapted.map((q) => q.id))).toEqual(
      new Set(["qq-1", "qq-2"])
    )
  })
})
