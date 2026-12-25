"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { TestStudyView } from "@/components/study/views"

function TestStudyPageInner() {
  const params = useParams()
  const setId = (params.setId || params.id) as string
  return <TestStudyView setId={setId} />
}

export default function TestStudyPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-96 flex-col items-center justify-center gap-4">
          <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        </div>
      }
    >
      <TestStudyPageInner />
    </React.Suspense>
  )
}
