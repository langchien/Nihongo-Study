"use client"

import * as React from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { toast } from "sonner"
import { isStudyAnswerCorrect } from "@/lib/study-matcher"
import { startStudySessionAction, endStudySessionAction } from "@/actions/study"
import {
  parseStudySessionParams,
  resolveStudyExitHref,
} from "@/lib/study/session-params"

export interface CardItem {
  id: string
  studySetId: string
  term: string
  reading: string
  definition: string
  example?: string | null
  exampleTranslation?: string | null
  imageUrl?: string | null
  audioUrl?: string | null
  note?: string | null
  jlptLevel?: string | null
  wordType?: string | null
  studySet?: { id: string; name: string } | null
}

export type QuestionKind = "multiple-choice" | "true-false" | "written"

export interface TestQuestion {
  id: string
  card: CardItem
  kind: QuestionKind
  prompt: string
  subPrompt?: string
  correctAnswer: string
  options?: string[]
  tfPair?: { isTrue: boolean; displayedAnswer: string }
  userAnswer?: string
  isCorrect?: boolean
}

export type TestPhase = "config" | "testing" | "result"

export function useTestEngine(setId?: string) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const parsedParams = React.useMemo(
    () => parseStudySessionParams(searchParams, { defaultShuffle: true }),
    [searchParams]
  )
  const effectiveSetId = setId ?? parsedParams.setId ?? undefined
  const exitHref = React.useMemo(
    () =>
      resolveStudyExitHref({
        setId: effectiveSetId,
        targetMode: parsedParams.targetMode,
        tagId: parsedParams.tagId,
      }),
    [effectiveSetId, parsedParams.targetMode, parsedParams.tagId]
  )
  const pbStorageKey = `nihongo_test_pb_${effectiveSetId ?? parsedParams.targetMode}`

  // Dữ liệu bộ thẻ
  const [allCards, setAllCards] = React.useState<CardItem[]>([])
  const [setName, setSetName] = React.useState("")
  const [loading, setLoading] = React.useState(true)
  const [sessionId, setSessionId] = React.useState<string | null>(null)

  // Cấu hình bài kiểm tra
  const [testPhase, setTestPhase] = React.useState<TestPhase>("config")
  const [questionCount, setQuestionCount] = React.useState<number>(20)
  const [allowMultipleChoice, setAllowMultipleChoice] = React.useState(true)
  const [allowTrueFalse, setAllowTrueFalse] = React.useState(true)
  const [allowWritten, setAllowWritten] = React.useState(true)
  const [timeLimitMinutes, setTimeLimitMinutes] = React.useState<number>(0)
  const [isReverse, setIsReverse] = React.useState(parsedParams.reverse)

  // Trạng thái bài kiểm tra
  const [questions, setQuestions] = React.useState<TestQuestion[]>([])
  const [activeQuestionIndex, setActiveQuestionIndex] = React.useState(0)
  const [timeLeftSeconds, setTimeLeftSeconds] = React.useState<number | null>(
    null
  )
  const [confirmSubmitOpen, setConfirmSubmitOpen] = React.useState(false)
  const [exitConfirmOpen, setExitConfirmOpen] = React.useState(false)

  // Thống kê kết quả
  const [totalDuration, setTotalDuration] = React.useState(0)
  const [score, setScore] = React.useState(0)
  const [correctCount, setCorrectCount] = React.useState(0)
  const [incorrectCount, setIncorrectCount] = React.useState(0)
  const [personalBestScore, setPersonalBestScore] = React.useState<
    number | null
  >(null)

  const startTimeRef = React.useRef<number>(0)
  const timerRef = React.useRef<NodeJS.Timeout | null>(null)

  const loadInitialCards = React.useCallback(async () => {
    setLoading(true)
    try {
      const res = await startStudySessionAction({
        studySetId: effectiveSetId || null,
        mode: "Test",
        targetMode: parsedParams.targetMode,
        cardIds:
          parsedParams.cardIds.length > 0 ? parsedParams.cardIds : undefined,
        scopeLabel: parsedParams.scopeLabel,
        shuffle: parsedParams.shuffle,
        reverse: false,
        filterByStatus: parsedParams.status,
        filterByTags: parsedParams.tagId ? [parsedParams.tagId] : [],
      })
      if (res.success && res.data) {
        const cards = (res.data.cards || []) as unknown as CardItem[]
        setAllCards(cards)
        setSessionId(res.data.session.id)
        if (parsedParams.scopeLabel) {
          setSetName(parsedParams.scopeLabel)
        } else if (cards.length > 0 && cards[0].studySet?.name) {
          setSetName(cards[0].studySet.name)
        }
        if (cards.length > 0) {
          setQuestionCount(Math.min(20, cards.length))
        }

        const storedPB = localStorage.getItem(pbStorageKey)
        if (storedPB) {
          setPersonalBestScore(Number(storedPB))
        }
      } else {
        toast.error(res.error || "Không tìm thấy dữ liệu bài kiểm tra.")
        router.push(exitHref)
      }
    } catch (err) {
      console.error("Lỗi tải bộ thẻ:", err)
      toast.error("Lỗi kết nối máy chủ.")
    } finally {
      setLoading(false)
    }
  }, [
    effectiveSetId,
    parsedParams.targetMode,
    parsedParams.cardIds,
    parsedParams.scopeLabel,
    parsedParams.shuffle,
    parsedParams.status,
    parsedParams.tagId,
    pbStorageKey,
    router,
    exitHref,
  ])

  React.useEffect(() => {
    loadInitialCards()
  }, [loadInitialCards])

  const generateQuestions = React.useCallback(
    (
      cards: CardItem[],
      count: number,
      types: QuestionKind[],
      reverse: boolean
    ): TestQuestion[] => {
      const shuffledCards = [...cards].sort(() => 0.5 - Math.random())
      const selectedCards = shuffledCards.slice(0, count)

      return selectedCards.map((card, idx) => {
        const kind = types[Math.floor(Math.random() * types.length)]

        if (kind === "written") {
          return {
            id: `q_${idx}_${card.id}`,
            card,
            kind: "written",
            prompt: card.definition,
            subPrompt: undefined,
            correctAnswer: card.term,
          }
        }

        const prompt = reverse ? card.definition : card.term
        const subPrompt = reverse ? undefined : card.reading
        const correctAnswer = reverse ? card.term : card.definition

        if (kind === "multiple-choice" && cards.length >= 4) {
          const others = cards.filter((c) => c.id !== card.id)
          const shuffledOthers = [...others].sort(() => 0.5 - Math.random())
          const distractors = shuffledOthers
            .slice(0, 3)
            .map((c) => (reverse ? c.term : c.definition))
          const options = [...distractors, correctAnswer].sort(
            () => 0.5 - Math.random()
          )

          return {
            id: `q_${idx}_${card.id}`,
            card,
            kind,
            prompt,
            subPrompt,
            correctAnswer,
            options,
          }
        } else if (kind === "true-false" && cards.length >= 2) {
          const isTrue = Math.random() > 0.5
          let displayedAnswer = correctAnswer

          if (!isTrue) {
            const others = cards.filter((c) => c.id !== card.id)
            const randomOther =
              others[Math.floor(Math.random() * others.length)]
            displayedAnswer = reverse
              ? randomOther.term
              : randomOther.definition
          }

          return {
            id: `q_${idx}_${card.id}`,
            card,
            kind: "true-false",
            prompt,
            subPrompt,
            correctAnswer,
            tfPair: { isTrue, displayedAnswer },
          }
        } else {
          return {
            id: `q_${idx}_${card.id}`,
            card,
            kind: "written",
            prompt: card.definition,
            subPrompt: undefined,
            correctAnswer: card.term,
          }
        }
      })
    },
    []
  )

  const handleStartTest = () => {
    const enabledTypes: QuestionKind[] = []
    if (allowMultipleChoice) enabledTypes.push("multiple-choice")
    if (allowTrueFalse) enabledTypes.push("true-false")
    if (allowWritten) enabledTypes.push("written")

    if (enabledTypes.length === 0) {
      toast.error("Vui lòng chọn ít nhất một dạng câu hỏi.")
      return
    }

    const actualCount = Math.min(questionCount, allCards.length)
    if (actualCount === 0) {
      toast.error("Không có thẻ từ vựng nào để kiểm tra.")
      return
    }

    const generated = generateQuestions(
      allCards,
      actualCount,
      enabledTypes,
      isReverse
    )
    setQuestions(generated)
    setActiveQuestionIndex(0)
    startTimeRef.current = Date.now()

    if (timeLimitMinutes > 0) {
      setTimeLeftSeconds(timeLimitMinutes * 60)
    } else {
      setTimeLeftSeconds(null)
    }

    setTestPhase("testing")
  }

  const handleSubmitTest = React.useCallback(async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }

    const duration = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    )
    setTotalDuration(duration)

    let correct = 0
    let incorrect = 0

    const gradedQuestions = questions.map((q) => {
      let isCorrect = false

      if (!q.userAnswer) {
        isCorrect = false
      } else if (q.kind === "multiple-choice") {
        isCorrect = q.userAnswer === q.correctAnswer
      } else if (q.kind === "true-false") {
        const expected = q.tfPair?.isTrue ? "true" : "false"
        isCorrect = q.userAnswer === expected
      } else if (q.kind === "written") {
        isCorrect = isStudyAnswerCorrect({
          userAnswer: q.userAnswer,
          card: q.card,
          isReverse: false,
        })
      }

      if (isCorrect) correct++
      else incorrect++

      return { ...q, isCorrect }
    })

    const finalScore =
      questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0
    setQuestions(gradedQuestions)
    setCorrectCount(correct)
    setIncorrectCount(incorrect)
    setScore(finalScore)

    const currentPB = personalBestScore ?? 0
    if (finalScore > currentPB) {
      setPersonalBestScore(finalScore)
      localStorage.setItem(pbStorageKey, String(finalScore))
    }

    endStudySessionAction({
      sessionId: sessionId || undefined,
      studySetId: effectiveSetId || null,
      mode: "Test",
      scopeLabel: parsedParams.scopeLabel,
      duration,
      totalCards: questions.length,
      correctCards: correct,
      incorrectCards: incorrect,
      score: finalScore,
    }).catch((err) => console.error("Lỗi gửi kết quả bài test:", err))

    setConfirmSubmitOpen(false)
    setTestPhase("result")
  }, [
    questions,
    personalBestScore,
    pbStorageKey,
    sessionId,
    effectiveSetId,
    parsedParams.scopeLabel,
  ])

  React.useEffect(() => {
    if (testPhase !== "testing" || timeLeftSeconds === null) return

    if (timeLeftSeconds <= 0) {
      toast.warning("Đã hết thời gian làm bài! Đang tự động nộp bài...")
      handleSubmitTest()
      return
    }

    timerRef.current = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timerRef.current!)
          handleSubmitTest()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [testPhase, timeLeftSeconds, handleSubmitTest])

  const handleAnswerQuestion = (qIndex: number, ans: string) => {
    setQuestions((prev) => {
      const updated = [...prev]
      updated[qIndex] = { ...updated[qIndex], userAnswer: ans }
      return updated
    })
  }

  const answeredCount = questions.filter(
    (q) => q.userAnswer !== undefined && q.userAnswer.trim() !== ""
  ).length

  const handleRestartTest = () => {
    // Reset sessionId để lượt thi lại tạo bản ghi StudySession mới
    setSessionId(null)
    setTestPhase("config")
  }

  return {
    effectiveSetId,
    exitHref,
    loading,
    allCards,
    setName,
    testPhase,
    setTestPhase,
    questionCount,
    setQuestionCount,
    allowMultipleChoice,
    setAllowMultipleChoice,
    allowTrueFalse,
    setAllowTrueFalse,
    allowWritten,
    setAllowWritten,
    timeLimitMinutes,
    setTimeLimitMinutes,
    isReverse,
    setIsReverse,
    personalBestScore,
    questions,
    activeQuestionIndex,
    setActiveQuestionIndex,
    timeLeftSeconds,
    answeredCount,
    confirmSubmitOpen,
    setConfirmSubmitOpen,
    exitConfirmOpen,
    setExitConfirmOpen,
    handleAnswerQuestion,
    handleStartTest,
    handleSubmitTest,
    handleRestartTest,
    score,
    correctCount,
    incorrectCount,
    totalDuration,
  }
}
