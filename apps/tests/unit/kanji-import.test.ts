import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "vitest"

import type { Prisma } from "@/generated/prisma/client"
import { computeLessonOrderIndex } from "@/lib/import/lesson-order"
import { validateLessonImport } from "@/lib/import/lesson-schema"
import {
  executeLessonImport,
  runLessonImportPipeline,
} from "@/lib/import/pipeline/execute-lesson-import"
import {
  collectUniqueCompounds,
  previewLessonImport,
  type LessonPreviewDbClient,
} from "@/lib/import/pipeline/preview-lesson"
import {
  GEMINI_QUIZ_EXPORT_PROMPT,
  LESSON_IMPORT_PROMPT,
} from "@/lib/import/prompts"
import { validateQuizSetImport } from "@/lib/import/quiz-set-schema"

const CONTRACT_JSON_PATH = path.resolve(
  import.meta.dirname,
  "../../src/lib/import/03-import-contract.json"
)
const REAL_N5_01_JSON_PATH = path.resolve(
  import.meta.dirname,
  "../../../data/kanji-lessons/kanji_look_and_learn_32_lessons/N5-01.json"
)

function makeBaseLesson(): {
  lesson: {
    code: string
    title: string
    jlpt_level: string | null
    folder_path?: string | string[] | null
  }
  kanjis: Array<{
    character: string
    han_viet: string
    meaning_vi: string
    mnemonic: string
    radicals: Array<{
      symbol: string
      name_vi: string
      meaning_vi: string
      is_primary: boolean
      variant_of?: string | null
    }>
    topics: string[]
    similar_kanjis: string[]
    compounds: Array<{
      word: string
      han_viet: string
      meaning_vi: string
      note: string | null
    }>
  }>
} {
  return {
    lesson: {
      code: "N5-01",
      title: "Bài 1: Cơ bản",
      jlpt_level: "N5",
    },
    kanjis: [
      {
        character: "海",
        han_viet: "HẢI",
        meaning_vi: "Biển",
        mnemonic: "Nước (氵) mỗi ngày (毎) dâng đầy tạo nên biển.",
        radicals: [
          {
            symbol: "氵",
            name_vi: "Thủy",
            meaning_vi: "Nước",
            is_primary: true,
            variant_of: "水",
          },
          {
            symbol: "毎",
            name_vi: "Mỗi",
            meaning_vi: "Mỗi",
            is_primary: false,
          },
        ],
        topics: ["Thiên nhiên"],
        similar_kanjis: ["梅", "毎"],
        compounds: [
          {
            word: "海外",
            han_viet: "Hải ngoại",
            meaning_vi: "Nước ngoài",
            note: "Ngoài biển",
          },
        ],
      },
    ],
  }
}

function makeBaseQuizSet(): {
  title: string
  description: string | null
  lesson_code: string | null
  tags: string[]
  questions: Array<{
    prompt: string
    hint: string | null
    target_kanji: string | null
    target_compound: string | null
    options: Array<{ label: string; isCorrect: boolean; rationale: string }>
  }>
} {
  return {
    title: "Bộ đề N5-01",
    description: "Kiểm tra âm Hán Việt",
    lesson_code: "N5-01",
    tags: ["N5"],
    questions: [
      {
        prompt: "Từ ghép 電車 có nghĩa tiếng Việt là gì?",
        hint: "Điện + Xa",
        target_kanji: null,
        target_compound: "電車",
        options: [
          {
            label: "Tàu điện",
            isCorrect: true,
            rationale: "Đúng vì 電 là Điện, 車 là Xa (xe).",
          },
          {
            label: "Ô tô",
            isCorrect: false,
            rationale: "Sai vì ô tô là 自動車.",
          },
          {
            label: "Điện thoại",
            isCorrect: false,
            rationale: "Sai vì điện thoại là 電話.",
          },
          {
            label: "Đèn đường",
            isCorrect: false,
            rationale: "Sai vì 車 mang nghĩa xe cộ.",
          },
        ],
      },
    ],
  }
}

type MockKanjiRow = {
  id: string
  character: string
  hanViet: string
  meaningVi: string
  mnemonic: string
  jlptLevel: string | null
  similarKanjis: string[]
  isLearned: boolean
}

type MockRadicalRow = {
  id: string
  symbol: string
  nameVi: string
  meaningVi: string
  variantOfId: string | null
}

type MockCompoundRow = {
  id: string
  word: string
  hanViet: string
  meaningVi: string
  note: string | null
}

type MockQuizQuestionRow = {
  id: string
  targetKanjiChar: string | null
  targetKanjiId: string | null
  targetCompoundWord: string | null
  targetCompoundId: string | null
}

