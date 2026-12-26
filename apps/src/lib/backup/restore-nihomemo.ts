import type { Prisma } from "@/generated/prisma/client"
import {
  BACKUP_SOURCE_LABELS,
  type BackupRestoreMode,
  type NihoMemoBackupPayload,
} from "@/lib/backup/schema"
import { MIN_EASE } from "@/lib/srs/sm2"
import {
  restoreNihoMemoSessionsAndStatsTx,
  restoreNihoMemoSettingsTx,
} from "./restore-nihomemo-meta"
import {
  loadExistingSrsMap,
  upsertSrsProgressItemTx,
} from "./restore-srs-mistakes"
import {
  buildCardIdentityKey,
  buildSiblingKey,
  type BackupRestoreResult,
} from "./service-helpers"

export async function restoreNihoMemoLegacyTx(
  tx: Prisma.TransactionClient,
  payload: NihoMemoBackupPayload,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  // 1. Map user.settings + userGoal -> AppSettings
  const settingsRestored = await restoreNihoMemoSettingsTx(tx, payload, mode)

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

  // 5-6. StudySessions (VOCAB) & DailyStats
  const { studySessionsCreated, studySessionsSkipped, dailyStatsUpserted } =
    await restoreNihoMemoSessionsAndStatsTx(tx, payload, mode, setIdMap)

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
