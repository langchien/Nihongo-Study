import { describe, expect, it } from "vitest"

import type { Prisma, PrismaClient } from "@/generated/prisma/client"
import {
  LEARN_KANJI_BACKUP_FORMAT,
  LEARN_KANJI_SCHEMA_VERSION_V1,
  LEARN_KANJI_SCHEMA_VERSION_V2,
  NIHOMEMO_BACKUP_APP,
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  parseBackupJson,
  parseRestoreRequest,
  type LearnKanjiBackupV1,
  type LearnKanjiBackupV2,
  type UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import {
  exportFullBackupFromDb,
  getBackupOverviewCounts,
  runRestoreBackupTx,
} from "@/lib/backup/service"

const TS_OLD = "2026-12-01T08:00:00.000Z"
const TS_MID = "2026-12-10T10:00:00.000Z"
const TS_NEW = "2026-12-20T12:00:00.000Z"

function makeLearnKanjiV1(): LearnKanjiBackupV1 {
  return {
    format: LEARN_KANJI_BACKUP_FORMAT,
    schemaVersion: LEARN_KANJI_SCHEMA_VERSION_V1,
    exportedAt: TS_MID,
    lessons: [
      {
        code: "N5-01",
        title: "Bài 1: Thiên nhiên",
        jlptLevel: "N5",
        orderIndex: 1,
        createdAt: TS_OLD,
        updatedAt: TS_MID,
      },
    ],
    radicals: [
      {
        symbol: "水",
        nameVi: "Thủy",
        meaningVi: "Nước",
        variantOfSymbol: null,
      },
      {
        symbol: "氵",
        nameVi: "Thủy",
        meaningVi: "Nước (biến thể)",
        variantOfSymbol: "水",
      },
    ],
    topics: [{ name: "Thiên nhiên" }],
    kanjis: [
      {
        character: "海",
        hanViet: "HẢI",
        meaningVi: "Biển",
        mnemonic: "Nước (氵) mỗi ngày (毎) tạo thành biển.",
        jlptLevel: "N5",
        similarKanjis: ["梅", "毎"],
        isLearned: false,
        createdAt: TS_OLD,
        updatedAt: TS_MID,
        lessonLinks: [{ lessonCode: "N5-01", orderIndex: 0 }],
        radicalLinks: [{ radicalSymbol: "氵", isPrimary: true }],
        topicNames: ["Thiên nhiên"],
      },
    ],
    compounds: [
      {
        word: "海外",
        hanViet: "Hải ngoại",
        meaningVi: "Nước ngoài",
        note: "Bên ngoài biển",
        createdAt: TS_OLD,
        updatedAt: TS_MID,
        kanjiLinks: [{ kanjiCharacter: "海", position: 0 }],
      },
    ],
    quizSets: [
      {
        title: "Quiz N5-01",
        description: "Đề mẫu",
        lessonCode: "N5-01",
        tags: ["N5"],
        createdAt: TS_OLD,
        updatedAt: TS_MID,
        questions: [
          {
            orderIndex: 0,
            prompt: "Chữ 海 nghĩa là gì?",
            hint: "Có bộ Thủy",
            options: [
              { label: "Biển", isCorrect: true, rationale: "Đúng" },
              { label: "Núi", isCorrect: false, rationale: "Sai" },
              { label: "Sông", isCorrect: false, rationale: "Sai" },
              { label: "Mưa", isCorrect: false, rationale: "Sai" },
            ],
            targetKanjiChar: "海",
            targetCompoundWord: null,
            createdAt: TS_OLD,
          },
        ],
      },
    ],
    mistakeBank: [
      {
        itemType: "KANJI",
        kanjiCharacter: "海",
        compoundWord: null,
        wrongCount: 3,
        lastWrongAt: TS_NEW,
        status: "ACTIVE",
      },
    ],
    flashcardSrs: [
      {
        itemType: "KANJI",
        kanjiCharacter: "海",
        compoundWord: null,
        ease: 2.5,
        intervalDays: 21,
        repetitions: 3,
        lapses: 1,
        dueAt: "2027-01-10T10:00:00.000Z",
        lastReviewedAt: TS_NEW,
        createdAt: TS_OLD,
        updatedAt: TS_NEW,
      },
    ],
  }
}

function makeLearnKanjiV2(): LearnKanjiBackupV2 {
  const v1 = makeLearnKanjiV1()
  return {
    ...v1,
    schemaVersion: LEARN_KANJI_SCHEMA_VERSION_V2,
    lessonFolders: [
      {
        path: ["Look and Learn"],
        orderIndex: 0,
        createdAt: TS_OLD,
        updatedAt: TS_OLD,
      },
      {
        path: ["Look and Learn", "N5"],
        orderIndex: 0,
        createdAt: TS_OLD,
        updatedAt: TS_OLD,
      },
    ],
    lessons: v1.lessons.map((l) => ({
      ...l,
      folderPath: ["Look and Learn", "N5"],
    })),
  }
}

function makeNihoMemoBackup(): Record<string, unknown> {
  return {
    app: NIHOMEMO_BACKUP_APP,
    version: "1.0.0",
    exportedAt: TS_MID,
    user: {
      id: "legacy-user-1",
      email: "test@local",
      name: "Learner",
      settings: {
        theme: "dark",
        fontSize: "lg",
        japaneseFont: "maru",
        autoPlayAudio: false,
        ttsRate: 1.25,
        ttsVoice: "ja-JP",
        keyboardShortcuts: true,
      },
    },
    folders: [
      {
        id: "f-root",
        name: "Minna",
        description: "Giáo trình",
        parentId: null,
        order: 0,
      },
      {
        id: "f-n5",
        name: "N5",
        description: null,
        parentId: "f-root",
        order: 1,
      },
    ],
    tags: [{ id: "t-1", name: "Giao tiếp", color: "#10B981" }],
    studySets: [
      {
        id: "s-1",
        name: "Bài 1",
        description: "Chào hỏi",
        sourceLanguage: "ja",
        targetLanguage: "vi",
        folderId: "f-n5",
        cardCount: 1,
        cards: [
          {
            id: "c-1",
            term: "私",
            reading: "わたし",
            definition: "Tôi",
            example: "私は学生です。",
            exampleTranslation: "Tôi là học sinh.",
            imageUrl: null,
            audioUrl: null,
            note: "Đại từ",
            jlptLevel: "N5",
            wordType: "Noun",
            order: 0,
            tags: ["Giao tiếp", "#N5"],
            // 5 cột Kanji cũ từ NihoMemo phải được bỏ qua an toàn
            radicals: "禾, 厶",
            strokeCount: 7,
            onReading: "シ",
            kunReading: "わたし",
            compounds: "私立",
            srsData: {
              status: "Review",
              easeFactor: 2.6,
              interval: 6,
              repetitions: 2,
              nextReviewDate: "2026-12-26T10:00:00.000Z",
              lastReviewDate: TS_MID,
              correctCount: 5,
              incorrectCount: 1,
            },
          },
        ],
      },
    ],
    studySessions: [
      {
        studySetId: "s-1",
        mode: "Flashcard",
        startedAt: TS_OLD,
        endedAt: TS_MID,
        duration: 180,
        totalCards: 10,
        correctCards: 9,
        incorrectCards: 1,
        score: 90,
      },
    ],
    dailyStats: [
      {
        date: "2026-12-10",
        cardsStudied: 10,
        cardsCorrect: 9,
        cardsIncorrect: 1,
        timeSpent: 180,
        newCardsSeen: 4,
        reviewCards: 6,
        streak: 5,
      },
    ],
    userGoal: {
      dailyCardTarget: 35,
      dailyTimeTarget: 25,
      currentStreak: 5,
      longestStreak: 12,
      // 2026-12-19T18:30:00Z = 2026-12-20 01:30 ở Asia/Ho_Chi_Minh (+07)
      lastStudyDate: "2026-12-19T18:30:00.000Z",
    },
  }
}

function makeUnifiedV3Backup(): UnifiedBackupPayloadV3 {
  const lk = makeLearnKanjiV2()
  return {
    format: UNIFIED_BACKUP_FORMAT,
    schemaVersion: UNIFIED_BACKUP_SCHEMA_VERSION,
    exportedAt: TS_NEW,
    settings: {
      theme: "dark",
      fontSize: "lg",
      japaneseFont: "gothic",
      dailyCardTarget: 30,
      dailyTimeTarget: 20,
      currentStreak: 7,
      longestStreak: 14,
      lastStudyDate: "2026-12-20",
      autoPlayAudio: false,
      ttsRate: 1.1,
      ttsVoice: "ja-JP-Nanami",
      keyboardShortcuts: true,
      requeueHardEnabled: false,
      customShortcuts: { flip: "Space" },
      createdAt: TS_OLD,
      updatedAt: TS_NEW,
    },
    dailyStats: [
      {
        date: "2026-12-20",
        cardsStudied: 25,
        vocabStudied: 15,
        kanjiStudied: 10,
        cardsCorrect: 22,
        cardsIncorrect: 3,
        timeSpent: 900,
        newCardsSeen: 8,
        reviewCards: 17,
        streak: 7,
        createdAt: TS_OLD,
        updatedAt: TS_NEW,
      },
    ],
    studySessions: [
      {
        domain: "VOCAB",
        mode: "Flashcard",
        studySetKey: "Minna / N5::Bài 1",
        lessonCode: null,
        quizSetKey: null,
        scopeLabel: "Bài 1",
        startedAt: TS_MID,
        endedAt: TS_NEW,
        duration: 300,
        totalCards: 10,
        correctCards: 9,
        incorrectCards: 1,
        score: 90,
        createdAt: TS_NEW,
      },
      {
        domain: "KANJI",
        mode: "GeminiQuiz",
        studySetKey: null,
        lessonCode: "N5-01",
        quizSetKey: "N5-01::Quiz N5-01",
        scopeLabel: "Quiz N5-01",
        startedAt: TS_MID,
        endedAt: TS_NEW,
        duration: 240,
        totalCards: 1,
        correctCards: 1,
        incorrectCards: 0,
        score: 100,
        createdAt: TS_NEW,
      },
    ],
    folders: [
      {
        key: "Minna",
        path: ["Minna"],
        description: "Thư mục cha",
        order: 0,
        createdAt: TS_OLD,
        updatedAt: TS_OLD,
      },
      {
        key: "Minna / N5",
        path: ["Minna", "N5"],
        description: "Cấp N5",
        order: 1,
        createdAt: TS_OLD,
        updatedAt: TS_MID,
      },
    ],
    tags: [
      {
        name: "N5",
        color: "#3B82F6",
        createdAt: TS_OLD,
        updatedAt: TS_OLD,
      },
    ],
    studySets: [
      {
        key: "Minna / N5::Bài 1",
        name: "Bài 1",
        description: "Chào hỏi",
        sourceLanguage: "ja",
        targetLanguage: "vi",
        folderKey: "Minna / N5",
        folderPath: ["Minna", "N5"],
        cardCount: 1,
        createdAt: TS_OLD,
        updatedAt: TS_MID,
        cards: [
          {
            term: "私",
            reading: "わたし",
            definition: "Tôi",
            example: "私は学生です。",
            exampleTranslation: "Tôi là học sinh.",
            imageUrl: "/uploads/watashi.webp",
            audioUrl: null,
            note: "Cơ bản",
            jlptLevel: "N5",
            wordType: "Noun",
            order: 0,
            createdAt: TS_OLD,
            updatedAt: TS_MID,
            tagNames: ["N5"],
          },
        ],
      },
    ],
    lessonFolders: lk.lessonFolders,
    lessons: lk.lessons,
    radicals: lk.radicals,
    topics: lk.topics,
    kanjis: lk.kanjis.map((k) => ({ ...k, isLearned: true })),
    compounds: lk.compounds,
    quizSets: lk.quizSets.map((q) => ({ ...q, key: `N5-01::${q.title}` })),
    srsProgress: [
      {
        itemType: "CARD",
        cardRef: {
          studySetKey: "Minna / N5::Bài 1",
          order: 0,
          term: "私",
          reading: "わたし",
        },
        kanjiCharacter: null,
        compoundWord: null,
        status: "Review",
        ease: 2.6,
        intervalDays: 6,
        repetitions: 2,
        lapses: 0,
        correctCount: 4,
        incorrectCount: 0,
        dueAt: "2026-12-26T12:00:00.000Z",
        lastReviewedAt: TS_NEW,
        createdAt: TS_OLD,
        updatedAt: TS_NEW,
      },
      {
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: "海",
        compoundWord: null,
        status: "Mastered",
        ease: 2.7,
        intervalDays: 30,
        repetitions: 4,
        lapses: 0,
        correctCount: 6,
        incorrectCount: 0,
        dueAt: "2027-01-19T12:00:00.000Z",
        lastReviewedAt: TS_NEW,
        createdAt: TS_OLD,
        updatedAt: TS_NEW,
      },
      {
        itemType: "COMPOUND",
        cardRef: null,
        kanjiCharacter: null,
        compoundWord: "海外",
        status: "Learning",
        ease: 2.35,
        intervalDays: 1,
        repetitions: 1,
        lapses: 1,
        correctCount: 1,
        incorrectCount: 1,
        dueAt: "2026-12-21T12:00:00.000Z",
        lastReviewedAt: TS_NEW,
        createdAt: TS_OLD,
        updatedAt: TS_NEW,
      },
    ],
    mistakeBank: [
      {
        itemType: "CARD",
        cardRef: {
          studySetKey: "Minna / N5::Bài 1",
          order: 0,
          term: "私",
          reading: "わたし",
        },
        kanjiCharacter: null,
        compoundWord: null,
        wrongCount: 2,
        lastWrongAt: TS_NEW,
        status: "ACTIVE",
        createdAt: TS_MID,
        updatedAt: TS_NEW,
      },
      {
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: "海",
        compoundWord: null,
        wrongCount: 1,
        lastWrongAt: TS_MID,
        status: "MASTERED",
        createdAt: TS_OLD,
        updatedAt: TS_MID,
      },
    ],
  }
}

// ========================================================
// IN-MEMORY PRISMA MOCK PHỦ ĐỦ 22 BẢNG (CHẶT KHÓA NGOẠI & THỨ TỰ XÓA)
// ========================================================

function createInMemoryUnifiedDb() {
  let seq = 1
  const nextId = (prefix: string) => `${prefix}-${seq++}`
  const deleteOrder: string[] = []

  const appSettings = new Map<string, Record<string, unknown>>()
  const dailyStats = new Map<string, Record<string, unknown>>()
  const studySessions = new Map<string, Record<string, unknown>>()
  const folders = new Map<string, Record<string, unknown>>()
  const studySets = new Map<string, Record<string, unknown>>()
  const cards = new Map<string, Record<string, unknown>>()
  const tags = new Map<string, Record<string, unknown>>()
  const cardTags = new Map<string, { cardId: string; tagId: string }>()
  const lessonFolders = new Map<string, Record<string, unknown>>()
  const lessons = new Map<string, Record<string, unknown>>()
  const lessonKanjis = new Map<
    string,
    { lessonId: string; kanjiId: string; orderIndex: number }
  >()
  const kanjis = new Map<string, Record<string, unknown>>()
  const radicals = new Map<string, Record<string, unknown>>()
  const kanjiRadicals = new Map<
    string,
    { kanjiId: string; radicalId: string; isPrimary: boolean }
  >()
  const topics = new Map<string, Record<string, unknown>>()
  const kanjiTopics = new Map<string, { kanjiId: string; topicId: string }>()
  const compounds = new Map<string, Record<string, unknown>>()
  const compoundKanjis = new Map<
    string,
    { compoundId: string; kanjiId: string; position: number }
  >()
  const quizSets = new Map<string, Record<string, unknown>>()
  const quizQuestions = new Map<string, Record<string, unknown>>()
  const srsProgress = new Map<string, Record<string, unknown>>()
  const mistakeBank = new Map<string, Record<string, unknown>>()

  const now = () => new Date(TS_NEW)
  const clone = <T extends Record<string, unknown>>(row: T): T => ({ ...row })

  const findByUnique = (
    map: Map<string, Record<string, unknown>>,
    field: string,
    val: unknown
  ) => {
    for (const row of map.values()) {
      if (row[field] === val) return row
    }
    return null
  }

  const db = {
    appSettings: {
      findUnique: async ({ where }: { where: { id: string } }) =>
        appSettings.get(where.id) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: "default",
          theme: "system",
          fontSize: "md",
          japaneseFont: "noto",
          dailyCardTarget: 20,
          dailyTimeTarget: 15,
          currentStreak: 0,
          longestStreak: 0,
          lastStudyDate: null,
          autoPlayAudio: true,
          ttsRate: 1.0,
          ttsVoice: "",
          keyboardShortcuts: true,
          requeueHardEnabled: true,
          customShortcuts: null,
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        appSettings.set(row.id as string, row)
        return clone(row)
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string }
        data: Record<string, unknown>
      }) => {
        const existing = appSettings.get(where.id)
        if (!existing) throw new Error("appSettings not found")
        const updated = {
          ...existing,
          ...data,
          updatedAt: data.updatedAt ?? now(),
        }
        appSettings.set(where.id, updated)
        return clone(updated)
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { id: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        if (appSettings.has(where.id)) {
          return db.appSettings.update({ where, data: update })
        }
        return db.appSettings.create({ data: { id: where.id, ...create } })
      },
      deleteMany: async () => {
        deleteOrder.push("appSettings")
        appSettings.clear()
        return { count: 0 }
      },
    },
    dailyStats: {
      count: async () => dailyStats.size,
      findMany: async () =>
        Array.from(dailyStats.values()).sort((a, b) =>
          String(a.date).localeCompare(String(b.date))
        ),
      findUnique: async ({ where }: { where: { date: string } }) =>
        findByUnique(dailyStats, "date", where.date),
      update: async ({
        where,
        data,
      }: {
        where: { date: string }
        data: Record<string, unknown>
      }) => {
        const row = findByUnique(dailyStats, "date", where.date)
        if (!row) throw new Error("dailyStats not found")
        const updated = { ...row, ...data }
        dailyStats.set(row.id as string, updated)
        return clone(updated)
      },
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { date: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const row = findByUnique(dailyStats, "date", where.date)
        if (row) {
          const updated = { ...row, ...update }
          dailyStats.set(row.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("ds"),
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        dailyStats.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("dailyStats")
        dailyStats.clear()
        return { count: 0 }
      },
    },
    studySession: {
      count: async () => studySessions.size,
      findMany: async () => Array.from(studySessions.values()),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("ss"),
          studySetId: null,
          lessonId: null,
          quizSetId: null,
          scopeLabel: null,
          endedAt: null,
          createdAt: now(),
          ...data,
        }
        studySessions.set(row.id as string, row)
        return clone(row)
      },
      deleteMany: async () => {
        deleteOrder.push("studySession")
        studySessions.clear()
        return { count: 0 }
      },
    },
    folder: {
      count: async () => folders.size,
      findMany: async () => Array.from(folders.values()),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("fld"),
          description: null,
          parentId: null,
          order: 0,
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        folders.set(row.id as string, row)
        return clone(row)
      },
      updateMany: async ({ data }: { data: Record<string, unknown> }) => {
        deleteOrder.push("folder.updateMany(null)")
        for (const row of folders.values()) Object.assign(row, data)
        return { count: folders.size }
      },
      deleteMany: async () => {
        deleteOrder.push("folder")
        folders.clear()
        return { count: 0 }
      },
    },
    tag: {
      count: async () => tags.size,
      findMany: async () => Array.from(tags.values()),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { name: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const existing = findByUnique(tags, "name", where.name)
        if (existing) {
          const updated = { ...existing, ...update }
          tags.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("tag"),
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        tags.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("tag")
        tags.clear()
        return { count: 0 }
      },
    },
    studySet: {
      count: async () => studySets.size,
      findMany: async ({
        include,
        select,
      }: {
        include?: Record<string, unknown>
        select?: Record<string, unknown>
      } = {}) => {
        const wantCards = Boolean(include?.cards || select?.cards)
        return Array.from(studySets.values()).map((s) => {
          if (!wantCards) return clone(s)
          const setCards = Array.from(cards.values())
            .filter((c) => c.studySetId === s.id)
            .sort((a, b) => Number(a.order) - Number(b.order))
            .map((c) => ({
              ...c,
              cardTags: Array.from(cardTags.values())
                .filter((ct) => ct.cardId === c.id)
                .map((ct) => ({ tag: tags.get(ct.tagId)! })),
            }))
          return { ...s, cards: setCards }
        })
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("set"),
          description: null,
          sourceLanguage: "ja",
          targetLanguage: "vi",
          folderId: null,
          cardCount: 0,
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        studySets.set(row.id as string, row)
        return clone(row)
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string }
        data: Record<string, unknown>
      }) => {
        const row = studySets.get(where.id)
        if (!row) throw new Error("studySet not found")
        const updated = { ...row, ...data }
        studySets.set(where.id, updated)
        return clone(updated)
      },
      deleteMany: async () => {
        deleteOrder.push("studySet")
        studySets.clear()
        return { count: 0 }
      },
    },
    card: {
      count: async ({ where }: { where?: { studySetId?: string } } = {}) => {
        if (!where?.studySetId) return cards.size
        return Array.from(cards.values()).filter(
          (c) => c.studySetId === where.studySetId
        ).length
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("card"),
          example: null,
          exampleTranslation: null,
          imageUrl: null,
          audioUrl: null,
          note: null,
          jlptLevel: null,
          wordType: null,
          order: 0,
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        cards.set(row.id as string, row)
        return clone(row)
      },
      deleteMany: async () => {
        deleteOrder.push("card")
        cards.clear()
        return { count: 0 }
      },
    },
    cardTag: {
      createMany: async ({
        data,
      }: {
        data: Array<{ cardId: string; tagId: string }>
      }) => {
        let count = 0
        for (const item of data) {
          const key = `${item.cardId}:${item.tagId}`
          if (!cardTags.has(key)) {
            cardTags.set(key, { ...item })
            count += 1
          }
        }
        return { count }
      },
      deleteMany: async () => {
        deleteOrder.push("cardTag")
        cardTags.clear()
        return { count: 0 }
      },
    },
    lessonFolder: {
      count: async () => lessonFolders.size,
      findMany: async () => Array.from(lessonFolders.values()),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("lf"),
          parentId: null,
          orderIndex: 0,
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        lessonFolders.set(row.id as string, row)
        return clone(row)
      },
      updateMany: async ({ data }: { data: Record<string, unknown> }) => {
        deleteOrder.push("lessonFolder.updateMany(null)")
        for (const row of lessonFolders.values()) Object.assign(row, data)
        return { count: lessonFolders.size }
      },
      deleteMany: async () => {
        deleteOrder.push("lessonFolder")
        lessonFolders.clear()
        return { count: 0 }
      },
    },
    lesson: {
      count: async () => lessons.size,
      findMany: async () => Array.from(lessons.values()),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { code: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const existing = findByUnique(lessons, "code", where.code)
        if (existing) {
          const updated = { ...existing, ...update }
          lessons.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("lsn"),
          folderId: null,
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        lessons.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("lesson")
        lessons.clear()
        return { count: 0 }
      },
    },
    lessonKanji: {
      createMany: async ({
        data,
      }: {
        data: Array<{ lessonId: string; kanjiId: string; orderIndex: number }>
      }) => {
        for (const item of data) {
          const key = `${item.lessonId}:${item.kanjiId}`
          if (!lessonKanjis.has(key)) lessonKanjis.set(key, { ...item })
        }
        return { count: data.length }
      },
      deleteMany: async () => {
        deleteOrder.push("lessonKanji")
        lessonKanjis.clear()
        return { count: 0 }
      },
    },
    radical: {
      count: async () => radicals.size,
      findMany: async () =>
        Array.from(radicals.values()).map((r) => ({
          ...r,
          variantOf: r.variantOfId
            ? { symbol: radicals.get(r.variantOfId as string)?.symbol }
            : null,
        })),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { symbol: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const existing = findByUnique(radicals, "symbol", where.symbol)
        if (existing) {
          const updated = { ...existing, ...update }
          radicals.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = { id: nextId("rad"), variantOfId: null, ...create }
        radicals.set(created.id as string, created)
        return clone(created)
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string }
        data: Record<string, unknown>
      }) => {
        const row = radicals.get(where.id)
        if (!row) throw new Error("radical not found")
        const updated = { ...row, ...data }
        radicals.set(where.id, updated)
        return clone(updated)
      },
      updateMany: async ({ data }: { data: Record<string, unknown> }) => {
        deleteOrder.push("radical.updateMany(null)")
        for (const row of radicals.values()) Object.assign(row, data)
        return { count: radicals.size }
      },
      deleteMany: async () => {
        deleteOrder.push("radical")
        radicals.clear()
        return { count: 0 }
      },
    },
    kanjiRadical: {
      findMany: async ({ where }: { where?: { isPrimary?: boolean } } = {}) =>
        Array.from(kanjiRadicals.values()).filter(
          (r) =>
            where?.isPrimary === undefined || r.isPrimary === where.isPrimary
        ),
      createMany: async ({
        data,
      }: {
        data: Array<{ kanjiId: string; radicalId: string; isPrimary: boolean }>
      }) => {
        for (const item of data) {
          const key = `${item.kanjiId}:${item.radicalId}`
          if (!kanjiRadicals.has(key)) kanjiRadicals.set(key, { ...item })
        }
        return { count: data.length }
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { kanjiId: string; radicalId: string; isPrimary: boolean }
        data: { isPrimary: boolean }
      }) => {
        const key = `${where.kanjiId}:${where.radicalId}`
        const row = kanjiRadicals.get(key)
        if (row && row.isPrimary === where.isPrimary) {
          row.isPrimary = data.isPrimary
        }
        return { count: 1 }
      },
      deleteMany: async () => {
        deleteOrder.push("kanjiRadical")
        kanjiRadicals.clear()
        return { count: 0 }
      },
    },
    topic: {
      count: async () => topics.size,
      findMany: async () => Array.from(topics.values()),
      upsert: async ({
        where,
        create,
      }: {
        where: { name: string }
        create: Record<string, unknown>
      }) => {
        const existing = findByUnique(topics, "name", where.name)
        if (existing) return clone(existing)
        const created = { id: nextId("tpc"), ...create }
        topics.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("topic")
        topics.clear()
        return { count: 0 }
      },
    },
    kanjiTopic: {
      createMany: async ({
        data,
      }: {
        data: Array<{ kanjiId: string; topicId: string }>
      }) => {
        for (const item of data) {
          const key = `${item.kanjiId}:${item.topicId}`
          if (!kanjiTopics.has(key)) kanjiTopics.set(key, { ...item })
        }
        return { count: data.length }
      },
      deleteMany: async () => {
        deleteOrder.push("kanjiTopic")
        kanjiTopics.clear()
        return { count: 0 }
      },
    },
    kanji: {
      count: async ({ where }: { where?: { isLearned?: boolean } } = {}) => {
        if (where?.isLearned === undefined) return kanjis.size
        return Array.from(kanjis.values()).filter(
          (k) => k.isLearned === where.isLearned
        ).length
      },
      findMany: async ({
        include,
      }: { include?: Record<string, unknown> } = {}) =>
        Array.from(kanjis.values()).map((k) => {
          if (!include) return clone(k)
          return {
            ...k,
            lessons: Array.from(lessonKanjis.values())
              .filter((lk) => lk.kanjiId === k.id)
              .map((lk) => ({
                ...lk,
                lesson: { code: lessons.get(lk.lessonId)?.code },
              })),
            radicals: Array.from(kanjiRadicals.values())
              .filter((kr) => kr.kanjiId === k.id)
              .map((kr) => ({
                ...kr,
                radical: { symbol: radicals.get(kr.radicalId)?.symbol },
              })),
            topics: Array.from(kanjiTopics.values())
              .filter((kt) => kt.kanjiId === k.id)
              .map((kt) => ({
                ...kt,
                topic: { name: topics.get(kt.topicId)?.name },
              })),
          }
        }),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { character: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const existing = findByUnique(kanjis, "character", where.character)
        if (existing) {
          const updated = { ...existing, ...update }
          kanjis.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("kj"),
          isLearned: false,
          similarKanjis: [],
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        kanjis.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("kanji")
        kanjis.clear()
        return { count: 0 }
      },
    },
    compound: {
      count: async () => compounds.size,
      findMany: async ({
        include,
      }: { include?: Record<string, unknown> } = {}) =>
        Array.from(compounds.values()).map((c) => {
          if (!include) return clone(c)
          return {
            ...c,
            kanjis: Array.from(compoundKanjis.values())
              .filter((ck) => ck.compoundId === c.id)
              .map((ck) => ({
                ...ck,
                kanji: { character: kanjis.get(ck.kanjiId)?.character },
              })),
          }
        }),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { word: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const existing = findByUnique(compounds, "word", where.word)
        if (existing) {
          const updated = { ...existing, ...update }
          compounds.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("cp"),
          note: null,
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        compounds.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("compound")
        compounds.clear()
        return { count: 0 }
      },
    },
    compoundKanji: {
      createMany: async ({
        data,
      }: {
        data: Array<{ compoundId: string; kanjiId: string; position: number }>
      }) => {
        for (const item of data) {
          const key = `${item.compoundId}:${item.position}`
          if (!compoundKanjis.has(key)) compoundKanjis.set(key, { ...item })
        }
        return { count: data.length }
      },
      deleteMany: async () => {
        deleteOrder.push("compoundKanji")
        compoundKanjis.clear()
        return { count: 0 }
      },
    },
    quizSet: {
      count: async () => quizSets.size,
      findMany: async ({
        include,
      }: { include?: Record<string, unknown> } = {}) =>
        Array.from(quizSets.values()).map((qs) => {
          const qsQuestions = Array.from(quizQuestions.values())
            .filter((q) => q.quizSetId === qs.id)
            .sort((a, b) => Number(a.orderIndex) - Number(b.orderIndex))
            .map((q) => ({
              ...q,
              targetKanji: q.targetKanjiId
                ? {
                    character: kanjis.get(q.targetKanjiId as string)?.character,
                  }
                : null,
              targetCompound: q.targetCompoundId
                ? { word: compounds.get(q.targetCompoundId as string)?.word }
                : null,
            }))
          if (!include) return { ...qs, questions: qsQuestions }
          return {
            ...qs,
            lesson: qs.lessonId
              ? { code: lessons.get(qs.lessonId as string)?.code }
              : null,
            questions: qsQuestions,
          }
        }),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: nextId("qs"),
          description: null,
          lessonId: null,
          tags: [],
          createdAt: now(),
          updatedAt: now(),
          ...data,
        }
        quizSets.set(row.id as string, row)
        return clone(row)
      },
      deleteMany: async () => {
        deleteOrder.push("quizSet")
        quizSets.clear()
        return { count: 0 }
      },
    },
    quizQuestion: {
      count: async () => quizQuestions.size,
      createMany: async ({
        data,
      }: {
        data: Array<Record<string, unknown>>
      }) => {
        for (const item of data) {
          const row = { id: nextId("qq"), ...item }
          quizQuestions.set(row.id as string, row)
        }
        return { count: data.length }
      },
      deleteMany: async () => {
        deleteOrder.push("quizQuestion")
        quizQuestions.clear()
        return { count: 0 }
      },
    },
    srsProgress: {
      count: async ({
        where,
      }: {
        where?: { itemType?: string | { in: string[] } }
      } = {}) => {
        return Array.from(srsProgress.values()).filter((r) => {
          if (!where?.itemType) return true
          if (typeof where.itemType === "string")
            return r.itemType === where.itemType
          return where.itemType.in.includes(r.itemType as string)
        }).length
      },
      findMany: async () =>
        Array.from(srsProgress.values()).map((r) => ({
          ...r,
          card: r.cardId ? (cards.get(r.cardId as string) ?? null) : null,
          kanji: r.kanjiId
            ? { character: kanjis.get(r.kanjiId as string)?.character }
            : null,
          compound: r.compoundId
            ? { word: compounds.get(r.compoundId as string)?.word }
            : null,
        })),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { cardId?: string; kanjiId?: string; compoundId?: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const keyField = where.cardId
          ? "cardId"
          : where.kanjiId
            ? "kanjiId"
            : "compoundId"
        const keyVal = where[keyField]
        const existing = findByUnique(srsProgress, keyField, keyVal)
        if (existing) {
          const updated = { ...existing, ...update }
          srsProgress.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = { id: nextId("srs"), ...create }
        srsProgress.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("srsProgress")
        srsProgress.clear()
        return { count: 0 }
      },
    },
    mistakeBank: {
      count: async ({
        where,
      }: {
        where?: { itemType?: string | { in: string[] } }
      } = {}) => {
        return Array.from(mistakeBank.values()).filter((r) => {
          if (!where?.itemType) return true
          if (typeof where.itemType === "string")
            return r.itemType === where.itemType
          return where.itemType.in.includes(r.itemType as string)
        }).length
      },
      findMany: async () =>
        Array.from(mistakeBank.values()).map((r) => ({
          ...r,
          card: r.cardId ? (cards.get(r.cardId as string) ?? null) : null,
          kanji: r.kanjiId
            ? { character: kanjis.get(r.kanjiId as string)?.character }
            : null,
          compound: r.compoundId
            ? { word: compounds.get(r.compoundId as string)?.word }
            : null,
        })),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { cardId?: string; kanjiId?: string; compoundId?: string }
        create: Record<string, unknown>
        update: Record<string, unknown>
      }) => {
        const keyField = where.cardId
          ? "cardId"
          : where.kanjiId
            ? "kanjiId"
            : "compoundId"
        const keyVal = where[keyField]
        const existing = findByUnique(mistakeBank, keyField, keyVal)
        if (existing) {
          const updated = { ...existing, ...update }
          mistakeBank.set(existing.id as string, updated)
          return clone(updated)
        }
        const created = {
          id: nextId("mb"),
          createdAt: now(),
          updatedAt: now(),
          ...create,
        }
        mistakeBank.set(created.id as string, created)
        return clone(created)
      },
      deleteMany: async () => {
        deleteOrder.push("mistakeBank")
        mistakeBank.clear()
        return { count: 0 }
      },
    },
  }

  return {
    db: db as unknown as PrismaClient,
    tx: db as unknown as Prisma.TransactionClient,
    deleteOrder,
    stores: {
      appSettings,
      dailyStats,
      studySessions,
      folders,
      studySets,
      cards,
      tags,
      cardTags,
      lessonFolders,
      lessons,
      kanjis,
      radicals,
      topics,
      compounds,
      quizSets,
      quizQuestions,
      srsProgress,
      mistakeBank,
    },
  }
}

