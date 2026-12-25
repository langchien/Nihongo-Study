import { Prisma, type PrismaClient } from "@/generated/prisma/client"
import {
  BACKUP_SOURCE_LABELS,
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  type BackupLessonFolder,
  type BackupRestoreMode,
  type BackupSource,
  type BackupSummary,
  type LearnKanjiBackupV1,
  type LearnKanjiBackupV2,
  type NihoMemoBackupPayload,
  type ParsedBackupDocument,
  type UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import { buildFolderPathMap } from "@/lib/kanji/lesson-folders/tree"
import { prisma } from "@/lib/prisma"
import { deriveCardStatus, MIN_EASE } from "@/lib/srs/sm2"
import { getDateKeyInTimezone } from "@/lib/srs/streak"
import {
  APP_SETTINGS_ID,
  DAILY_CARD_TARGET_MAX,
  DAILY_CARD_TARGET_MIN,
  DAILY_TIME_TARGET_MAX,
  DAILY_TIME_TARGET_MIN,
  TTS_RATE_MAX,
  TTS_RATE_MIN,
  normalizeFontSize,
  normalizeJapaneseFont,
  normalizeThemeMode,
} from "@/schemas/settings"

export type BackupOverviewCounts = BackupSummary

export interface BackupRestoreResult {
  source: BackupSource
  formatLabel: string
  mode: BackupRestoreMode
  // Dùng chung
  settingsRestored: boolean
  dailyStatsUpserted: number
  studySessionsCreated: number
  studySessionsSkipped: number
  // Từ vựng
  folders: number
  studySetsCreated: number
  studySetsMerged: number
  cardsCreated: number
  cardsMerged: number
  tags: number
  // Kanji
  lessonFolders: number
  lessons: number
  radicals: number
  topics: number
  kanjis: number
  learnedKanjis: number
  compounds: number
  quizSetsCreated: number
  quizSetsSkipped: number
  quizQuestions: number
  // Hợp nhất
  srsProgressUpserted: number
  srsProgressSkipped: number
  mistakeBankUpserted: number
}

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase()
}

function buildPathKey(segments: readonly string[]): string {
  return segments.map(normalizeNameKey).join("\u0000")
}

function buildSiblingKey(parentId: string | null, name: string): string {
  return `${parentId ?? "__ROOT__"}\u0000${normalizeNameKey(name)}`
}

function makeUniqueKey(base: string, used: Set<string>): string {
  let candidate = base
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${base}#${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

function buildVocabFolderPathMap(
  folders: ReadonlyArray<{ id: string; name: string; parentId: string | null }>
): Map<string, string[]> {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const pathMap = new Map<string, string[]>()

  for (const folder of folders) {
    const segments: string[] = []
    const visited = new Set<string>()
    let currentId: string | null = folder.id
    while (currentId) {
      if (visited.has(currentId)) break
      const row = byId.get(currentId)
      if (!row) break
      visited.add(currentId)
      segments.push(row.name)
      currentId = row.parentId
    }
    segments.reverse()
    pathMap.set(folder.id, segments)
  }
  return pathMap
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function parseCustomShortcuts(
  raw: Prisma.JsonValue | null | undefined
): Record<string, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null
  }
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") {
      out[k] = v
    }
  }
  return out
}

type QuizOptionPayload = {
  label: string
  isCorrect: boolean
  rationale: string
}

function normalizeQuizOptions(raw: Prisma.JsonValue): QuizOptionPayload[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => {
    if (item && typeof item === "object" && !Array.isArray(item)) {
      const record = item as Record<string, unknown>
      return {
        label: typeof record.label === "string" ? record.label : "",
        isCorrect: Boolean(record.isCorrect),
        rationale: typeof record.rationale === "string" ? record.rationale : "",
      }
    }
    return { label: "", isCorrect: false, rationale: "" }
  })
}

function buildQuizSetSignature(
  title: string,
  lessonId: string | null,
  prompts: readonly string[]
): string {
  return JSON.stringify({ title, lessonId, prompts })
}

function buildCardIdentityKey(
  studySetId: string,
  term: string,
  reading: string,
  definition: string
): string {
  return JSON.stringify([
    studySetId,
    term.trim(),
    reading.trim(),
    definition.trim(),
  ])
}

function buildStudySessionSignature(params: {
  domain: string
  mode: string
  startedAtIso: string
  studySetId: string | null
  lessonId: string | null
  quizSetId: string | null
  totalCards: number
  correctCards: number
}): string {
  return JSON.stringify([
    params.domain,
    params.mode,
    params.startedAtIso,
    params.studySetId,
    params.lessonId,
    params.quizSetId,
    params.totalCards,
    params.correctCards,
  ])
}

function parseDateToDateKey(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return getDateKeyInTimezone(parsed)
}

/**
 * Thống kê tổng quan toàn bộ 22 bảng hiện có trong cơ sở dữ liệu.
 */
export async function getBackupOverviewCounts(
  db: PrismaClient = prisma
): Promise<BackupOverviewCounts> {
  const [
    settingsRow,
    dailyStats,
    studySessions,
    folders,
    studySets,
    cards,
    tags,
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    srsVocab,
    srsKanji,
    mistakeVocab,
    mistakeKanji,
  ] = await Promise.all([
    db.appSettings.findUnique({
      where: { id: APP_SETTINGS_ID },
      select: { id: true },
    }),
    db.dailyStats.count(),
    db.studySession.count(),
    db.folder.count(),
    db.studySet.count(),
    db.card.count(),
    db.tag.count(),
    db.lessonFolder.count(),
    db.lesson.count(),
    db.radical.count(),
    db.topic.count(),
    db.kanji.count(),
    db.kanji.count({ where: { isLearned: true } }),
    db.compound.count(),
    db.quizSet.count(),
    db.quizQuestion.count(),
    db.srsProgress.count({ where: { itemType: "CARD" } }),
    db.srsProgress.count({ where: { itemType: { in: ["KANJI", "COMPOUND"] } } }),
    db.mistakeBank.count({ where: { itemType: "CARD" } }),
    db.mistakeBank.count({ where: { itemType: { in: ["KANJI", "COMPOUND"] } } }),
  ])

  return {
    hasSettings: settingsRow !== null,
    dailyStats,
    studySessions,
    folders,
    studySets,
    cards,
    tags,
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    learnedKanjis,
    compounds,
    quizSets,
    quizQuestions,
    srsProgress: srsVocab + srsKanji,
    srsVocab,
    srsKanji,
    mistakeBank: mistakeVocab + mistakeKanji,
    mistakeVocab,
    mistakeKanji,
  }
}

/**
 * Xuất bản sao lưu hợp nhất v3 (`nihongo-unified-backup`) bao phủ đủ 22 bảng bằng Natural Keys.
 */
