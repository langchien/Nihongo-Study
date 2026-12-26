import type { Prisma } from "@/generated/prisma/client"
import {
  BACKUP_SOURCE_LABELS,
  type BackupRestoreMode,
  type ParsedBackupDocument,
} from "@/lib/backup/schema"
import { deriveCardStatus } from "@/lib/srs/sm2"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import { restoreKanjiSectionTx } from "./restore-kanji-section"
import {
  loadExistingMistakeMap,
  loadExistingSrsMap,
  upsertMistakeItemTx,
  upsertSrsProgressItemTx,
  type MistakeState,
} from "./restore-srs-mistakes"
import type { BackupRestoreResult } from "./service-helpers"

export async function restoreLearnKanjiLegacyTx(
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
