import { describe, it, expect } from "vitest"
import {
  createInitialVocabFlashcardState,
  deriveVocabForgottenCards,
  deriveVocabGradeCounts,
  vocabFlashcardReducer,
} from "@/lib/study/vocab-flashcard-reducer"
import type { FlashcardItem } from "@/types/flashcard"

const SAMPLE_CARDS: FlashcardItem[] = [
  {
    id: "card-1",
    studySetId: "set-1",
    term: "勉強",
    reading: "べんきょう",
    definition: "Học tập",
    srs: null,
  },
  {
    id: "card-2",
    studySetId: "set-1",
    term: "学校",
    reading: "がっこう",
    definition: "Trường học",
    srs: null,
  },
]

const NOW = new Date("2026-12-25T10:00:00.000Z")

describe("vocabFlashcardReducer (SM-2 4 nút + Re-queue + Undo + Lịch sử)", () => {
  it("không cho chấm điểm khi thẻ chưa được lật", () => {
    const initial = createInitialVocabFlashcardState(SAMPLE_CARDS)
    const next = vocabFlashcardReducer(initial, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    expect(next).toBe(initial)
  })

  it("lật thẻ, chấm AGAIN sẽ đẩy thẻ lặp lại vào cuối hàng đợi", () => {
    let state = createInitialVocabFlashcardState(SAMPLE_CARDS)
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    expect(state.isFlipped).toBe(true)

    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
      timeSpentSeconds: 3,
    })

    expect(state.isFlipped).toBe(false)
    expect(state.currentIndex).toBe(1)
    expect(state.queue).toHaveLength(3)
    expect(state.queue[2].card.id).toBe("card-1")
    expect(state.queue[2].isRequeued).toBe(true)
    expect(state.history).toHaveLength(1)
    expect(state.history[0].grade).toBe("AGAIN")
    expect(state.history[0].requeuedSlotId).toBe(state.queue[2].slotId)
  })

  it("tôn trọng công tắc requeueHardEnabled khi chấm HARD", () => {
    let disabledState = createInitialVocabFlashcardState(SAMPLE_CARDS, {
      requeueHardEnabled: false,
    })
    disabledState = vocabFlashcardReducer(disabledState, { type: "FLIP" })
    disabledState = vocabFlashcardReducer(disabledState, {
      type: "GRADE",
      grade: "HARD",
      now: NOW,
    })
    expect(disabledState.queue).toHaveLength(2)

    let enabledState = createInitialVocabFlashcardState(SAMPLE_CARDS, {
      requeueHardEnabled: false,
    })
    enabledState = vocabFlashcardReducer(enabledState, {
      type: "SET_REQUEUE_HARD",
      enabled: true,
    })
    enabledState = vocabFlashcardReducer(enabledState, { type: "FLIP" })
    enabledState = vocabFlashcardReducer(enabledState, {
      type: "GRADE",
      grade: "HARD",
      now: NOW,
    })
    expect(enabledState.queue).toHaveLength(3)
    expect(enabledState.queue[2].isRequeued).toBe(true)
  })

  it("UNDO gỡ slot lặp lại và khôi phục trạng thái SRS trước đó", () => {
    let state = createInitialVocabFlashcardState(SAMPLE_CARDS)
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    expect(state.queue).toHaveLength(3)
    expect(state.currentIndex).toBe(1)

    state = vocabFlashcardReducer(state, { type: "UNDO" })
    expect(state.queue).toHaveLength(2)
    expect(state.currentIndex).toBe(0)
    expect(state.history).toHaveLength(0)
    expect(state.queue[0].card.srs).toBeNull()
    expect(state.isFlipped).toBe(false)
  })

  it("xem lại lịch sử (PREV/NEXT/EXIT_HISTORY) không cho chấm đè khi đang xem thẻ cũ", () => {
    let state = createInitialVocabFlashcardState(SAMPLE_CARDS)
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    state = vocabFlashcardReducer(state, { type: "PREV_HISTORY" })
    expect(state.historyViewIndex).toBe(0)

    const ignored = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "EASY",
      now: NOW,
    })
    expect(ignored).toBe(state)

    state = vocabFlashcardReducer(state, { type: "EXIT_HISTORY" })
    expect(state.historyViewIndex).toBeNull()

    state = vocabFlashcardReducer(state, { type: "PREV_HISTORY" })
    state = vocabFlashcardReducer(state, { type: "NEXT_HISTORY" })
    expect(state.historyViewIndex).toBeNull()
  })

  it("hoàn thành phiên, thống kê gradeCounts và hỗ trợ RETRY_FORGOTTEN", () => {
    let state = createInitialVocabFlashcardState(SAMPLE_CARDS)
    // Card 1: AGAIN -> requeued at index 2
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    // Card 2: EASY
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "EASY",
      now: NOW,
    })
    // Card 1 retry: GOOD
    state = vocabFlashcardReducer(state, { type: "FLIP" })
    state = vocabFlashcardReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })

    expect(state.isFinished).toBe(true)
    expect(deriveVocabGradeCounts(state.history)).toEqual({
      AGAIN: 1,
      HARD: 0,
      GOOD: 1,
      EASY: 1,
    })
    const forgotten = deriveVocabForgottenCards(state.history)
    expect(forgotten.map((c) => c.id)).toEqual(["card-1"])

    state = vocabFlashcardReducer(state, { type: "RETRY_FORGOTTEN" })
    expect(state.isFinished).toBe(false)
    expect(state.isRetryRound).toBe(true)
    expect(state.queue).toHaveLength(1)
    expect(state.queue[0].card.id).toBe("card-1")
    expect(state.history).toHaveLength(0)
  })
})