function createInMemoryImportTx() {
  let seq = 1
  const nextId = (prefix: string) => `${prefix}-${seq++}`

  const lessons = new Map<
    string,
    {
      id: string
      code: string
      title: string
      jlptLevel: string | null
      orderIndex: number
      folderId: string | null
    }
  >()
  const lessonFolders = new Map<
    string,
    { id: string; name: string; parentId: string | null; orderIndex: number }
  >()
  const radicals = new Map<string, MockRadicalRow>()
  const topics = new Map<string, { id: string; name: string }>()
  const kanjis = new Map<string, MockKanjiRow>()
  const lessonKanjis = new Map<
    string,
    { lessonId: string; kanjiId: string; orderIndex: number }
  >()
  const kanjiTopics = new Set<string>()
  const kanjiRadicals = new Map<
    string,
    { kanjiId: string; radicalId: string; isPrimary: boolean }
  >()
  const compounds = new Map<string, MockCompoundRow>()
  const compoundKanjis = new Map<
    string,
    { compoundId: string; kanjiId: string; position: number }
  >()
  const quizQuestions: MockQuizQuestionRow[] = []

  const kanjiUpsertPayloads: Array<{
    create: Record<string, unknown>
    update: Record<string, unknown>
  }> = []
  const stepTrace: string[] = []

  const tx = {
    lessonFolder: {
      findMany: async ({
        where,
      }: { where?: { parentId?: string | null } } = {}) => {
        stepTrace.push("lessonFolder.findMany")
        const all = Array.from(lessonFolders.values())
        if (where && Object.prototype.hasOwnProperty.call(where, "parentId")) {
          return all.filter((f) => f.parentId === where.parentId)
        }
        return all
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        const found = lessonFolders.get(where.id)
        return found ? { ...found } : null
      },
      create: async ({
        data,
      }: {
        data: { name: string; parentId: string | null; orderIndex: number }
      }) => {
        stepTrace.push(`lessonFolder.create:${data.name}`)
        const created = { id: nextId("folder"), ...data }
        lessonFolders.set(created.id, created)
        return { ...created }
      },
    },
    lesson: {
      findUnique: async ({ where }: { where: { code: string } }) => {
        stepTrace.push("lesson.findUnique")
        const found = lessons.get(where.code)
        return found ? { id: found.id, folderId: found.folderId } : null
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { code: string }
        create: {
          code: string
          title: string
          jlptLevel: string | null
          orderIndex: number
          folderId?: string | null
        }
        update: {
          title: string
          jlptLevel: string | null
          orderIndex: number
          folderId?: string | null
        }
      }) => {
        stepTrace.push("lesson.upsert")
        const existing = lessons.get(where.code)
        if (existing) {
          const updated = {
            ...existing,
            title: update.title,
            jlptLevel: update.jlptLevel,
            orderIndex: update.orderIndex,
            folderId: Object.prototype.hasOwnProperty.call(update, "folderId")
              ? (update.folderId ?? null)
              : existing.folderId,
          }
          lessons.set(where.code, updated)
          return updated
        }
        const created = {
          id: nextId("lesson"),
          code: create.code,
          title: create.title,
          jlptLevel: create.jlptLevel,
          orderIndex: create.orderIndex,
          folderId: create.folderId ?? null,
        }
        lessons.set(where.code, created)
        return created
      },
    },
    radical: {
      findUnique: async ({ where }: { where: { symbol: string } }) => {
        stepTrace.push(`radical.findUnique:${where.symbol}`)
        const found = radicals.get(where.symbol)
        return found ? { id: found.id } : null
      },
      create: async ({
        data,
      }: {
        data: {
          symbol: string
          nameVi: string
          meaningVi: string
          variantOfId?: string | null
        }
      }) => {
        stepTrace.push(`radical.create:${data.symbol}`)
        const created: MockRadicalRow = {
          id: nextId("rad"),
          symbol: data.symbol,
          nameVi: data.nameVi,
          meaningVi: data.meaningVi,
          variantOfId: data.variantOfId ?? null,
        }
        radicals.set(created.symbol, created)
        return { id: created.id }
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { symbol: string }
        create: {
          symbol: string
          nameVi: string
          meaningVi: string
          variantOfId?: string | null
        }
        update: {
          nameVi: string
          meaningVi: string
          variantOfId?: string | null
        }
      }) => {
        stepTrace.push(`radical.upsert:${where.symbol}`)
        const existing = radicals.get(where.symbol)
        if (existing) {
          const updated: MockRadicalRow = {
            ...existing,
            nameVi: update.nameVi,
            meaningVi: update.meaningVi,
            variantOfId:
              update.variantOfId !== undefined
                ? update.variantOfId
                : existing.variantOfId,
          }
          radicals.set(where.symbol, updated)
          return { id: updated.id, symbol: updated.symbol }
        }
        const created: MockRadicalRow = {
          id: nextId("rad"),
          symbol: create.symbol,
          nameVi: create.nameVi,
          meaningVi: create.meaningVi,
          variantOfId: create.variantOfId ?? null,
        }
        radicals.set(created.symbol, created)
        return { id: created.id, symbol: created.symbol }
      },
    },
    topic: {
      upsert: async ({
        where,
        create,
      }: {
        where: { name: string }
        create: { name: string }
      }) => {
        stepTrace.push(`topic.upsert:${where.name}`)
        const existing = topics.get(where.name)
        if (existing) return existing
        const created = { id: nextId("topic"), name: create.name }
        topics.set(where.name, created)
        return created
      },
    },
    kanji: {
      findMany: async ({
        where,
      }: {
        where: { character: { in: string[] } }
      }) => {
        stepTrace.push("kanji.findMany")
        const wanted = new Set(where.character.in)
        return Array.from(kanjis.values())
          .filter((k) => wanted.has(k.character))
          .map((k) => ({
            id: k.id,
            character: k.character,
            similarKanjis: [...k.similarKanjis],
          }))
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { character: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        stepTrace.push(`kanji.upsert:${where.character}`)
        kanjiUpsertPayloads.push({
          create: { ...create },
          update: { ...update },
        })

        const existing = kanjis.get(where.character)
        if (existing) {
          const updated: MockKanjiRow = {
            ...existing,
            hanViet: update.hanViet as string,
            meaningVi: update.meaningVi as string,
            mnemonic: update.mnemonic as string,
            jlptLevel: (update.jlptLevel as string | null) ?? null,
            similarKanjis: [...(update.similarKanjis as string[])],
            ...(Object.prototype.hasOwnProperty.call(update, "isLearned")
              ? { isLearned: Boolean(update.isLearned) }
              : {}),
          }
          kanjis.set(where.character, updated)
          return { id: updated.id }
        }

        const created: MockKanjiRow = {
          id: nextId("kanji"),
          character: create.character as string,
          hanViet: create.hanViet as string,
          meaningVi: create.meaningVi as string,
          mnemonic: create.mnemonic as string,
          jlptLevel: (create.jlptLevel as string | null) ?? null,
          similarKanjis: [...(create.similarKanjis as string[])],
          isLearned: Object.prototype.hasOwnProperty.call(create, "isLearned")
            ? Boolean(create.isLearned)
            : false,
        }
        kanjis.set(where.character, created)
        return { id: created.id }
      },
    },
    lessonKanji: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { lessonId_kanjiId: { lessonId: string; kanjiId: string } }
        create: { lessonId: string; kanjiId: string; orderIndex: number }
        update: { orderIndex: number }
      }) => {
        const key = `${where.lessonId_kanjiId.lessonId}:${where.lessonId_kanjiId.kanjiId}`
        const existing = lessonKanjis.get(key)
        if (existing) {
          lessonKanjis.set(key, { ...existing, orderIndex: update.orderIndex })
        } else {
          lessonKanjis.set(key, { ...create })
        }
      },
    },
    kanjiTopic: {
      createMany: async ({
        data,
      }: {
        data: Array<{ kanjiId: string; topicId: string }>
      }) => {
        let count = 0
        for (const item of data) {
          const key = `${item.kanjiId}:${item.topicId}`
          if (!kanjiTopics.has(key)) {
            kanjiTopics.add(key)
            count++
          }
        }
        return { count }
      },
    },
    kanjiRadical: {
      updateMany: async ({
        where,
        data,
      }: {
        where: { kanjiId: string }
        data: { isPrimary: boolean }
      }) => {
        let count = 0
        for (const [key, row] of kanjiRadicals.entries()) {
          if (row.kanjiId === where.kanjiId) {
            kanjiRadicals.set(key, { ...row, isPrimary: data.isPrimary })
            count++
          }
        }
        return { count }
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { kanjiId_radicalId: { kanjiId: string; radicalId: string } }
        create: { kanjiId: string; radicalId: string; isPrimary: boolean }
        update: { isPrimary: boolean }
      }) => {
        const key = `${where.kanjiId_radicalId.kanjiId}:${where.kanjiId_radicalId.radicalId}`
        const existing = kanjiRadicals.get(key)
        if (existing) {
          kanjiRadicals.set(key, { ...existing, isPrimary: update.isPrimary })
        } else {
          kanjiRadicals.set(key, { ...create })
        }
      },
    },
    compound: {
      findMany: async ({
        where,
      }: {
        where: {
          word?: { in: string[] }
          OR?: Array<{ word: { contains: string } }>
        }
      }) => {
        stepTrace.push(
          where.OR ? "compound.findMany:backfill" : "compound.findMany:words"
        )
        const all = Array.from(compounds.values())
        if (where.word?.in) {
          const wanted = new Set(where.word.in)
          return all
            .filter((c) => wanted.has(c.word))
            .map((c) => ({ id: c.id, word: c.word }))
        }
        if (where.OR) {
          const needles = where.OR.map((clause) => clause.word.contains)
          return all
            .filter((c) => needles.some((ch) => c.word.includes(ch)))
            .map((c) => ({ id: c.id, word: c.word }))
        }
        return []
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { word: string }
        create: {
          word: string
          hanViet: string
          meaningVi: string
          note: string | null
        }
        update: { hanViet: string; meaningVi: string; note: string | null }
      }) => {
        stepTrace.push(`compound.upsert:${where.word}`)
        const existing = compounds.get(where.word)
        if (existing) {
          const updated: MockCompoundRow = {
            ...existing,
            hanViet: update.hanViet,
            meaningVi: update.meaningVi,
            note: update.note,
          }
          compounds.set(where.word, updated)
          return { id: updated.id }
        }
        const created: MockCompoundRow = {
          id: nextId("comp"),
          ...create,
        }
        compounds.set(where.word, created)
        return { id: created.id }
      },
    },
    compoundKanji: {
      createMany: async ({
        data,
      }: {
        data: Array<{ compoundId: string; kanjiId: string; position: number }>
      }) => {
        stepTrace.push("compoundKanji.createMany")
        let count = 0
        for (const link of data) {
          const key = `${link.compoundId}:${link.position}`
          if (!compoundKanjis.has(key)) {
            compoundKanjis.set(key, { ...link })
            count++
          }
        }
        return { count }
      },
    },
    quizQuestion: {
      updateMany: async ({
        where,
        data,
      }: {
        where: {
          targetKanjiId?: null
          targetKanjiChar?: string
          targetCompoundId?: null
          targetCompoundWord?: string
        }
        data: { targetKanjiId?: string; targetCompoundId?: string }
      }) => {
        stepTrace.push("quizQuestion.updateMany")
        let count = 0
        for (const q of quizQuestions) {
          if (
            where.targetKanjiChar !== undefined &&
            q.targetKanjiId === null &&
            q.targetKanjiChar === where.targetKanjiChar &&
            data.targetKanjiId
          ) {
            q.targetKanjiId = data.targetKanjiId
            count++
          }
          if (
            where.targetCompoundWord !== undefined &&
            q.targetCompoundId === null &&
            q.targetCompoundWord === where.targetCompoundWord &&
            data.targetCompoundId
          ) {
            q.targetCompoundId = data.targetCompoundId
            count++
          }
        }
        return { count }
      },
    },
  }

  return {
    tx: tx as unknown as Prisma.TransactionClient,
    state: {
      lessons,
      lessonFolders,
      radicals,
      topics,
      kanjis,
      lessonKanjis,
      kanjiTopics,
      kanjiRadicals,
      compounds,
      compoundKanjis,
      quizQuestions,
      kanjiUpsertPayloads,
      stepTrace,
    },
  }
}

