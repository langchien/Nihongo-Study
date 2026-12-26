import { describe, it, expect, vi } from "vitest"
import type {
  CardStatus,
  LearningItemType,
  MistakeStatus,
  PrismaClient,
} from "@/generated/prisma/client"
import {
  DEFAULT_EASE,
  MAX_INTERVAL_DAYS,
  MIN_EASE,
  computeNext,
  deriveCardStatus,
  formatInterval,
  isDue,
  previewIntervals,
  scheduleNext,
  APP_TIMEZONE,
  computeStreakOnStudy,
  diffDateKeysInDays,
  effectiveCurrentStreak,
  getDateKeyInTimezone,
  recordSrsReview,
  recordSrsReviewTx,
  undoSrsReview,
  undoSrsReviewTx,
  type SrsTransactionClient,
} from "@/lib/srs"

const NOW = new Date("2026-05-10T10:00:00.000Z") // 17:00:00 Asia/Ho_Chi_Minh (2026-05-10)
const DAY_MS = 24 * 60 * 60 * 1000

// ========================================================
// 1. KIỂM THỬ THUẬT TOÁN SM-2 THUẦN (sm2.ts)
// ========================================================

describe("SM-2 Engine — computeNext, scheduleNext & deriveCardStatus", () => {
  it("Lên lịch đúng cho thẻ mới ở cả 4 mức chấm (AGAIN, HARD, GOOD, EASY)", () => {
    const again = scheduleNext(null, "AGAIN", NOW)
    expect(again.repetitions).toBe(0)
    expect(again.lapses).toBe(0)
    expect(again.ease).toBe(2.3)
    expect(again.status).toBe("Learning")
    expect(again.correctCount).toBe(0)
    expect(again.incorrectCount).toBe(1)
    expect(new Date(again.dueAt).getTime() - NOW.getTime()).toBe(10 * 60 * 1000)
    expect(again.lastReviewedAt).toBe(NOW.toISOString())

    const hard = scheduleNext(null, "HARD", NOW)
    expect(hard.intervalDays).toBe(0.5)
    expect(hard.repetitions).toBe(0)
    expect(hard.ease).toBe(2.35)
    expect(hard.status).toBe("Learning")
    expect(hard.correctCount).toBe(1)
    expect(hard.incorrectCount).toBe(0)

    const good = scheduleNext(null, "GOOD", NOW)
    expect(good.intervalDays).toBe(1)
    expect(good.repetitions).toBe(1)
    expect(good.ease).toBe(DEFAULT_EASE)
    expect(good.status).toBe("Learning")
    expect(new Date(good.dueAt).getTime()).toBe(NOW.getTime() + DAY_MS)

    const easy = scheduleNext(null, "EASY", NOW)
    expect(easy.intervalDays).toBe(4)
    expect(easy.repetitions).toBe(1)
    expect(easy.ease).toBe(2.65)
    expect(easy.status).toBe("Review")
  })

  it("Tăng trưởng khoảng cách chuẩn SM-2 qua các lần chấm GOOD liên tiếp và lên Mastered", () => {
    let s = scheduleNext(null, "GOOD", NOW)
    expect(s.intervalDays).toBe(1)
    expect(s.repetitions).toBe(1)
    expect(s.status).toBe("Learning")

    s = scheduleNext(s, "GOOD", NOW)
    expect(s.intervalDays).toBe(6)
    expect(s.repetitions).toBe(2)
    expect(s.status).toBe("Review")

    s = scheduleNext(s, "GOOD", NOW)
    expect(s.intervalDays).toBe(15)
    expect(s.repetitions).toBe(3)
    expect(s.status).toBe("Review")

    s = scheduleNext(s, "GOOD", NOW)
    expect(s.intervalDays).toBe(38)
    expect(s.repetitions).toBe(4)
    expect(s.status).toBe("Mastered")
    expect(s.correctCount).toBe(4)
    expect(s.incorrectCount).toBe(0)
  })

  it("Đảm bảo thứ tự khoảng cách AGAIN < HARD < GOOD < EASY trên thẻ đang ôn", () => {
    const prev = scheduleNext(scheduleNext(null, "GOOD", NOW), "GOOD", NOW)
    const [a, h, g, e] = (["AGAIN", "HARD", "GOOD", "EASY"] as const).map(
      (grade) => computeNext(prev, grade).intervalDays
    )
    expect(a).toBeLessThan(h)
    expect(h).toBeLessThan(g)
    expect(g).toBeLessThan(e)
  })

  it("Đếm lapses khi quên thẻ đang ôn, đưa về Learning và không tăng trùng lapses khi AGAIN liên tiếp", () => {
    const prev = scheduleNext(scheduleNext(null, "GOOD", NOW), "GOOD", NOW)
    const lapsed = scheduleNext(prev, "AGAIN", NOW)
    expect(lapsed.repetitions).toBe(0)
    expect(lapsed.lapses).toBe(1)
    expect(lapsed.ease).toBe(2.3)
    expect(lapsed.status).toBe("Learning")
    expect(lapsed.incorrectCount).toBe(1)

    const lapsedAgain = scheduleNext(lapsed, "AGAIN", NOW)
    expect(lapsedAgain.repetitions).toBe(0)
    expect(lapsedAgain.lapses).toBe(1)
    expect(lapsedAgain.ease).toBe(2.1)
    expect(lapsedAgain.incorrectCount).toBe(2)

    const relearn = scheduleNext(lapsedAgain, "GOOD", NOW)
    expect(relearn.intervalDays).toBe(1)
    expect(relearn.repetitions).toBe(1)
    expect(relearn.lapses).toBe(1)
    expect(relearn.status).toBe("Learning")
  })

  it("Khống chế ease không nhỏ hơn MIN_EASE (1.3)", () => {
    let s = scheduleNext(null, "GOOD", NOW)
    for (let i = 0; i < 20; i++) {
      s = scheduleNext(s, i % 2 === 0 ? "AGAIN" : "HARD", NOW)
    }
    expect(s.ease).toBe(MIN_EASE)
  })

  it("Khống chế interval không vượt quá MAX_INTERVAL_DAYS (36500 ngày)", () => {
    let s = scheduleNext(null, "EASY", NOW)
    for (let i = 0; i < 30; i++) {
      s = scheduleNext(s, "EASY", NOW)
    }
    expect(s.intervalDays).toBe(MAX_INTERVAL_DAYS)
    expect(s.status).toBe("Mastered")
  })

  it("deriveCardStatus phân loại chính xác New / Learning / Review / Mastered", () => {
    expect(deriveCardStatus(null)).toBe("New")
    expect(
      deriveCardStatus({
        repetitions: 0,
        intervalDays: 0,
        lastReviewedAt: null,
      })
    ).toBe("New")
    expect(
      deriveCardStatus({
        repetitions: 0,
        intervalDays: 0.5,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Learning")
    expect(
      deriveCardStatus({
        repetitions: 1,
        intervalDays: 1,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Learning")
    expect(
      deriveCardStatus({
        repetitions: 1,
        intervalDays: 4,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Review")
    expect(
      deriveCardStatus({
        repetitions: 2,
        intervalDays: 6,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Review")
    expect(
      deriveCardStatus({
        repetitions: 2,
        intervalDays: 25,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Review")
    expect(
      deriveCardStatus({
        repetitions: 3,
        intervalDays: 21,
        lastReviewedAt: NOW.toISOString(),
      })
    ).toBe("Mastered")
  })

  it("formatInterval, previewIntervals và isDue hoạt động chính xác", () => {
    expect(formatInterval(10 / 1440)).toBe("<10 phút")
    expect(formatInterval(30 / 1440)).toBe("30 phút")
    expect(formatInterval(0.5)).toBe("12 giờ")
    expect(formatInterval(1)).toBe("1 ngày")
    expect(formatInterval(60)).toBe("2 tháng")
    expect(formatInterval(548)).toBe("1,5 năm")

    expect(previewIntervals(null, NOW)).toEqual({
      AGAIN: "<10 phút",
      HARD: "12 giờ",
      GOOD: "1 ngày",
      EASY: "4 ngày",
    })

    const afterFirstGood = scheduleNext(null, "GOOD", NOW)
    expect(previewIntervals(afterFirstGood, NOW)).toEqual({
      AGAIN: "<10 phút",
      HARD: "2 ngày",
      GOOD: "6 ngày",
      EASY: "8 ngày",
    })

    expect(isDue(null, NOW)).toBe(true)
    expect(isDue(undefined, NOW)).toBe(true)
    expect(isDue(afterFirstGood, NOW)).toBe(false)
    expect(isDue(afterFirstGood, new Date(NOW.getTime() + DAY_MS - 1))).toBe(
      false
    )
    expect(isDue(afterFirstGood, new Date(NOW.getTime() + DAY_MS))).toBe(true)
  })
})

// ========================================================
// 2. KIỂM THỬ STREAK & MÚI GIỜ ASIA/HO_CHI_MINH (streak.ts)
// ========================================================

describe("Streak & Timezone (Asia/Ho_Chi_Minh)", () => {
  it("Xác định đúng ngày YYYY-MM-DD qua ranh giới nửa đêm UTC+7", () => {
    // 2026-05-10 16:59:59 UTC = 2026-05-10 23:59:59 VN
    expect(
      getDateKeyInTimezone(new Date("2026-05-10T16:59:59.000Z"), APP_TIMEZONE)
    ).toBe("2026-05-10")
    // 2026-05-10 17:00:00 UTC = 2026-05-11 00:00:00 VN
    expect(
      getDateKeyInTimezone(new Date("2026-05-10T17:00:00.000Z"), APP_TIMEZONE)
    ).toBe("2026-05-11")
  })

  it("Tính khoảng cách ngày chính xác kể cả năm nhuận và chuyển năm", () => {
    expect(diffDateKeysInDays("2026-05-10", "2026-05-10")).toBe(0)
    expect(diffDateKeysInDays("2026-05-10", "2026-05-11")).toBe(1)
    expect(diffDateKeysInDays("2024-02-28", "2024-03-01")).toBe(2)
    expect(diffDateKeysInDays("2025-12-31", "2026-01-01")).toBe(1)
    expect(() => diffDateKeysInDays("bad-date", "2026-05-10")).toThrow()
  })

  it("computeStreakOnStudy xử lý đầy đủ lần đầu, cùng ngày, nối tiếp, đứt chuỗi và lùi đồng hồ", () => {
    // Lần đầu tiên
    const first = computeStreakOnStudy(
      { currentStreak: 0, longestStreak: 0, lastStudyDate: null },
      "2026-05-10"
    )
    expect(first).toEqual({
      currentStreak: 1,
      longestStreak: 1,
      lastStudyDate: "2026-05-10",
      changed: true,
    })

    // Cùng ngày: không tăng thêm
    const sameDay = computeStreakOnStudy(first, "2026-05-10")
    expect(sameDay).toEqual({
      currentStreak: 1,
      longestStreak: 1,
      lastStudyDate: "2026-05-10",
      changed: false,
    })

    // Ngày kế tiếp: tăng streak và cập nhật longestStreak
    const nextDay = computeStreakOnStudy(first, "2026-05-11")
    expect(nextDay).toEqual({
      currentStreak: 2,
      longestStreak: 2,
      lastStudyDate: "2026-05-11",
      changed: true,
    })

    // Bỏ cách > 1 ngày: reset currentStreak về 1, giữ nguyên longestStreak
    const afterGap = computeStreakOnStudy(
      { currentStreak: 5, longestStreak: 12, lastStudyDate: "2026-05-11" },
      "2026-05-13"
    )
    expect(afterGap).toEqual({
      currentStreak: 1,
      longestStreak: 12,
      lastStudyDate: "2026-05-13",
      changed: true,
    })

    // Lùi đồng hồ: không phá dữ liệu hiện tại
    const clockSkew = computeStreakOnStudy(
      { currentStreak: 5, longestStreak: 12, lastStudyDate: "2026-05-11" },
      "2026-05-10"
    )
    expect(clockSkew.changed).toBe(false)
    expect(clockSkew.currentStreak).toBe(5)
    expect(clockSkew.lastStudyDate).toBe("2026-05-11")
  })

  it("effectiveCurrentStreak tự về 0 khi đã quá > 1 ngày chưa học theo giờ VN", () => {
    // Học ngày 2026-05-10
    const streak = { currentStreak: 7, lastStudyDate: "2026-05-10" }

    // Cùng ngày 2026-05-10 (23:59 VN) -> giữ nguyên 7
    expect(
      effectiveCurrentStreak(streak, new Date("2026-05-10T16:59:00.000Z"))
    ).toBe(7)

    // Ngày hôm sau 2026-05-11 (23:59 VN) -> vẫn còn 7 (còn cơ hội nối chuỗi)
    expect(
      effectiveCurrentStreak(streak, new Date("2026-05-11T16:59:59.000Z"))
    ).toBe(7)

    // Sang 2026-05-12 (00:00 VN = 2026-05-11T17:00:00Z) -> quá 1 ngày -> về 0!
    expect(
      effectiveCurrentStreak(streak, new Date("2026-05-11T17:00:00.000Z"))
    ).toBe(0)

    // Chưa học hoặc streak = 0 hoặc ngày sai định dạng
    expect(
      effectiveCurrentStreak(
        { currentStreak: 0, lastStudyDate: "2026-05-10" },
        NOW
      )
    ).toBe(0)
    expect(
      effectiveCurrentStreak({ currentStreak: 3, lastStudyDate: null }, NOW)
    ).toBe(0)
    expect(
      effectiveCurrentStreak(
        { currentStreak: 3, lastStudyDate: "invalid" },
        NOW
      )
    ).toBe(0)
  })
})

// ========================================================
// 3. KIỂM THỬ GIAO DỊCH 4 BẢNG & HOÀN TÁC (service.ts)
// ========================================================

interface MockSrsRow {
  id: string
  itemType: LearningItemType
  cardId: string | null
  kanjiId: string | null
  compoundId: string | null
  status: CardStatus
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  correctCount: number
  incorrectCount: number
  dueAt: Date
  lastReviewedAt: Date | null
}

interface MockMistakeRow {
  id: string
  itemType: LearningItemType
  cardId: string | null
  kanjiId: string | null
  compoundId: string | null
  wrongCount: number
  lastWrongAt: Date
  status: MistakeStatus
}

interface MockDailyStatsRow {
  id: string
  date: string
  cardsStudied: number
  vocabStudied: number
  kanjiStudied: number
  cardsCorrect: number
  cardsIncorrect: number
  timeSpent: number
  newCardsSeen: number
  reviewCards: number
  streak: number
}

interface MockAppSettingsRow {
  id: string
  currentStreak: number
  longestStreak: number
  lastStudyDate: string | null
}

function createInMemorySrsDb() {
  const cards = new Map<string, { id: string; studySetId: string }>([
    ["card_1", { id: "card_1", studySetId: "set_1" }],
    ["card_2", { id: "card_2", studySetId: "set_1" }],
  ])
  const kanjis = new Map<string, { id: string }>([
    ["kanji_1", { id: "kanji_1" }],
  ])
  const compounds = new Map<string, { id: string }>([
    ["compound_1", { id: "compound_1" }],
  ])

  const srsRows = new Map<string, MockSrsRow>()
  const mistakeRows = new Map<string, MockMistakeRow>()
  const dailyStatsRows = new Map<string, MockDailyStatsRow>()
  const appSettingsRows = new Map<string, MockAppSettingsRow>()

  const whereToKey = (where: {
    cardId?: string
    kanjiId?: string
    compoundId?: string
  }) => {
    if (where.cardId) return `CARD:${where.cardId}`
    if (where.kanjiId) return `KANJI:${where.kanjiId}`
    if (where.compoundId) return `COMPOUND:${where.compoundId}`
    throw new Error("Missing unique key")
  }

  const applyInc = (current: number, val: unknown): number => {
    if (typeof val === "number") return val
    if (
      val &&
      typeof val === "object" &&
      "increment" in val &&
      typeof (val as { increment: number }).increment === "number"
    ) {
      return current + (val as { increment: number }).increment
    }
    return current
  }

  const tx = {
    card: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return cards.get(where.id) ?? null
      }),
    },
    kanji: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return kanjis.get(where.id) ?? null
      }),
    },
    compound: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return compounds.get(where.id) ?? null
      }),
    },
    srsProgress: {
      findUnique: vi.fn(
        async ({ where }: { where: Record<string, string> }) => {
          return srsRows.get(whereToKey(where)) ?? null
        }
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: Record<string, string>
          create: Omit<MockSrsRow, "id">
          update: Partial<MockSrsRow>
        }) => {
          const key = whereToKey(where)
          const existing = srsRows.get(key)
          if (existing) {
            const next = { ...existing, ...update }
            srsRows.set(key, next)
            return next
          }
          const created: MockSrsRow = {
            ...create,
            id: `srs_${srsRows.size + 1}`,
            cardId: create.cardId ?? null,
            kanjiId: create.kanjiId ?? null,
            compoundId: create.compoundId ?? null,
          }
          srsRows.set(key, created)
          return created
        }
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: Record<string, string> }) => {
          const key = whereToKey(where)
          const existed = srsRows.delete(key)
          return { count: existed ? 1 : 0 }
        }
      ),
    },
    mistakeBank: {
      findUnique: vi.fn(
        async ({ where }: { where: Record<string, string> }) => {
          return mistakeRows.get(whereToKey(where)) ?? null
        }
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: Record<string, string>
          create: Omit<MockMistakeRow, "id">
          update: Record<string, unknown>
        }) => {
          const key = whereToKey(where)
          const existing = mistakeRows.get(key)
          if (existing) {
            const next: MockMistakeRow = {
              ...existing,
              itemType:
                (update.itemType as LearningItemType) ?? existing.itemType,
              wrongCount: applyInc(existing.wrongCount, update.wrongCount),
              lastWrongAt: (update.lastWrongAt as Date) ?? existing.lastWrongAt,
              status: (update.status as MistakeStatus) ?? existing.status,
            }
            mistakeRows.set(key, next)
            return next
          }
          const created: MockMistakeRow = {
            ...create,
            id: `mistake_${mistakeRows.size + 1}`,
            cardId: create.cardId ?? null,
            kanjiId: create.kanjiId ?? null,
            compoundId: create.compoundId ?? null,
          }
          mistakeRows.set(key, created)
          return created
        }
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: Record<string, string> }) => {
          const key = whereToKey(where)
          const existed = mistakeRows.delete(key)
          return { count: existed ? 1 : 0 }
        }
      ),
    },
    dailyStats: {
      findUnique: vi.fn(async ({ where }: { where: { date: string } }) => {
        return dailyStatsRows.get(where.date) ?? null
      }),
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { date: string }
          create: Omit<MockDailyStatsRow, "id">
          update: Record<string, unknown>
        }) => {
          const existing = dailyStatsRows.get(where.date)
          if (existing) {
            const next: MockDailyStatsRow = {
              ...existing,
              cardsStudied: applyInc(
                existing.cardsStudied,
                update.cardsStudied
              ),
              vocabStudied: applyInc(
                existing.vocabStudied,
                update.vocabStudied
              ),
              kanjiStudied: applyInc(
                existing.kanjiStudied,
                update.kanjiStudied
              ),
              cardsCorrect: applyInc(
                existing.cardsCorrect,
                update.cardsCorrect
              ),
              cardsIncorrect: applyInc(
                existing.cardsIncorrect,
                update.cardsIncorrect
              ),
              timeSpent: applyInc(existing.timeSpent, update.timeSpent),
              newCardsSeen: applyInc(
                existing.newCardsSeen,
                update.newCardsSeen
              ),
              reviewCards: applyInc(existing.reviewCards, update.reviewCards),
              streak:
                typeof update.streak === "number"
                  ? update.streak
                  : existing.streak,
            }
            dailyStatsRows.set(where.date, next)
            return next
          }
          const created: MockDailyStatsRow = {
            id: `daily_${dailyStatsRows.size + 1}`,
            ...create,
          }
          dailyStatsRows.set(where.date, created)
          return created
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { date: string }
          data: Partial<MockDailyStatsRow>
        }) => {
          const existing = dailyStatsRows.get(where.date)
          if (!existing) throw new Error("DailyStats not found")
          const next = { ...existing, ...data }
          dailyStatsRows.set(where.date, next)
          return next
        }
      ),
      delete: vi.fn(async ({ where }: { where: { date: string } }) => {
        const existing = dailyStatsRows.get(where.date)
        dailyStatsRows.delete(where.date)
        return existing
      }),
    },
    appSettings: {
      upsert: vi.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { id: string }
          create: Partial<MockAppSettingsRow> & { id: string }
          update: Partial<MockAppSettingsRow>
        }) => {
          const existing = appSettingsRows.get(where.id)
          if (existing) {
            const next = { ...existing, ...update }
            appSettingsRows.set(where.id, next)
            return next
          }
          const created: MockAppSettingsRow = {
            id: create.id,
            currentStreak: create.currentStreak ?? 0,
            longestStreak: create.longestStreak ?? 0,
            lastStudyDate: create.lastStudyDate ?? null,
          }
          appSettingsRows.set(where.id, created)
          return created
        }
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string }
          data: Partial<MockAppSettingsRow>
        }) => {
          const existing = appSettingsRows.get(where.id)
          if (!existing) throw new Error("AppSettings not found")
          const next = { ...existing, ...data }
          appSettingsRows.set(where.id, next)
          return next
        }
      ),
    },
  }

  const db = {
    $transaction: vi.fn(
      async <T>(cb: (client: SrsTransactionClient) => Promise<T>) =>
        cb(tx as unknown as SrsTransactionClient)
    ),
  } as unknown as PrismaClient

  return {
    tx: tx as unknown as SrsTransactionClient,
    db,
    state: { srsRows, mistakeRows, dailyStatsRows, appSettingsRows },
  }
}

