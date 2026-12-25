import { describe, expect, it } from "vitest"

import {
  createInitialFlashcardState,
  deriveForgottenCards,
  deriveGradeCounts,
  flashcardQueueReducer,
} from "@/components/kanji/flashcards/player/flashcard-queue-reducer"
import type { FlashcardItem, SrsState } from "@/lib/kanji/flashcards/types"

const NOW = new Date("2026-12-24T08:00:00.000Z")

function makeKanjiCard(
  id: string,
  character: string,
  hanViet: string,
  meaningVi: string,
  srs: SrsState | null = null
): FlashcardItem {
  return {
    key: `kanji:${id}`,
    itemType: "KANJI",
    kanji: {
      id,
      character,
      hanViet,
      meaningVi,
      mnemonic: `Chiết tự ${character}`,
      similarKanjis: [],
      lessonIds: ["l1"],
      isLearned: true,
      topicIds: [],
      baseRadicalIds: [],
      radicals: [],
    },
    srs,
  }
}

const EXISTING_SRS: SrsState = {
  status: "Review",
  ease: 2.5,
  intervalDays: 6,
  repetitions: 2,
  lapses: 0,
  correctCount: 2,
  incorrectCount: 0,
  dueAt: "2026-12-24T00:00:00.000Z",
  lastReviewedAt: "2026-12-18T00:00:00.000Z",
}

