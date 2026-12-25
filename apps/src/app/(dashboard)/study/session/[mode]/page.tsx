"use client"

import * as React from "react"
import { notFound, useParams } from "next/navigation"
import {
  FlashcardStudyView,
  LearnStudyView,
  WriteStudyView,
  ListenStudyView,
  TestStudyView,
  MatchStudyView,
} from "@/components/study/views"

function CrossSetStudyModeInner() {
  const params = useParams()
  const mode = String(params.mode || "").toLowerCase()

  switch (mode) {
    case "flashcard":
      return <FlashcardStudyView />
    case "learn":
      return <LearnStudyView />
    case "write":
      return <WriteStudyView />
    case "listen":
      return <ListenStudyView />
    case "test":
      return <TestStudyView />
    case "match":
      return <MatchStudyView />
    default:
      notFound()
  }
}

export default function CrossSetStudyModePage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-96 flex-col items-center justify-center gap-4">
          <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        </div>
      }
    >
      <CrossSetStudyModeInner />
    </React.Suspense>
  )
}