describe("SRS Service — recordSrsReviewTx & undoSrsReviewTx (4-table atomic sync)", () => {
  it("Ném lỗi NOT_FOUND khi mục học tập không tồn tại hoặc itemId rỗng", async () => {
    const { tx } = createInMemorySrsDb()
    await expect(
      recordSrsReviewTx(
        tx,
        { itemType: "CARD", itemId: "missing", grade: "GOOD" },
        NOW
      )
    ).rejects.toThrow("NOT_FOUND")

    await expect(
      recordSrsReviewTx(
        tx,
        { itemType: "KANJI", itemId: "missing", grade: "GOOD" },
        NOW
      )
    ).rejects.toThrow("NOT_FOUND")

    await expect(
      recordSrsReviewTx(
        tx,
        { itemType: "COMPOUND", itemId: "missing", grade: "GOOD" },
        NOW
      )
    ).rejects.toThrow("NOT_FOUND")

    await expect(
      recordSrsReviewTx(
        tx,
        { itemType: "CARD", itemId: "   ", grade: "GOOD" },
        NOW
      )
    ).rejects.toThrow("NOT_FOUND")
  })

  it("Chấm CARD (GOOD): cập nhật SrsProgress, DailyStats.vocabStudied, AppSettings Streak, không ghi MistakeBank", async () => {
    const { db, state } = createInMemorySrsDb()

    const result = await recordSrsReview(
      {
        itemType: "CARD",
        itemId: "card_1",
        grade: "GOOD",
        timeSpentSeconds: 12,
      },
      db,
      NOW
    )

    expect(result.studySetId).toBe("set_1")
    expect(result.state.status).toBe("Learning")
    expect(result.state.intervalDays).toBe(1)
    expect(result.state.correctCount).toBe(1)
    expect(result.snapshot.previousSrs).toBeNull()
    expect(result.snapshot.recordedMistake).toBe(false)
    expect(result.snapshot.streakChanged).toBe(true)

    expect(state.srsRows.get("CARD:card_1")?.status).toBe("Learning")
    expect(state.mistakeRows.size).toBe(0)
    expect(state.appSettingsRows.get("default")).toEqual({
      id: "default",
      currentStreak: 1,
      longestStreak: 1,
      lastStudyDate: "2026-05-10",
    })
    expect(state.dailyStatsRows.get("2026-05-10")).toMatchObject({
      date: "2026-05-10",
      cardsStudied: 1,
      vocabStudied: 1,
      kanjiStudied: 0,
      cardsCorrect: 1,
      cardsIncorrect: 0,
      timeSpent: 12,
      newCardsSeen: 1,
      reviewCards: 0,
      streak: 1,
    })
  })

  it("Chấm KANJI (AGAIN) và COMPOUND (AGAIN): tách kanjiStudied, ghi & tái kích hoạt MistakeBank ACTIVE", async () => {
    const { tx, state } = createInMemorySrsDb()

    // Thiết lập trước 1 lỗi COMPOUND đã MASTERED
    const oldWrongAt = new Date("2026-05-01T00:00:00.000Z")
    state.mistakeRows.set("COMPOUND:compound_1", {
      id: "m_existing",
      itemType: "COMPOUND",
      cardId: null,
      kanjiId: null,
      compoundId: "compound_1",
      wrongCount: 2,
      lastWrongAt: oldWrongAt,
      status: "MASTERED",
    })

    // 1. Chấm KANJI AGAIN -> tạo mới MistakeBank
    const kanjiRes = await recordSrsReviewTx(
      tx,
      {
        itemType: "KANJI",
        itemId: "kanji_1",
        grade: "AGAIN",
        timeSpentSeconds: 5,
      },
      NOW
    )
    expect(kanjiRes.snapshot.recordedMistake).toBe(true)
    expect(kanjiRes.snapshot.previousMistake).toBeNull()
    expect(state.mistakeRows.get("KANJI:kanji_1")).toMatchObject({
      itemType: "KANJI",
      wrongCount: 1,
      status: "ACTIVE",
    })

    // 2. Chấm COMPOUND AGAIN -> tăng wrongCount 2 -> 3 và chuyển MASTERED -> ACTIVE
    const compoundRes = await recordSrsReviewTx(
      tx,
      {
        itemType: "COMPOUND",
        itemId: "compound_1",
        grade: "AGAIN",
        timeSpentSeconds: 7,
      },
      NOW
    )
    expect(compoundRes.snapshot.previousMistake).toEqual({
      wrongCount: 2,
      lastWrongAt: oldWrongAt.toISOString(),
      status: "MASTERED",
    })
    expect(state.mistakeRows.get("COMPOUND:compound_1")).toMatchObject({
      wrongCount: 3,
      status: "ACTIVE",
    })

    expect(state.dailyStatsRows.get("2026-05-10")).toMatchObject({
      cardsStudied: 2,
      vocabStudied: 0,
      kanjiStudied: 2,
      cardsCorrect: 0,
      cardsIncorrect: 2,
      timeSpent: 12,
      newCardsSeen: 2,
      reviewCards: 0,
      streak: 1,
    })
  })

  it("Nối tiếp Streak qua ranh giới ngày mới UTC+7 và tách DailyStats theo ngày", async () => {
    const { tx, state } = createInMemorySrsDb()

    // 23:30 VN ngày 2026-05-10 (16:30 UTC)
    await recordSrsReviewTx(
      tx,
      { itemType: "CARD", itemId: "card_1", grade: "GOOD" },
      new Date("2026-05-10T16:30:00.000Z")
    )
    // 00:15 VN ngày 2026-05-11 (17:15 UTC) — chỉ cách 45 phút nhưng đã sang ngày mới ở VN!
    await recordSrsReviewTx(
      tx,
      { itemType: "CARD", itemId: "card_1", grade: "GOOD" },
      new Date("2026-05-10T17:15:00.000Z")
    )

    expect(state.appSettingsRows.get("default")).toEqual({
      id: "default",
      currentStreak: 2,
      longestStreak: 2,
      lastStudyDate: "2026-05-11",
    })
    expect(state.dailyStatsRows.get("2026-05-10")?.newCardsSeen).toBe(1)
    expect(state.dailyStatsRows.get("2026-05-11")?.reviewCards).toBe(1)
    expect(state.dailyStatsRows.get("2026-05-11")?.streak).toBe(2)
  })

  it("Undo hoàn tác lượt học đầu tiên trong ngày: xóa SrsProgress, xóa DailyStats mới và khôi phục Streak cũ", async () => {
    const { db, state } = createInMemorySrsDb()

    // Thiết lập trước streak = 4 từ ngày hôm qua
    state.appSettingsRows.set("default", {
      id: "default",
      currentStreak: 4,
      longestStreak: 4,
      lastStudyDate: "2026-05-09",
    })

    const review = await recordSrsReview(
      {
        itemType: "CARD",
        itemId: "card_1",
        grade: "EASY",
        timeSpentSeconds: 9,
      },
      db,
      NOW
    )

    // Xác nhận đã tăng streak lên 5 và tạo DailyStats 2026-05-10
    expect(state.appSettingsRows.get("default")?.currentStreak).toBe(5)
    expect(state.dailyStatsRows.has("2026-05-10")).toBe(true)
    expect(state.srsRows.has("CARD:card_1")).toBe(true)

    // Hoàn tác
    await undoSrsReview(review.snapshot, db)

    // Cả 4 bảng trở về trạng thái ban đầu tuyệt đối!
    expect(state.srsRows.has("CARD:card_1")).toBe(false)
    expect(state.dailyStatsRows.has("2026-05-10")).toBe(false)
    expect(state.appSettingsRows.get("default")).toEqual({
      id: "default",
      currentStreak: 4,
      longestStreak: 4,
      lastStudyDate: "2026-05-09",
    })
  })

  it("Undo hoàn tác lượt chấm AGAIN: khôi phục chính xác SrsProgress, MistakeBank và giữ nguyên Streak nếu vẫn còn lượt học khác trong ngày", async () => {
    const { tx, state } = createInMemorySrsDb()

    // Lượt 1: chấm GOOD cho card_1 (tạo ngày mới, streak 0 -> 1)
    await recordSrsReviewTx(
      tx,
      {
        itemType: "CARD",
        itemId: "card_1",
        grade: "GOOD",
        timeSpentSeconds: 10,
      },
      NOW
    )

    // Lượt 2: chấm GOOD cho kanji_1
    const kanjiGood = await recordSrsReviewTx(
      tx,
      {
        itemType: "KANJI",
        itemId: "kanji_1",
        grade: "GOOD",
        timeSpentSeconds: 6,
      },
      NOW
    )
    const srsBeforeAgain = { ...kanjiGood.state }

    // Lượt 3: chấm AGAIN cho kanji_1 (tạo MistakeBank mới, reset repetitions -> 0)
    const kanjiAgain = await recordSrsReviewTx(
      tx,
      {
        itemType: "KANJI",
        itemId: "kanji_1",
        grade: "AGAIN",
        timeSpentSeconds: 4,
      },
      NOW
    )
    expect(state.mistakeRows.get("KANJI:kanji_1")?.wrongCount).toBe(1)
    expect(state.srsRows.get("KANJI:kanji_1")?.repetitions).toBe(0)

    // Thiết lập trước 1 lỗi COMPOUND cũ rồi chấm AGAIN cho compound_1
    const oldWrongAt = new Date("2026-05-01T00:00:00.000Z")
    state.mistakeRows.set("COMPOUND:compound_1", {
      id: "m_old",
      itemType: "COMPOUND",
      cardId: null,
      kanjiId: null,
      compoundId: "compound_1",
      wrongCount: 3,
      lastWrongAt: oldWrongAt,
      status: "MASTERED",
    })
    const compoundAgain = await recordSrsReviewTx(
      tx,
      {
        itemType: "COMPOUND",
        itemId: "compound_1",
        grade: "AGAIN",
        timeSpentSeconds: 5,
      },
      NOW
    )
    expect(state.mistakeRows.get("COMPOUND:compound_1")?.wrongCount).toBe(4)
    expect(state.mistakeRows.get("COMPOUND:compound_1")?.status).toBe("ACTIVE")

    // Undo lượt 4 (compoundAgain) -> MistakeBank trở về wrongCount=3, status=MASTERED
    await undoSrsReviewTx(tx, compoundAgain.snapshot)
    expect(state.mistakeRows.get("COMPOUND:compound_1")).toMatchObject({
      wrongCount: 3,
      status: "MASTERED",
      lastWrongAt: oldWrongAt,
    })
    expect(state.srsRows.has("COMPOUND:compound_1")).toBe(false)

    // Undo lượt 3 (kanjiAgain) -> xóa MistakeBank mới tạo, khôi phục SrsProgress trước đó
    await undoSrsReviewTx(tx, kanjiAgain.snapshot)
    expect(state.mistakeRows.has("KANJI:kanji_1")).toBe(false)
    expect(state.srsRows.get("KANJI:kanji_1")?.repetitions).toBe(
      srsBeforeAgain.repetitions
    )
    expect(state.srsRows.get("KANJI:kanji_1")?.ease).toBe(srsBeforeAgain.ease)

    // DailyStats chỉ còn lại 2 lượt GOOD (card_1 + kanji_1) và streak vẫn là 1
    expect(state.dailyStatsRows.get("2026-05-10")).toMatchObject({
      cardsStudied: 2,
      vocabStudied: 1,
      kanjiStudied: 1,
      cardsCorrect: 2,
      cardsIncorrect: 0,
      timeSpent: 16,
      streak: 1,
    })
    expect(state.appSettingsRows.get("default")?.currentStreak).toBe(1)
  })
})