describe("computeLessonOrderIndex", () => {
  it("computes rank * 10000 + last digit group per spec", () => {
    expect(computeLessonOrderIndex("N5-02", "N5")).toBe(2)
    expect(computeLessonOrderIndex("N5-10", "N5")).toBe(10)
    expect(computeLessonOrderIndex("N4-01", "N4")).toBe(10001)
    expect(computeLessonOrderIndex("N3-05", "N3")).toBe(20005)
    expect(computeLessonOrderIndex("N2-12", "N2")).toBe(30012)
    expect(computeLessonOrderIndex("N1-03", "N1")).toBe(40003)
  })

  it("handles missing or non-JLPT levels and codes without digits", () => {
    expect(computeLessonOrderIndex("EXTRA-07", null)).toBe(90007)
    expect(computeLessonOrderIndex("EXTRA-07", undefined)).toBe(90007)
    expect(computeLessonOrderIndex("INTRO", "N5")).toBe(9999)
    expect(computeLessonOrderIndex("INTRO", null)).toBe(99999)
  })
})

describe("validateLessonImport", () => {
  it("validates src/lib/import/03-import-contract.json cleanly with zero errors or warnings", async () => {
    const raw = await readFile(CONTRACT_JSON_PATH, "utf8")
    const result = validateLessonImport(raw)

    expect(result.ok).toBe(true)
    expect(result.errors).toHaveLength(0)
    expect(result.warnings).toHaveLength(0)
    expect(result.data?.lesson.code).toBe("N5-01")
    expect(result.data?.kanjis).toHaveLength(4)
  })

  it("validates real data file kanji_look_and_learn_32_lessons/N5-01.json cleanly", async () => {
    const raw = await readFile(REAL_N5_01_JSON_PATH, "utf8")
    const result = validateLessonImport(raw)

    expect(result.ok).toBe(true)
    expect(result.errors).toHaveLength(0)
    expect(result.warnings).toHaveLength(0)
    expect(result.data?.lesson.code).toBe("N5-01")
    expect(result.data?.lesson.jlpt_level).toBe("N5")
    expect(result.data?.kanjis).toHaveLength(16)
  })

  it("auto-fixes yellow warnings (trim, uppercase han_viet, dedup topics & similar_kanjis, dedup kanjis)", () => {
    const payload = makeBaseLesson()
    payload.lesson.code = " N5-01 "
    payload.kanjis[0].han_viet = " hải "
    payload.kanjis[0].topics = [" Thiên nhiên ", "Thiên nhiên", "Đời sống"]
    payload.kanjis[0].similar_kanjis = ["海", "梅", " 梅 ", "毎"]
    payload.kanjis.push({
      ...structuredClone(payload.kanjis[0]),
      character: "海",
      han_viet: "hải lần 2",
    })

    const result = validateLessonImport(payload)
    expect(result.ok).toBe(true)
    expect(result.errors).toHaveLength(0)
    expect(result.warnings.length).toBeGreaterThanOrEqual(5)

    expect(result.data?.lesson.code).toBe("N5-01")
    expect(result.data?.kanjis).toHaveLength(1)
    expect(result.data?.kanjis[0].han_viet).toBe("HẢI")
    expect(result.data?.kanjis[0].topics).toEqual(["Thiên nhiên", "Đời sống"])
    expect(result.data?.kanjis[0].similar_kanjis).toEqual(["梅", "毎"])
  })

  it("blocks invalid JSON and Zod schema failures", () => {
    const badJson = validateLessonImport("{ invalid json")
    expect(badJson.ok).toBe(false)
    expect(badJson.errors[0].path).toBe("json")

    const missingKanjis = validateLessonImport({
      lesson: { code: "N5-01", title: "Test" },
      kanjis: [],
    })
    expect(missingKanjis.ok).toBe(false)
    expect(missingKanjis.errors.some((e) => e.path === "kanjis")).toBe(true)
  })

  it("blocks invalid character, wrong primary radical count, orphan compound, and self variant_of with exact paths", () => {
    const payload = makeBaseLesson()
    payload.kanjis.push({
      character: "電車",
      han_viet: "ĐIỆN XA",
      meaning_vi: "Tàu điện",
      mnemonic: "Test",
      radicals: [
        {
          symbol: "雨",
          name_vi: "Vũ",
          meaning_vi: "Mưa",
          is_primary: false,
          variant_of: "雨",
        },
        {
          symbol: "田",
          name_vi: "Điền",
          meaning_vi: "Ruộng",
          is_primary: false,
        },
      ],
      topics: [],
      similar_kanjis: [],
      compounds: [
        {
          word: "電話",
          han_viet: "Điện thoại",
          meaning_vi: "Điện thoại",
          note: null,
        },
      ],
    })

    const result = validateLessonImport(payload)
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.path === "kanjis[1].character")).toBe(
      true
    )
    expect(
      result.errors.some((e) => e.path === "kanjis[1].radicals[0].is_primary")
    ).toBe(true)
    expect(
      result.errors.some((e) => e.path === "kanjis[1].radicals[0].variant_of")
    ).toBe(true)
    expect(
      result.errors.some((e) => e.path === "kanjis[1].compounds[0].word")
    ).toBe(true)

    // Also verify multiple primary radicals error
    const multiPrimary = makeBaseLesson()
    multiPrimary.kanjis[0].radicals[1].is_primary = true
    const multiRes = validateLessonImport(multiPrimary)
    expect(multiRes.ok).toBe(false)
    expect(
      multiRes.errors.some((e) => e.path === "kanjis[0].radicals[1].is_primary")
    ).toBe(true)

    // Verify surrogate-pair CJK character is accepted as 1 Han char
    const surrogatePayload = makeBaseLesson()
    surrogatePayload.kanjis[0].character = "𠮷"
    surrogatePayload.kanjis[0].compounds = []
    const surrogateRes = validateLessonImport(surrogatePayload)
    expect(surrogateRes.ok).toBe(true)
  })

  it("validates optional lesson.folder_path (array, slash string warning, null, undefined, depth limit, empty segment)", () => {
    // 1. Omitted -> undefined (distinguished from null)
    const omitted = makeBaseLesson()
    const omittedRes = validateLessonImport(omitted)
    expect(omittedRes.ok).toBe(true)
    expect(omittedRes.errors).toHaveLength(0)
    expect(omittedRes.data?.lesson.folder_path).toBeUndefined()
    expect(
      Object.prototype.hasOwnProperty.call(
        omittedRes.data?.lesson ?? {},
        "folder_path"
      )
    ).toBe(false)

    // 2. Explicit null -> null
    const explicitNull = makeBaseLesson()
    explicitNull.lesson.folder_path = null
    const nullRes = validateLessonImport(explicitNull)
    expect(nullRes.ok).toBe(true)
    expect(nullRes.data?.lesson.folder_path).toBeNull()

    // 3. Array -> clean with 0 warnings
    const arrayPath = makeBaseLesson()
    arrayPath.lesson.folder_path = ["Kanji Look and Learn", "N5"]
    const arrayRes = validateLessonImport(arrayPath)
    expect(arrayRes.ok).toBe(true)
    expect(arrayRes.warnings).toHaveLength(0)
    expect(arrayRes.data?.lesson.folder_path).toEqual([
      "Kanji Look and Learn",
      "N5",
    ])

    // 4. Slash string -> auto-split with yellow warning
    const slashPath = makeBaseLesson()
    slashPath.lesson.folder_path = "Kanji Look and Learn / N5"
    const slashRes = validateLessonImport(slashPath)
    expect(slashRes.ok).toBe(true)
    expect(slashRes.errors).toHaveLength(0)
    expect(slashRes.warnings.some((w) => w.path === "lesson.folder_path")).toBe(
      true
    )
    expect(slashRes.data?.lesson.folder_path).toEqual([
      "Kanji Look and Learn",
      "N5",
    ])

    // 5. > 4 levels -> error
    const tooDeep = makeBaseLesson()
    tooDeep.lesson.folder_path = ["A", "B", "C", "D", "E"]
    const deepRes = validateLessonImport(tooDeep)
    expect(deepRes.ok).toBe(false)
    expect(deepRes.errors.some((e) => e.path === "lesson.folder_path")).toBe(
      true
    )

    // 6. Empty segment -> error
    const emptySeg = makeBaseLesson()
    emptySeg.lesson.folder_path = ["N5", "   "]
    const emptySegRes = validateLessonImport(emptySeg)
    expect(emptySegRes.ok).toBe(false)
    expect(
      emptySegRes.errors.some((e) => e.path === "lesson.folder_path")
    ).toBe(true)
  })
})

