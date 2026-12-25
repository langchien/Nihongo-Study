import { redirect } from "next/navigation"
import {
  getCardsForStudySession,
  getStudySetForStudyPage,
} from "@/lib/dal/study"
import { parseStudySessionParams } from "@/lib/study/session-params"
import { StudyModeClient } from "./study-mode-client"

interface StudyModeSelectionPageProps {
  params: Promise<{ setId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function toUrlSearchParams(
  raw: Record<string, string | string[] | undefined>
): URLSearchParams {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") sp.set(k, v)
    else if (Array.isArray(v) && v[0]) sp.set(k, v[0])
  }
  return sp
}

export default async function StudyModeSelectionPage({
  params,
  searchParams,
}: StudyModeSelectionPageProps) {
  const [{ setId }, rawSearch] = await Promise.all([params, searchParams])
  const parsed = parseStudySessionParams(toUrlSearchParams(rawSearch))

  const data = await getStudySetForStudyPage(setId)

  if (!data) {
    redirect("/library")
  }

  let filteredCardCount: number | undefined
  if (
    parsed.targetMode !== "all" ||
    parsed.cardIds.length > 0 ||
    parsed.tagId
  ) {
    const matched = await getCardsForStudySession({
      studySetId: setId,
      mode: "Flashcard",
      targetMode: parsed.targetMode,
      cardIds: parsed.cardIds.length > 0 ? parsed.cardIds : undefined,
      filterByStatus: parsed.status,
      filterByTags: parsed.tagId ? [parsed.tagId] : [],
      shuffle: false,
    })
    filteredCardCount = matched.length
  }

  return (
    <StudyModeClient
      setDetail={data.setDetail}
      tags={data.tags}
      targetMode={parsed.targetMode}
      cardIds={parsed.cardIds}
      initialTagId={parsed.tagId}
      initialStatus={parsed.status}
      scopeLabel={parsed.scopeLabel}
      filteredCardCount={filteredCardCount}
    />
  )
}
