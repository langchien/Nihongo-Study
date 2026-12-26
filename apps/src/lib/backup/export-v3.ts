import type { PrismaClient } from "@/generated/prisma/client"
import {
  UNIFIED_BACKUP_FORMAT,
  UNIFIED_BACKUP_SCHEMA_VERSION,
  type BackupLessonFolder,
  type UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import { buildFolderPathMap } from "@/lib/kanji/lesson-folders/tree"
import { prisma } from "@/lib/prisma"
import {
  APP_SETTINGS_ID,
  normalizeFontSize,
  normalizeJapaneseFont,
  normalizeThemeMode,
} from "@/schemas/settings"
import {
  mapExportedMistakeBank,
  mapExportedSrsProgress,
} from "./export-v3-mappers"
import {
  buildVocabFolderPathMap,
  makeUniqueKey,
  normalizeQuizOptions,
  parseCustomShortcuts,
} from "./service-helpers"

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
    db.folder.findMany({
      orderBy: [{ order: "asc" }, { name: "asc" }, { id: "asc" }],
    }),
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
    db.lessonFolder.findMany({
      orderBy: [{ orderIndex: "asc" }, { name: "asc" }],
    }),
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
    const baseKey = folderKey
      ? `${folderKey}::${set.name}`
      : `ROOT::${set.name}`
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
      lessonCode: ss.lessonId
        ? (lessonCodeById.get(ss.lessonId) ?? null)
        : null,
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
    srsProgress: mapExportedSrsProgress(srsProgress, studySetKeyById),
    mistakeBank: mapExportedMistakeBank(mistakeBank, studySetKeyById),
  }
}
