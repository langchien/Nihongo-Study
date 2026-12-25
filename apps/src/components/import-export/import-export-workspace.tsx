"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Code,
  DatabaseBackup,
  FileJson,
  FileSpreadsheet,
  FileText,
  Sparkles,
} from "lucide-react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BackupRestorePanel } from "@/components/import-export/backup-restore-panel"
import { ImportCsvTab } from "@/components/import-export/import-csv-tab"
import { ImportJsonTab } from "@/components/import-export/import-json-tab"
import { ImportTextTab } from "@/components/import-export/import-text-tab"
import { LessonImportPanel } from "@/components/import-export/lesson-import-panel"
import { QuizImportPanel } from "@/components/import-export/quiz-import-panel"
import { useExportSets } from "@/hooks/import-export/use-export-sets"
import { useFoldersTree } from "@/hooks/import-export/use-folders-tree"
import type { BackupOverviewCounts } from "@/lib/backup/service"
import type { LessonFolderRecord } from "@/lib/kanji/lesson-folders/tree"

export const IMPORT_EXPORT_TABS = [
  "kanji-lesson",
  "kanji-quiz",
  "vocab-csv",
  "vocab-text",
  "vocab-json",
  "backup",
] as const

export type ImportExportTab = (typeof IMPORT_EXPORT_TABS)[number]

interface ImportExportWorkspaceProps {
  initialTab?: ImportExportTab
  sampleLessonJson: string
  backupCounts: BackupOverviewCounts
  lessonFolders: LessonFolderRecord[]
}

export function ImportExportWorkspace({
  initialTab = "kanji-lesson",
  sampleLessonJson,
  backupCounts,
  lessonFolders,
}: ImportExportWorkspaceProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = React.useState<string>(initialTab)
  const { flattenedFolders, refreshFolders } = useFoldersTree()
  const { userSets, loadingSets, loadUserSets } = useExportSets()

  const handleVocabImportSuccess = React.useCallback(
    (setId?: string) => {
      refreshFolders()
      loadUserSets()
      if (setId) {
        router.push(`/sets/${setId}`)
      }
    },
    [refreshFolders, loadUserSets, router]
  )

  const handleRestoreSuccess = React.useCallback(() => {
    refreshFolders()
    loadUserSets()
  }, [refreshFolders, loadUserSets])

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full gap-4">
      <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1 sm:grid-cols-3 lg:grid-cols-6">
        <TabsTrigger
          value="kanji-lesson"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <FileJson className="size-4 shrink-0" />
          <span>Bài học Kanji AI</span>
        </TabsTrigger>
        <TabsTrigger
          value="kanji-quiz"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <Sparkles className="size-4 shrink-0" />
          <span>Bộ đề Quiz Gemini</span>
        </TabsTrigger>
        <TabsTrigger
          value="vocab-csv"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <FileSpreadsheet className="size-4 shrink-0" />
          <span>CSV / TSV</span>
        </TabsTrigger>
        <TabsTrigger
          value="vocab-text"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <FileText className="size-4 shrink-0" />
          <span>Văn bản thô</span>
        </TabsTrigger>
        <TabsTrigger
          value="vocab-json"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <Code className="size-4 shrink-0" />
          <span>JSON Từ vựng</span>
        </TabsTrigger>
        <TabsTrigger
          value="backup"
          className="gap-1.5 py-2 text-xs font-medium"
        >
          <DatabaseBackup className="size-4 shrink-0" />
          <span>Sao lưu &amp; Khôi phục</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="kanji-lesson" className="mt-2">
        <LessonImportPanel
          sampleLessonJson={sampleLessonJson}
          lessonFolders={lessonFolders}
        />
      </TabsContent>

      <TabsContent value="kanji-quiz" className="mt-2">
        <QuizImportPanel />
      </TabsContent>

      <TabsContent value="vocab-csv" className="mt-2">
        <ImportCsvTab
          folders={flattenedFolders}
          onSuccess={handleVocabImportSuccess}
        />
      </TabsContent>

      <TabsContent value="vocab-text" className="mt-2">
        <ImportTextTab
          folders={flattenedFolders}
          onSuccess={handleVocabImportSuccess}
        />
      </TabsContent>

      <TabsContent value="vocab-json" className="mt-2">
        <ImportJsonTab onSuccess={handleVocabImportSuccess} />
      </TabsContent>

      <TabsContent value="backup" className="mt-2">
        <BackupRestorePanel
          initialCounts={backupCounts}
          userSets={userSets}
          loadingSets={loadingSets}
          onRestoreSuccess={handleRestoreSuccess}
        />
      </TabsContent>
    </Tabs>
  )
}
