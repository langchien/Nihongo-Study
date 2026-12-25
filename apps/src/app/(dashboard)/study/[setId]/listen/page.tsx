"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { ListenStudyView } from "@/components/study/views"

function ListenStudyPageInner() {
  const params = useParams()
  const setId = (params.setId || params.id) as string
  return <ListenStudyView setId={setId} />
}

export default function ListenStudyPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-96 flex-col items-center justify-center gap-4">
          <div className="border-primary size-10 animate-spin rounded-full border-4 border-t-transparent" />
        </div>
      }
    >
      <ListenStudyPageInner />
    </React.Suspense>
  )
}
