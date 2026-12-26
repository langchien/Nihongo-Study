import { Prisma } from "@/generated/prisma/client"
import type {
  BackupRestoreMode,
  UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import { buildCardIdentityKey, buildSiblingKey } from "./service-helpers"

export async function restoreV3SettingsTx(
  tx: Prisma.TransactionClient,
  settings: UnifiedBackupPayloadV3["settings"],
  mode: BackupRestoreMode
): Promise<boolean> {
  if (!settings) {
    if (mode === "replace") {
      await tx.appSettings.upsert({
        where: { id: APP_SETTINGS_ID },
        create: { id: APP_SETTINGS_ID },
        update: {},
      })
    }
    return false
  }

  const customShortcutsValue =
    settings.customShortcuts === null
      ? Prisma.JsonNull
      : (settings.customShortcuts as Prisma.InputJsonValue)

  if (mode === "replace") {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: {
        id: APP_SETTINGS_ID,
        theme: settings.theme,
        fontSize: settings.fontSize,
        japaneseFont: settings.japaneseFont,
        dailyCardTarget: settings.dailyCardTarget,
        dailyTimeTarget: settings.dailyTimeTarget,
        currentStreak: settings.currentStreak,
        longestStreak: settings.longestStreak,
        lastStudyDate: settings.lastStudyDate,
        autoPlayAudio: settings.autoPlayAudio,
        ttsRate: settings.ttsRate,
        ttsVoice: settings.ttsVoice,
        keyboardShortcuts: settings.keyboardShortcuts,
        requeueHardEnabled: settings.requeueHardEnabled,
        customShortcuts: customShortcutsValue,
        createdAt: new Date(settings.createdAt),
        updatedAt: new Date(settings.updatedAt),
      },
      update: {
        theme: settings.theme,
        fontSize: settings.fontSize,
        japaneseFont: settings.japaneseFont,
        dailyCardTarget: settings.dailyCardTarget,
        dailyTimeTarget: settings.dailyTimeTarget,
        currentStreak: settings.currentStreak,
        longestStreak: settings.longestStreak,
        lastStudyDate: settings.lastStudyDate,
        autoPlayAudio: settings.autoPlayAudio,
        ttsRate: settings.ttsRate,
        ttsVoice: settings.ttsVoice,
        keyboardShortcuts: settings.keyboardShortcuts,
        requeueHardEnabled: settings.requeueHardEnabled,
        customShortcuts: customShortcutsValue,
        updatedAt: new Date(settings.updatedAt),
      },
    })
    return true
  }

  const existingSettings = await tx.appSettings.findUnique({
    where: { id: APP_SETTINGS_ID },
  })
  if (!existingSettings) {
    await tx.appSettings.create({
      data: {
        id: APP_SETTINGS_ID,
        theme: settings.theme,
        fontSize: settings.fontSize,
        japaneseFont: settings.japaneseFont,
        dailyCardTarget: settings.dailyCardTarget,
        dailyTimeTarget: settings.dailyTimeTarget,
        currentStreak: settings.currentStreak,
        longestStreak: settings.longestStreak,
        lastStudyDate: settings.lastStudyDate,
        autoPlayAudio: settings.autoPlayAudio,
        ttsRate: settings.ttsRate,
        ttsVoice: settings.ttsVoice,
        keyboardShortcuts: settings.keyboardShortcuts,
        requeueHardEnabled: settings.requeueHardEnabled,
        customShortcuts: customShortcutsValue,
      },
    })
    return true
  }

  const nextLongest = Math.max(
    existingSettings.longestStreak,
    settings.longestStreak
  )
  const existingDate = existingSettings.lastStudyDate ?? ""
  const incomingDate = settings.lastStudyDate ?? ""
  const useIncomingStreak = incomingDate > existingDate

  await tx.appSettings.update({
    where: { id: APP_SETTINGS_ID },
    data: {
      longestStreak: nextLongest,
      ...(useIncomingStreak
        ? {
            currentStreak: settings.currentStreak,
            lastStudyDate: settings.lastStudyDate,
          }
        : {}),
    },
  })
  return true
}

export async function restoreV3VocabSectionTx(
  tx: Prisma.TransactionClient,
  payload: UnifiedBackupPayloadV3,
  mode: BackupRestoreMode
) {
  // Tags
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

  // Vocab Folders (cha -> con)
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

  // StudySets, Cards & CardTags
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

  return {
    folders: folderIdByKey.size,
    tags: tagIdByName.size,
    studySetsCreated,
    studySetsMerged,
    cardsCreated,
    cardsMerged,
    studySetIdByKey,
    cardIdByRefKey,
    cardIdByFallbackKey,
  }
}
