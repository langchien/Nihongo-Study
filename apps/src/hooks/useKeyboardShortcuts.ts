"use client"

import * as React from "react"
import { useOptionalAppSettings } from "@/components/providers/app-settings-provider"
import { isEditableTarget } from "@/lib/keyboard"

export interface ShortcutHandlers {
  onFlip?: () => void
  onPrev?: () => void
  onNext?: () => void
  onAnswerAgain?: () => void
  onAnswerHard?: () => void
  onAnswerGood?: () => void
  onAnswerEasy?: () => void
  onUndo?: () => void
  onEscape?: () => void
  onShuffle?: () => void
  onReverse?: () => void
  onSpeak?: () => void
  onOpenCheatsheet?: () => void
}

export interface ShortcutItem {
  id: string
  label: string
  description: string
  defaultKey: string
  currentKey: string
  category: "study" | "navigation" | "global"
}

export const DEFAULT_SHORTCUTS: Record<string, string> = {
  flip: "Space",
  prev: "ArrowLeft",
  next: "ArrowRight",
  answerAgain: "1",
  answerHard: "2",
  answerGood: "3",
  answerEasy: "4",
  undo: "z",
  shuffle: "s",
  reverse: "r",
  speak: "a",
  cheatsheet: "?",
}

export function useKeyboardShortcuts(
  handlers: ShortcutHandlers,
  options?: {
    enabled?: boolean
    ignoreInputs?: boolean
  }
) {
  const { enabled = true, ignoreInputs = true } = options ?? {}
  const settings = useOptionalAppSettings()
  const activeEnabled = enabled && settings.keyboardShortcuts

  const handlersRef = React.useRef(handlers)
  React.useEffect(() => {
    handlersRef.current = handlers
  }, [handlers])

  React.useEffect(() => {
    if (!activeEnabled) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return

      if (ignoreInputs && isEditableTarget(e.target)) {
        return
      }

      if (e.ctrlKey || e.metaKey || e.altKey) {
        return
      }

      const h = handlersRef.current

      // Esc: thoát chế độ xem lại / đóng overlay con
      if (e.code === "Escape") {
        if (h.onEscape) {
          e.preventDefault()
          h.onEscape()
          return
        }
      }

      // '?': mở bảng phím tắt
      if (e.key === "?" || (e.shiftKey && e.code === "Slash")) {
        if (h.onOpenCheatsheet) {
          e.preventDefault()
          h.onOpenCheatsheet()
          return
        }
      }

      // Space: Flip hoặc Confirm
      if (e.code === "Space") {
        if (h.onFlip) {
          e.preventDefault()
          h.onFlip()
          return
        }
      }

      // ArrowLeft / ArrowRight
      if (e.code === "ArrowLeft") {
        if (h.onPrev) {
          e.preventDefault()
          h.onPrev()
          return
        }
      }

      if (e.code === "ArrowRight") {
        if (h.onNext) {
          e.preventDefault()
          h.onNext()
          return
        }
      }

      // Số 1-4 theo chuẩn SM-2: 1=Quên (AGAIN), 2=Khó (HARD), 3=Được (GOOD), 4=Dễ (EASY)
      if (e.code === "Digit1" || e.code === "Numpad1" || e.key === "1") {
        if (h.onAnswerAgain) {
          e.preventDefault()
          h.onAnswerAgain()
          return
        }
      }

      if (e.code === "Digit2" || e.code === "Numpad2" || e.key === "2") {
        if (h.onAnswerHard) {
          e.preventDefault()
          h.onAnswerHard()
          return
        }
      }

      if (e.code === "Digit3" || e.code === "Numpad3" || e.key === "3") {
        if (h.onAnswerGood) {
          e.preventDefault()
          h.onAnswerGood()
          return
        }
      }

      if (e.code === "Digit4" || e.code === "Numpad4" || e.key === "4") {
        if (h.onAnswerEasy) {
          e.preventDefault()
          h.onAnswerEasy()
          return
        }
      }

      // Phím Z (Undo)
      if (e.code === "KeyZ" || e.key.toLowerCase() === "z") {
        if (h.onUndo) {
          e.preventDefault()
          h.onUndo()
          return
        }
      }

      // Phím S (Shuffle)
      if (e.code === "KeyS" || e.key.toLowerCase() === "s") {
        if (h.onShuffle) {
          e.preventDefault()
          h.onShuffle()
          return
        }
      }

      // Phím R (Reverse)
      if (e.code === "KeyR" || e.key.toLowerCase() === "r") {
        if (h.onReverse) {
          e.preventDefault()
          h.onReverse()
          return
        }
      }

      // Phím A (Audio TTS)
      if (e.code === "KeyA" || e.key.toLowerCase() === "a") {
        if (h.onSpeak) {
          e.preventDefault()
          h.onSpeak()
          return
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [activeEnabled, ignoreInputs])
}
