import { describe, expect, it } from "vitest"

import {
  dispatchFlashcardShortcut,
  type FlashcardShortcutEventLike,
  type UseFlashcardShortcutsOptions,
} from "@/components/kanji/flashcards/player/use-flashcard-shortcuts"

function createHarness(
  overrides: Partial<UseFlashcardShortcutsOptions> = {}
) {
  const calls: string[] = []
  const options: UseFlashcardShortcutsOptions = {
    enabled: true,
    isFinished: false,
    isFlipped: false,
    isReviewingHistory: false,
    isHelpOpen: false,
    canGoPrev: true,
    canGoNext: true,
    canUndo: true,
    canRetryForgotten: true,
    canRestartNewRound: true,
    onFlip: () => calls.push("flip"),
    onGrade: (grade) => calls.push(`grade:${grade}`),
    onPrevHistory: () => calls.push("prev"),
    onNextHistory: () => calls.push("next"),
    onExitHistory: () => calls.push("exitHistory"),
    onUndo: () => calls.push("undo"),
    onOpenHelp: () => calls.push("openHelp"),
    onCloseHelp: () => calls.push("closeHelp"),
    onRestartNewRound: () => calls.push("restart"),
    onRetryForgotten: () => calls.push("retryForgotten"),
    ...overrides,
  }

  function fire(
    key: string,
    extra: Partial<Omit<FlashcardShortcutEventLike, "key">> = {}
  ) {
    let prevented = false
    dispatchFlashcardShortcut(
      {
        key,
        preventDefault: () => {
          prevented = true
        },
        ...extra,
      },
      options
    )
    return prevented
  }

  return { calls, fire }
}

describe("dispatchFlashcardShortcut", () => {
  it("flips on Space (with preventDefault to block scroll) and Enter", () => {
    const { calls, fire } = createHarness({ isFlipped: false })
    expect(fire(" ", { code: "Space" })).toBe(true)
    expect(fire("Enter")).toBe(true)
    expect(calls).toEqual(["flip", "flip"])
  })

  it("ignores 1-4 when card is unflipped, and grades AGAIN/HARD/GOOD/EASY when flipped", () => {
    const unflipped = createHarness({ isFlipped: false })
    expect(unflipped.fire("1")).toBe(false)
    expect(unflipped.fire("2")).toBe(false)
    expect(unflipped.fire("3")).toBe(false)
    expect(unflipped.fire("4")).toBe(false)
    expect(unflipped.calls).toEqual([])

    const flipped = createHarness({ isFlipped: true })
    expect(flipped.fire("1")).toBe(true)
    expect(flipped.fire("2")).toBe(true)
    expect(flipped.fire("3")).toBe(true)
    expect(flipped.fire("4")).toBe(true)
    expect(flipped.calls).toEqual([
      "grade:AGAIN",
      "grade:HARD",
      "grade:GOOD",
      "grade:EASY",
    ])
  })

  it("blocks grading 1-4 during history review, while supporting ArrowLeft, ArrowRight, and Escape", () => {
    const { calls, fire } = createHarness({
      isFlipped: true,
      isReviewingHistory: true,
    })
    expect(fire("3")).toBe(false)
    expect(fire("ArrowLeft")).toBe(true)
    expect(fire("ArrowRight")).toBe(true)
    expect(fire("Escape")).toBe(true)
    expect(calls).toEqual(["prev", "next", "exitHistory"])
  })

  it("supports Z, Ctrl+Z, Cmd+Z undo and ? / Esc help dialog", () => {
    const active = createHarness({ isFlipped: true })
    expect(active.fire("z")).toBe(true)
    expect(active.fire("z", { ctrlKey: true })).toBe(true)
    expect(active.fire("z", { metaKey: true })).toBe(true)
    expect(active.fire("?", { shiftKey: true })).toBe(true)
    expect(active.calls).toEqual(["undo", "undo", "undo", "openHelp"])

    const helpOpen = createHarness({
      isHelpOpen: true,
      isFlipped: true,
      isReviewingHistory: true,
    })
    expect(helpOpen.fire(" ")).toBe(false)
    expect(helpOpen.fire("1")).toBe(false)
    expect(helpOpen.fire("Escape")).toBe(true)
    expect(helpOpen.calls).toEqual(["closeHelp"])
  })

  it("handles Enter (new round) and R (retry forgotten) on summary screen", () => {
    const summary = createHarness({ isFinished: true })
    expect(summary.fire("Enter")).toBe(true)
    expect(summary.fire("r")).toBe(true)
    expect(summary.fire("R")).toBe(true)
    expect(summary.fire("1")).toBe(false)
    expect(summary.calls).toEqual([
      "restart",
      "retryForgotten",
      "retryForgotten",
    ])
  })

  it("ignores e.repeat, IME composing, unrelated modifiers, and editable targets", () => {
    const { calls, fire } = createHarness({ isFlipped: true })

    expect(fire(" ", { repeat: true })).toBe(false)
    expect(fire("1", { isComposing: true })).toBe(false)
    expect(fire("1", { ctrlKey: true })).toBe(false)
    expect(fire("z", { ctrlKey: true, shiftKey: true })).toBe(false)
    expect(fire(" ", { target: { tagName: "INPUT" } })).toBe(false)
    expect(fire("1", { target: { tagName: "TEXTAREA" } })).toBe(false)
    expect(fire("z", { target: { tagName: "SELECT" } })).toBe(false)
    expect(
      fire(" ", { target: { tagName: "DIV", isContentEditable: true } })
    ).toBe(false)

    expect(calls).toEqual([])
  })
})
