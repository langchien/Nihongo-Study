"use server"

import { prisma } from "@/lib/prisma"
import { revalidateAfterSrsMutation } from "@/lib/revalidate"
import {
  StartSessionSchema,
  AnswerQuestionSchema,
  EndSessionSchema,
  type StartSessionBody,
  type AnswerQuestionBody,
  type EndSessionBody,
} from "@/schemas/session"
import {
  getCardsForStudySession,
  getMistakeCards,
  type StudyCardItem,
} from "@/lib/dal/study"
import {
  recordSrsReviewTx,
  type SrsGrade,
  type SrsReviewSnapshot,
  type SrsState,
} from "@/lib/srs"
import { APP_TIMEZONE, getDateKeyInTimezone } from "@/lib/srs/streak"
import { APP_SETTINGS_ID } from "@/schemas/settings"
import type { ActionResponse } from "./sets"
import type {
  StudySession,
  StudyMode,
  JLPTLevel,
} from "@/generated/prisma/client"

export interface StartSessionResult {
  session: StudySession
  cards: StudyCardItem[]
  total: number
}

export interface AnswerCardResult {
  srsState: SrsState
  snapshot: SrsReviewSnapshot
  session: StudySession | null
}

/**
 * Server Action: Bắt đầu một phiên học tập từ vựng mới (Flashcard, Learn, Test, Match, Write, Listen)
 */
export async function startStudySessionAction(
  input: StartSessionBody
): Promise<ActionResponse<StartSessionResult>> {
  try {
    const validation = StartSessionSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error:
          validation.error.issues[0]?.message ||
          "Dữ liệu bắt đầu phiên học không hợp lệ.",
      }
    }

    const { studySetId, mode, scopeLabel } = validation.data

    if (studySetId) {
      const set = await prisma.studySet.findUnique({
        where: { id: studySetId },
        select: { id: true },
      })
      if (!set) {
        return {
          success: false,
          error: "Bộ thẻ không tồn tại.",
        }
      }
    }

    const cards = await getCardsForStudySession(validation.data)

    const session = await prisma.studySession.create({
      data: {
        domain: "VOCAB",
        studySetId: studySetId || null,
        scopeLabel: scopeLabel || null,
        mode,
        startedAt: new Date(),
        totalCards: cards.length,
        correctCards: 0,
        incorrectCards: 0,
        score: 0,
      },
    })

    return {
      success: true,
      data: {
        session,
        cards,
        total: cards.length,
      },
    }
  } catch (error) {
    console.error("Lỗi startStudySessionAction:", error)
    return { success: false, error: "Đã xảy ra lỗi khi bắt đầu phiên học." }
  }
}

/**
 * Server Action: Ghi nhận kết quả trả lời 1 thẻ từ vựng qua lõi SM-2 nguyên tử (`recordSrsReviewTx`)
 * Cập nhật đồng bộ SrsProgress, MistakeBank (khi AGAIN), DailyStats, AppSettings (Streak) và StudySession.
 */
export async function answerCardAction(
  input: AnswerQuestionBody
): Promise<ActionResponse<AnswerCardResult>> {
  try {
    const validation = AnswerQuestionSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error:
          validation.error.issues[0]?.message ||
          "Dữ liệu câu trả lời không hợp lệ.",
      }
    }

    const {
      sessionId,
      cardId,
      isCorrect,
      grade: explicitGrade,
      timeTaken,
    } = validation.data
    const grade: SrsGrade = explicitGrade ?? (isCorrect ? "GOOD" : "AGAIN")
    const effectiveCorrect = grade !== "AGAIN"

    const result = await prisma.$transaction(async (tx) => {
      const srsResult = await recordSrsReviewTx(tx, {
        itemType: "CARD",
        itemId: cardId,
        grade,
        timeSpentSeconds: timeTaken || 0,
      })

      let updatedSession: StudySession | null = null
      if (sessionId) {
        const session = await tx.studySession.findUnique({
          where: { id: sessionId },
        })

        if (session) {
          const newCorrect = session.correctCards + (effectiveCorrect ? 1 : 0)
          const newIncorrect =
            session.incorrectCards + (effectiveCorrect ? 0 : 1)
          const answeredTotal = newCorrect + newIncorrect
          const score =
            answeredTotal > 0
              ? Math.round((newCorrect / answeredTotal) * 100)
              : 0

          updatedSession = await tx.studySession.update({
            where: { id: sessionId },
            data: {
              correctCards: newCorrect,
              incorrectCards: newIncorrect,
              duration: { increment: timeTaken || 0 },
              score,
            },
          })
        }
      }

      return { srsResult, updatedSession }
    })

    revalidateAfterSrsMutation({
      itemType: "CARD",
      recordedMistake: grade === "AGAIN",
      studySetId: result.srsResult.studySetId,
    })

    return {
      success: true,
      data: {
        srsState: result.srsResult.state,
        snapshot: result.srsResult.snapshot,
        session: result.updatedSession,
      },
    }
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return { success: false, error: "Thẻ học tập không tồn tại." }
    }
    console.error("Lỗi answerCardAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi máy chủ khi lưu kết quả câu trả lời.",
    }
  }
}