describe("validateQuizSetImport", () => {
  it("accepts a valid 4-option quiz set without errors or warnings", () => {
    const result = validateQuizSetImport(makeBaseQuizSet())
    expect(result.ok).toBe(true)
    expect(result.errors).toHaveLength(0)
    expect(result.warnings).toHaveLength(0)
  })

  it("blocks missing title, non-4 options, wrong isCorrect count, empty rationale, and invalid target_kanji", () => {
    const bad = makeBaseQuizSet()
    bad.title = "   "
    bad.questions[0].target_kanji = "電車"
    bad.questions[0].options[1].isCorrect = true
    bad.questions[0].options[2].rationale = ""

    const res = validateQuizSetImport(bad)
    expect(res.ok).toBe(false)
    expect(res.errors.some((e) => e.path === "title")).toBe(true)
    expect(
      res.errors.some((e) => e.path === "questions[0].target_kanji")
    ).toBe(true)
    expect(
      res.errors.some((e) => e.path === "questions[0].options[1].isCorrect")
    ).toBe(true)
    expect(
      res.errors.some((e) => e.path === "questions[0].options[2].rationale")
    ).toBe(true)

    const wrongLen = makeBaseQuizSet()
    wrongLen.questions[0].options.pop()
    const lenRes = validateQuizSetImport(wrongLen)
    expect(lenRes.ok).toBe(false)
    expect(lenRes.errors.some((e) => e.path === "questions[0].options")).toBe(
      true
    )
  })

  it("emits yellow warnings for Hiragana/Katakana, missing hint, and dual targets without blocking", () => {
    const warnPayload = makeBaseQuizSet()
    warnPayload.questions[0].prompt = "Chữ 電 (でんしゃ) nghĩa là gì?"
    warnPayload.questions[0].hint = null
    warnPayload.questions[0].target_kanji = "電"
    warnPayload.questions[0].target_compound = "電車"
    warnPayload.questions[0].options[0].label = "デンシャ"

    const res = validateQuizSetImport(warnPayload)
    expect(res.ok).toBe(true)
    expect(res.errors).toHaveLength(0)
    expect(res.warnings.some((w) => w.path === "questions[0].prompt")).toBe(
      true
    )
    expect(res.warnings.some((w) => w.path === "questions[0].hint")).toBe(true)
    expect(
      res.warnings.some((w) => w.path === "questions[0].target_compound")
    ).toBe(true)
    expect(
      res.warnings.some((w) => w.path === "questions[0].options[0].label")
    ).toBe(true)
  })
})