describe("flashcardQueueReducer", () => {
  it("flips current card front and back, and blocks grading while unflipped", () => {
    const cards = [makeKanjiCard("k1", "日", "NHẬT", "Mặt trời")]
    let state = createInitialFlashcardState(cards)

    const ignored = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    expect(ignored).toBe(state)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    expect(state.isFlipped).toBe(true)
    expect(state.announcement).toMatch(/NHẬT/)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    expect(state.isFlipped).toBe(false)
    expect(state.announcement).toMatch(/mặt trước/)
  })

  it("grades 4 levels and respects requeue policy for AGAIN and HARD", () => {
    const cards = [
      makeKanjiCard("k1", "日", "NHẬT", "Mặt trời"),
      makeKanjiCard("k2", "月", "NGUYỆT", "Mặt trăng"),
      makeKanjiCard("k3", "火", "HỎA", "Lửa"),
      makeKanjiCard("k4", "水", "THỦY", "Nước"),
    ]

    let state = createInitialFlashcardState(cards, {
      onAgain: "requeue",
      initialHardBehavior: "none",
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    expect(state.queue.length).toBe(5)
    expect(state.queue[4].isRequeued).toBe(true)
    expect(state.queue[4].slotId).toBe(5)
    expect(state.history[0].historyId).toBe(1)
    expect(state.history[0].requeuedSlotId).toBe(5)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "HARD",
      now: NOW,
    })
    expect(state.queue.length).toBe(5)
    expect(state.history[1].historyId).toBe(2)
    expect(state.history[1].requeuedSlotId).toBeNull()

    state = flashcardQueueReducer(state, {
      type: "SET_REQUEUE_HARD",
      enabled: true,
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "HARD",
      now: NOW,
    })
    expect(state.queue.length).toBe(6)
    expect(state.queue[5].isRequeued).toBe(true)
    expect(state.queue[5].slotId).toBe(6)
    expect(state.history[2].historyId).toBe(3)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    expect(state.queue.length).toBe(6)
    expect(state.history[3].historyId).toBe(4)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "EASY",
      now: NOW,
    })
    expect(state.queue.length).toBe(6)
    expect(state.history[4].historyId).toBe(5)

    expect(deriveGradeCounts(state.history)).toEqual({
      AGAIN: 1,
      HARD: 2,
      GOOD: 1,
      EASY: 1,
    })

    let noRequeue = createInitialFlashcardState([cards[0]], {
      onAgain: "none",
    })
    noRequeue = flashcardQueueReducer(noRequeue, { type: "FLIP" })
    noRequeue = flashcardQueueReducer(noRequeue, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    expect(noRequeue.queue.length).toBe(1)
    expect(noRequeue.isFinished).toBe(true)
    expect(noRequeue.history[0].requeuedSlotId).toBeNull()

    const withRequeueHardBool = createInitialFlashcardState([cards[0]], {
      requeueHard: true,
    })
    expect(withRequeueHardBool.requeueHardEnabled).toBe(true)
  })

  it("undoes mid-session (removing requeued slot, restoring SRS) and keeps IDs monotonic", () => {
    const cards = [
      makeKanjiCard("k1", "山", "SƠN", "Núi", EXISTING_SRS),
      makeKanjiCard("k2", "川", "XUYÊN", "Sông"),
    ]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    expect(state.queue.length).toBe(3)
    expect(state.history[0].historyId).toBe(1)
    expect(state.history[0].requeuedSlotId).toBe(3)

    state = flashcardQueueReducer(state, { type: "UNDO" })
    expect(state.queue.length).toBe(2)
    expect(state.currentIndex).toBe(0)
    expect(state.history.length).toBe(0)
    expect(state.isFlipped).toBe(false)
    expect(state.queue[0].card.srs).toEqual(EXISTING_SRS)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    expect(state.history[0].historyId).toBe(2)
    expect(state.history[0].requeuedSlotId).toBe(4)
    expect(state.queue[2].slotId).toBe(4)
  })

  it("undoes from finished summary screen and restores previous SRS", () => {
    const cards = [makeKanjiCard("k1", "木", "MỘC", "Cây", EXISTING_SRS)]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    expect(state.isFinished).toBe(true)
    expect(state.currentIndex).toBe(1)
    expect(state.queue[0].card.srs).not.toEqual(EXISTING_SRS)

    state = flashcardQueueReducer(state, { type: "UNDO" })
    expect(state.isFinished).toBe(false)
    expect(state.currentIndex).toBe(0)
    expect(state.history.length).toBe(0)
    expect(state.queue[0].card.srs).toEqual(EXISTING_SRS)
  })

  it("navigates history review (PREV/NEXT/EXIT) and flips history card safely", () => {
    const cards = [
      makeKanjiCard("k1", "一", "NHẤT", "Một"),
      makeKanjiCard("k2", "二", "NHỊ", "Hai"),
      makeKanjiCard("k3", "三", "TAM", "Ba"),
    ]

    let state = createInitialFlashcardState(cards)
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "EASY",
      now: NOW,
    })

    state = flashcardQueueReducer(state, { type: "PREV_HISTORY" })
    expect(state.historyViewIndex).toBe(1)
    expect(state.isHistoryFlipped).toBe(true)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    expect(state.isHistoryFlipped).toBe(false)
    expect(state.isFlipped).toBe(false)

    const blocked = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    expect(blocked).toBe(state)

    state = flashcardQueueReducer(state, { type: "PREV_HISTORY" })
    expect(state.historyViewIndex).toBe(0)
    expect(state.isHistoryFlipped).toBe(true)

    state = flashcardQueueReducer(state, { type: "NEXT_HISTORY" })
    expect(state.historyViewIndex).toBe(1)

    state = flashcardQueueReducer(state, { type: "NEXT_HISTORY" })
    expect(state.historyViewIndex).toBeNull()

    state = flashcardQueueReducer(state, { type: "PREV_HISTORY" })
    expect(state.historyViewIndex).toBe(1)
    state = flashcardQueueReducer(state, { type: "EXIT_HISTORY" })
    expect(state.historyViewIndex).toBeNull()
  })

  it("retries forgotten cards and resets deck preserving or updating policy", () => {
    const cards = [
      makeKanjiCard("k1", "人", "NHÂN", "Người"),
      makeKanjiCard("k2", "口", "KHẨU", "Miệng"),
    ]

    let state = createInitialFlashcardState(cards, {
      onAgain: "requeue",
      initialHardBehavior: "none",
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "AGAIN",
      now: NOW,
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })
    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "GOOD",
      now: NOW,
    })

    expect(state.isFinished).toBe(true)
    expect(deriveForgottenCards(state.history).length).toBe(1)

    state = flashcardQueueReducer(state, { type: "RETRY_FORGOTTEN" })
    expect(state.isRetryRound).toBe(true)
    expect(state.isFinished).toBe(false)
    expect(state.queue.length).toBe(1)
    expect(state.queue[0].card.key).toBe("kanji:k1")
    expect(state.history.length).toBe(0)
    expect(state.nextSlotId).toBe(2)

    state = flashcardQueueReducer(state, {
      type: "SET_REQUEUE_HARD",
      enabled: true,
    })
    const resetWithoutPolicy = flashcardQueueReducer(state, {
      type: "RESET_DECK",
      cards,
    })
    expect(resetWithoutPolicy.isRetryRound).toBe(false)
    expect(resetWithoutPolicy.queue.length).toBe(2)
    expect(resetWithoutPolicy.requeueHardEnabled).toBe(true)
    expect(resetWithoutPolicy.nextHistoryId).toBe(state.nextHistoryId)

    const resetWithPolicy = flashcardQueueReducer(resetWithoutPolicy, {
      type: "RESET_DECK",
      cards,
      policy: { onAgain: "none", initialHardBehavior: "none" },
    })
    expect(resetWithPolicy.requeueAgain).toBe(false)
    expect(resetWithPolicy.requeueHardEnabled).toBe(false)
  })

  it("handles empty deck initialization cleanly and ignores actions safely", () => {
    const initial = createInitialFlashcardState([])
    expect(initial.queue).toEqual([])
    expect(initial.currentIndex).toBe(0)
    expect(initial.isFinished).toBe(false)
    expect(initial.isFlipped).toBe(false)
    expect(initial.nextSlotId).toBe(1)
    expect(initial.nextHistoryId).toBe(1)

    expect(flashcardQueueReducer(initial, { type: "FLIP" })).toBe(initial)
    expect(
      flashcardQueueReducer(initial, {
        type: "GRADE",
        grade: "GOOD",
        now: NOW,
      })
    ).toBe(initial)
    expect(flashcardQueueReducer(initial, { type: "UNDO" })).toBe(initial)
    expect(flashcardQueueReducer(initial, { type: "PREV_HISTORY" })).toBe(
      initial
    )
    expect(flashcardQueueReducer(initial, { type: "RETRY_FORGOTTEN" })).toBe(
      initial
    )
  })

  it("flips, grades, finishes, and undoes COMPOUND cards restoring SRS and deriveGradeCounts", () => {
    const compoundCard: FlashcardItem = {
      key: "compound:c1",
      itemType: "COMPOUND",
      compound: {
        id: "c1",
        word: "電車",
        hanViet: "ĐIỆN XA",
        meaningVi: "Tàu điện",
        note: "Điện + Xe",
        kanjiIds: ["k1", "k2"],
      },
      srs: EXISTING_SRS,
    }
    const kanjiCard = makeKanjiCard("k1", "電", "ĐIỆN", "Điện")

    let state = createInitialFlashcardState([compoundCard, kanjiCard])
    expect(state.isFinished).toBe(false)

    state = flashcardQueueReducer(state, { type: "FLIP" })
    expect(state.isFlipped).toBe(true)
    expect(state.announcement).toMatch(/電車/)
    expect(state.announcement).toMatch(/ĐIỆN XA/)
    expect(state.announcement).toMatch(/Tàu điện/)

    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "HARD",
      now: NOW,
    })
    expect(state.currentIndex).toBe(1)
    expect(state.isFlipped).toBe(false)
    expect(state.isFinished).toBe(false)
    expect(state.history[0].optimisticSnapshot).toEqual({
      itemType: "COMPOUND",
      itemId: "c1",
      previous: EXISTING_SRS,
    })
    expect(state.queue[0].card.srs).not.toEqual(EXISTING_SRS)
    expect(deriveGradeCounts(state.history)).toEqual({
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 0,
    })

    state = flashcardQueueReducer(state, { type: "FLIP" })
    state = flashcardQueueReducer(state, {
      type: "GRADE",
      grade: "EASY",
      now: NOW,
    })
    expect(state.isFinished).toBe(true)
    expect(state.currentIndex).toBe(2)
    expect(deriveGradeCounts(state.history)).toEqual({
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 1,
    })

    state = flashcardQueueReducer(state, { type: "UNDO" })
    expect(state.isFinished).toBe(false)
    expect(state.currentIndex).toBe(1)
    expect(state.isFlipped).toBe(false)
    expect(state.historyViewIndex).toBeNull()
    expect(state.queue[1].card.srs).toBeNull()
    expect(deriveGradeCounts(state.history)).toEqual({
      AGAIN: 0,
      HARD: 1,
      GOOD: 0,
      EASY: 0,
    })

    state = flashcardQueueReducer(state, { type: "UNDO" })
    expect(state.currentIndex).toBe(0)
    expect(state.isFlipped).toBe(false)
    expect(state.queue[0].card.srs).toEqual(EXISTING_SRS)
    expect(deriveGradeCounts(state.history)).toEqual({
      AGAIN: 0,
      HARD: 0,
      GOOD: 0,
      EASY: 0,
    })
  })
})