export async function exportFullBackupFromDb(
  db: PrismaClient = prisma,
  now: Date = new Date()
): Promise<UnifiedBackupPayloadV3> {
  const [
    settingsRow,
    dailyStats,
    studySessions,
    folders,
    tags,
    studySets,
    lessonFolders,
    lessons,
    radicals,
    topics,
    kanjis,
    compounds,
    quizSets,
    srsProgress,
    mistakeBank,
  ] = await Promise.all([
    db.appSettings.findUnique({ where: { id: APP_SETTINGS_ID } }),
    db.dailyStats.findMany({ orderBy: { date: "asc" } }),
    db.studySession.findMany({
      orderBy: [{ startedAt: "asc" }, { id: "asc" }],
    }),
    db.folder.findMany({ orderBy: [{ order: "asc" }, { name: "asc" }, { id: "asc" }] }),
    db.tag.findMany({ orderBy: { name: "asc" } }),
    db.studySet.findMany({
      include: {
        cards: {
          orderBy: [{ order: "asc" }, { id: "asc" }],
          include: {
            cardTags: { include: { tag: { select: { name: true } } } },
          },
        },
      },
      orderBy: [{ createdAt: "asc" }, { name: "asc" }, { id: "asc" }],
    }),
    db.lessonFolder.findMany({ orderBy: [{ orderIndex: "asc" }, { name: "asc" }] }),
    db.lesson.findMany({ orderBy: [{ orderIndex: "asc" }, { code: "asc" }] }),
    db.radical.findMany({
      include: { variantOf: { select: { symbol: true } } },
      orderBy: { symbol: "asc" },
    }),
    db.topic.findMany({ orderBy: { name: "asc" } }),
    db.kanji.findMany({
      include: {
        lessons: {
          include: { lesson: { select: { code: true } } },
          orderBy: [{ orderIndex: "asc" }, { lessonId: "asc" }],
        },
        radicals: {
          include: { radical: { select: { symbol: true } } },
          orderBy: [{ isPrimary: "desc" }, { radicalId: "asc" }],
        },
        topics: {
          include: { topic: { select: { name: true } } },
          orderBy: { topicId: "asc" },
        },
      },
      orderBy: { character: "asc" },
    }),
    db.compound.findMany({
      include: {
        kanjis: {
          include: { kanji: { select: { character: true } } },
          orderBy: [{ position: "asc" }, { kanjiId: "asc" }],
        },
      },
      orderBy: { word: "asc" },
    }),
    db.quizSet.findMany({
      include: {
        lesson: { select: { code: true } },
        questions: {
          include: {
            targetKanji: { select: { character: true } },
            targetCompound: { select: { word: true } },
          },
          orderBy: [{ orderIndex: "asc" }, { id: "asc" }],
        },
      },
      orderBy: [{ createdAt: "asc" }, { title: "asc" }, { id: "asc" }],
    }),
    db.srsProgress.findMany({
      include: {
        card: {
          select: {
            id: true,
            studySetId: true,
            order: true,
            term: true,
            reading: true,
          },
        },
        kanji: { select: { character: true } },
        compound: { select: { word: true } },
      },
      orderBy: [{ itemType: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    }),
    db.mistakeBank.findMany({
      include: {
        card: {
          select: {
            id: true,
            studySetId: true,
            order: true,
            term: true,
            reading: true,
          },
        },
        kanji: { select: { character: true } },
        compound: { select: { word: true } },
      },
      orderBy: [{ itemType: "asc" }, { lastWrongAt: "asc" }, { id: "asc" }],
    }),
  ])

  // Natural Keys cho Thư mục Từ vựng
  const vocabFolderPathMap = buildVocabFolderPathMap(folders)
  const usedVocabFolderKeys = new Set<string>()
  const vocabFolderKeyById = new Map<string, string>()

  const exportedFolders = folders
    .map((folder) => {
      const path = vocabFolderPathMap.get(folder.id) ?? [folder.name]
      return { folder, path }
    })
    .sort(
      (a, b) =>
        a.path.length - b.path.length ||
        a.folder.order - b.folder.order ||
        a.path.join(" / ").localeCompare(b.path.join(" / "), "vi")
    )
    .map(({ folder, path }) => {
      const key = makeUniqueKey(path.join(" / "), usedVocabFolderKeys)
      vocabFolderKeyById.set(folder.id, key)
      return {
        key,
        path,
        description: folder.description,
        order: folder.order,
        createdAt: folder.createdAt.toISOString(),
        updatedAt: folder.updatedAt.toISOString(),
      }
    })

  // Natural Keys cho StudySet
  const usedStudySetKeys = new Set<string>()
  const studySetKeyById = new Map<string, string>()
  const exportedStudySets = studySets.map((set) => {
    const folderPath = set.folderId
      ? (vocabFolderPathMap.get(set.folderId) ?? null)
      : null
    const folderKey = set.folderId
      ? (vocabFolderKeyById.get(set.folderId) ?? null)
      : null
    const baseKey = folderKey ? `${folderKey}::${set.name}` : `ROOT::${set.name}`
    const key = makeUniqueKey(baseKey, usedStudySetKeys)
    studySetKeyById.set(set.id, key)

    return {
      key,
      name: set.name,
      description: set.description,
      sourceLanguage: set.sourceLanguage,
      targetLanguage: set.targetLanguage,
      folderKey,
      folderPath,
      cardCount: set.cards.length,
      createdAt: set.createdAt.toISOString(),
      updatedAt: set.updatedAt.toISOString(),
      cards: set.cards.map((card) => ({
        term: card.term,
        reading: card.reading,
        definition: card.definition,
        example: card.example,
        exampleTranslation: card.exampleTranslation,
        imageUrl: card.imageUrl,
        audioUrl: card.audioUrl,
        note: card.note,
        jlptLevel: card.jlptLevel,
        wordType: card.wordType,
        order: card.order,
        createdAt: card.createdAt.toISOString(),
        updatedAt: card.updatedAt.toISOString(),
        tagNames: card.cardTags
          .map((ct) => ct.tag.name)
          .sort((a, b) => a.localeCompare(b, "vi")),
      })),
    }
  })

  // Natural Keys cho Thư mục Bài học Kanji
  const lessonFolderPathMap = buildFolderPathMap(lessonFolders)
  const exportedLessonFolders: BackupLessonFolder[] = lessonFolders
    .map((folder) => {
      const folderPath = lessonFolderPathMap.get(folder.id) ?? [folder.name]
      return {
        path: folderPath,
        pathLabel: folderPath.join(" / "),
        orderIndex: folder.orderIndex,
        createdAt: folder.createdAt.toISOString(),
        updatedAt: folder.updatedAt.toISOString(),
      }
    })
    .sort(
      (a, b) =>
        a.path.length - b.path.length ||
        a.orderIndex - b.orderIndex ||
        a.pathLabel.localeCompare(b.pathLabel, "vi")
    )
    .map(({ path, orderIndex, createdAt, updatedAt }) => ({
      path,
      orderIndex,
      createdAt,
      updatedAt,
    }))

  const lessonCodeById = new Map(lessons.map((l) => [l.id, l.code]))

  // Natural Keys cho QuizSet
  const usedQuizSetKeys = new Set<string>()
  const quizSetKeyById = new Map<string, string>()
  const exportedQuizSets = quizSets.map((quizSet) => {
    const lessonCode = quizSet.lesson?.code ?? null
    const baseKey = lessonCode
      ? `${lessonCode}::${quizSet.title}`
      : `GENERAL::${quizSet.title}`
    const key = makeUniqueKey(baseKey, usedQuizSetKeys)
    quizSetKeyById.set(quizSet.id, key)

    return {
      key,
      title: quizSet.title,
      description: quizSet.description,
      lessonCode,
      tags: [...quizSet.tags],
      createdAt: quizSet.createdAt.toISOString(),
      updatedAt: quizSet.updatedAt.toISOString(),
      questions: quizSet.questions.map((question) => ({
        orderIndex: question.orderIndex,
        prompt: question.prompt,
        hint: question.hint,
        options: normalizeQuizOptions(question.options),
        targetKanjiChar:
          question.targetKanji?.character ?? question.targetKanjiChar ?? null,
        targetCompoundWord:
          question.targetCompound?.word ?? question.targetCompoundWord ?? null,
        createdAt: question.createdAt.toISOString(),
      })),
    }
  })

  // SrsProgress (đủ cả CARD / KANJI / COMPOUND)
  const exportedSrs: UnifiedBackupPayloadV3["srsProgress"] = []
  for (const row of srsProgress) {
    if (row.itemType === "CARD") {
      if (!row.card) continue
      const studySetKey = studySetKeyById.get(row.card.studySetId)
      if (!studySetKey) continue
      exportedSrs.push({
        itemType: "CARD",
        cardRef: {
          studySetKey,
          order: row.card.order,
          term: row.card.term,
          reading: row.card.reading,
        },
        kanjiCharacter: null,
        compoundWord: null,
        status: row.status,
        ease: Math.max(MIN_EASE, row.ease),
        intervalDays: Math.max(0, row.intervalDays),
        repetitions: Math.max(0, row.repetitions),
        lapses: Math.max(0, row.lapses),
        correctCount: Math.max(0, row.correctCount),
        incorrectCount: Math.max(0, row.incorrectCount),
        dueAt: row.dueAt.toISOString(),
        lastReviewedAt: row.lastReviewedAt
          ? row.lastReviewedAt.toISOString()
          : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    } else if (row.itemType === "KANJI") {
      if (!row.kanji) continue
      exportedSrs.push({
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        status: row.status,
        ease: Math.max(MIN_EASE, row.ease),
        intervalDays: Math.max(0, row.intervalDays),
        repetitions: Math.max(0, row.repetitions),
        lapses: Math.max(0, row.lapses),
        correctCount: Math.max(0, row.correctCount),
        incorrectCount: Math.max(0, row.incorrectCount),
        dueAt: row.dueAt.toISOString(),
        lastReviewedAt: row.lastReviewedAt
          ? row.lastReviewedAt.toISOString()
          : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    } else {
      if (!row.compound) continue
      exportedSrs.push({
        itemType: "COMPOUND",
        cardRef: null,
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        status: row.status,
        ease: Math.max(MIN_EASE, row.ease),
        intervalDays: Math.max(0, row.intervalDays),
        repetitions: Math.max(0, row.repetitions),
        lapses: Math.max(0, row.lapses),
        correctCount: Math.max(0, row.correctCount),
        incorrectCount: Math.max(0, row.incorrectCount),
        dueAt: row.dueAt.toISOString(),
        lastReviewedAt: row.lastReviewedAt
          ? row.lastReviewedAt.toISOString()
          : null,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    }
  }

  // MistakeBank (đủ cả CARD / KANJI / COMPOUND)
  const exportedMistakes: UnifiedBackupPayloadV3["mistakeBank"] = []
  for (const row of mistakeBank) {
    if (row.itemType === "CARD") {
      if (!row.card) continue
      const studySetKey = studySetKeyById.get(row.card.studySetId)
      if (!studySetKey) continue
      exportedMistakes.push({
        itemType: "CARD",
        cardRef: {
          studySetKey,
          order: row.card.order,
          term: row.card.term,
          reading: row.card.reading,
        },
        kanjiCharacter: null,
        compoundWord: null,
        wrongCount: Math.max(1, row.wrongCount),
        lastWrongAt: row.lastWrongAt.toISOString(),
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    } else if (row.itemType === "KANJI") {
      if (!row.kanji) continue
      exportedMistakes.push({
        itemType: "KANJI",
        cardRef: null,
        kanjiCharacter: row.kanji.character,
        compoundWord: null,
        wrongCount: Math.max(1, row.wrongCount),
        lastWrongAt: row.lastWrongAt.toISOString(),
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    } else {
      if (!row.compound) continue
      exportedMistakes.push({
        itemType: "COMPOUND",
        cardRef: null,
        kanjiCharacter: null,
        compoundWord: row.compound.word,
        wrongCount: Math.max(1, row.wrongCount),
        lastWrongAt: row.lastWrongAt.toISOString(),
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })
    }
  }

  return {
    format: UNIFIED_BACKUP_FORMAT,
    schemaVersion: UNIFIED_BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    settings: settingsRow
      ? {
          theme: normalizeThemeMode(settingsRow.theme),
          fontSize: normalizeFontSize(settingsRow.fontSize),
          japaneseFont: normalizeJapaneseFont(settingsRow.japaneseFont),
          dailyCardTarget: settingsRow.dailyCardTarget,
          dailyTimeTarget: settingsRow.dailyTimeTarget,
          currentStreak: settingsRow.currentStreak,
          longestStreak: settingsRow.longestStreak,
          lastStudyDate: settingsRow.lastStudyDate,
          autoPlayAudio: settingsRow.autoPlayAudio,
          ttsRate: settingsRow.ttsRate,
          ttsVoice: settingsRow.ttsVoice,
          keyboardShortcuts: settingsRow.keyboardShortcuts,
          requeueHardEnabled: settingsRow.requeueHardEnabled,
          customShortcuts: parseCustomShortcuts(settingsRow.customShortcuts),
          createdAt: settingsRow.createdAt.toISOString(),
          updatedAt: settingsRow.updatedAt.toISOString(),
        }
      : null,
    dailyStats: dailyStats.map((ds) => ({
      date: ds.date,
      cardsStudied: ds.cardsStudied,
      vocabStudied: ds.vocabStudied,
      kanjiStudied: ds.kanjiStudied,
      cardsCorrect: ds.cardsCorrect,
      cardsIncorrect: ds.cardsIncorrect,
      timeSpent: ds.timeSpent,
      newCardsSeen: ds.newCardsSeen,
      reviewCards: ds.reviewCards,
      streak: ds.streak,
      createdAt: ds.createdAt.toISOString(),
      updatedAt: ds.updatedAt.toISOString(),
    })),
    studySessions: studySessions.map((ss) => ({
      domain: ss.domain,
      mode: ss.mode,
      studySetKey: ss.studySetId
        ? (studySetKeyById.get(ss.studySetId) ?? null)
        : null,
      lessonCode: ss.lessonId ? (lessonCodeById.get(ss.lessonId) ?? null) : null,
      quizSetKey: ss.quizSetId
        ? (quizSetKeyById.get(ss.quizSetId) ?? null)
        : null,
      scopeLabel: ss.scopeLabel,
      startedAt: ss.startedAt.toISOString(),
      endedAt: ss.endedAt ? ss.endedAt.toISOString() : null,
      duration: ss.duration,
      totalCards: ss.totalCards,
      correctCards: ss.correctCards,
      incorrectCards: ss.incorrectCards,
      score: ss.score,
      createdAt: ss.createdAt.toISOString(),
    })),
    folders: exportedFolders,
    tags: tags.map((t) => ({
      name: t.name,
      color: t.color,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    studySets: exportedStudySets,
    lessonFolders: exportedLessonFolders,
    lessons: lessons.map((lesson) => ({
      code: lesson.code,
      title: lesson.title,
      jlptLevel: lesson.jlptLevel,
      orderIndex: lesson.orderIndex,
      folderPath: lesson.folderId
        ? (lessonFolderPathMap.get(lesson.folderId) ?? null)
        : null,
      createdAt: lesson.createdAt.toISOString(),
      updatedAt: lesson.updatedAt.toISOString(),
    })),
    radicals: radicals.map((radical) => ({
      symbol: radical.symbol,
      nameVi: radical.nameVi,
      meaningVi: radical.meaningVi,
      variantOfSymbol: radical.variantOf?.symbol ?? null,
    })),
    topics: topics.map((topic) => ({ name: topic.name })),
    kanjis: kanjis.map((kanji) => ({
      character: kanji.character,
      hanViet: kanji.hanViet,
      meaningVi: kanji.meaningVi,
      mnemonic: kanji.mnemonic,
      jlptLevel: kanji.jlptLevel,
      similarKanjis: [...kanji.similarKanjis],
      isLearned: kanji.isLearned,
      createdAt: kanji.createdAt.toISOString(),
      updatedAt: kanji.updatedAt.toISOString(),
      lessonLinks: kanji.lessons
        .map((link) => ({
          lessonCode: link.lesson.code,
          orderIndex: link.orderIndex,
        }))
        .sort(
          (a, b) =>
            a.orderIndex - b.orderIndex ||
            a.lessonCode.localeCompare(b.lessonCode)
        ),
      radicalLinks: kanji.radicals
        .map((link) => ({
          radicalSymbol: link.radical.symbol,
          isPrimary: link.isPrimary,
        }))
        .sort(
          (a, b) =>
            Number(b.isPrimary) - Number(a.isPrimary) ||
            a.radicalSymbol.localeCompare(b.radicalSymbol)
        ),
      topicNames: kanji.topics
        .map((link) => link.topic.name)
        .sort((a, b) => a.localeCompare(b)),
    })),
    compounds: compounds.map((compound) => ({
      word: compound.word,
      hanViet: compound.hanViet,
      meaningVi: compound.meaningVi,
      note: compound.note,
      createdAt: compound.createdAt.toISOString(),
      updatedAt: compound.updatedAt.toISOString(),
      kanjiLinks: compound.kanjis
        .map((link) => ({
          kanjiCharacter: link.kanji.character,
          position: link.position,
        }))
        .sort(
          (a, b) =>
            a.position - b.position ||
            a.kanjiCharacter.localeCompare(b.kanjiCharacter)
        ),
    })),
    quizSets: exportedQuizSets,
    srsProgress: exportedSrs,
    mistakeBank: exportedMistakes,
  }
}

// ========================================================
// HELPERS KHÔI PHỤC TỪNG PHÂN HỆ TRONG 1 TRANSACTION
// ========================================================

/** Xóa sạch toàn bộ 22 bảng theo đúng thứ tự khóa ngoại (bảng con → bảng cha). */
async function wipeAllTablesTx(tx: Prisma.TransactionClient) {
  await tx.studySession.deleteMany()
  await tx.srsProgress.deleteMany()
  await tx.mistakeBank.deleteMany()
  await tx.cardTag.deleteMany()
  await tx.card.deleteMany()
  await tx.studySet.deleteMany()
  await tx.tag.deleteMany()
  await tx.folder.updateMany({ data: { parentId: null } })
  await tx.folder.deleteMany()
  await tx.quizQuestion.deleteMany()
  await tx.quizSet.deleteMany()
  await tx.compoundKanji.deleteMany()
  await tx.kanjiTopic.deleteMany()
  await tx.kanjiRadical.deleteMany()
  await tx.lessonKanji.deleteMany()
  await tx.compound.deleteMany()
  await tx.kanji.deleteMany()
  await tx.topic.deleteMany()
  await tx.radical.updateMany({ data: { variantOfId: null } })
  await tx.radical.deleteMany()
  await tx.lesson.deleteMany()
  await tx.lessonFolder.updateMany({ data: { parentId: null } })
  await tx.lessonFolder.deleteMany()
  await tx.dailyStats.deleteMany()
  await tx.appSettings.deleteMany()
}

type KanjiSectionInput =
  | UnifiedBackupPayloadV3
  | LearnKanjiBackupV2
  | LearnKanjiBackupV1

async function restoreKanjiSectionTx(
  tx: Prisma.TransactionClient,
  payload: KanjiSectionInput,
  mode: BackupRestoreMode,
  hasLessonFolders: boolean
) {
  const folderIdByPathKey = new Map<string, string>()
  const folderIdBySiblingKey = new Map<string, string>()
  const maxOrderByParentKey = new Map<string, number>()
  const restoredFolderKeys = new Set<string>()

  if (mode === "merge") {
    const existingFolders = await tx.lessonFolder.findMany({
      select: { id: true, name: true, parentId: true, orderIndex: true },
    })
    const existingPathMap = buildFolderPathMap(existingFolders)
    for (const folder of existingFolders) {
      const parentKey = folder.parentId ?? "__ROOT__"
      const currentMax = maxOrderByParentKey.get(parentKey) ?? -1
      if (folder.orderIndex > currentMax) {
        maxOrderByParentKey.set(parentKey, folder.orderIndex)
      }
      folderIdBySiblingKey.set(
        buildSiblingKey(folder.parentId, folder.name),
        folder.id
      )
      const pathNames = existingPathMap.get(folder.id)
      if (pathNames && pathNames.length > 0) {
        folderIdByPathKey.set(buildPathKey(pathNames), folder.id)
      }
    }
  }

  const ensureFolderPath = async (
    segments: readonly string[],
    leafMeta?: Pick<BackupLessonFolder, "orderIndex" | "createdAt" | "updatedAt">
  ): Promise<string | null> => {
    const normalizedSegments = segments
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
    if (normalizedSegments.length === 0) return null

    let parentId: string | null = null
    const walked: string[] = []

    for (let i = 0; i < normalizedSegments.length; i++) {
      const segment = normalizedSegments[i]!
      walked.push(segment)
      const pathKey = buildPathKey(walked)
      const siblingKey = buildSiblingKey(parentId, segment)
      const isLeaf = i === normalizedSegments.length - 1

      const existingId =
        folderIdBySiblingKey.get(siblingKey) ?? folderIdByPathKey.get(pathKey)
      if (existingId) {
        parentId = existingId
        folderIdByPathKey.set(pathKey, existingId)
        restoredFolderKeys.add(pathKey)
        continue
      }

      const parentKey = parentId ?? "__ROOT__"
      const nextOrderIndex =
        isLeaf && leafMeta && mode === "replace"
          ? leafMeta.orderIndex
          : (maxOrderByParentKey.get(parentKey) ?? -1) + 1

      const created: { id: string; orderIndex: number } =
        await tx.lessonFolder.create({
        data: {
          name: segment,
          parentId,
          orderIndex: nextOrderIndex,
          ...(isLeaf && leafMeta
            ? {
                createdAt: new Date(leafMeta.createdAt),
                updatedAt: new Date(leafMeta.updatedAt),
              }
            : {}),
        },
        select: { id: true, orderIndex: true },
      })

      const prevMax = maxOrderByParentKey.get(parentKey) ?? -1
      if (created.orderIndex > prevMax) {
        maxOrderByParentKey.set(parentKey, created.orderIndex)
      }
      folderIdBySiblingKey.set(siblingKey, created.id)
      folderIdByPathKey.set(pathKey, created.id)
      restoredFolderKeys.add(pathKey)
      parentId = created.id
    }

    return parentId
  }

  if (hasLessonFolders && "lessonFolders" in payload) {
    const sortedFolders = [...payload.lessonFolders].sort(
      (a, b) => a.path.length - b.path.length || a.orderIndex - b.orderIndex
    )
    for (const folder of sortedFolders) {
      await ensureFolderPath(folder.path, {
        orderIndex: folder.orderIndex,
        createdAt: folder.createdAt,
        updatedAt: folder.updatedAt,
      })
    }
  }

  // Lessons
  const lessonIdByCode = new Map<string, string>()
  for (const lesson of payload.lessons) {
    const targetFolderId =
      hasLessonFolders && "folderPath" in lesson && lesson.folderPath
        ? await ensureFolderPath(lesson.folderPath)
        : null

    const saved = await tx.lesson.upsert({
      where: { code: lesson.code },
      create: {
        code: lesson.code,
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        folderId: hasLessonFolders ? targetFolderId : null,
        createdAt: new Date(lesson.createdAt),
        updatedAt: new Date(lesson.updatedAt),
      },
      update: {
        title: lesson.title,
        jlptLevel: lesson.jlptLevel,
        orderIndex: lesson.orderIndex,
        // Bất biến tương thích ngược: Backup learn-kanji v1 ở chế độ merge KHÔNG ghi đè folderId hiện có
        ...(hasLessonFolders ? { folderId: targetFolderId } : {}),
        updatedAt: new Date(lesson.updatedAt),
      },
      select: { id: true },
    })
    lessonIdByCode.set(lesson.code, saved.id)
  }

  // Radicals (2 pass: base trước, gán variantOfId sau)
  const radicalIdBySymbol = new Map<string, string>()
  for (const radical of payload.radicals) {
    const saved = await tx.radical.upsert({
      where: { symbol: radical.symbol },
      create: {
        symbol: radical.symbol,
        nameVi: radical.nameVi,
        meaningVi: radical.meaningVi,
      },
      update: {
        nameVi: radical.nameVi,
        meaningVi: radical.meaningVi,
      },
      select: { id: true },
    })
    radicalIdBySymbol.set(radical.symbol, saved.id)
  }
  for (const radical of payload.radicals) {
    if (!radical.variantOfSymbol) continue
    const selfId = radicalIdBySymbol.get(radical.symbol)
    const parentId = radicalIdBySymbol.get(radical.variantOfSymbol)
    if (!selfId || !parentId || selfId === parentId) continue
    await tx.radical.update({
      where: { id: selfId },
      data: { variantOfId: parentId },
    })
  }

  // Topics
  const topicIdByName = new Map<string, string>()
  for (const topic of payload.topics) {
    const saved = await tx.topic.upsert({
      where: { name: topic.name },
      create: { name: topic.name },
      update: {},
      select: { id: true },
    })
    topicIdByName.set(topic.name, saved.id)
  }

  // Kanjis (bảo toàn isLearned trong merge)
  const existingKanjiLearned = new Map<string, boolean>()
  if (mode === "merge") {
    const existing = await tx.kanji.findMany({
      select: { character: true, isLearned: true },
    })
    for (const row of existing) {
      existingKanjiLearned.set(row.character, row.isLearned)
    }
  }

  const kanjiIdByChar = new Map<string, string>()
  const finalLearnedByChar = new Map<string, boolean>()
  for (const kanji of payload.kanjis) {
    const mergedIsLearned =
      mode === "merge"
        ? (existingKanjiLearned.get(kanji.character) ?? false) ||
          kanji.isLearned
        : kanji.isLearned

    const saved = await tx.kanji.upsert({
      where: { character: kanji.character },
      create: {
        character: kanji.character,
        hanViet: kanji.hanViet,
        meaningVi: kanji.meaningVi,
        mnemonic: kanji.mnemonic,
        jlptLevel: kanji.jlptLevel,
        similarKanjis: kanji.similarKanjis,
        isLearned: mergedIsLearned,
        createdAt: new Date(kanji.createdAt),
        updatedAt: new Date(kanji.updatedAt),
      },
      update: {
        hanViet: kanji.hanViet,
        meaningVi: kanji.meaningVi,
        mnemonic: kanji.mnemonic,
        jlptLevel: kanji.jlptLevel,
        similarKanjis: kanji.similarKanjis,
        isLearned: mergedIsLearned,
        updatedAt: new Date(kanji.updatedAt),
      },
      select: { id: true },
    })
    kanjiIdByChar.set(kanji.character, saved.id)
    finalLearnedByChar.set(kanji.character, mergedIsLearned)
    if (mode === "merge") {
      existingKanjiLearned.set(kanji.character, mergedIsLearned)
    }
  }

  let learnedKanjis = 0
  for (const isLearned of finalLearnedByChar.values()) {
    if (isLearned) learnedKanjis += 1
  }

  // Compounds
  const compoundIdByWord = new Map<string, string>()
  for (const compound of payload.compounds) {
    const saved = await tx.compound.upsert({
      where: { word: compound.word },
      create: {
        word: compound.word,
        hanViet: compound.hanViet,
        meaningVi: compound.meaningVi,
        note: compound.note,
        createdAt: new Date(compound.createdAt),
        updatedAt: new Date(compound.updatedAt),
      },
      update: {
        hanViet: compound.hanViet,
        meaningVi: compound.meaningVi,
        note: compound.note,
        updatedAt: new Date(compound.updatedAt),
      },
      select: { id: true },
    })
    compoundIdByWord.set(compound.word, saved.id)
  }

  // 4 bảng nối Kanji
  const lessonKanjiRows: Prisma.LessonKanjiCreateManyInput[] = []
  const kanjiRadicalRows: Prisma.KanjiRadicalCreateManyInput[] = []
  const primaryRadicalPairsToPromote: Array<{
    kanjiId: string
    radicalId: string
  }> = []
  const kanjiTopicRows: Prisma.KanjiTopicCreateManyInput[] = []

  for (const kanji of payload.kanjis) {
    const kanjiId = kanjiIdByChar.get(kanji.character)
    if (!kanjiId) continue
    for (const link of kanji.lessonLinks) {
      const lessonId = lessonIdByCode.get(link.lessonCode)
      if (!lessonId) continue
      lessonKanjiRows.push({ lessonId, kanjiId, orderIndex: link.orderIndex })
    }
    for (const link of kanji.radicalLinks) {
      const radicalId = radicalIdBySymbol.get(link.radicalSymbol)
      if (!radicalId) continue
      kanjiRadicalRows.push({ kanjiId, radicalId, isPrimary: link.isPrimary })
      if (mode === "merge" && link.isPrimary) {
        primaryRadicalPairsToPromote.push({ kanjiId, radicalId })
      }
    }
    for (const topicName of kanji.topicNames) {
      const topicId = topicIdByName.get(topicName)
      if (!topicId) continue
      kanjiTopicRows.push({ kanjiId, topicId })
    }
  }

  const compoundKanjiRows: Prisma.CompoundKanjiCreateManyInput[] = []
  for (const compound of payload.compounds) {
    const compoundId = compoundIdByWord.get(compound.word)
    if (!compoundId) continue
    for (const link of compound.kanjiLinks) {
      const kanjiId = kanjiIdByChar.get(link.kanjiCharacter)
      if (!kanjiId) continue
      compoundKanjiRows.push({
        compoundId,
        kanjiId,
        position: link.position,
      })
    }
  }

  if (lessonKanjiRows.length > 0) {
    await tx.lessonKanji.createMany({
      data: lessonKanjiRows,
      skipDuplicates: true,
    })
  }
  if (kanjiRadicalRows.length > 0) {
    await tx.kanjiRadical.createMany({
      data: kanjiRadicalRows,
      skipDuplicates: true,
    })
  }
  if (mode === "merge" && primaryRadicalPairsToPromote.length > 0) {
    const existingPrimary = await tx.kanjiRadical.findMany({
      where: { isPrimary: true },
      select: { kanjiId: true, radicalId: true },
    })
    const alreadyPrimary = new Set(
      existingPrimary.map((r) => `${r.kanjiId}:${r.radicalId}`)
    )
    for (const pair of primaryRadicalPairsToPromote) {
      const key = `${pair.kanjiId}:${pair.radicalId}`
      if (alreadyPrimary.has(key)) continue
      await tx.kanjiRadical.updateMany({
        where: {
          kanjiId: pair.kanjiId,
          radicalId: pair.radicalId,
          isPrimary: false,
        },
        data: { isPrimary: true },
      })
      alreadyPrimary.add(key)
    }
  }
  if (kanjiTopicRows.length > 0) {
    await tx.kanjiTopic.createMany({
      data: kanjiTopicRows,
      skipDuplicates: true,
    })
  }
  if (compoundKanjiRows.length > 0) {
    await tx.compoundKanji.createMany({
      data: compoundKanjiRows,
      skipDuplicates: true,
    })
  }

  // QuizSets & QuizQuestions
  const existingQuizIdBySig = new Map<string, string>()
  if (mode === "merge") {
    const existingQuizSets = await tx.quizSet.findMany({
      select: {
        id: true,
        title: true,
        lessonId: true,
        questions: {
          orderBy: { orderIndex: "asc" },
          select: { prompt: true },
        },
      },
    })
    for (const qs of existingQuizSets) {
      existingQuizIdBySig.set(
        buildQuizSetSignature(
          qs.title,
          qs.lessonId,
          qs.questions.map((q) => q.prompt)
        ),
        qs.id
      )
    }
  }

  const quizSetIdByKey = new Map<string, string>()
  let quizSetsCreated = 0
  let quizSetsSkipped = 0
  let quizQuestions = 0

  for (const quizSet of payload.quizSets) {
    const lessonId = quizSet.lessonCode
      ? (lessonIdByCode.get(quizSet.lessonCode) ?? null)
      : null
    const sortedQuestions = [...quizSet.questions].sort(
      (a, b) => a.orderIndex - b.orderIndex
    )
    const signature = buildQuizSetSignature(
      quizSet.title,
      lessonId,
      sortedQuestions.map((q) => q.prompt)
    )

    if (mode === "merge" && existingQuizIdBySig.has(signature)) {
      const existingId = existingQuizIdBySig.get(signature)!
      if (quizSet.key) quizSetIdByKey.set(quizSet.key, existingId)
      quizSetsSkipped += 1
      continue
    }

    const created = await tx.quizSet.create({
      data: {
        title: quizSet.title,
        description: quizSet.description,
        lessonId,
        tags: quizSet.tags,
        createdAt: new Date(quizSet.createdAt),
        updatedAt: new Date(quizSet.updatedAt),
      },
      select: { id: true },
    })

    if (sortedQuestions.length > 0) {
      await tx.quizQuestion.createMany({
        data: sortedQuestions.map((q) => ({
          quizSetId: created.id,
          orderIndex: q.orderIndex,
          prompt: q.prompt,
          hint: q.hint,
          options: q.options as unknown as Prisma.InputJsonValue,
          targetKanjiChar: q.targetKanjiChar,
          targetCompoundWord: q.targetCompoundWord,
          targetKanjiId: q.targetKanjiChar
            ? (kanjiIdByChar.get(q.targetKanjiChar) ?? null)
            : null,
          targetCompoundId: q.targetCompoundWord
            ? (compoundIdByWord.get(q.targetCompoundWord) ?? null)
            : null,
          createdAt: new Date(q.createdAt),
        })),
      })
      quizQuestions += sortedQuestions.length
    }

    existingQuizIdBySig.set(signature, created.id)
    if (quizSet.key) quizSetIdByKey.set(quizSet.key, created.id)
    quizSetsCreated += 1
  }

  return {
    lessonFolders: restoredFolderKeys.size,
    lessons: lessonIdByCode.size,
    radicals: radicalIdBySymbol.size,
    topics: topicIdByName.size,
    kanjis: kanjiIdByChar.size,
    learnedKanjis,
    compounds: compoundIdByWord.size,
    quizSetsCreated,
    quizSetsSkipped,
    quizQuestions,
    lessonIdByCode,
    kanjiIdByChar,
    compoundIdByWord,
    quizSetIdByKey,
  }
}

async function upsertSrsProgressItemTx(
  tx: Prisma.TransactionClient,
  mode: BackupRestoreMode,
  item: {
    itemType: "CARD" | "KANJI" | "COMPOUND"
    cardId: string | null
    kanjiId: string | null
    compoundId: string | null
    status: "New" | "Learning" | "Review" | "Mastered"
    ease: number
    intervalDays: number
    repetitions: number
    lapses: number
    correctCount: number
    incorrectCount: number
    dueAt: Date
    lastReviewedAt: Date | null
    createdAt: Date
    updatedAt: Date
  },
  existingLastReviewedByKey: Map<string, Date | null>
): Promise<boolean> {
  const targetKey =
    item.itemType === "CARD"
      ? `CARD:${item.cardId}`
      : item.itemType === "KANJI"
        ? `KANJI:${item.kanjiId}`
        : `COMPOUND:${item.compoundId}`

  if (mode === "merge") {
    const existingLastReviewed = existingLastReviewedByKey.get(targetKey)
    if (
      existingLastReviewed &&
      (!item.lastReviewedAt || existingLastReviewed > item.lastReviewedAt)
    ) {
      return false
    }
  }

  const where =
    item.itemType === "CARD"
      ? { cardId: item.cardId! }
      : item.itemType === "KANJI"
        ? { kanjiId: item.kanjiId! }
        : { compoundId: item.compoundId! }

  await tx.srsProgress.upsert({
    where,
    create: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      status: item.status,
      ease: Math.max(MIN_EASE, item.ease),
      intervalDays: Math.max(0, item.intervalDays),
      repetitions: Math.max(0, item.repetitions),
      lapses: Math.max(0, item.lapses),
      correctCount: Math.max(0, item.correctCount),
      incorrectCount: Math.max(0, item.incorrectCount),
      dueAt: item.dueAt,
      lastReviewedAt: item.lastReviewedAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    },
    update: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      status: item.status,
      ease: Math.max(MIN_EASE, item.ease),
      intervalDays: Math.max(0, item.intervalDays),
      repetitions: Math.max(0, item.repetitions),
      lapses: Math.max(0, item.lapses),
      correctCount: Math.max(0, item.correctCount),
      incorrectCount: Math.max(0, item.incorrectCount),
      dueAt: item.dueAt,
      lastReviewedAt: item.lastReviewedAt,
      updatedAt: item.updatedAt,
    },
  })

  if (mode === "merge") {
    existingLastReviewedByKey.set(targetKey, item.lastReviewedAt)
  }
  return true
}

type MistakeState = {
  wrongCount: number
  lastWrongAt: Date
  status: "ACTIVE" | "MASTERED"
}

async function loadExistingSrsMap(
  tx: Prisma.TransactionClient
): Promise<Map<string, Date | null>> {
  const rows = await tx.srsProgress.findMany({
    select: {
      itemType: true,
      cardId: true,
      kanjiId: true,
      compoundId: true,
      lastReviewedAt: true,
    },
  })
  const map = new Map<string, Date | null>()
  for (const row of rows) {
    const key =
      row.itemType === "CARD"
        ? `CARD:${row.cardId}`
        : row.itemType === "KANJI"
          ? `KANJI:${row.kanjiId}`
          : `COMPOUND:${row.compoundId}`
    map.set(key, row.lastReviewedAt)
  }
  return map
}

async function loadExistingMistakeMap(
  tx: Prisma.TransactionClient
): Promise<Map<string, MistakeState>> {
  const rows = await tx.mistakeBank.findMany({
    select: {
      itemType: true,
      cardId: true,
      kanjiId: true,
      compoundId: true,
      wrongCount: true,
      lastWrongAt: true,
      status: true,
    },
  })
  const map = new Map<string, MistakeState>()
  for (const row of rows) {
    const key =
      row.itemType === "CARD"
        ? `CARD:${row.cardId}`
        : row.itemType === "KANJI"
          ? `KANJI:${row.kanjiId}`
          : `COMPOUND:${row.compoundId}`
    map.set(key, {
      wrongCount: row.wrongCount,
      lastWrongAt: row.lastWrongAt,
      status: row.status,
    })
  }
  return map
}

async function upsertMistakeItemTx(
  tx: Prisma.TransactionClient,
  mode: BackupRestoreMode,
  item: {
    itemType: "CARD" | "KANJI" | "COMPOUND"
    cardId: string | null
    kanjiId: string | null
    compoundId: string | null
    wrongCount: number
    lastWrongAt: Date
    status: "ACTIVE" | "MASTERED"
    createdAt?: Date
    updatedAt?: Date
  },
  existingMap: Map<string, MistakeState>
) {
  const targetKey =
    item.itemType === "CARD"
      ? `CARD:${item.cardId}`
      : item.itemType === "KANJI"
        ? `KANJI:${item.kanjiId}`
        : `COMPOUND:${item.compoundId}`

  let nextWrongCount = item.wrongCount
  let nextLastWrongAt = item.lastWrongAt
  let nextStatus: "ACTIVE" | "MASTERED" = item.status

  if (mode === "merge") {
    const existing = existingMap.get(targetKey)
    if (existing) {
      nextWrongCount = Math.max(existing.wrongCount, item.wrongCount)
      const incomingTime = item.lastWrongAt.getTime()
      const existingTime = existing.lastWrongAt.getTime()
      if (incomingTime > existingTime) {
        nextLastWrongAt = item.lastWrongAt
        nextStatus = item.status
      } else if (incomingTime < existingTime) {
        nextLastWrongAt = existing.lastWrongAt
        nextStatus = existing.status
      } else {
        nextLastWrongAt = existing.lastWrongAt
        nextStatus =
          existing.status === "ACTIVE" || item.status === "ACTIVE"
            ? "ACTIVE"
            : "MASTERED"
      }
    }
  }

  const where =
    item.itemType === "CARD"
      ? { cardId: item.cardId! }
      : item.itemType === "KANJI"
        ? { kanjiId: item.kanjiId! }
        : { compoundId: item.compoundId! }

  await tx.mistakeBank.upsert({
    where,
    create: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
      ...(item.createdAt ? { createdAt: item.createdAt } : {}),
      ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    },
    update: {
      itemType: item.itemType,
      cardId: item.itemType === "CARD" ? item.cardId : null,
      kanjiId: item.itemType === "KANJI" ? item.kanjiId : null,
      compoundId: item.itemType === "COMPOUND" ? item.compoundId : null,
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
      ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
    },
  })

  if (mode === "merge") {
    existingMap.set(targetKey, {
      wrongCount: nextWrongCount,
      lastWrongAt: nextLastWrongAt,
      status: nextStatus,
    })
  }
}

async function restoreUnifiedV3Tx(
  tx: Prisma.TransactionClient,
  payload: UnifiedBackupPayloadV3,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  // 1. AppSettings
  let settingsRestored = false
  if (payload.settings) {
    const s = payload.settings
    const customShortcutsValue =
      s.customShortcuts === null
        ? Prisma.JsonNull
        : (s.customShortcuts as Prisma.InputJsonValue)

    if (mode === "replace") {
      await tx.appSettings.upsert({
        where: { id: APP_SETTINGS_ID },
        create: {
          id: APP_SETTINGS_ID,
          theme: s.theme,
          fontSize: s.fontSize,
          japaneseFont: s.japaneseFont,
          dailyCardTarget: s.dailyCardTarget,
          dailyTimeTarget: s.dailyTimeTarget,
          currentStreak: s.currentStreak,
          longestStreak: s.longestStreak,
          lastStudyDate: s.lastStudyDate,
          autoPlayAudio: s.autoPlayAudio,
          ttsRate: s.ttsRate,
          ttsVoice: s.ttsVoice,
          keyboardShortcuts: s.keyboardShortcuts,
          requeueHardEnabled: s.requeueHardEnabled,
          customShortcuts: customShortcutsValue,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
        },
        update: {
          theme: s.theme,
          fontSize: s.fontSize,
          japaneseFont: s.japaneseFont,
          dailyCardTarget: s.dailyCardTarget,
          dailyTimeTarget: s.dailyTimeTarget,
          currentStreak: s.currentStreak,
          longestStreak: s.longestStreak,
          lastStudyDate: s.lastStudyDate,
          autoPlayAudio: s.autoPlayAudio,
          ttsRate: s.ttsRate,
          ttsVoice: s.ttsVoice,
          keyboardShortcuts: s.keyboardShortcuts,
          requeueHardEnabled: s.requeueHardEnabled,
          customShortcuts: customShortcutsValue,
          updatedAt: new Date(s.updatedAt),
        },
      })
      settingsRestored = true
    } else {
      const existingSettings = await tx.appSettings.findUnique({
        where: { id: APP_SETTINGS_ID },
      })
      if (!existingSettings) {
        await tx.appSettings.create({
          data: {
            id: APP_SETTINGS_ID,
            theme: s.theme,
            fontSize: s.fontSize,
            japaneseFont: s.japaneseFont,
            dailyCardTarget: s.dailyCardTarget,
            dailyTimeTarget: s.dailyTimeTarget,
            currentStreak: s.currentStreak,
            longestStreak: s.longestStreak,
            lastStudyDate: s.lastStudyDate,
            autoPlayAudio: s.autoPlayAudio,
            ttsRate: s.ttsRate,
            ttsVoice: s.ttsVoice,
            keyboardShortcuts: s.keyboardShortcuts,
            requeueHardEnabled: s.requeueHardEnabled,
            customShortcuts: customShortcutsValue,
          },
        })
        settingsRestored = true
      } else {
        const nextLongest = Math.max(
          existingSettings.longestStreak,
          s.longestStreak
        )
        const existingDate = existingSettings.lastStudyDate ?? ""
        const incomingDate = s.lastStudyDate ?? ""
        const useIncomingStreak = incomingDate > existingDate
        await tx.appSettings.update({
          where: { id: APP_SETTINGS_ID },
          data: {
            longestStreak: nextLongest,
            ...(useIncomingStreak
              ? {
                  currentStreak: s.currentStreak,
                  lastStudyDate: s.lastStudyDate,
                }
              : {}),
          },
        })
        settingsRestored = true
      }
    }
  } else if (mode === "replace") {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: { id: APP_SETTINGS_ID },
      update: {},
    })
  }

  // 2. Tags
  const tagIdByName = new Map<string, string>()
  for (const tag of payload.tags) {
    const saved = await tx.tag.upsert({
      where: { name: tag.name },
      create: {
        name: tag.name,
        color: tag.color,
        createdAt: new Date(tag.createdAt),
        updatedAt: new Date(tag.updatedAt),
      },
      update: mode === "replace" ? { color: tag.color } : {},
      select: { id: true },
    })
    tagIdByName.set(tag.name, saved.id)
  }

  // 3. Vocab Folders (cha -> con)
  const folderIdByKey = new Map<string, string>()
  const folderIdBySiblingKey = new Map<string, string>()
  if (mode === "merge") {
    const existingFolders = await tx.folder.findMany({
      select: { id: true, name: true, parentId: true },
    })
    for (const f of existingFolders) {
      folderIdBySiblingKey.set(buildSiblingKey(f.parentId, f.name), f.id)
    }
  }

  const ensureVocabFolderPath = async (
    segments: readonly string[],
    leafMeta?: {
      description: string | null
      order: number
      createdAt: string
      updatedAt: string
    }
  ): Promise<string | null> => {
    const normalized = segments.map((s) => s.trim()).filter(Boolean)
    if (normalized.length === 0) return null
    let parentId: string | null = null
    for (let i = 0; i < normalized.length; i++) {
      const seg = normalized[i]!
      const isLeaf = i === normalized.length - 1
      const siblingKey = buildSiblingKey(parentId, seg)
      const existingId = folderIdBySiblingKey.get(siblingKey)
      if (existingId && (mode === "merge" || !isLeaf)) {
        parentId = existingId
        continue
      }
      const created: { id: string } = await tx.folder.create({
        data: {
          name: seg,
          parentId,
          description: isLeaf && leafMeta ? leafMeta.description : null,
          order: isLeaf && leafMeta ? leafMeta.order : 0,
          ...(isLeaf && leafMeta
            ? {
                createdAt: new Date(leafMeta.createdAt),
                updatedAt: new Date(leafMeta.updatedAt),
              }
            : {}),
        },
        select: { id: true },
      })
      folderIdBySiblingKey.set(siblingKey, created.id)
      parentId = created.id
    }
    return parentId
  }

  const sortedVocabFolders = [...payload.folders].sort(
    (a, b) => a.path.length - b.path.length || a.order - b.order
  )
  for (const folder of sortedVocabFolders) {
    const folderId = await ensureVocabFolderPath(folder.path, {
      description: folder.description,
      order: folder.order,
      createdAt: folder.createdAt,
      updatedAt: folder.updatedAt,
    })
    if (folderId) {
      folderIdByKey.set(folder.key, folderId)
    }
  }

  // 4. StudySets, Cards & CardTags
  const existingSetIdBySibling = new Map<string, string>()
  const existingCardsByIdentity = new Map<string, string>()
  if (mode === "merge") {
    const existingSets = await tx.studySet.findMany({
      select: {
        id: true,
        name: true,
        folderId: true,
        cards: {
          select: { id: true, term: true, reading: true, definition: true },
        },
      },
    })
    for (const s of existingSets) {
      existingSetIdBySibling.set(buildSiblingKey(s.folderId, s.name), s.id)
      for (const c of s.cards) {
        existingCardsByIdentity.set(
          buildCardIdentityKey(s.id, c.term, c.reading, c.definition),
          c.id
        )
      }
    }
  }

  const studySetIdByKey = new Map<string, string>()
  const cardIdByRefKey = new Map<string, string>()
  const cardIdByFallbackKey = new Map<string, string>()
  let studySetsCreated = 0
  let studySetsMerged = 0
  let cardsCreated = 0
  let cardsMerged = 0

  for (const setItem of payload.studySets) {
    const folderId =
      (setItem.folderKey ? folderIdByKey.get(setItem.folderKey) : undefined) ??
      (setItem.folderPath
        ? await ensureVocabFolderPath(setItem.folderPath)
        : null) ??
      null

    const siblingKey = buildSiblingKey(folderId, setItem.name)
    let studySetId =
      mode === "merge" ? existingSetIdBySibling.get(siblingKey) : undefined

    if (studySetId) {
      studySetsMerged += 1
    } else {
      const createdSet = await tx.studySet.create({
        data: {
          name: setItem.name,
          description: setItem.description,
          sourceLanguage: setItem.sourceLanguage,
          targetLanguage: setItem.targetLanguage,
          folderId,
          cardCount: setItem.cards.length,
          createdAt: new Date(setItem.createdAt),
          updatedAt: new Date(setItem.updatedAt),
        },
        select: { id: true },
      })
      studySetId = createdSet.id
      existingSetIdBySibling.set(siblingKey, studySetId)
      studySetsCreated += 1
    }

    studySetIdByKey.set(setItem.key, studySetId)

    const cardTagRows: Prisma.CardTagCreateManyInput[] = []
    for (const card of setItem.cards) {
      const identityKey = buildCardIdentityKey(
        studySetId,
        card.term,
        card.reading,
        card.definition
      )
      let cardId =
        mode === "merge" ? existingCardsByIdentity.get(identityKey) : undefined

      if (cardId) {
        cardsMerged += 1
      } else {
        const createdCard = await tx.card.create({
          data: {
            studySetId,
            term: card.term,
            reading: card.reading,
            definition: card.definition,
            example: card.example,
            exampleTranslation: card.exampleTranslation,
            imageUrl: card.imageUrl,
            audioUrl: card.audioUrl,
            note: card.note,
            jlptLevel: card.jlptLevel,
            wordType: card.wordType,
            order: card.order,
            createdAt: new Date(card.createdAt),
            updatedAt: new Date(card.updatedAt),
          },
          select: { id: true },
        })
        cardId = createdCard.id
        existingCardsByIdentity.set(identityKey, cardId)
        cardsCreated += 1
      }

      cardIdByRefKey.set(
        `${setItem.key}\u0000${card.order}\u0000${card.term}`,
        cardId
      )
      cardIdByFallbackKey.set(
        `${setItem.key}\u0000${card.term.trim()}\u0000${card.reading.trim()}`,
        cardId
      )

      for (const rawTagName of card.tagNames) {
        const tagName = rawTagName.trim()
        if (!tagName) continue
        let tagId = tagIdByName.get(tagName)
        if (!tagId) {
          const createdTag = await tx.tag.upsert({
            where: { name: tagName },
            create: { name: tagName, color: "#3B82F6" },
            update: {},
            select: { id: true },
          })
          tagId = createdTag.id
          tagIdByName.set(tagName, tagId)
        }
        cardTagRows.push({ cardId, tagId })
      }
    }

    if (cardTagRows.length > 0) {
      await tx.cardTag.createMany({
        data: cardTagRows,
        skipDuplicates: true,
      })
    }

    if (mode === "merge") {
      const actualCount = await tx.card.count({ where: { studySetId } })
      await tx.studySet.update({
        where: { id: studySetId },
        data: { cardCount: actualCount },
      })
    }
  }

  // 5. Kanji section (12 bảng)
  const kanjiStats = await restoreKanjiSectionTx(tx, payload, mode, true)

  // 6. StudySessions
  const existingSessionSigs = new Set<string>()
  if (mode === "merge") {
    const existingSessions = await tx.studySession.findMany({
      select: {
        domain: true,
        mode: true,
        startedAt: true,
        studySetId: true,
        lessonId: true,
        quizSetId: true,
        totalCards: true,
        correctCards: true,
      },
    })
    for (const ss of existingSessions) {
      existingSessionSigs.add(
        buildStudySessionSignature({
          domain: ss.domain,
          mode: ss.mode,
          startedAtIso: ss.startedAt.toISOString(),
          studySetId: ss.studySetId,
          lessonId: ss.lessonId,
          quizSetId: ss.quizSetId,
          totalCards: ss.totalCards,
          correctCards: ss.correctCards,
        })
      )
    }
  }

  let studySessionsCreated = 0
  let studySessionsSkipped = 0
  for (const ss of payload.studySessions) {
    const studySetId = ss.studySetKey
      ? (studySetIdByKey.get(ss.studySetKey) ?? null)
      : null
    const lessonId = ss.lessonCode
      ? (kanjiStats.lessonIdByCode.get(ss.lessonCode) ?? null)
      : null
    const quizSetId = ss.quizSetKey
      ? (kanjiStats.quizSetIdByKey.get(ss.quizSetKey) ?? null)
      : null
    const startedAt = new Date(ss.startedAt)
    const sig = buildStudySessionSignature({
      domain: ss.domain,
      mode: ss.mode,
      startedAtIso: startedAt.toISOString(),
      studySetId,
      lessonId,
      quizSetId,
      totalCards: ss.totalCards,
      correctCards: ss.correctCards,
    })

    if (mode === "merge" && existingSessionSigs.has(sig)) {
      studySessionsSkipped += 1
      continue
    }

    await tx.studySession.create({
      data: {
        domain: ss.domain,
        mode: ss.mode,
        studySetId,
        lessonId,
        quizSetId,
        scopeLabel: ss.scopeLabel,
        startedAt,
        endedAt: ss.endedAt ? new Date(ss.endedAt) : null,
        duration: ss.duration,
        totalCards: ss.totalCards,
        correctCards: ss.correctCards,
        incorrectCards: ss.incorrectCards,
        score: ss.score,
        createdAt: new Date(ss.createdAt),
      },
    })
    existingSessionSigs.add(sig)
    studySessionsCreated += 1
  }

  // 7. DailyStats
  let dailyStatsUpserted = 0
  for (const ds of payload.dailyStats) {
    if (mode === "merge") {
      const existing = await tx.dailyStats.findUnique({
        where: { date: ds.date },
      })
      if (existing) {
        const nextVocab = Math.max(existing.vocabStudied, ds.vocabStudied)
        const nextKanji = Math.max(existing.kanjiStudied, ds.kanjiStudied)
        await tx.dailyStats.update({
          where: { date: ds.date },
          data: {
            vocabStudied: nextVocab,
            kanjiStudied: nextKanji,
            cardsStudied: Math.max(
              existing.cardsStudied,
              ds.cardsStudied,
              nextVocab + nextKanji
            ),
            cardsCorrect: Math.max(existing.cardsCorrect, ds.cardsCorrect),
            cardsIncorrect: Math.max(
              existing.cardsIncorrect,
              ds.cardsIncorrect
            ),
            timeSpent: Math.max(existing.timeSpent, ds.timeSpent),
            newCardsSeen: Math.max(existing.newCardsSeen, ds.newCardsSeen),
            reviewCards: Math.max(existing.reviewCards, ds.reviewCards),
            streak: Math.max(existing.streak, ds.streak),
          },
        })
        dailyStatsUpserted += 1
        continue
      }
    }

    await tx.dailyStats.upsert({
      where: { date: ds.date },
      create: {
        date: ds.date,
        cardsStudied: ds.cardsStudied,
        vocabStudied: ds.vocabStudied,
        kanjiStudied: ds.kanjiStudied,
        cardsCorrect: ds.cardsCorrect,
        cardsIncorrect: ds.cardsIncorrect,
        timeSpent: ds.timeSpent,
        newCardsSeen: ds.newCardsSeen,
        reviewCards: ds.reviewCards,
        streak: ds.streak,
        createdAt: new Date(ds.createdAt),
        updatedAt: new Date(ds.updatedAt),
      },
      update: {
        cardsStudied: ds.cardsStudied,
        vocabStudied: ds.vocabStudied,
        kanjiStudied: ds.kanjiStudied,
        cardsCorrect: ds.cardsCorrect,
        cardsIncorrect: ds.cardsIncorrect,
        timeSpent: ds.timeSpent,
        newCardsSeen: ds.newCardsSeen,
        reviewCards: ds.reviewCards,
        streak: ds.streak,
        updatedAt: new Date(ds.updatedAt),
      },
    })
    dailyStatsUpserted += 1
  }

  // 8. SrsProgress (CARD, KANJI, COMPOUND)
  const existingSrsMap =
    mode === "merge"
      ? await loadExistingSrsMap(tx)
      : new Map<string, Date | null>()
  let srsProgressUpserted = 0
  let srsProgressSkipped = 0

  for (const item of payload.srsProgress) {
    const cardId =
      item.itemType === "CARD" && item.cardRef
        ? (cardIdByRefKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.order}\u0000${item.cardRef.term}`
          ) ??
          cardIdByFallbackKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.term.trim()}\u0000${(item.cardRef.reading ?? "").trim()}`
          ) ??
          null)
        : null
    const kanjiId =
      item.itemType === "KANJI" && item.kanjiCharacter
        ? (kanjiStats.kanjiIdByChar.get(item.kanjiCharacter) ?? null)
        : null
    const compoundId =
      item.itemType === "COMPOUND" && item.compoundWord
        ? (kanjiStats.compoundIdByWord.get(item.compoundWord) ?? null)
        : null

    if (
      (item.itemType === "CARD" && !cardId) ||
      (item.itemType === "KANJI" && !kanjiId) ||
      (item.itemType === "COMPOUND" && !compoundId)
    ) {
      continue
    }

    const updated = await upsertSrsProgressItemTx(
      tx,
      mode,
      {
        itemType: item.itemType,
        cardId,
        kanjiId,
        compoundId,
        status: item.status,
        ease: item.ease,
        intervalDays: item.intervalDays,
        repetitions: item.repetitions,
        lapses: item.lapses,
        correctCount: item.correctCount,
        incorrectCount: item.incorrectCount,
        dueAt: new Date(item.dueAt),
        lastReviewedAt: item.lastReviewedAt
          ? new Date(item.lastReviewedAt)
          : null,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      },
      existingSrsMap
    )
    if (updated) srsProgressUpserted += 1
    else srsProgressSkipped += 1
  }

  // 9. MistakeBank (CARD, KANJI, COMPOUND)
  const existingMistakeMap =
    mode === "merge"
      ? await loadExistingMistakeMap(tx)
      : new Map<string, MistakeState>()
  let mistakeBankUpserted = 0

  for (const item of payload.mistakeBank) {
    const cardId =
      item.itemType === "CARD" && item.cardRef
        ? (cardIdByRefKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.order}\u0000${item.cardRef.term}`
          ) ??
          cardIdByFallbackKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.term.trim()}\u0000${(item.cardRef.reading ?? "").trim()}`
          ) ??
          null)
        : null
    const kanjiId =
      item.itemType === "KANJI" && item.kanjiCharacter
        ? (kanjiStats.kanjiIdByChar.get(item.kanjiCharacter) ?? null)
        : null
    const compoundId =
      item.itemType === "COMPOUND" && item.compoundWord
        ? (kanjiStats.compoundIdByWord.get(item.compoundWord) ?? null)
        : null

    if (
      (item.itemType === "CARD" && !cardId) ||
      (item.itemType === "KANJI" && !kanjiId) ||
      (item.itemType === "COMPOUND" && !compoundId)
    ) {
      continue
    }

    await upsertMistakeItemTx(
      tx,
      mode,
      {
        itemType: item.itemType,
        cardId,
        kanjiId,
        compoundId,
        wrongCount: item.wrongCount,
        lastWrongAt: new Date(item.lastWrongAt),
        status: item.status,
        createdAt: item.createdAt ? new Date(item.createdAt) : undefined,
        updatedAt: item.updatedAt ? new Date(item.updatedAt) : undefined,
      },
      existingMistakeMap
    )
    mistakeBankUpserted += 1
  }

  return {
    source: "nihongo-v3",
    formatLabel: BACKUP_SOURCE_LABELS["nihongo-v3"],
    mode,
    settingsRestored,
    dailyStatsUpserted,
    studySessionsCreated,
    studySessionsSkipped,
    folders: folderIdByKey.size,
    studySetsCreated,
    studySetsMerged,
    cardsCreated,
    cardsMerged,
    tags: tagIdByName.size,
    lessonFolders: kanjiStats.lessonFolders,
    lessons: kanjiStats.lessons,
    radicals: kanjiStats.radicals,
    topics: kanjiStats.topics,
    kanjis: kanjiStats.kanjis,
    learnedKanjis: kanjiStats.learnedKanjis,
    compounds: kanjiStats.compounds,
    quizSetsCreated: kanjiStats.quizSetsCreated,
    quizSetsSkipped: kanjiStats.quizSetsSkipped,
    quizQuestions: kanjiStats.quizQuestions,
    srsProgressUpserted,
    srsProgressSkipped,
    mistakeBankUpserted,
  }
}

async function restoreLearnKanjiLegacyTx(
  tx: Prisma.TransactionClient,
  document: Extract<
    ParsedBackupDocument,
    { source: "learn-kanji-v1" | "learn-kanji-v2" }
  >,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  const payload = document.payload
  const hasLessonFolders = document.source === "learn-kanji-v2"

  if (mode === "replace") {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: { id: APP_SETTINGS_ID },
      update: {},
    })
  }

  const kanjiStats = await restoreKanjiSectionTx(
    tx,
    payload,
    mode,
    hasLessonFolders
  )

  const existingSrsMap =
    mode === "merge"
      ? await loadExistingSrsMap(tx)
      : new Map<string, Date | null>()
  let srsProgressUpserted = 0
  let srsProgressSkipped = 0

  for (const item of payload.flashcardSrs) {
    const isKanji = item.itemType === "KANJI"
    const kanjiId =
      isKanji && item.kanjiCharacter
        ? (kanjiStats.kanjiIdByChar.get(item.kanjiCharacter) ?? null)
        : null
    const compoundId =
      !isKanji && item.compoundWord
        ? (kanjiStats.compoundIdByWord.get(item.compoundWord) ?? null)
        : null

    if (isKanji ? !kanjiId : !compoundId) continue

    const lastReviewedAt = item.lastReviewedAt
      ? new Date(item.lastReviewedAt)
      : null
    const status = deriveCardStatus({
      repetitions: item.repetitions,
      intervalDays: item.intervalDays,
      lastReviewedAt,
    })

    const updated = await upsertSrsProgressItemTx(
      tx,
      mode,
      {
        itemType: item.itemType,
        cardId: null,
        kanjiId,
        compoundId,
        status,
        ease: item.ease,
        intervalDays: item.intervalDays,
        repetitions: item.repetitions,
        lapses: item.lapses,
        correctCount: item.repetitions,
        incorrectCount: item.lapses,
        dueAt: new Date(item.dueAt),
        lastReviewedAt,
        createdAt: new Date(item.createdAt),
        updatedAt: new Date(item.updatedAt),
      },
      existingSrsMap
    )
    if (updated) srsProgressUpserted += 1
    else srsProgressSkipped += 1
  }

  const existingMistakeMap =
    mode === "merge"
      ? await loadExistingMistakeMap(tx)
      : new Map<string, MistakeState>()
  let mistakeBankUpserted = 0

  for (const item of payload.mistakeBank) {
    const isKanji = item.itemType === "KANJI"
    const kanjiId =
      isKanji && item.kanjiCharacter
        ? (kanjiStats.kanjiIdByChar.get(item.kanjiCharacter) ?? null)
        : null
    const compoundId =
      !isKanji && item.compoundWord
        ? (kanjiStats.compoundIdByWord.get(item.compoundWord) ?? null)
        : null
    if (isKanji ? !kanjiId : !compoundId) continue

    await upsertMistakeItemTx(
      tx,
      mode,
      {
        itemType: item.itemType,
        cardId: null,
        kanjiId,
        compoundId,
        wrongCount: item.wrongCount,
        lastWrongAt: new Date(item.lastWrongAt),
        status: item.status,
      },
      existingMistakeMap
    )
    mistakeBankUpserted += 1
  }

  return {
    source: document.source,
    formatLabel: BACKUP_SOURCE_LABELS[document.source],
    mode,
    settingsRestored: false,
    dailyStatsUpserted: 0,
    studySessionsCreated: 0,
    studySessionsSkipped: 0,
    folders: 0,
    studySetsCreated: 0,
    studySetsMerged: 0,
    cardsCreated: 0,
    cardsMerged: 0,
    tags: 0,
    lessonFolders: kanjiStats.lessonFolders,
    lessons: kanjiStats.lessons,
    radicals: kanjiStats.radicals,
    topics: kanjiStats.topics,
    kanjis: kanjiStats.kanjis,
    learnedKanjis: kanjiStats.learnedKanjis,
    compounds: kanjiStats.compounds,
    quizSetsCreated: kanjiStats.quizSetsCreated,
    quizSetsSkipped: kanjiStats.quizSetsSkipped,
    quizQuestions: kanjiStats.quizQuestions,
    srsProgressUpserted,
    srsProgressSkipped,
    mistakeBankUpserted,
  }
}

async function restoreNihoMemoLegacyTx(
  tx: Prisma.TransactionClient,
  payload: NihoMemoBackupPayload,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  // 1. Map user.settings + userGoal -> AppSettings
  let settingsRestored = false
  const rawSettings =
    payload.user?.settings &&
    typeof payload.user.settings === "object" &&
    !Array.isArray(payload.user.settings)
      ? (payload.user.settings as Record<string, unknown>)
      : null
  const goal = payload.userGoal ?? null

  if (rawSettings || goal) {
    const incomingData: Prisma.AppSettingsUpdateInput = {}
    if (rawSettings) {
      if (typeof rawSettings.theme === "string") {
        incomingData.theme = normalizeThemeMode(rawSettings.theme)
      }
      if (typeof rawSettings.fontSize === "string") {
        incomingData.fontSize = normalizeFontSize(rawSettings.fontSize)
      }
      if (typeof rawSettings.japaneseFont === "string") {
        incomingData.japaneseFont = normalizeJapaneseFont(
          rawSettings.japaneseFont
        )
      }
      if (typeof rawSettings.autoPlayAudio === "boolean") {
        incomingData.autoPlayAudio = rawSettings.autoPlayAudio
      }
      if (
        typeof rawSettings.ttsRate === "number" &&
        Number.isFinite(rawSettings.ttsRate)
      ) {
        incomingData.ttsRate = clampNumber(
          rawSettings.ttsRate,
          TTS_RATE_MIN,
          TTS_RATE_MAX
        )
      }
      if (typeof rawSettings.ttsVoice === "string") {
        incomingData.ttsVoice = rawSettings.ttsVoice
      }
      if (typeof rawSettings.keyboardShortcuts === "boolean") {
        incomingData.keyboardShortcuts = rawSettings.keyboardShortcuts
      }
      if (typeof rawSettings.requeueHardEnabled === "boolean") {
        incomingData.requeueHardEnabled = rawSettings.requeueHardEnabled
      }
    }

    const goalCardTarget = goal
      ? clampNumber(
          Math.round(goal.dailyCardTarget),
          DAILY_CARD_TARGET_MIN,
          DAILY_CARD_TARGET_MAX
        )
      : undefined
    const goalTimeTarget = goal
      ? clampNumber(
          Math.round(goal.dailyTimeTarget),
          DAILY_TIME_TARGET_MIN,
          DAILY_TIME_TARGET_MAX
        )
      : undefined
    const goalLastStudyDate = parseDateToDateKey(goal?.lastStudyDate)

    if (mode === "replace") {
      await tx.appSettings.upsert({
        where: { id: APP_SETTINGS_ID },
        create: {
          id: APP_SETTINGS_ID,
          ...incomingData,
          ...(goalCardTarget !== undefined
            ? { dailyCardTarget: goalCardTarget }
            : {}),
          ...(goalTimeTarget !== undefined
            ? { dailyTimeTarget: goalTimeTarget }
            : {}),
          ...(goal
            ? {
                currentStreak: Math.max(0, goal.currentStreak),
                longestStreak: Math.max(0, goal.longestStreak),
                lastStudyDate: goalLastStudyDate,
              }
            : {}),
        } as Prisma.AppSettingsCreateInput,
        update: {
          ...incomingData,
          ...(goalCardTarget !== undefined
            ? { dailyCardTarget: goalCardTarget }
            : {}),
          ...(goalTimeTarget !== undefined
            ? { dailyTimeTarget: goalTimeTarget }
            : {}),
          ...(goal
            ? {
                currentStreak: Math.max(0, goal.currentStreak),
                longestStreak: Math.max(0, goal.longestStreak),
                lastStudyDate: goalLastStudyDate,
              }
            : {}),
        },
      })
      settingsRestored = true
    } else {
      const existing = await tx.appSettings.findUnique({
        where: { id: APP_SETTINGS_ID },
      })
      if (!existing) {
        await tx.appSettings.create({
          data: {
            id: APP_SETTINGS_ID,
            ...incomingData,
            ...(goalCardTarget !== undefined
              ? { dailyCardTarget: goalCardTarget }
              : {}),
            ...(goalTimeTarget !== undefined
              ? { dailyTimeTarget: goalTimeTarget }
              : {}),
            ...(goal
              ? {
                  currentStreak: Math.max(0, goal.currentStreak),
                  longestStreak: Math.max(0, goal.longestStreak),
                  lastStudyDate: goalLastStudyDate,
                }
              : {}),
          } as Prisma.AppSettingsCreateInput,
        })
        settingsRestored = true
      } else {
        const existingDate = existing.lastStudyDate ?? ""
        const incomingDate = goalLastStudyDate ?? ""
        const useIncomingStreak = Boolean(goal) && incomingDate > existingDate
        await tx.appSettings.update({
          where: { id: APP_SETTINGS_ID },
          data: {
            ...(goal
              ? {
                  longestStreak: Math.max(
                    existing.longestStreak,
                    goal.longestStreak
                  ),
                  ...(useIncomingStreak
                    ? {
                        currentStreak: Math.max(0, goal.currentStreak),
                        lastStudyDate: goalLastStudyDate,
                      }
                    : {}),
                }
              : {}),
          },
        })
        settingsRestored = true
      }
    }
  } else if (mode === "replace") {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: { id: APP_SETTINGS_ID },
      update: {},
    })
  }

  // 2. Tags
  const tagIdByName = new Map<string, string>()
  for (const tag of payload.tags) {
    const cleaned = tag.name.trim().replace(/^#/, "")
    if (!cleaned) continue
    const saved = await tx.tag.upsert({
      where: { name: cleaned },
      create: { name: cleaned, color: tag.color || "#3B82F6" },
      update: mode === "replace" ? { color: tag.color || "#3B82F6" } : {},
      select: { id: true },
    })
    tagIdByName.set(cleaned, saved.id)
  }

  // 3. Folders (topological cha -> con có bảo vệ cycle)
  const folderIdMap = new Map<string, string>()
  const existingFolderBySibling = new Map<string, string>()
  if (mode === "merge") {
    const existingFolders = await tx.folder.findMany({
      select: { id: true, name: true, parentId: true },
    })
    for (const f of existingFolders) {
      existingFolderBySibling.set(buildSiblingKey(f.parentId, f.name), f.id)
    }
  }

  const pendingFolders = [...payload.folders]
  const knownLegacyIds = new Set(payload.folders.map((f) => f.id))
  const maxPasses = Math.max(1, pendingFolders.length + 2)
  let pass = 0

  while (pendingFolders.length > 0 && pass < maxPasses) {
    pass += 1
    const deferred: typeof pendingFolders = []
    for (const folder of pendingFolders) {
      const hasValidParent =
        Boolean(folder.parentId) &&
        knownLegacyIds.has(folder.parentId!) &&
        folder.parentId !== folder.id
      if (hasValidParent && !folderIdMap.has(folder.parentId!)) {
        deferred.push(folder)
        continue
      }
      const parentId = hasValidParent
        ? (folderIdMap.get(folder.parentId!) ?? null)
        : null
      const siblingKey = buildSiblingKey(parentId, folder.name)
      const existingId =
        mode === "merge" ? existingFolderBySibling.get(siblingKey) : undefined

      if (existingId) {
        folderIdMap.set(folder.id, existingId)
        continue
      }

      const created: { id: string } = await tx.folder.create({
        data: {
          name: folder.name.trim(),
          description: folder.description || null,
          parentId,
          order: folder.order ?? 0,
        },
        select: { id: true },
      })
      folderIdMap.set(folder.id, created.id)
      existingFolderBySibling.set(siblingKey, created.id)
    }
    if (deferred.length === pendingFolders.length) {
      // Còn cycle/cha lỗi -> đưa về root để không mất thư mục
      for (const folder of deferred) {
        const created: { id: string } = await tx.folder.create({
          data: {
            name: folder.name.trim(),
            description: folder.description || null,
            parentId: null,
            order: folder.order ?? 0,
          },
          select: { id: true },
        })
        folderIdMap.set(folder.id, created.id)
      }
      break
    }
    pendingFolders.length = 0
    pendingFolders.push(...deferred)
  }

  // 4. StudySets, Cards (bỏ 5 cột Kanji cũ), SrsProgress & CardTags
  const existingSetBySibling = new Map<string, string>()
  const existingCardByIdentity = new Map<string, string>()
  if (mode === "merge") {
    const existingSets = await tx.studySet.findMany({
      select: {
        id: true,
        name: true,
        folderId: true,
        cards: {
          select: { id: true, term: true, reading: true, definition: true },
        },
      },
    })
    for (const s of existingSets) {
      existingSetBySibling.set(buildSiblingKey(s.folderId, s.name), s.id)
      for (const c of s.cards) {
        existingCardByIdentity.set(
          buildCardIdentityKey(s.id, c.term, c.reading, c.definition),
          c.id
        )
      }
    }
  }

  const existingSrsMap =
    mode === "merge"
      ? await loadExistingSrsMap(tx)
      : new Map<string, Date | null>()
  const setIdMap = new Map<string, string>()
  let studySetsCreated = 0
  let studySetsMerged = 0
  let cardsCreated = 0
  let cardsMerged = 0
  let srsProgressUpserted = 0
  let srsProgressSkipped = 0

  for (const setItem of payload.studySets) {
    const newFolderId = setItem.folderId
      ? (folderIdMap.get(setItem.folderId) ?? null)
      : null
    const siblingKey = buildSiblingKey(newFolderId, setItem.name)
    let studySetId =
      mode === "merge" ? existingSetBySibling.get(siblingKey) : undefined

    if (studySetId) {
      studySetsMerged += 1
    } else {
      const createdSet = await tx.studySet.create({
        data: {
          name: setItem.name.trim(),
          description: setItem.description || null,
          sourceLanguage: setItem.sourceLanguage || "ja",
          targetLanguage: setItem.targetLanguage || "vi",
          folderId: newFolderId,
          cardCount: setItem.cards.length,
          ...(setItem.createdAt
            ? { createdAt: new Date(setItem.createdAt) }
            : {}),
          ...(setItem.updatedAt
            ? { updatedAt: new Date(setItem.updatedAt) }
            : {}),
        },
        select: { id: true },
      })
      studySetId = createdSet.id
      existingSetBySibling.set(siblingKey, studySetId)
      studySetsCreated += 1
    }

    setIdMap.set(setItem.id, studySetId)
    const cardTagRows: Prisma.CardTagCreateManyInput[] = []

    for (let i = 0; i < setItem.cards.length; i++) {
      const c = setItem.cards[i]!
      const term = (c.term || "Không có tiêu đề").trim()
      const reading = (c.reading || term).trim()
      const definition = (c.definition || term).trim()
      const identityKey = buildCardIdentityKey(
        studySetId,
        term,
        reading,
        definition
      )

      let cardId =
        mode === "merge" ? existingCardByIdentity.get(identityKey) : undefined
      if (cardId) {
        cardsMerged += 1
      } else {
        const createdCard = await tx.card.create({
          data: {
            studySetId,
            term,
            reading,
            definition,
            example: c.example || null,
            exampleTranslation: c.exampleTranslation || null,
            imageUrl: c.imageUrl || null,
            audioUrl: c.audioUrl || null,
            note: c.note || null,
            jlptLevel: c.jlptLevel ?? null,
            wordType: c.wordType ?? null,
            order: typeof c.order === "number" ? c.order : i,
          },
          select: { id: true },
        })
        cardId = createdCard.id
        existingCardByIdentity.set(identityKey, cardId)
        cardsCreated += 1
      }

      // Map legacy SRSData -> SrsProgress
      const srs = c.srsData
      const now = new Date()
      if (srs) {
        const lastReviewedAt = srs.lastReviewDate
          ? new Date(srs.lastReviewDate)
          : null
        const dueAt = srs.nextReviewDate ? new Date(srs.nextReviewDate) : now
        const updated = await upsertSrsProgressItemTx(
          tx,
          mode,
          {
            itemType: "CARD",
            cardId,
            kanjiId: null,
            compoundId: null,
            status: srs.status,
            ease: Math.max(MIN_EASE, srs.easeFactor),
            intervalDays: Math.max(0, srs.interval),
            repetitions: Math.max(0, srs.repetitions),
            lapses: Math.max(0, srs.incorrectCount),
            correctCount: Math.max(0, srs.correctCount),
            incorrectCount: Math.max(0, srs.incorrectCount),
            dueAt,
            lastReviewedAt,
            createdAt: now,
            updatedAt: now,
          },
          existingSrsMap
        )
        if (updated) srsProgressUpserted += 1
        else srsProgressSkipped += 1
      } else if (!existingSrsMap.has(`CARD:${cardId}`)) {
        await upsertSrsProgressItemTx(
          tx,
          mode,
          {
            itemType: "CARD",
            cardId,
            kanjiId: null,
            compoundId: null,
            status: "New",
            ease: 2.5,
            intervalDays: 0,
            repetitions: 0,
            lapses: 0,
            correctCount: 0,
            incorrectCount: 0,
            dueAt: now,
            lastReviewedAt: null,
            createdAt: now,
            updatedAt: now,
          },
          existingSrsMap
        )
        srsProgressUpserted += 1
      }

      for (const rawTag of c.tags ?? []) {
        const cleanedTag = rawTag.trim().replace(/^#/, "")
        if (!cleanedTag) continue
        let tagId = tagIdByName.get(cleanedTag)
        if (!tagId) {
          const newTag = await tx.tag.upsert({
            where: { name: cleanedTag },
            create: { name: cleanedTag, color: "#3B82F6" },
            update: {},
            select: { id: true },
          })
          tagId = newTag.id
          tagIdByName.set(cleanedTag, tagId)
        }
        cardTagRows.push({ cardId, tagId })
      }
    }

    if (cardTagRows.length > 0) {
      await tx.cardTag.createMany({
        data: cardTagRows,
        skipDuplicates: true,
      })
    }

    if (mode === "merge") {
      const actualCount = await tx.card.count({ where: { studySetId } })
      await tx.studySet.update({
        where: { id: studySetId },
        data: { cardCount: actualCount },
      })
    }
  }

  // 5. StudySessions (domain = VOCAB)
  const existingSessionSigs = new Set<string>()
  if (mode === "merge") {
    const existingSessions = await tx.studySession.findMany({
      select: {
        domain: true,
        mode: true,
        startedAt: true,
        studySetId: true,
        lessonId: true,
        quizSetId: true,
        totalCards: true,
        correctCards: true,
      },
    })
    for (const ss of existingSessions) {
      existingSessionSigs.add(
        buildStudySessionSignature({
          domain: ss.domain,
          mode: ss.mode,
          startedAtIso: ss.startedAt.toISOString(),
          studySetId: ss.studySetId,
          lessonId: ss.lessonId,
          quizSetId: ss.quizSetId,
          totalCards: ss.totalCards,
          correctCards: ss.correctCards,
        })
      )
    }
  }

  let studySessionsCreated = 0
  let studySessionsSkipped = 0
  for (const ss of payload.studySessions) {
    const studySetId = ss.studySetId
      ? (setIdMap.get(ss.studySetId) ?? null)
      : null
    const startedAt = new Date(ss.startedAt)
    const sig = buildStudySessionSignature({
      domain: "VOCAB",
      mode: ss.mode,
      startedAtIso: startedAt.toISOString(),
      studySetId,
      lessonId: null,
      quizSetId: null,
      totalCards: ss.totalCards,
      correctCards: ss.correctCards,
    })

    if (mode === "merge" && existingSessionSigs.has(sig)) {
      studySessionsSkipped += 1
      continue
    }

    await tx.studySession.create({
      data: {
        domain: "VOCAB",
        mode: ss.mode,
        studySetId,
        startedAt,
        endedAt: ss.endedAt ? new Date(ss.endedAt) : null,
        duration: ss.duration,
        totalCards: ss.totalCards,
        correctCards: ss.correctCards,
        incorrectCards: ss.incorrectCards,
        score: ss.score,
      },
    })
    existingSessionSigs.add(sig)
    studySessionsCreated += 1
  }

  // 6. DailyStats (merge bảo toàn kanjiStudied hiện có)
  let dailyStatsUpserted = 0
  for (const ds of payload.dailyStats) {
    if (mode === "merge") {
      const existing = await tx.dailyStats.findUnique({
        where: { date: ds.date },
      })
      if (existing) {
        const nextVocab = Math.max(existing.vocabStudied, ds.cardsStudied)
        await tx.dailyStats.update({
          where: { date: ds.date },
          data: {
            vocabStudied: nextVocab,
            cardsStudied: Math.max(
              existing.cardsStudied,
              nextVocab + existing.kanjiStudied
            ),
            cardsCorrect: Math.max(existing.cardsCorrect, ds.cardsCorrect),
            cardsIncorrect: Math.max(
              existing.cardsIncorrect,
              ds.cardsIncorrect
            ),
            timeSpent: Math.max(existing.timeSpent, ds.timeSpent),
            newCardsSeen: Math.max(existing.newCardsSeen, ds.newCardsSeen),
            reviewCards: Math.max(existing.reviewCards, ds.reviewCards),
            streak: Math.max(existing.streak, ds.streak),
          },
        })
        dailyStatsUpserted += 1
        continue
      }
    }

    await tx.dailyStats.upsert({
      where: { date: ds.date },
      create: {
        date: ds.date,
        cardsStudied: ds.cardsStudied,
        vocabStudied: ds.cardsStudied,
        kanjiStudied: 0,
        cardsCorrect: ds.cardsCorrect,
        cardsIncorrect: ds.cardsIncorrect,
        timeSpent: ds.timeSpent,
        newCardsSeen: ds.newCardsSeen,
        reviewCards: ds.reviewCards,
        streak: ds.streak,
      },
      update: {
        cardsStudied: ds.cardsStudied,
        vocabStudied: ds.cardsStudied,
        kanjiStudied: 0,
        cardsCorrect: ds.cardsCorrect,
        cardsIncorrect: ds.cardsIncorrect,
        timeSpent: ds.timeSpent,
        newCardsSeen: ds.newCardsSeen,
        reviewCards: ds.reviewCards,
        streak: ds.streak,
      },
    })
    dailyStatsUpserted += 1
  }

  return {
    source: "nihomemo",
    formatLabel: BACKUP_SOURCE_LABELS.nihomemo,
    mode,
    settingsRestored,
    dailyStatsUpserted,
    studySessionsCreated,
    studySessionsSkipped,
    folders: folderIdMap.size,
    studySetsCreated,
    studySetsMerged,
    cardsCreated,
    cardsMerged,
    tags: tagIdByName.size,
    lessonFolders: 0,
    lessons: 0,
    radicals: 0,
    topics: 0,
    kanjis: 0,
    learnedKanjis: 0,
    compounds: 0,
    quizSetsCreated: 0,
    quizSetsSkipped: 0,
    quizQuestions: 0,
    srsProgressUpserted,
    srsProgressSkipped,
    mistakeBankUpserted: 0,
  }
}

export async function runRestoreBackupTx(
  tx: Prisma.TransactionClient,
  document: ParsedBackupDocument,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  if (mode === "replace") {
    await wipeAllTablesTx(tx)
  }

  if (document.source === "nihongo-v3") {
    return restoreUnifiedV3Tx(tx, document.payload, mode)
  }
  if (
    document.source === "learn-kanji-v2" ||
    document.source === "learn-kanji-v1"
  ) {
    return restoreLearnKanjiLegacyTx(tx, document, mode)
  }
  return restoreNihoMemoLegacyTx(tx, document.payload, mode)
}

export async function restoreBackupInDb(
  document: ParsedBackupDocument,
  mode: BackupRestoreMode,
  db: PrismaClient = prisma
): Promise<BackupRestoreResult> {
  return db.$transaction((tx) => runRestoreBackupTx(tx, document, mode), {
    timeout: 60000,
  })
}
