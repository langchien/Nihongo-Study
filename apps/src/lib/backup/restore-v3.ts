import type { Prisma } from "@/generated/prisma/client"
import {
  BACKUP_SOURCE_LABELS,
  type BackupRestoreMode,
  type UnifiedBackupPayloadV3,
} from "@/lib/backup/schema"
import { restoreKanjiSectionTx } from "./restore-kanji-section"
import {
  loadExistingMistakeMap,
  loadExistingSrsMap,
  upsertMistakeItemTx,
  upsertSrsProgressItemTx,
  type MistakeState,
} from "./restore-srs-mistakes"
import {
  restoreV3SettingsTx,
  restoreV3VocabSectionTx,
} from "./restore-v3-vocab"
import {
  buildStudySessionSignature,
  type BackupRestoreResult,
} from "./service-helpers"

export async function restoreUnifiedV3Tx(
  tx: Prisma.TransactionClient,
  payload: UnifiedBackupPayloadV3,
  mode: BackupRestoreMode
): Promise<BackupRestoreResult> {
  // 1. AppSettings
  const settingsRestored = await restoreV3SettingsTx(tx, payload.settings, mode)

  // 2-4. Tags, Vocab Folders, StudySets, Cards & CardTags
  const vocabStats = await restoreV3VocabSectionTx(tx, payload, mode)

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
      ? (vocabStats.studySetIdByKey.get(ss.studySetKey) ?? null)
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
        ? (vocabStats.cardIdByRefKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.order}\u0000${item.cardRef.term}`
          ) ??
          vocabStats.cardIdByFallbackKey.get(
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
        ? (vocabStats.cardIdByRefKey.get(
            `${item.cardRef.studySetKey}\u0000${item.cardRef.order}\u0000${item.cardRef.term}`
          ) ??
          vocabStats.cardIdByFallbackKey.get(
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
    folders: vocabStats.folders,
    studySetsCreated: vocabStats.studySetsCreated,
    studySetsMerged: vocabStats.studySetsMerged,
    cardsCreated: vocabStats.cardsCreated,
    cardsMerged: vocabStats.cardsMerged,
    tags: vocabStats.tags,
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