describe("AI prompt templates", () => {
  it("contains zero Hiragana or Katakana characters", () => {
    const kanaRe = /[\u3040-\u309f\u30a0-\u30ff]/
    expect(kanaRe.test(LESSON_IMPORT_PROMPT)).toBe(false)
    expect(kanaRe.test(GEMINI_QUIZ_EXPORT_PROMPT)).toBe(false)
  })
})

describe("collectUniqueCompounds", () => {
  it("deduplicates shared compounds across parent kanjis and overwrites text fields with latest entry", async () => {
    const raw = await readFile(CONTRACT_JSON_PATH, "utf8")
    const validation = validateLessonImport(raw)
    expect(validation.data).not.toBeNull()

    const payload = structuredClone(validation.data!)
    payload.kanjis[1].compounds.push({
      word: "電車",
      han_viet: "Điện xa (cập nhật)",
      meaning_vi: "Tàu điện đô thị",
      note: "Ghi chú mới từ chữ 車",
    })

    const unique = collectUniqueCompounds(payload)
    expect(unique).toHaveLength(5)

    const densha = unique.find((c) => c.word === "電車")
    expect(densha).toBeDefined()
    expect(densha?.parentKanjis).toEqual(["電", "車"])
    expect(densha?.han_viet).toBe("Điện xa (cập nhật)")
    expect(densha?.meaning_vi).toBe("Tàu điện đô thị")
    expect(densha?.note).toBe("Ghi chú mới từ chữ 車")
  })
})

