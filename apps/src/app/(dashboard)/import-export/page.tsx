import type { Metadata } from "next"
import { UploadCloud } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { ImportExportWorkspace } from "@/components/import-export/import-export-workspace"
import {
  IMPORT_EXPORT_TABS,
  type ImportExportTab,
} from "@/components/import-export/tabs"
import { getBackupOverviewCounts } from "@/lib/backup/service"
import importContract from "@/lib/import/03-import-contract.json"
import { getLessonFolders } from "@/lib/kanji/lesson-folders/queries"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Nhập & Xuất Dữ Liệu",
  description:
    "Trung tâm nhập bài học Kanji AI, Bộ đề Quiz Gemini, CSV/TSV/Văn bản/JSON Từ vựng và Sao lưu / Khôi phục hợp nhất v3 (22 bảng).",
}

const sampleLessonJson = JSON.stringify(importContract, null, 2)

function resolveInitialTab(rawTab: string | string[] | undefined): ImportExportTab {
  const value = Array.isArray(rawTab) ? rawTab[0] : rawTab
  if (
    value &&
    (IMPORT_EXPORT_TABS as readonly string[]).includes(value)
  ) {
    return value as ImportExportTab
  }
  return "kanji-lesson"
}

export default async function ImportExportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [params, backupCounts, lessonFolders] = await Promise.all([
    searchParams,
    getBackupOverviewCounts(),
    getLessonFolders(),
  ])

  const initialTab = resolveInitialTab(params.tab)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2.5">
            <div className="bg-primary/10 text-primary flex size-9 items-center justify-center rounded-xl">
              <UploadCloud className="size-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              Nhập &amp; Xuất Dữ Liệu
            </h1>
          </div>
          <p className="text-muted-foreground text-sm">
            Nhập bài học Kanji AI, Bộ đề Quiz Gemini, Từ vựng
            (CSV/TSV/Text/JSON) hoặc Sao lưu &amp; Khôi phục hợp nhất v3 tương
            thích ngược Learn-Kanji v1/v2 &amp; NihoMemo.
          </p>
        </div>
        <Badge variant="secondary">6 Tabs · Zod · Backup v3</Badge>
      </div>

      <ImportExportWorkspace
        initialTab={initialTab}
        sampleLessonJson={sampleLessonJson}
        backupCounts={backupCounts}
        lessonFolders={lessonFolders}
      />
    </div>
  )
}