describe("Backup & Restore v3 (22 bảng, 3 định dạng tương thích ngược)", () => {
  it("nhận diện & validate thành công cả 4 định dạng: v3, learn-kanji v2/v1, NihoMemo", () => {
    const v3 = parseBackupJson(JSON.stringify(makeUnifiedV3Backup()))
    expect(v3.ok).toBe(true)
    if (v3.ok) {
      expect(v3.source).toBe("nihongo-v3")
      expect(v3.summary.studySets).toBe(1)
      expect(v3.summary.cards).toBe(1)
      expect(v3.summary.kanjis).toBe(1)
      expect(v3.summary.learnedKanjis).toBe(1)
      expect(v3.summary.srsProgress).toBe(3)
      expect(v3.summary.srsVocab).toBe(1)
      expect(v3.summary.srsKanji).toBe(2)
      expect(v3.summary.mistakeBank).toBe(2)
    }

    const lk2 = parseBackupJson(JSON.stringify(makeLearnKanjiV2()))
    expect(lk2.ok).toBe(true)
    if (lk2.ok) {
      expect(lk2.source).toBe("learn-kanji-v2")
      expect(lk2.summary.lessonFolders).toBe(2)
    }

    const lk1 = parseBackupJson(JSON.stringify(makeLearnKanjiV1()))
    expect(lk1.ok).toBe(true)
    if (lk1.ok) {
      expect(lk1.source).toBe("learn-kanji-v1")
      expect(lk1.summary.lessonFolders).toBe(0)
    }

    const nm = parseBackupJson(JSON.stringify(makeNihoMemoBackup()))
    expect(nm.ok).toBe(true)
    if (nm.ok) {
      expect(nm.source).toBe("nihomemo")
      expect(nm.summary.folders).toBe(2)
      expect(nm.summary.cards).toBe(1)
      expect(nm.summary.srsVocab).toBe(1)
    }
  })

  it("từ chối JSON sai cú pháp, sai format, schemaVersion lạ, ease < 1.3, quiz sai số đáp án và lệch itemType", () => {
    expect(parseBackupJson("").ok).toBe(false)
    expect(parseBackupJson("null").ok).toBe(false)
    expect(parseBackupJson("[]").ok).toBe(false)
    expect(parseBackupJson("{bad").ok).toBe(false)
    expect(parseBackupJson(JSON.stringify({ foo: "bar" })).ok).toBe(false)
    expect(
      parseBackupJson(
        JSON.stringify({ ...makeUnifiedV3Backup(), schemaVersion: 99 })
      ).ok
    ).toBe(false)
    expect(
      parseBackupJson(
        JSON.stringify({ ...makeLearnKanjiV2(), schemaVersion: 3 })
      ).ok
    ).toBe(false)

    const badV3 = makeUnifiedV3Backup()
    badV3.srsProgress[0]!.ease = 1.1
    badV3.srsProgress[1]!.cardRef = {
      studySetKey: "x",
      order: 0,
      term: "私",
    }
    badV3.quizSets[0]!.questions[0]!.options[1]!.isCorrect = true
    badV3.lessonFolders[0]!.path = ["1", "2", "3", "4", "5"]

    const res = parseBackupJson(JSON.stringify(badV3))
    expect(res.ok).toBe(false)
    if (!res.ok) {
      expect(res.errors.some((e) => e.path === "srsProgress[0].ease")).toBe(
        true
      )
      expect(res.errors.some((e) => e.path === "srsProgress[1].cardRef")).toBe(
        true
      )
      expect(
        res.errors.some((e) => e.path === "quizSets[0].questions[0].options")
      ).toBe(true)
      expect(res.errors.some((e) => e.path === "lessonFolders[0].path")).toBe(
        true
      )
    }

    expect(
      parseRestoreRequest({ mode: "invalid", backup: makeUnifiedV3Backup() }).ok
    ).toBe(false)
  })

  it("round-trip đầy đủ 22 bảng v3 (replace) không mất 1 trường và xóa đúng thứ tự khóa ngoại", async () => {
    const mock = createInMemoryUnifiedDb()
    const initialV3 = makeUnifiedV3Backup()
    const parsedInitial = parseBackupJson(JSON.stringify(initialV3))
    expect(parsedInitial.ok).toBe(true)
    if (!parsedInitial.ok) return

    const restoreRes = await runRestoreBackupTx(
      mock.tx,
      parsedInitial.document,
      "replace"
    )
    expect(restoreRes.settingsRestored).toBe(true)
    expect(restoreRes.cardsCreated).toBe(1)
    expect(restoreRes.kanjis).toBe(1)
    expect(restoreRes.srsProgressUpserted).toBe(3)
    expect(restoreRes.mistakeBankUpserted).toBe(2)

    // Kiểm tra thứ tự xóa FK: bảng con trước bảng cha, self-FK null trước delete
    const idx = (name: string) => mock.deleteOrder.indexOf(name)
    expect(idx("studySession")).toBeLessThan(idx("studySet"))
    expect(idx("srsProgress")).toBeLessThan(idx("card"))
    expect(idx("mistakeBank")).toBeLessThan(idx("kanji"))
    expect(idx("cardTag")).toBeLessThan(idx("card"))
    expect(idx("card")).toBeLessThan(idx("studySet"))
    expect(idx("folder.updateMany(null)")).toBeLessThan(idx("folder"))
    expect(idx("quizQuestion")).toBeLessThan(idx("quizSet"))
    expect(idx("compoundKanji")).toBeLessThan(idx("compound"))
    expect(idx("radical.updateMany(null)")).toBeLessThan(idx("radical"))
    expect(idx("lesson")).toBeLessThan(idx("lessonFolder"))
    expect(idx("lessonFolder.updateMany(null)")).toBeLessThan(
      idx("lessonFolder")
    )

    // Export lại và so sánh toàn bộ payload
    const exported = await exportFullBackupFromDb(mock.db, new Date(TS_NEW))
    const reParsed = parseBackupJson(JSON.stringify(exported))
    expect(reParsed.ok).toBe(true)

    expect(exported.settings).toEqual(initialV3.settings)
    expect(exported.dailyStats).toEqual(initialV3.dailyStats)
    expect(exported.studySessions).toEqual(initialV3.studySessions)
    expect(exported.folders).toEqual(initialV3.folders)
    expect(exported.tags).toEqual(initialV3.tags)
    expect(exported.studySets).toEqual(initialV3.studySets)
    expect(exported.lessonFolders).toEqual(initialV3.lessonFolders)
    expect(exported.lessons).toEqual(initialV3.lessons)
    expect(exported.radicals).toEqual(initialV3.radicals)
    expect(exported.topics).toEqual(initialV3.topics)
    expect(exported.kanjis).toEqual(initialV3.kanjis)
    expect(exported.compounds).toEqual(initialV3.compounds)
    expect(exported.quizSets).toEqual(initialV3.quizSets)
    expect(exported.srsProgress).toEqual(initialV3.srsProgress)
    expect(exported.mistakeBank).toEqual(initialV3.mistakeBank)

    const counts = await getBackupOverviewCounts(mock.db)
    expect(counts.hasSettings).toBe(true)
    expect(counts.srsVocab).toBe(1)
    expect(counts.srsKanji).toBe(2)
    expect(counts.mistakeVocab).toBe(1)
    expect(counts.mistakeKanji).toBe(1)
  })

  it("tương thích ngược learn-kanji v1 & v2 ở chế độ merge (bảo toàn isLearned & Lesson.folderId)", async () => {
    const mock = createInMemoryUnifiedDb()

    // Nạp v2 trước để tạo thư mục cho N5-01 và đánh dấu isLearned = true
    const v2 = makeLearnKanjiV2()
    v2.kanjis[0]!.isLearned = true
    const parsedV2 = parseBackupJson(JSON.stringify(v2))
    expect(parsedV2.ok).toBe(true)
    if (!parsedV2.ok) return

    await runRestoreBackupTx(mock.tx, parsedV2.document, "merge")
    const lessonAfterV2 = Array.from(mock.stores.lessons.values())[0]!
    expect(lessonAfterV2.folderId).toBeTruthy()
    const savedFolderId = lessonAfterV2.folderId

    // Nạp v1 (có isLearned = false, không có folderPath) ở chế độ merge
    const v1 = makeLearnKanjiV1()
    v1.kanjis[0]!.isLearned = false
    v1.flashcardSrs[0]!.lastReviewedAt = TS_OLD // cũ hơn bản v2 -> phải bị bỏ qua
    const parsedV1 = parseBackupJson(JSON.stringify(v1))
    expect(parsedV1.ok).toBe(true)
    if (!parsedV1.ok) return

    const res = await runRestoreBackupTx(mock.tx, parsedV1.document, "merge")
    expect(res.learnedKanjis).toBe(1)
    expect(res.quizSetsSkipped).toBe(1)
    expect(res.srsProgressSkipped).toBe(1)

    const lessonAfterV1 = Array.from(mock.stores.lessons.values())[0]!
    expect(lessonAfterV1.folderId).toBe(savedFolderId)

    const srsRow = Array.from(mock.stores.srsProgress.values())[0]!
    expect(srsRow.status).toBe("Mastered")
  })

  it("tương thích ngược NihoMemo ở chế độ merge (bảo toàn Kanji, đổi lastStudyDate, bỏ 5 cột Kanji thừa, idempotent)", async () => {
    const mock = createInMemoryUnifiedDb()

    // Có sẵn dữ liệu Kanji và DailyStats của ngày 2026-12-10
    const v2 = parseBackupJson(JSON.stringify(makeLearnKanjiV2()))
    expect(v2.ok).toBe(true)
    if (!v2.ok) return
    await runRestoreBackupTx(mock.tx, v2.document, "merge")
    await mock.tx.dailyStats.upsert({
      where: { date: "2026-12-10" },
      create: {
        date: "2026-12-10",
        cardsStudied: 6,
        vocabStudied: 0,
        kanjiStudied: 6,
        cardsCorrect: 5,
        cardsIncorrect: 1,
        timeSpent: 120,
        newCardsSeen: 2,
        reviewCards: 4,
        streak: 3,
      },
      update: {},
    })

    // Import NihoMemo ở chế độ merge
    const nmParsed = parseBackupJson(JSON.stringify(makeNihoMemoBackup()))
    expect(nmParsed.ok).toBe(true)
    if (!nmParsed.ok) return

    const firstRes = await runRestoreBackupTx(
      mock.tx,
      nmParsed.document,
      "merge"
    )
    expect(firstRes.folders).toBe(2)
    expect(firstRes.studySetsCreated).toBe(1)
    expect(firstRes.cardsCreated).toBe(1)
    expect(firstRes.srsProgressUpserted).toBe(1)
    expect(firstRes.settingsRestored).toBe(true)

    // Bảo toàn dữ liệu Kanji có sẵn
    expect(mock.stores.kanjis.size).toBe(1)
    expect(mock.stores.lessons.size).toBe(1)

    // Không ghi 5 cột Kanji cũ vào Card
    const card = Array.from(mock.stores.cards.values())[0]!
    expect("radicals" in card).toBe(false)
    expect("strokeCount" in card).toBe(false)
    expect("onReading" in card).toBe(false)
    expect("kunReading" in card).toBe(false)
    expect("compounds" in card).toBe(false)

    // Chuyển đổi lastStudyDate sang YYYY-MM-DD múi giờ Asia/Ho_Chi_Minh (+07)
    const settings = mock.stores.appSettings.get("default")!
    expect(settings.dailyCardTarget).toBe(35)
    expect(settings.dailyTimeTarget).toBe(25)
    expect(settings.lastStudyDate).toBe("2026-12-20")

    // Bảo toàn kanjiStudied = 6 trong DailyStats và cộng đúng cardsStudied
    const ds = Array.from(mock.stores.dailyStats.values())[0]!
    expect(ds.kanjiStudied).toBe(6)
    expect(ds.vocabStudied).toBe(10)
    expect(ds.cardsStudied).toBe(16)

    // Chạy lại lần 2 ở chế độ merge -> idempotent, không nhân bản bộ thẻ/thẻ/phiên học
    const secondRes = await runRestoreBackupTx(
      mock.tx,
      nmParsed.document,
      "merge"
    )
    expect(secondRes.studySetsCreated).toBe(0)
    expect(secondRes.studySetsMerged).toBe(1)
    expect(secondRes.cardsCreated).toBe(0)
    expect(secondRes.cardsMerged).toBe(1)
    expect(secondRes.studySessionsSkipped).toBe(1)
    expect(mock.stores.studySets.size).toBe(1)
    expect(mock.stores.cards.size).toBe(1)
  })
})