describe("executeLessonImport & runLessonImportPipeline", () => {
  it("runs inside a single prisma.$transaction, never touches isLearned, merges relations, and always backfills CompoundKanji + QuizQuestion at the end", async () => {
    const raw = await readFile(CONTRACT_JSON_PATH, "utf8")
    const validation = validateLessonImport(raw)
    expect(validation.data).not.toBeNull()

    const { tx, state } = createInMemoryImportTx()

    // Pre-populate an existing unlinked compound and pending Gemini quiz questions before import
    state.compounds.set("海電", {
      id: "comp-preexisting",
      word: "海電",
      hanViet: "Hải điện",
      meaningVi: "Cáp điện biển",
      note: null,
    })
    state.quizQuestions.push(
      {
        id: "qq-pending-kanji",
        targetKanjiChar: "海",
        targetKanjiId: null,
        targetCompoundWord: null,
        targetCompoundId: null,
      },
      {
        id: "qq-pending-compound",
        targetKanjiChar: null,
        targetKanjiId: null,
        targetCompoundWord: "海外",
        targetCompoundId: null,
      },
      {
        id: "qq-already-linked",
        targetKanjiChar: "電",
        targetKanjiId: "locked-kanji-id",
        targetCompoundWord: null,
        targetCompoundId: null,
      }
    )

    let transactionCalls = 0
    let capturedTimeout: number | undefined

    const mockRunner = {
      $transaction: async <R>(
        fn: (client: Prisma.TransactionClient) => Promise<R>,
        options?: { timeout?: number }
      ) => {
        transactionCalls++
        capturedTimeout = options?.timeout
        return fn(tx)
      },
    }

    // 1st import via executeLessonImport
    const firstResult = await executeLessonImport(validation.data!, mockRunner)

    expect(transactionCalls).toBe(1)
    expect(capturedTimeout).toBe(30000)
    expect(firstResult.lessonStatus).toBe("MỚI")
    expect(firstResult.kanjisCreated).toBe(4)
    expect(firstResult.kanjisUpdated).toBe(0)
    expect(firstResult.compoundsCreated).toBe(5)
    expect(firstResult.compoundsUpdated).toBe(0)

    // Auto-created base radical 水 linked from variant 氵
    const waterBase = state.radicals.get("水")
    const waterVariant = state.radicals.get("氵")
    expect(waterBase).toBeDefined()
    expect(waterVariant).toBeDefined()
    expect(waterVariant?.variantOfId).toBe(waterBase?.id)

    // Backfill linked both positions of preexisting compound 海電 and 2 pending QuizQuestions
    const haiKanji = state.kanjis.get("海")!
    const denKanji = state.kanjis.get("電")!
    const haiNgoaiCompound = state.compounds.get("海外")!

    expect(firstResult.backfilledCompoundLinks).toBe(2)
    expect(state.compoundKanjis.get("comp-preexisting:0")).toEqual({
      compoundId: "comp-preexisting",
      kanjiId: haiKanji.id,
      position: 0,
    })
    expect(state.compoundKanjis.get("comp-preexisting:1")).toEqual({
      compoundId: "comp-preexisting",
      kanjiId: denKanji.id,
      position: 1,
    })

    expect(firstResult.backfilledQuizQuestions).toBe(2)
    expect(state.quizQuestions[0].targetKanjiId).toBe(haiKanji.id)
    expect(state.quizQuestions[1].targetCompoundId).toBe(haiNgoaiCompound.id)
    expect(state.quizQuestions[2].targetKanjiId).toBe("locked-kanji-id")

    // Verify backfill ran strictly at the end of the pipeline
    const lastCompoundUpsertIdx = state.stepTrace.findLastIndex((s) =>
      s.startsWith("compound.upsert:")
    )
    const backfillCompoundFindIdx = state.stepTrace.indexOf(
      "compound.findMany:backfill"
    )
    const firstQuizBackfillIdx = state.stepTrace.indexOf(
      "quizQuestion.updateMany"
    )
    expect(backfillCompoundFindIdx).toBeGreaterThan(lastCompoundUpsertIdx)
    expect(firstQuizBackfillIdx).toBeGreaterThan(backfillCompoundFindIdx)

    // Mark 電 as learned, then re-import with updated text + extra similar_kanjis & topic
    denKanji.isLearned = true
    const reimportPayload = structuredClone(validation.data!)
    reimportPayload.kanjis[0].meaning_vi = "Điện năng, tia chớp"
    reimportPayload.kanjis[0].similar_kanjis = ["電", "竜"]
    reimportPayload.kanjis[0].topics = ["Thiên nhiên"]

    const secondResult = await runLessonImportPipeline(tx, reimportPayload)

    expect(secondResult.lessonStatus).toBe("CẬP NHẬT")
    expect(secondResult.kanjisCreated).toBe(0)
    expect(secondResult.kanjisUpdated).toBe(4)
    expect(secondResult.compoundsCreated).toBe(0)
    expect(secondResult.compoundsUpdated).toBe(5)

    // CRITICAL INVARIANT: isLearned is never passed in create/update and remains true
    for (const payload of state.kanjiUpsertPayloads) {
      expect(
        Object.prototype.hasOwnProperty.call(payload.create, "isLearned")
      ).toBe(false)
      expect(
        Object.prototype.hasOwnProperty.call(payload.update, "isLearned")
      ).toBe(false)
    }

    const updatedDen = state.kanjis.get("電")!
    expect(updatedDen.isLearned).toBe(true)
    expect(updatedDen.meaningVi).toBe("Điện năng, tia chớp")
    expect(updatedDen.similarKanjis).toEqual(["雷", "雪", "雲", "竜"])
  })

  it("regression: preserves isLearned = true across multi-lesson re-imports, merges relations, and backfills CompoundKanji with exact positions without duplicates", async () => {
    const raw = await readFile(CONTRACT_JSON_PATH, "utf8")
    const validation = validateLessonImport(raw)
    expect(validation.data).not.toBeNull()

    const { tx, state } = createInMemoryImportTx()
    const mockRunner = {
      $transaction: async <R>(
        fn: (client: Prisma.TransactionClient) => Promise<R>
      ) => fn(tx),
    }

    // Import lesson N5-01 lần đầu
    await executeLessonImport(validation.data!, mockRunner)

    const denKanji = state.kanjis.get("電")!
    const xaKanji = state.kanjis.get("車")!
    denKanji.isLearned = true
    xaKanji.isLearned = true

    // Từ ghép tồn tại sẵn nhưng chưa được gắn liên kết, chứa chữ lặp lại 電 ở vị trí 1 & 2
    state.compounds.set("発電電", {
      id: "comp-repeated",
      word: "発電電",
      hanViet: "Phát điện điện",
      meaningVi: "Từ test vị trí lặp",
      note: null,
    })

    // Bài học N5-02 dùng chung chữ 電, cập nhật text & bổ sung topic/similar/radical/compound mới
    const lesson2Validation = validateLessonImport({
      lesson: {
        code: "N5-02",
        title: "Bài 2: Giao tiếp",
        jlpt_level: "N5",
      },
      kanjis: [
        {
          character: "電",
          han_viet: "ĐIỆN",
          meaning_vi: "Điện lực, viễn thông",
          mnemonic: "Chiết tự mới cho chữ Điện ở bài 2.",
          radicals: [
            {
              symbol: "雨",
              name_vi: "Vũ",
              meaning_vi: "Mưa",
              is_primary: true,
            },
            {
              symbol: "田",
              name_vi: "Điền",
              meaning_vi: "Ruộng",
              is_primary: false,
            },
          ],
          topics: ["Công nghệ", "Giao tiếp"],
          similar_kanjis: ["雷", "竜"],
          compounds: [
            {
              word: "電話",
              han_viet: "Điện thoại",
              meaning_vi: "Điện thoại",
              note: "Liên lạc từ xa",
            },
          ],
        },
      ],
    })
    expect(lesson2Validation.ok).toBe(true)
    expect(lesson2Validation.data).not.toBeNull()

    const secondImport = await executeLessonImport(
      lesson2Validation.data!,
      mockRunner
    )
    expect(secondImport.lessonStatus).toBe("MỚI")

    // isLearned vẫn = true & không hề bị ghi trong bất kỳ upsert payload nào
    expect(state.kanjis.get("電")!.isLearned).toBe(true)
    expect(state.kanjis.get("車")!.isLearned).toBe(true)
    for (const payload of state.kanjiUpsertPayloads) {
      expect(
        Object.prototype.hasOwnProperty.call(payload.create, "isLearned")
      ).toBe(false)
      expect(
        Object.prototype.hasOwnProperty.call(payload.update, "isLearned")
      ).toBe(false)
    }

    // Chữ 電 thuộc cả 2 bài học N5-01 & N5-02
    const lesson1 = state.lessons.get("N5-01")!
    const lesson2 = state.lessons.get("N5-02")!
    expect(state.lessonKanjis.has(`${lesson1.id}:${denKanji.id}`)).toBe(true)
    expect(state.lessonKanjis.has(`${lesson2.id}:${denKanji.id}`)).toBe(true)

    // Text ghi đè, quan hệ gộp thêm
    const updatedDen = state.kanjis.get("電")!
    expect(updatedDen.meaningVi).toBe("Điện lực, viễn thông")
    expect(updatedDen.mnemonic).toBe("Chiết tự mới cho chữ Điện ở bài 2.")
    expect(updatedDen.similarKanjis).toEqual(["雷", "雪", "雲", "竜"])
    expect(
      state.kanjiTopics.has(
        `${denKanji.id}:${state.topics.get("Giao tiếp")!.id}`
      )
    ).toBe(true)

    // Kiểm tra vị trí chính xác trong CompoundKanji (bao gồm chữ 電 lặp lại ở vị trí 1 và 2)
    const densha = state.compounds.get("電車")!
    const denwa = state.compounds.get("電話")!
    expect(state.compoundKanjis.get(`${densha.id}:0`)).toEqual({
      compoundId: densha.id,
      kanjiId: denKanji.id,
      position: 0,
    })
    expect(state.compoundKanjis.get(`${densha.id}:1`)).toEqual({
      compoundId: densha.id,
      kanjiId: xaKanji.id,
      position: 1,
    })
    expect(state.compoundKanjis.get(`${denwa.id}:0`)).toEqual({
      compoundId: denwa.id,
      kanjiId: denKanji.id,
      position: 0,
    })
    expect(state.compoundKanjis.get("comp-repeated:1")).toEqual({
      compoundId: "comp-repeated",
      kanjiId: denKanji.id,
      position: 1,
    })
    expect(state.compoundKanjis.get("comp-repeated:2")).toEqual({
      compoundId: "comp-repeated",
      kanjiId: denKanji.id,
      position: 2,
    })

    // Re-import N5-02 lần nữa: không tạo trùng CompoundKanji và isLearned vẫn = true
    const linkCountBeforeReimport = state.compoundKanjis.size
    const thirdImport = await executeLessonImport(
      lesson2Validation.data!,
      mockRunner
    )
    expect(thirdImport.lessonStatus).toBe("CẬP NHẬT")
    expect(thirdImport.backfilledCompoundLinks).toBe(0)
    expect(state.compoundKanjis.size).toBe(linkCountBeforeReimport)
    expect(state.kanjis.get("電")!.isLearned).toBe(true)
  })

  it("handles folder_path idempotently (case-insensitive trim), preserves existing folderId on legacy re-import, and respects __root__ / explicit folderId", async () => {
    const { tx, state } = createInMemoryImportTx()
    const mockRunner = {
      $transaction: async <R>(
        fn: (client: Prisma.TransactionClient) => Promise<R>
      ) => fn(tx),
    }

    const withFolder = validateLessonImport({
      ...makeBaseLesson(),
      lesson: {
        code: "N5-01",
        title: "Bài 1",
        jlpt_level: "N5",
        folder_path: ["Kanji Look and Learn", "N5"],
      },
    })
    expect(withFolder.data).not.toBeNull()

    const res1 = await executeLessonImport(
      withFolder.data!,
      mockRunner,
      "__auto__"
    )
    expect(res1.foldersCreated).toBe(2)
    expect(res1.folderPathLabel).toBe("Kanji Look and Learn / N5")
    const assignedFolderId = state.lessons.get("N5-01")!.folderId
    expect(assignedFolderId).toBeTruthy()

    // Re-import with different casing/spaces -> reuses existing folders
    const diffCase = validateLessonImport({
      ...makeBaseLesson(),
      lesson: {
        code: "N5-01",
        title: "Bài 1 (cập nhật)",
        jlpt_level: "N5",
        folder_path: ["  kanji look and learn  ", "n5"],
      },
    })
    expect(diffCase.data).not.toBeNull()
    const res2 = await executeLessonImport(
      diffCase.data!,
      mockRunner,
      "__auto__"
    )
    expect(res2.foldersCreated).toBe(0)
    expect(state.lessons.get("N5-01")!.folderId).toBe(assignedFolderId)

    // Legacy JSON without folder_path in __auto__ mode -> preserves existing folderId
    const legacyJson = validateLessonImport(makeBaseLesson())
    expect(legacyJson.data).not.toBeNull()
    const res3 = await executeLessonImport(
      legacyJson.data!,
      mockRunner,
      "__auto__"
    )
    expect(res3.foldersCreated).toBe(0)
    expect(res3.folderPathLabel).toBe("Kanji Look and Learn / N5")
    expect(state.lessons.get("N5-01")!.folderId).toBe(assignedFolderId)

    // Explicit __root__ -> moves lesson to root (folderId = null)
    const res4 = await executeLessonImport(
      withFolder.data!,
      mockRunner,
      "__root__"
    )
    expect(res4.folderPathLabel).toBeNull()
    expect(state.lessons.get("N5-01")!.folderId).toBeNull()

    // Explicit folder ID -> assigns lesson directly
    const res5 = await executeLessonImport(
      legacyJson.data!,
      mockRunner,
      assignedFolderId!
    )
    expect(res5.folderPathLabel).toBe("Kanji Look and Learn / N5")
    expect(state.lessons.get("N5-01")!.folderId).toBe(assignedFolderId)
  })
})

