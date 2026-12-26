"use client"

import * as React from "react"
import Link from "next/link"
import { ClipboardCheckIcon, FileJsonIcon } from "lucide-react"

import {
  useScopeSelection,
  type MistakeScopePreselection,
} from "@/components/kanji/scope/use-scope-selection"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { ALL_DB_QUESTION_TYPES } from "@/lib/kanji/quiz/constants"
import {
  buildQuizEligibilityInput,
  getQuizEligibility,
} from "@/lib/kanji/quiz/generators/eligibility"
import { adaptGeminiQuizSet } from "@/lib/kanji/quiz/generators/gemini-adapter"
import { generateDbQuizQuestions } from "@/lib/kanji/quiz/generators/generate-db-quiz"
import type {
  DbQuizQuestionType,
  NormalizedQuizQuestion,
} from "@/lib/kanji/quiz/types"
import type { QuizWorkspaceData } from "@/lib/kanji/scope"

import type { QuizMode } from "./player/quiz-context"
import { QuizPlayer } from "./player/quiz-player"
import { QuizSetup } from "./quiz-setup"
import type { QuizSourceMode } from "./resolve-quiz-search-params"

export type { QuizSourceMode }
export type MistakePreselection = MistakeScopePreselection

interface QuizClientProps {
  workspace: QuizWorkspaceData
  initialSource: QuizSourceMode
  initialTargetId?: string
  initialLessonIds?: string[]
  initialMistakeSelection?: MistakePreselection | null
}

interface ActiveQuizSession {
  questions: NormalizedQuizQuestion[]
  title: string
  subtitle: string
  mode: QuizMode
  sessionMode: "KanjiQuiz" | "GeminiQuiz"
  lessonId: string | null
  quizSetId: string | null
  onGenerateMore?: (nextBatchIndex: number) => NormalizedQuizQuestion[]
  sessionKey: number
}

