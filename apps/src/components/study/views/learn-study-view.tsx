"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { BrainCircuit } from "lucide-react"
import { Button } from "@/components/ui/button"
import { StudySummary } from "@/components/study/study-summary"
import { useLearnSession } from "@/hooks/study"
import {
  LearnHeader,
  LearnQuestionCard,
  LearnMcqOptions,
  LearnTfOptions,
  LearnWrittenInput,
  LearnFeedbackView,
} from "@/components/study/learn"

export interface LearnStudyViewProps {
  setId?: string
}

export function LearnStudyView({ setId }: LearnStudyViewProps) {
  const router = useRouter()

  const {
    effectiveSetId,
    exitHref,
    allCards,
    setName,
    loading,
    currentQuestion,
    selectedOption,
    writtenAnswer,
    setWrittenAnswer,
    showFeedback,
    isCurrentCorrect,
    writtenFailedAttempts,
    correctCardIds,
    incorrectCardIds,
    isCompleted,
    totalDuration,
    isReverse,
    speak,
    initSession,
    handleSelectAnswer,
    handleCheckWritten,
    handleNextQuestion,
  } = useLearnSession({ setId })

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4">
        <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        <p className="text-muted-foreground text-sm font-medium">
          Đang khởi tạo chế độ học thích ứng (Learn)...
        </p>
      </div>
    )
  }

  if (allCards.length === 0) {
    return (
      <div className="border-border bg-card mx-auto max-w-md rounded-3xl border p-8 text-center shadow-md">
        <BrainCircuit className="text-muted-foreground mx-auto mb-3 size-12" />
        <h3 className="text-foreground text-lg font-bold">
          Không có thẻ nào để học
        </h3>
        <p className="text-muted-foreground mt-1 mb-6 text-xs">
          Phạm vi hiện tại chưa có thẻ từ vựng nào phù hợp.
        </p>
        <Button onClick={() => router.push(exitHref)}>Quay lại</Button>
      </div>
    )
  }

  if (isCompleted) {
    return (
      <div className="py-8">
        <StudySummary
          setId={effectiveSetId}
          exitHref={exitHref}
          setName={setName}
          mode="Learn"
          totalCards={allCards.length}
          correctCards={correctCardIds.size}
          incorrectCards={incorrectCardIds.size}
          durationSeconds={totalDuration}
          onRestart={initSession}
        />
      </div>
    )
  }

  if (!currentQuestion) return null

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-16">
      <LearnHeader
        setId={effectiveSetId}
        exitHref={exitHref}
        learnedCount={correctCardIds.size}
        totalCards={allCards.length}
      />

      <LearnQuestionCard
        question={currentQuestion}
        isReverse={isReverse}
        onSpeak={() => speak(currentQuestion.card.term)}
      >
        {currentQuestion.type === "multiple-choice" && (
          <LearnMcqOptions
            options={currentQuestion.options}
            correctAnswer={currentQuestion.correctAnswer}
            selectedOption={selectedOption}
            showFeedback={showFeedback}
            onSelect={handleSelectAnswer}
          />
        )}

        {currentQuestion.type === "true-false" && (
          <LearnTfOptions
            displayedAnswer={currentQuestion.tfPair?.displayedAnswer}
            isTrue={currentQuestion.tfPair?.isTrue}
            showFeedback={showFeedback}
            onSelect={(choice, isCorrect) =>
              handleSelectAnswer(choice, isCorrect)
            }
          />
        )}

        {currentQuestion.type === "written" && (
          <LearnWrittenInput
            card={currentQuestion.card}
            correctAnswer={currentQuestion.correctAnswer}
            writtenAnswer={writtenAnswer}
            onWrittenAnswerChange={setWrittenAnswer}
            failedAttempts={writtenFailedAttempts}
            showFeedback={showFeedback}
            onSubmit={handleCheckWritten}
          />
        )}

        {showFeedback && (
          <LearnFeedbackView
            isCorrect={isCurrentCorrect}
            correctAnswer={currentQuestion.correctAnswer}
            reading={currentQuestion.card.reading}
            example={currentQuestion.card.example}
            onNext={handleNextQuestion}
          />
        )}
      </LearnQuestionCard>
    </div>
  )
}
