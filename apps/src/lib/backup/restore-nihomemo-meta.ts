import type { Prisma } from "@/generated/prisma/client"
import type {
  BackupRestoreMode,
  NihoMemoBackupPayload,
} from "@/lib/backup/schema"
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
import {
  buildStudySessionSignature,
  clampNumber,
  parseDateToDateKey,
} from "./service-helpers"

export async function restoreNihoMemoSettingsTx(
  tx: Prisma.TransactionClient,
  payload: NihoMemoBackupPayload,
  mode: BackupRestoreMode
): Promise<boolean> {
  const rawSettings =
    payload.user?.settings &&
    typeof payload.user.settings === "object" &&
    !Array.isArray(payload.user.settings)
      ? (payload.user.settings as Record<string, unknown>)
      : null
  const goal = payload.userGoal ?? null

  if (!rawSettings && !goal) {
    if (mode === "replace") {
      await tx.appSettings.upsert({
        where: { id: APP_SETTINGS_ID },
        create: { id: APP_SETTINGS_ID },
        update: {},
      })
    }
    return false
  }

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

  const goalFields = {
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
  }

  if (mode === "replace") {
    await tx.appSettings.upsert({
      where: { id: APP_SETTINGS_ID },
      create: {
        id: APP_SETTINGS_ID,
        ...incomingData,
        ...goalFields,
      } as Prisma.AppSettingsCreateInput,
      update: {
        ...incomingData,
        ...goalFields,
      },
    })
    return true
  }

  const existing = await tx.appSettings.findUnique({
    where: { id: APP_SETTINGS_ID },
  })
  if (!existing) {
    await tx.appSettings.create({
      data: {
        id: APP_SETTINGS_ID,
        ...incomingData,
        ...goalFields,
      } as Prisma.AppSettingsCreateInput,
    })
    return true
  }

  const existingDate = existing.lastStudyDate ?? ""
  const incomingDate = goalLastStudyDate ?? ""
  const useIncomingStreak = Boolean(goal) && incomingDate > existingDate

  await tx.appSettings.update({
    where: { id: APP_SETTINGS_ID },
    data: {
      ...(goal
        ? {
            longestStreak: Math.max(existing.longestStreak, goal.longestStreak),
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
  return true
}

export async function restoreNihoMemoSessionsAndStatsTx(
  tx: Prisma.TransactionClient,
  payload: NihoMemoBackupPayload,
  mode: BackupRestoreMode,
  setIdMap: ReadonlyMap<string, string>
) {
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

  return { studySessionsCreated, studySessionsSkipped, dailyStatsUpserted }
}
