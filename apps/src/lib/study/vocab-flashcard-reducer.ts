import {
  previewIntervals,
  scheduleNext,
  type SrsGrade,
} from "@/lib/srs/sm2"
import type { FlashcardItem } from "@/types/flashcard"

export const VOCAB_GRADE_ORDER: readonly SrsGrade[] = [
  "AGAIN",
  "HARD",
  "GOOD",
  "EASY",
] as const

export const VOCAB_GRADE_META: Record<
  SrsGrade,
  {
    label: string
    shortcut: string
    summaryHint: string
    buttonClassName: string
  }
> = {
  AGAIN: {
    label: "Quên",
    shortcut: "1",
    summaryHint: "Lặp lại trong phiên & lưu vào Sổ tay lỗi sai",
    buttonClassName:
      "border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/50 focus-visible:ring-destructive/25",
  },
  HARD: {
    label: "Khó",
    shortcut: "2",
    summaryHint: "Nhớ chậm, rút ngắn chu kỳ ôn",
    buttonClassName:
      "border-warning/35 bg-warning-subtle text-warning-foreground hover:bg-warning/20",
  },
  GOOD: {
    label: "Được",
    shortcut: "3",
    summaryHint: "Nhớ đúng theo lịch SM-2",
    buttonClassName:
      "border-success/35 bg-success-subtle text-success-foreground hover:bg-success/20",
  },
  EASY: {
    label: "Dễ",
    shortcut: "4",
    summaryHint: "Nhớ tức thì, giãn xa lịch ôn",
    buttonClassName:
      "border-info/35 bg-info-subtle text-info-foreground hover:bg-info/20",
  },
}

export interface VocabQueueSlot {
  slotId: number
  card: FlashcardItem
  isRequeued: boolean
}

export interface VocabGradedHistoryEntry {
  historyId: number
  slotIndex: number
  cardBefore: FlashcardItem
  cardAfter: FlashcardItem
  grade: SrsGrade
  intervalLabel: string
  requeuedSlotId: number | null
  timeSpentSeconds: number
}

export type VocabSessionGradeStats = Record<SrsGrade, number>

export interface VocabFlashcardQueueState {
  queue: VocabQueueSlot[]
  isRetryRound: boolean
  currentIndex: number
  isFlipped: boolean
  history: VocabGradedHistoryEntry[]
  historyViewIndex: number | null
  isHistoryFlipped: boolean
  isFinished: boolean
  requeueAgain: boolean
  requeueHardEnabled: boolean
  announcement: string
  nextSlotId: number
  nextHistoryId: number
}

export type VocabFlashcardQueueAction =
  | {
      type: "RESET_DECK"
      cards: FlashcardItem[]
      requeueHardEnabled?: boolean
    }
  | { type: "FLIP" }
  | { type: "GRADE"; grade: SrsGrade; now: Date; timeSpentSeconds?: number }
  | { type: "UNDO" }
  | { type: "PREV_HISTORY" }
  | { type: "NEXT_HISTORY" }
  | { type: "EXIT_HISTORY" }
  | { type: "RETRY_FORGOTTEN" }
  | { type: "SET_REQUEUE_HARD"; enabled: boolean }

export function buildVocabInitialQueue(cards: FlashcardItem[]): VocabQueueSlot[] {
  return cards.map((card, index) => ({
    slotId: index + 1,
    card,
    isRequeued: false,
  }))
}

export function deriveVocabForgottenCards(
  history: readonly VocabGradedHistoryEntry[]
): FlashcardItem[] {
  const latestCardById = new Map<string, FlashcardItem>()
  const forgottenIds = new Set<string>()

  for (const entry of history) {
    latestCardById.set(entry.cardAfter.id, entry.cardAfter)
    if (entry.grade === "AGAIN") {
      forgottenIds.add(entry.cardAfter.id)
    }
  }

  const list: FlashcardItem[] = []
  for (const id of forgottenIds) {
    const card = latestCardById.get(id)
    if (card) list.push(card)
  }
  return list
}

export function deriveVocabGradeCounts(
  history: readonly VocabGradedHistoryEntry[]
): VocabSessionGradeStats {
  const counts: VocabSessionGradeStats = {
    AGAIN: 0,
    HARD: 0,
    GOOD: 0,
    EASY: 0,
  }
  for (const entry of history) {
    counts[entry.grade] += 1
  }
  return counts
}