describe("previewLessonImport", () => {
  it("computes MỚI / CẬP NHẬT badges, target folder preview, and summary stats for lesson, kanjis, and deduplicated compounds", async () => {
    const raw = await readFile(CONTRACT_JSON_PATH, "utf8")
    const validation = validateLessonImport(raw)
    expect(validation.data).not.toBeNull()

    const existingFolders = [
      {
        id: "f-root",
        name: "Kanji Look and Learn",
        parentId: null,
        orderIndex: 0,
      },
    ]
    const mockPreviewDb = {
      lesson: {
        findUnique: async () => ({ id: "lesson-existing", folderId: "f-root" }),
      },
      lessonFolder: {
        findMany: async ({
          where,
        }: { where?: { parentId?: string | null } } = {}) => {
          if (
            where &&
            Object.prototype.hasOwnProperty.call(where, "parentId")
          ) {
            return existingFolders.filter((f) => f.parentId === where.parentId)
          }
          return existingFolders
        },
      },
      kanji: {
        findMany: async () => [{ character: "電" }, { character: "海" }],
      },
      compound: {
        findMany: async () => [{ word: "電車" }],
      },
    } as unknown as LessonPreviewDbClient

    const preview = await previewLessonImport(validation.data!, mockPreviewDb)

    expect(preview.lesson.code).toBe("N5-01")
    expect(preview.lesson.orderIndex).toBe(1)
    expect(preview.lesson.status).toBe("CẬP NHẬT")
    expect(preview.lesson.targetFolderStatus).toBe("CREATE")
    expect(preview.lesson.targetFolderLabel).toBe("Kanji Look and Learn / N5")
    expect(preview.lesson.targetFolderMissingSegments).toEqual(["N5"])
    expect(preview.stats).toEqual({
      newKanjis: 2,
      updatedKanjis: 2,
      newCompounds: 4,
      updatedCompounds: 1,
    })
    expect(preview.kanjis.find((k) => k.character === "電")?.status).toBe(
      "CẬP NHẬT"
    )
    expect(preview.kanjis.find((k) => k.character === "車")?.status).toBe("MỚI")
    expect(preview.compounds.find((c) => c.word === "電車")?.status).toBe(
      "CẬP NHẬT"
    )
    expect(preview.compounds.find((c) => c.word === "海外")?.status).toBe("MỚI")

    // Legacy JSON without folder_path on existing lesson keeps existing folder
    const legacy = validateLessonImport(makeBaseLesson())
    expect(legacy.data).not.toBeNull()
    const keepPreview = await previewLessonImport(
      legacy.data!,
      mockPreviewDb,
      "__auto__"
    )
    expect(keepPreview.lesson.targetFolderStatus).toBe("KEEP")
    expect(keepPreview.lesson.targetFolderLabel).toBe("Kanji Look and Learn")
    expect(keepPreview.lesson.targetFolderMissingSegments).toEqual([])

    // Explicit __root__ overrides folder_path
    const rootPreview = await previewLessonImport(
      validation.data!,
      mockPreviewDb,
      "__root__"
    )
    expect(rootPreview.lesson.targetFolderStatus).toBe("ROOT")
    expect(rootPreview.lesson.targetFolderLabel).toBeNull()
  })
})