/**
 * Server Action: Kết thúc phiên học và lưu tổng kết.
 * Riêng với `Test` và `Match`, tự động cộng `timeSpent` vào `DailyStats`.
 */
export async function endStudySessionAction(
  input: EndSessionBody
): Promise<ActionResponse<StudySession>> {
  try {
    const validation = EndSessionSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error:
          validation.error.issues[0]?.message ||
          "Dữ liệu kết thúc phiên học không hợp lệ.",
      }
    }

    const {
      sessionId,
      studySetId,
      mode,
      scopeLabel,
      duration,
      totalCards,
      correctCards,
      incorrectCards,
      score,
    } = validation.data

    const now = new Date()
    const safeDuration = Math.max(0, Math.round(duration))

    const session = await prisma.$transaction(async (tx) => {
      let savedSession: StudySession | null = null

      if (sessionId) {
        const existing = await tx.studySession.findUnique({
          where: { id: sessionId },
          select: { id: true },
        })

        if (existing) {
          savedSession = await tx.studySession.update({
            where: { id: sessionId },
            data: {
              endedAt: now,
              duration: safeDuration,
              totalCards,
              correctCards,
              incorrectCards,
              score,
              ...(scopeLabel !== undefined ? { scopeLabel } : {}),
            },
          })
        }
      }

      if (!savedSession) {
        savedSession = await tx.studySession.create({
          data: {
            domain: "VOCAB",
            studySetId: studySetId || null,
            scopeLabel: scopeLabel || null,
            mode,
            startedAt: new Date(now.getTime() - safeDuration * 1000),
            endedAt: now,
            duration: safeDuration,
            totalCards,
            correctCards,
            incorrectCards,
            score,
          },
        })
      }

      // Test & Match không gọi recordSrsReviewTx từng thẻ nên cộng thời gian học trực tiếp vào DailyStats
      if ((mode === "Test" || mode === "Match") && safeDuration > 0) {
        const todayDateKey = getDateKeyInTimezone(now, APP_TIMEZONE)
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

      return savedSession
    })

    revalidateAfterSrsMutation({
      itemType: "CARD",
      recordedMistake: false,
      studySetId: studySetId ?? session.studySetId,
    })

    return {
      success: true,
      data: session,
    }
  } catch (error) {
    console.error("Lỗi endStudySessionAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi máy chủ khi kết thúc phiên học.",
    }
  }
}

/**
 * Server Action: Bắt đầu phiên ôn tập thẻ sai từ MistakeBank
 */
export async function startReviewMistakesAction(input: {
  studySetId?: string | null
  mode?: StudyMode
  limit?: number
  shuffle?: boolean
}): Promise<ActionResponse<StartSessionResult>> {
  try {
    const { studySetId, mode = "Flashcard", limit, shuffle = true } = input

    const cards = await getCardsForStudySession({
      studySetId: studySetId || null,
      mode,
      targetMode: "mistakes",
      shuffle,
      limit,
      filterByStatus: "All",
      filterByTags: [],
    })

    const session = await prisma.studySession.create({
      data: {
        domain: "VOCAB",
        studySetId: studySetId || null,
        scopeLabel: studySetId
          ? "Lỗi sai trong bộ thẻ"
          : "Tất cả lỗi sai từ vựng",
        mode,
        startedAt: new Date(),
        totalCards: cards.length,
        correctCards: 0,
        incorrectCards: 0,
        score: 0,
      },
    })

    return {
      success: true,
      data: {
        session,
        cards,
        total: cards.length,
      },
    }
  } catch (error) {
    console.error("Lỗi startReviewMistakesAction:", error)
    return {
      success: false,
      error: "Đã xảy ra lỗi máy chủ khi bắt đầu ôn tập thẻ sai.",
    }
  }
}

/**
 * Server Action: Lấy danh sách thẻ sai phục vụ trang Mistakes Pool
 */
export async function getMistakeCardsAction(options: {
  studySetId?: string | null
  jlpt?: JLPTLevel | null
  sortBy?: string
}) {
  try {
    const items = await getMistakeCards(options)
    return { success: true, data: items }
  } catch (error) {
    console.error("Lỗi getMistakeCardsAction:", error)
    return { success: false, error: "Đã xảy ra lỗi khi tải danh sách lỗi sai." }
  }
}
