"use server"

import {
  actionFailure,
  actionSuccess,
  type ActionResult,
  zodFailure,
} from "@/lib/action-result"
import {
  type CompleteKanjiSessionInput,
  completeKanjiSessionSchema,
} from "@/lib/kanji/schemas"
import { prisma } from "@/lib/prisma"
import { revalidateAfterSrsMutation } from "@/lib/revalidate"
import {
  APP_TIMEZONE,
  computeStreakOnStudy,
  getDateKeyInTimezone,
} from "@/lib/srs/streak"
import { APP_SETTINGS_ID } from "@/schemas/settings"

export async function recordKanjiStudySessionAction(
  rawInput: CompleteKanjiSessionInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = completeKanjiSessionSchema.safeParse(rawInput)
  if (!parsed.success) {
    return zodFailure(parsed.error)
  }

  const {
    mode,
    lessonId,
    quizSetId,
    scopeLabel,
    duration,
    totalCards,
    correctCards,
    incorrectCards,
    score,
    syncDailyStatsAndStreak,
  } = parsed.data

  const now = new Date()
  const safeDuration = Math.max(0, Math.round(duration))
  const startedAt = new Date(now.getTime() - safeDuration * 1000)

  try {
    const created = await prisma.$transaction(async (tx) => {
      // (a) Tạo bản ghi StudySession hợp nhất cho phân hệ Kanji
      const session = await tx.studySession.create({
        data: {
          domain: "KANJI",
          mode,
          lessonId: lessonId ?? null,
          quizSetId: quizSetId ?? null,
          scopeLabel: scopeLabel ?? null,
          startedAt,
          endedAt: now,
          duration: safeDuration,
          totalCards,
          correctCards,
          incorrectCards,
          score,
        },
        select: { id: true },
      })

      const todayDateKey = getDateKeyInTimezone(now, APP_TIMEZONE)

      if (syncDailyStatsAndStreak) {
        // (b) Cập nhật Streak trong AppSettings & đồng bộ đầy đủ DailyStats hôm nay
        const settingsRow = await tx.appSettings.upsert({
          where: { id: APP_SETTINGS_ID },
          create: { id: APP_SETTINGS_ID },
          update: {},
          select: {
            currentStreak: true,
            longestStreak: true,
            lastStudyDate: true,
          },
        })

        const nextStreak = computeStreakOnStudy(
          {
            currentStreak: settingsRow.currentStreak,
            longestStreak: settingsRow.longestStreak,
            lastStudyDate: settingsRow.lastStudyDate,
          },
          todayDateKey
        )

        if (nextStreak.changed) {
          await tx.appSettings.update({
            where: { id: APP_SETTINGS_ID },
            data: {
              currentStreak: nextStreak.currentStreak,
              longestStreak: nextStreak.longestStreak,
              lastStudyDate: nextStreak.lastStudyDate,
            },
          })
        }

        await tx.dailyStats.upsert({
          where: { date: todayDateKey },
          create: {
            date: todayDateKey,
            cardsStudied: totalCards,
            kanjiStudied: totalCards,
            cardsCorrect: correctCards,
            cardsIncorrect: incorrectCards,
            timeSpent: safeDuration,
            streak: nextStreak.currentStreak,
          },
          update: {
            cardsStudied: { increment: totalCards },
            kanjiStudied: { increment: totalCards },
            cardsCorrect: { increment: correctCards },
            cardsIncorrect: { increment: incorrectCards },
            ...(safeDuration > 0
              ? { timeSpent: { increment: safeDuration } }
              : {}),
            streak: nextStreak.currentStreak,
          },
        })
      } else if (safeDuration > 0) {
        // (c) Chế độ đã đồng bộ từng thẻ qua SRS: chỉ cộng thêm thời gian học
        const settingsRow = await tx.appSettings.findUnique({
          where: { id: APP_SETTINGS_ID },
          select: { currentStreak: true },
        })

        await tx.dailyStats.upsert({
          where: { date: todayDateKey },
          create: {
            date: todayDateKey,
            timeSpent: safeDuration,
            streak: settingsRow?.currentStreak ?? 0,
          },
          update: {
            timeSpent: { increment: safeDuration },
          },
        })
      }

      return session
    })

    revalidateAfterSrsMutation({ itemType: "KANJI" })
    return actionSuccess({ id: created.id })
  } catch (error) {
    console.error("recordKanjiStudySessionAction failed", error)
    return actionFailure("Không thể lưu phiên học Kanji. Vui lòng thử lại.")
  }
}