export function createInitialVocabFlashcardState(
  cards: FlashcardItem[],
  options?: { requeueAgain?: boolean; requeueHardEnabled?: boolean }
): VocabFlashcardQueueState {
  return {
    queue: buildVocabInitialQueue(cards),
    isRetryRound: false,
    currentIndex: 0,
    isFlipped: false,
    history: [],
    historyViewIndex: null,
    isHistoryFlipped: true,
    isFinished: false,
    requeueAgain: options?.requeueAgain ?? true,
    requeueHardEnabled: options?.requeueHardEnabled ?? true,
    announcement: "",
    nextSlotId: cards.length + 1,
    nextHistoryId: 1,
  }
}

export function vocabFlashcardReducer(
  state: VocabFlashcardQueueState,
  action: VocabFlashcardQueueAction
): VocabFlashcardQueueState {
  switch (action.type) {
    case "RESET_DECK": {
      const next = createInitialVocabFlashcardState(action.cards, {
        requeueAgain: state.requeueAgain,
        requeueHardEnabled:
          action.requeueHardEnabled ?? state.requeueHardEnabled,
      })
      return {
        ...next,
        nextHistoryId: state.nextHistoryId,
      }
    }

    case "FLIP": {
      if (state.isFinished) return state

      const isReviewingHistory = state.historyViewIndex !== null
      const historyEntry =
        isReviewingHistory &&
        state.historyViewIndex !== null &&
        state.historyViewIndex < state.history.length
          ? state.history[state.historyViewIndex]
          : null
      const displayedCard = historyEntry
        ? historyEntry.cardBefore
        : state.queue[state.currentIndex]?.card

      if (!displayedCard) return state

      if (isReviewingHistory) {
        const nextFlipped = !state.isHistoryFlipped
        return {
          ...state,
          isHistoryFlipped: nextFlipped,
          announcement: nextFlipped
            ? `Đang xem mặt sau thẻ cũ: ${displayedCard.definition}.`
            : `Đang xem mặt trước thẻ cũ: ${displayedCard.term}.`,
        }
      }

      const nextFlipped = !state.isFlipped
      return {
        ...state,
        isFlipped: nextFlipped,
        announcement: nextFlipped
          ? `Đã lật mặt sau: ${displayedCard.definition}. Bấm 1 Quên, 2 Khó, 3 Được, hoặc 4 Dễ để chấm.`
          : `Đã lật lại mặt trước: ${displayedCard.term}.`,
      }
    }

    case "GRADE": {
      if (
        state.isFinished ||
        state.historyViewIndex !== null ||
        !state.isFlipped
      ) {
        return state
      }
      const slot = state.queue[state.currentIndex]
      if (!slot) return state

      const cardBefore = slot.card
      const intervals = previewIntervals(cardBefore.srs ?? null, action.now)
      const intervalLabel = intervals[action.grade]
      const nextSrs = scheduleNext(
        cardBefore.srs ?? null,
        action.grade,
        action.now
      )
      const cardAfter: FlashcardItem = {
        ...cardBefore,
        srs: nextSrs,
        srsData: {
          status: nextSrs.status,
          easeFactor: nextSrs.ease,
          interval: nextSrs.intervalDays,
          repetitions: nextSrs.repetitions,
        },
      }

      const shouldRequeue =
        (action.grade === "AGAIN" && state.requeueAgain) ||
        (action.grade === "HARD" && state.requeueHardEnabled)

      const requeuedSlotId = shouldRequeue ? state.nextSlotId : null
      const nextQueue = state.queue.map((item, idx) =>
        idx >= state.currentIndex && item.card.id === cardBefore.id
          ? { ...item, card: cardAfter }
          : item
      )

      if (shouldRequeue && requeuedSlotId !== null) {
        nextQueue.push({
          slotId: requeuedSlotId,
          card: cardAfter,
          isRequeued: true,
        })
      }

      const newEntry: VocabGradedHistoryEntry = {
        historyId: state.nextHistoryId,
        slotIndex: state.currentIndex,
        cardBefore,
        cardAfter,
        grade: action.grade,
        intervalLabel,
        requeuedSlotId,
        timeSpentSeconds: Math.max(0, Math.round(action.timeSpentSeconds ?? 0)),
      }

      const nextIndex = state.currentIndex + 1
      const willFinish = nextIndex >= nextQueue.length
      const gradeLabel = VOCAB_GRADE_META[action.grade].label

      const announcement = willFinish
        ? `Đã chấm ${gradeLabel} (${intervalLabel}) cho ${cardBefore.term}. Đã hoàn thành phiên ôn tập.`
        : `Đã chấm ${gradeLabel} (${intervalLabel}) cho ${cardBefore.term}.${
            shouldRequeue ? " Thẻ sẽ lặp lại ở cuối phiên." : ""
          }`

      return {
        ...state,
        queue: nextQueue,
        history: [...state.history, newEntry],
        currentIndex: nextIndex,
        isFlipped: false,
        historyViewIndex: null,
        isFinished: willFinish,
        announcement,
        nextSlotId: shouldRequeue ? state.nextSlotId + 1 : state.nextSlotId,
        nextHistoryId: state.nextHistoryId + 1,
      }
    }

    case "UNDO": {
      if (state.history.length === 0) return state

      const lastEntry = state.history[state.history.length - 1]
      const nextHistory = state.history.slice(0, -1)
      const nextQueue = state.queue
        .filter((item) => item.slotId !== lastEntry.requeuedSlotId)
        .map((item, idx) =>
          idx >= lastEntry.slotIndex && item.card.id === lastEntry.cardBefore.id
            ? { ...item, card: lastEntry.cardBefore }
            : item
        )

      return {
        ...state,
        history: nextHistory,
        queue: nextQueue,
        currentIndex: lastEntry.slotIndex,
        isFinished: false,
        historyViewIndex: null,
        isHistoryFlipped: true,
        isFlipped: false,
        announcement: `Đã hoàn tác lần chấm ${VOCAB_GRADE_META[lastEntry.grade].label} của thẻ ${lastEntry.cardBefore.term}.`,
      }
    }

    case "PREV_HISTORY": {
      if (state.isFinished || state.history.length === 0) return state

      const nextViewIdx =
        state.historyViewIndex === null
          ? state.history.length - 1
          : Math.max(0, state.historyViewIndex - 1)

      if (nextViewIdx === state.historyViewIndex) return state

      const entry = state.history[nextViewIdx]
      return {
        ...state,
        historyViewIndex: nextViewIdx,
        isHistoryFlipped: true,
        announcement: entry
          ? `Đang xem lại thẻ đã chấm ${nextViewIdx + 1}/${state.history.length}: ${entry.cardBefore.term}.`
          : state.announcement,
      }
    }

    case "NEXT_HISTORY": {
      if (state.isFinished || state.historyViewIndex === null) return state

      if (state.historyViewIndex + 1 < state.history.length) {
        const nextViewIdx = state.historyViewIndex + 1
        const entry = state.history[nextViewIdx]
        return {
          ...state,
          historyViewIndex: nextViewIdx,
          isHistoryFlipped: true,
          announcement: entry
            ? `Đang xem lại thẻ đã chấm ${nextViewIdx + 1}/${state.history.length}: ${entry.cardBefore.term}.`
            : state.announcement,
        }
      }

      const active = state.queue[state.currentIndex]
      return {
        ...state,
        historyViewIndex: null,
        announcement: active
          ? `Đã quay về thẻ hiện tại: ${active.card.term}.`
          : state.announcement,
      }
    }

    case "EXIT_HISTORY": {
      if (state.historyViewIndex === null) return state
      const active = state.queue[state.currentIndex]
      return {
        ...state,
        historyViewIndex: null,
        announcement: active
          ? `Đã quay về thẻ hiện tại: ${active.card.term}.`
          : state.announcement,
      }
    }

    case "RETRY_FORGOTTEN": {
      const forgottenCards = deriveVocabForgottenCards(state.history)
      if (forgottenCards.length === 0) return state

      return {
        ...state,
        queue: buildVocabInitialQueue(forgottenCards),
        isRetryRound: true,
        currentIndex: 0,
        isFlipped: false,
        history: [],
        historyViewIndex: null,
        isHistoryFlipped: true,
        isFinished: false,
        announcement: `Bắt đầu ôn lại ${forgottenCards.length} thẻ vừa đánh dấu Quên.`,
        nextSlotId: forgottenCards.length + 1,
      }
    }

    case "SET_REQUEUE_HARD": {
      return {
        ...state,
        requeueHardEnabled: action.enabled,
      }
    }
  }
}