export function QuizClient({
  workspace,
  initialSource,
  initialTargetId,
  initialLessonIds,
  initialMistakeSelection,
}: QuizClientProps) {
  const {
    state: scopeState,
    actions: scopeActions,
    getScopeTitle,
  } = useScopeSelection<QuizSourceMode>({
    workspace,
    initialSource,
    initialTargetId,
    mistakeSelection: initialMistakeSelection,
  })
  const sourceMode = scopeState.source
  const baseScopedData = scopeState.scopedData

  const initializedLessonsRef = React.useRef(false)
  React.useEffect(() => {
    if (
      initializedLessonsRef.current ||
      initialSource !== "lessons" ||
      !initialLessonIds ||
      initialLessonIds.length === 0
    ) {
      return
    }
    initializedLessonsRef.current = true
    if (scopeState.lessonIds.length > 0) {
      scopeActions.toggleFolderLessons(scopeState.lessonIds, false)
    }
    scopeActions.toggleFolderLessons(initialLessonIds, true)
  }, [initialSource, initialLessonIds, scopeActions, scopeState.lessonIds])

  const [onlyLearned, setOnlyLearned] = React.useState(false)
  const [selectedQuizSetId, setSelectedQuizSetId] = React.useState<string>(
    () => {
      if (initialSource === "gemini" && initialTargetId) return initialTargetId
      return workspace.quizSets[0]?.id ?? ""
    }
  )
  const [geminiOrderMode, setGeminiOrderMode] = React.useState<
    "keep" | "shuffle"
  >("keep")
  const [questionCount, setQuestionCount] = React.useState<string>("10")
  const [selectedTypes, setSelectedTypes] = React.useState<
    DbQuizQuestionType[]
  >(() => [...ALL_DB_QUESTION_TYPES])
  const [activeSession, setActiveSession] =
    React.useState<ActiveQuizSession | null>(null)

  const isOnlyLearnedApplicable =
    sourceMode !== "gemini" && sourceMode !== "mistakes"

  const learnedCountInBaseScope = React.useMemo(
    () => baseScopedData.kanjis.filter((k) => k.isLearned).length,
    [baseScopedData.kanjis]
  )

  const effectiveScopedData = React.useMemo(() => {
    if (!onlyLearned || !isOnlyLearnedApplicable) {
      return baseScopedData
    }
    const learnedKanjis = baseScopedData.kanjis.filter((k) => k.isLearned)
    const learnedKanjiIds = new Set(learnedKanjis.map((k) => k.id))
    const learnedCompounds = baseScopedData.compounds.filter((c) =>
      c.kanjiIds.some((kanjiId) => learnedKanjiIds.has(kanjiId))
    )
    return { kanjis: learnedKanjis, compounds: learnedCompounds }
  }, [onlyLearned, isOnlyLearnedApplicable, baseScopedData])

  const effectiveScopeState = React.useMemo(
    () => ({ ...scopeState, scopedData: effectiveScopedData }),
    [scopeState, effectiveScopedData]
  )

  const eligibility = React.useMemo(
    () =>
      getQuizEligibility(
        buildQuizEligibilityInput({
          scopeKanjis: effectiveScopedData.kanjis,
          scopeCompounds: effectiveScopedData.compounds,
          allKanjis: workspace.kanjis,
          allCompounds: workspace.compounds,
          allRadicals: workspace.allRadicals,
          isMistakeDrill: sourceMode === "mistakes",
        })
      ),
    [
      sourceMode,
      effectiveScopedData.kanjis,
      effectiveScopedData.compounds,
      workspace.kanjis,
      workspace.compounds,
      workspace.allRadicals,
    ]
  )

  const activeAvailableTypes = React.useMemo(
    () => selectedTypes.filter((t) => eligibility.availableTypes.includes(t)),
    [selectedTypes, eligibility.availableTypes]
  )

  const selectedQuizSet = React.useMemo(
    () => workspace.quizSets.find((qs) => qs.id === selectedQuizSetId) ?? null,
    [workspace.quizSets, selectedQuizSetId]
  )

  const toggleQuestionType = (type: DbQuizQuestionType, checked: boolean) => {
    setSelectedTypes((prev) =>
      checked
        ? prev.includes(type)
          ? prev
          : [...prev, type]
        : prev.filter((item) => item !== type)
    )
  }

  const buildSession = React.useCallback((): Omit<
    ActiveQuizSession,
    "sessionKey"
  > | null => {
    if (sourceMode === "gemini") {
      if (!selectedQuizSet) return null
      const questions = adaptGeminiQuizSet(selectedQuizSet, {
        shuffleQuestions: geminiOrderMode === "shuffle",
        shuffleOptions: false,
      })
      return {
        questions,
        title: selectedQuizSet.title,
        subtitle:
          geminiOrderMode === "shuffle"
            ? `Bộ đề Gemini (${questions.length} câu · Xáo trộn ngẫu nhiên)`
            : `Bộ đề Gemini (${questions.length} câu · Giữ nguyên thứ tự gốc)`,
        mode: "standard",
        sessionMode: "GeminiQuiz",
        lessonId: null,
        quizSetId: selectedQuizSet.id,
      }
    }

    const enabledTypes =
      activeAvailableTypes.length > 0
        ? activeAvailableTypes
        : eligibility.availableTypes
    if (enabledTypes.length === 0) return null

    const isEndless = questionCount === "endless"
    const requestedCount = isEndless
      ? 10
      : Number.parseInt(questionCount, 10) || 10

    const makeBatch = (batchIndex: number) =>
      generateDbQuizQuestions({
        targetKanjis: effectiveScopedData.kanjis,
        targetCompounds: effectiveScopedData.compounds,
        distractorKanjis: workspace.kanjis,
        distractorCompounds: workspace.compounds,
        allRadicals: workspace.allRadicals,
        enabledTypes,
        count: requestedCount,
        idPrefix: `b${batchIndex}-`,
      })

    const questions = makeBatch(0)
    const learnedTag =
      onlyLearned && isOnlyLearnedApplicable ? " · Chỉ chữ đã học" : ""

    return {
      questions,
      title: `Trắc nghiệm · ${getScopeTitle("Toàn bộ kho chữ")}${learnedTag}`,
      subtitle: isEndless
        ? "Chế độ Luyện vô hạn · Tự động ghi nhận lần sai đầu tiên vào Sổ từ sai"
        : `${questions.length} câu hỏi · Tự động ghi nhận lần sai đầu tiên vào Sổ từ sai`,
      mode: isEndless ? "endless" : "standard",
      sessionMode: "KanjiQuiz",
      lessonId:
        sourceMode === "lesson" && scopeState.lessonId
          ? scopeState.lessonId
          : null,
      quizSetId: null,
      onGenerateMore: isEndless ? makeBatch : undefined,
    }
  }, [
    sourceMode,
    selectedQuizSet,
    geminiOrderMode,
    activeAvailableTypes,
    eligibility.availableTypes,
    questionCount,
    effectiveScopedData.kanjis,
    effectiveScopedData.compounds,
    workspace.kanjis,
    workspace.compounds,
    workspace.allRadicals,
    onlyLearned,
    isOnlyLearnedApplicable,
    getScopeTitle,
    scopeState.lessonId,
  ])

  const handleStartQuiz = () => {
    const built = buildSession()
    if (!built || built.questions.length === 0) return
    setActiveSession({ ...built, sessionKey: Date.now() })
  }

  if (activeSession) {
    return (
      <QuizPlayer
        key={activeSession.sessionKey}
        questions={activeSession.questions}
        title={activeSession.title}
        subtitle={activeSession.subtitle}
        mode={activeSession.mode}
        sessionMode={activeSession.sessionMode}
        lessonId={activeSession.lessonId}
        quizSetId={activeSession.quizSetId}
        onGenerateMore={activeSession.onGenerateMore}
        onRestartNewQuiz={handleStartQuiz}
        restartNewQuizLabel="Tạo đề mới cùng cấu hình"
        onExit={() => setActiveSession(null)}
        exitLabel="Đổi cấu hình bài thi"
      />
    )
  }

  if (workspace.kanjis.length === 0 && workspace.quizSets.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Kiểm tra &amp; Luyện tập Trắc nghiệm</CardTitle>
          <CardDescription>
            Hỗ trợ câu hỏi tự sinh từ kho chữ Hán và các Bộ đề Gemini đã import.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ClipboardCheckIcon />
              </EmptyMedia>
              <EmptyTitle>Kho dữ liệu đang trống</EmptyTitle>
              <EmptyDescription>
                Hãy import ít nhất 4 chữ Hán hoặc một Bộ đề Gemini để bắt đầu
                luyện tập trắc nghiệm.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                render={<Link href="/import-export" />}
                nativeButton={false}
              >
                <FileJsonIcon data-icon="inline-start" />
                Đi tới Import dữ liệu AI
              </Button>
            </EmptyContent>
          </Empty>
        </CardContent>
      </Card>
    )
  }

  const canStart =
    sourceMode === "gemini"
      ? Boolean(selectedQuizSet && selectedQuizSet.questions.length > 0)
      : activeAvailableTypes.length > 0

  return (
    <div className="flex flex-col gap-6">
      <QuizSetup
        workspace={workspace}
        scopeState={effectiveScopeState}
        scopeActions={scopeActions}
        initialMistakeSelection={initialMistakeSelection}
        onlyLearned={onlyLearned}
        onOnlyLearnedChange={setOnlyLearned}
        baseScopeKanjiCount={baseScopedData.kanjis.length}
        learnedCountInBaseScope={learnedCountInBaseScope}
        selectedQuizSetId={selectedQuizSetId}
        onSelectedQuizSetIdChange={setSelectedQuizSetId}
        geminiOrderMode={geminiOrderMode}
        onGeminiOrderModeChange={setGeminiOrderMode}
        questionCount={questionCount}
        onQuestionCountChange={setQuestionCount}
        selectedTypes={selectedTypes}
        onToggleQuestionType={toggleQuestionType}
        eligibility={eligibility}
        canStart={canStart}
        onStartQuiz={handleStartQuiz}
      />
    </div>
  )
}
