import type { CardStatus } from "@/generated/prisma/client"

/**
 * Động cơ lặp lại ngắt quãng SM-2 chuẩn (biến thể Anki) dùng chung duy nhất
 * cho cả 3 loại học liệu: CARD (từ vựng), KANJI (chữ Hán) và COMPOUND (từ ghép).
 *
 * - Thẻ mới / vừa quên (repetitions = 0):
 *   AGAIN 10 phút · HARD 12 giờ · GOOD 1 ngày · EASY 4 ngày
 * - Thẻ đang ôn (repetitions >= 1):
 *   AGAIN → quên: 10 phút, repetitions = 0, lapses + 1, ease − 0.2
 *   HARD  → max(interval × 1.2, interval + 1), ease − 0.15
 *   GOOD  → lần 2: 6 ngày (SM-2 cổ điển), sau đó interval × ease
 *   EASY  → GOOD × 1.3 (tối thiểu GOOD + 1), ease + 0.15
 */

export type SrsGrade = "AGAIN" | "HARD" | "GOOD" | "EASY"
export type FlashcardGrade = SrsGrade

export const SRS_GRADES: readonly SrsGrade[] = [
  "AGAIN",
  "HARD",
  "GOOD",
  "EASY",
] as const

export const DEFAULT_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_INTERVAL_DAYS = 36500

const MINUTE_IN_DAYS = 1 / (24 * 60)
const AGAIN_INTERVAL_DAYS = 10 * MINUTE_IN_DAYS
const NEW_HARD_INTERVAL_DAYS = 0.5
const NEW_GOOD_INTERVAL_DAYS = 1
const NEW_EASY_INTERVAL_DAYS = 4
const SECOND_GOOD_INTERVAL_DAYS = 6
const DAY_MS = 24 * 60 * 60 * 1000

export interface SrsCoreInput {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
}

export interface SrsCoreNext {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
}

/** Trạng thái SRS đầy đủ của một mục học tập. Các mốc thời gian là ISO string. */
export interface SrsState {
  status: CardStatus
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  correctCount: number
  incorrectCount: number
  dueAt: string
  lastReviewedAt: string | null
}

/** Alias tối giản tương thích với FlashcardSrsState của learn-kanji. */
export type SrsMinimalState = Pick<
  SrsState,
  | "ease"
  | "intervalDays"
  | "repetitions"
  | "lapses"
  | "dueAt"
  | "lastReviewedAt"
> &
  Partial<Pick<SrsState, "status" | "correctCount" | "incorrectCount">>

function clampEase(ease: number): number {
  return Math.max(MIN_EASE, Math.round(ease * 100) / 100)
}

function clampInterval(days: number): number {
  if (days >= 1) {
    return Math.min(MAX_INTERVAL_DAYS, Math.round(days))
  }
  return days
}

/**
 * Suy ra `CardStatus` chuẩn từ thông số SM-2 hiện tại:
 * - `New`: chưa từng ôn (null hoặc repetitions = 0, intervalDays = 0 và chưa có lastReviewedAt)
 * - `Mastered`: đã thuộc sâu (repetitions >= 3 và intervalDays >= 21 ngày)
 * - `Review`: đã vào chu kỳ ôn dài hạn (repetitions >= 2 hoặc intervalDays >= 3 ngày)
 * - `Learning`: đang học ban đầu hoặc đang học lại sau khi quên (AGAIN / HARD mới / lần GOOD đầu tiên)
 */
export function deriveCardStatus(
  state: {
    repetitions: number
    intervalDays: number
    lastReviewedAt?: string | Date | null
  } | null
): CardStatus {
  if (!state) return "New"
  if (
    state.repetitions === 0 &&
    state.intervalDays === 0 &&
    !state.lastReviewedAt
  ) {
    return "New"
  }
  if (state.repetitions >= 3 && state.intervalDays >= 21) {
    return "Mastered"
  }
  if (state.repetitions >= 2 || state.intervalDays >= 3) {
    return "Review"
  }
  return "Learning"
}

/**
 * Tính toán lõi SM-2 tiếp theo (thuần hàm, không phụ thuộc đồng hồ).
 */
