import type { Prisma } from "@/generated/prisma/client"
import type {
  BackupLessonFolder,
  BackupRestoreMode,
  LearnKanjiBackupV1,
  LearnKanjiBackupV2,
  UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import { buildFolderPathMap } from "@/lib/kanji/lesson-folders/tree"
import {
  buildPathKey,
  buildQuizSetSignature,
  buildSiblingKey,
} from "./service-helpers"

export type KanjiSectionInput =
  UnifiedBackupPayloadV3 | LearnKanjiBackupV2 | LearnKanjiBackupV1

export async function restoreKanjiSectionTx(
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
    leafMeta?: Pick<
      BackupLessonFolder,
      "orderIndex" | "createdAt" | "updatedAt"
    >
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
