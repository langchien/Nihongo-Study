import type { Metadata } from "next"

import { KanjiPrintSheets } from "@/components/kanji/learn/kanji-print-sheet"
import { PrintControls } from "@/components/kanji/learn/print-controls"
import { PrintEmptyState } from "@/components/kanji/learn/print-empty-state"
import { buildGroupOptions } from "@/components/kanji/learn/print-group-options"
import {
  loadKanjiStrokeMap,
  resolvePrintGroup,
} from "@/lib/kanji/learn/print-data"
import { getLearnPageData } from "@/lib/kanji/learn/queries"

export const dynamic = "force-dynamic"

interface LearnPrintPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>
}

function getSingleParam(
  value: string | string[] | undefined
): string | undefined {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : undefined
}

export async function generateMetadata({
  searchParams,
}: LearnPrintPageProps): Promise<Metadata> {
  const [data, params] = await Promise.all([
    getLearnPageData(),
    searchParams ??
      Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  const tab = getSingleParam(params.tab)
  const group = getSingleParam(params.group)
  const resolved = resolvePrintGroup(data, tab, group)

  if (!resolved) {
    return {
      title: {
        absolute: "In PDF bài học - Kanji Hán Việt",
      },
    }
  }

  return {
    title: {
      absolute: resolved.suggestedDocumentTitle,
    },
    description: `Bản in A4 (${resolved.groupTitle}) gồm ${resolved.kanjis.length} chữ Hán, nét viết KanjiVG, chiết tự và từ ghép.`,
  }
}

export default async function KanjiPrintPage({
  searchParams,
}: LearnPrintPageProps) {
  const [data, params] = await Promise.all([
    getLearnPageData(),
    searchParams ??
      Promise.resolve<Record<string, string | string[] | undefined>>({}),
  ])

  const tab = getSingleParam(params.tab)
  const group = getSingleParam(params.group)
  const resolved = resolvePrintGroup(data, tab, group)

  if (!resolved) {
    return <PrintEmptyState />
  }

  const [strokeMap, groupOptions] = await Promise.all([
    loadKanjiStrokeMap(resolved.kanjis.map((k) => k.character)),
    Promise.resolve(buildGroupOptions(data, resolved.tab)),
  ])

  return (
    <main className="print-sheet-scope bg-background text-foreground min-h-screen">
      <PrintControls
        tab={resolved.tab}
        groupId={resolved.groupId}
        badgeLabel={resolved.badgeLabel}
        groupTitle={resolved.groupTitle}
        groupSubtitle={resolved.groupSubtitle}
        kanjiCount={resolved.kanjis.length}
        groupOptions={groupOptions}
      />
      <KanjiPrintSheets resolved={resolved} strokeMap={strokeMap} />
    </main>
  )
}