export function computeNext(
  prev: SrsCoreInput | null,
  grade: SrsGrade
): SrsCoreNext {
  const ease = prev?.ease ?? DEFAULT_EASE
  const repetitions = prev?.repetitions ?? 0
  const lapses = prev?.lapses ?? 0
  const interval = prev?.intervalDays ?? 0

  if (grade === "AGAIN") {
    return {
      ease: clampEase(ease - 0.2),
      intervalDays: AGAIN_INTERVAL_DAYS,
      repetitions: 0,
      lapses: repetitions > 0 ? lapses + 1 : lapses,
    }
  }

  if (repetitions === 0) {
    const intervalDays =
      grade === "HARD"
        ? NEW_HARD_INTERVAL_DAYS
        : grade === "GOOD"
          ? NEW_GOOD_INTERVAL_DAYS
          : NEW_EASY_INTERVAL_DAYS
    return {
      ease: clampEase(
        grade === "HARD" ? ease - 0.15 : grade === "EASY" ? ease + 0.15 : ease
      ),
      intervalDays,
      // HARD với thẻ mới vẫn xem như chưa thuộc hẳn
      repetitions: grade === "HARD" ? 0 : 1,
      lapses,
    }
  }

  const base = Math.max(interval, 1)
  const goodInterval = Math.max(
    repetitions === 1 ? SECOND_GOOD_INTERVAL_DAYS : base * ease,
    base + 1
  )

  if (grade === "HARD") {
    return {
      ease: clampEase(ease - 0.15),
      intervalDays: clampInterval(Math.max(base * 1.2, base + 1)),
      repetitions: repetitions + 1,
      lapses,
    }
  }

  if (grade === "GOOD") {
    return {
      ease: clampEase(ease),
      intervalDays: clampInterval(goodInterval),
      repetitions: repetitions + 1,
      lapses,
    }
  }

  return {
    ease: clampEase(ease + 0.15),
    intervalDays: clampInterval(
      Math.max(goodInterval * 1.3, Math.round(goodInterval) + 1)
    ),
    repetitions: repetitions + 1,
    lapses,
  }
}

/**
 * Tính trạng thái SRS đầy đủ sau một lần chấm điểm tại thời điểm `now`.
 */
export function scheduleNext(
  prev: SrsMinimalState | null,
  grade: SrsGrade,
  now: Date
): SrsState {
  const next = computeNext(prev, grade)
  const isCorrect = grade !== "AGAIN"
  const lastReviewedAt = now.toISOString()
  const dueAt = new Date(
    now.getTime() + next.intervalDays * DAY_MS
  ).toISOString()

  return {
    ...next,
    status: deriveCardStatus({
      repetitions: next.repetitions,
      intervalDays: next.intervalDays,
      lastReviewedAt,
    }),
    correctCount: (prev?.correctCount ?? 0) + (isCorrect ? 1 : 0),
    incorrectCount: (prev?.incorrectCount ?? 0) + (isCorrect ? 0 : 1),
    dueAt,
    lastReviewedAt,
  }
}

/** Nhãn tiếng Việt ngắn cho một khoảng thời gian tính bằng ngày. */
export function formatInterval(days: number): string {
  const minutes = Math.round(days * 24 * 60)
  if (minutes <= 10) return "<10 phút"
  if (minutes < 60) return `${minutes} phút`
  const hours = minutes / 60
  if (hours < 24) return `${Math.round(hours)} giờ`
  if (days < 30) return `${Math.round(days)} ngày`
  if (days < 365) return `${Math.round(days / 30)} tháng`
  const years = Math.round((days / 365) * 10) / 10
  return `${String(years).replace(".", ",")} năm`
}

/** Dự báo nhãn chu kỳ cho cả 4 nút đánh giá SM-2. */
export function previewIntervals(
  prev: SrsCoreInput | null,
  _now?: Date
): Record<SrsGrade, string> {
  void _now
  return {
    AGAIN: formatInterval(computeNext(prev, "AGAIN").intervalDays),
    HARD: formatInterval(computeNext(prev, "HARD").intervalDays),
    GOOD: formatInterval(computeNext(prev, "GOOD").intervalDays),
    EASY: formatInterval(computeNext(prev, "EASY").intervalDays),
  }
}

/** Thẻ đến hạn khi chưa có trạng thái SRS (thẻ mới) hoặc dueAt <= now. */
export function isDue(
  state: Pick<SrsState, "dueAt"> | null | undefined,
  now: Date
): boolean {
  if (!state) return true
  return new Date(state.dueAt).getTime() <= now.getTime()
}
