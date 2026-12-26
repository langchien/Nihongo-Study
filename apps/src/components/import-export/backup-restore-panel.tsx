"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { DownloadIcon, EyeIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import {
  BackupPreviewCard,
  BackupReplaceConfirmDialog,
  BackupRestoreResultAlert,
  BackupSummaryGrid,
  formatBackupCount,
} from "@/components/import-export/backup-preview-card"
import { ExportSetsTab } from "@/components/import-export/export-sets-tab"
import { ValidationIssuesPanel } from "@/components/import-export/validation-issues-panel"
import {
  MAX_BACKUP_BYTES,
  parseBackupJson,
  type BackupRestoreMode,
  type BackupSource,
  type BackupSummary,
  type BackupValidationIssue,
} from "@/lib/backup/schema"
import type {
  BackupOverviewCounts,
  BackupRestoreResult,
} from "@/lib/backup/service"
import type { UserSetSummary } from "@/hooks/import-export/use-export-sets"

interface BackupRestorePanelProps {
  initialCounts: BackupOverviewCounts
  userSets: UserSetSummary[]
  loadingSets: boolean
  onRestoreSuccess?: () => void
}

interface ParsedBackupState {
  source: BackupSource
  formatLabel: string
  exportedAt: string
  summary: BackupSummary
  rawObject: unknown
}

type RestoreApiResponse =
  | { ok: true; data: BackupRestoreResult }
  | { ok: false; error: string; issues?: BackupValidationIssue[] }

const MAX_BACKUP_MB = Math.round(MAX_BACKUP_BYTES / (1024 * 1024))

function getFilenameFromDisposition(disposition: string | null): string {
  if (!disposition) return "nihongo-study-backup.json"
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const basicMatch =
    disposition.match(/filename="([^"]+)"/i) ??
    disposition.match(/filename=([^;]+)/i)
  return basicMatch?.[1]?.trim() || "nihongo-study-backup.json"
}

export function BackupRestorePanel({
  initialCounts,
  userSets,
  loadingSets,
  onRestoreSuccess,
}: BackupRestorePanelProps) {
  const router = useRouter()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const [isExporting, setIsExporting] = React.useState(false)
  const [rawJson, setRawJson] = React.useState("")
  const [selectedFileName, setSelectedFileName] = React.useState<string | null>(
    null
  )
  const [mode, setMode] = React.useState<BackupRestoreMode>("merge")
  const [errors, setErrors] = React.useState<BackupValidationIssue[]>([])
  const [parsedBackup, setParsedBackup] =
    React.useState<ParsedBackupState | null>(null)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const [restoreResult, setRestoreResult] =
    React.useState<BackupRestoreResult | null>(null)
  const [confirmReplaceOpen, setConfirmReplaceOpen] = React.useState(false)

  function validateContent(text: string): boolean {
    setRestoreResult(null)
    if (!text.trim()) {
      setParsedBackup(null)
      setErrors([
        {
          path: "backup",
          message: "Vui lòng chọn file .json hoặc dán nội dung bản sao lưu.",
        },
      ])
      return false
    }
    if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
      setParsedBackup(null)
      setErrors([
        {
          path: "backup",
          message: `Dung lượng bản sao lưu vượt quá giới hạn ${MAX_BACKUP_MB} MB.`,
        },
      ])
      return false
    }
    const result = parseBackupJson(text)
    if (!result.ok) {
      setParsedBackup(null)
      setErrors(result.errors)
      toast.error(
        "File sao lưu không hợp lệ, vui lòng kiểm tra chi tiết lỗi bên dưới."
      )
      return false
    }
    setErrors([])
    setParsedBackup({
      source: result.source,
      formatLabel: result.formatLabel,
      exportedAt: result.exportedAt,
      summary: result.summary,
      rawObject: JSON.parse(text),
    })
    toast.success(
      `Đã nhận diện: ${result.formatLabel}. Kiểm tra thông số bên dưới.`
    )
    return true
  }

  async function handleExport() {
    setIsExporting(true)
    try {
      const response = await fetch("/api/export/backup", { cache: "no-store" })
      if (!response.ok) {
        const message = await response.text().catch(() => "")
        throw new Error(message || `Máy chủ trả về mã lỗi ${response.status}.`)
      }
      const blob = await response.blob()
      const filename = getFilenameFromDisposition(
        response.headers.get("content-disposition")
      )
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success(`Đã tải xuống bản sao lưu ${filename}.`)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Không thể xuất bản sao lưu."
      toast.error(`Xuất sao lưu thất bại: ${message}`)
    } finally {
      setIsExporting(false)
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setRestoreResult(null)
    setSelectedFileName(file.name)
    if (file.size > MAX_BACKUP_BYTES) {
      setRawJson("")
      setParsedBackup(null)
      const issue = {
        path: "file",
        message: `File "${file.name}" vượt quá giới hạn tối đa ${MAX_BACKUP_MB} MB.`,
      }
      setErrors([issue])
      toast.error(issue.message)
      return
    }
    try {
      const text = await file.text()
      setRawJson(text)
      validateContent(text)
    } catch {
      setParsedBackup(null)
      setErrors([
        { path: "file", message: "Không thể đọc nội dung file đã chọn." },
      ])
      toast.error("Không thể đọc nội dung file đã chọn.")
    }
  }

  function handleJsonChange(value: string) {
    setRawJson(value)
    setSelectedFileName(null)
    setErrors([])
    setParsedBackup(null)
    setRestoreResult(null)
  }

  function handleClear() {
    setRawJson("")
    setSelectedFileName(null)
    setErrors([])
    setParsedBackup(null)
    setRestoreResult(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  async function executeRestore(targetMode: BackupRestoreMode) {
    if (!parsedBackup) return
    setIsRestoring(true)
    setErrors([])
    setRestoreResult(null)
    try {
      const response = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: targetMode,
          backup: parsedBackup.rawObject,
        }),
      })
      const payload = (await response
        .json()
        .catch(() => null)) as RestoreApiResponse | null
      if (!response.ok || !payload?.ok) {
        const errorMsg =
          payload && !payload.ok
            ? payload.error
            : `Khôi phục thất bại (mã lỗi ${response.status}).`
        const apiIssues =
          payload && !payload.ok && payload.issues?.length
            ? payload.issues
            : [{ path: "restore", message: errorMsg }]
        setErrors(apiIssues)
        toast.error(errorMsg)
        return
      }
      setRestoreResult(payload.data)
      setConfirmReplaceOpen(false)
      toast.success(
        targetMode === "replace"
          ? "Đã khôi phục nguyên trạng toàn bộ 22 bảng dữ liệu."
          : "Đã gộp bổ sung dữ liệu từ bản sao lưu thành công."
      )
      onRestoreSuccess?.()
      router.refresh()
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Lỗi kết nối khi khôi phục dữ liệu."
      setErrors([{ path: "network", message }])
      toast.error(message)
    } finally {
      setIsRestoring(false)
    }
  }

  function handleRestoreClick() {
    if (!parsedBackup || isRestoring) return
    if (mode === "replace") {
      setConfirmReplaceOpen(true)
      return
    }
    void executeRestore("merge")
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Card 1: Xuất bản sao lưu hợp nhất v3 */}
      <Card>
        <CardHeader>
          <CardTitle>Xuất bản sao lưu hợp nhất v3 (.json)</CardTitle>
          <CardDescription>
            Bao phủ đầy đủ 22 bảng (Kanji Hán Việt, Từ vựng, SRS SM-2, Sổ lỗi
            sai, Bộ đề Gemini, Phiên học, Thống kê &amp; Cấu hình) bằng Natural
            Keys.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">Schema v3 · 22 bảng</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <BackupSummaryGrid summary={initialCounts} />
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <span className="text-muted-foreground text-xs">
            Nên tải bản sao lưu trước khi dùng chế độ Ghi đè toàn bộ.
          </span>
          <Button
            type="button"
            onClick={handleExport}
            disabled={isExporting || isRestoring}
          >
            {isExporting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" />
            )}
            Tải xuống bản sao lưu v3 (.json)
          </Button>
        </CardFooter>
      </Card>

      {/* Card 2: Khôi phục từ v3 / Learn-Kanji v1-v2 / NihoMemo */}
      <Card>
        <CardHeader>
          <CardTitle>Khôi phục dữ liệu từ bản sao lưu</CardTitle>
          <CardDescription>
            Tự động nhận diện và khôi phục cả 3 định dạng:{" "}
            <strong>Nihongo Study v3</strong>,{" "}
            <strong>Learn-Kanji v1 / v2</strong> và <strong>NihoMemo</strong>{" "}
            (Từ vựng).
          </CardDescription>
          <CardAction>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={
                isRestoring ||
                (!rawJson && !selectedFileName && errors.length === 0)
              }
            >
              <Trash2Icon data-icon="inline-start" />
              Xóa trắng
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="backup-file-input">
                Chọn file sao lưu (.json)
              </FieldLabel>
              <Input
                ref={fileInputRef}
                id="backup-file-input"
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                disabled={isRestoring}
              />
              <FieldDescription>
                {selectedFileName
                  ? `Đã chọn: ${selectedFileName} (giới hạn ${MAX_BACKUP_MB} MB).`
                  : `Hỗ trợ file .json tối đa ${MAX_BACKUP_MB} MB.`}
              </FieldDescription>
            </Field>
            <Field data-invalid={errors.length > 0 || undefined}>
              <FieldLabel htmlFor="backup-json-input">
                Nội dung JSON bản sao lưu
              </FieldLabel>
              <Textarea
                id="backup-json-input"
                value={rawJson}
                onChange={(event) => handleJsonChange(event.target.value)}
                placeholder='Chọn file ở trên hoặc dán JSON (hỗ trợ "nihongo-unified-backup" v3, "learn-kanji-backup" v1/v2, hoặc "app": "NihoMemo")'
                aria-invalid={errors.length > 0 || undefined}
                className="min-h-44 font-mono text-xs"
                disabled={isRestoring}
              />
            </Field>
          </FieldGroup>

          <Field>
            <FieldLabel>Chế độ khôi phục</FieldLabel>
            <RadioGroup
              value={mode}
              onValueChange={(value) => {
                if (value === "merge" || value === "replace") setMode(value)
              }}
              className="grid gap-3 md:grid-cols-2"
              disabled={isRestoring}
            >
              <FieldLabel htmlFor="backup-mode-merge">
                <Field orientation="horizontal">
                  <RadioGroupItem value="merge" id="backup-mode-merge" />
                  <FieldContent>
                    <FieldTitle>Gộp bổ sung (An toàn)</FieldTitle>
                    <FieldDescription>
                      Giữ tiến độ đã học, giữ lịch SRS mới hơn, tránh nhân bản
                      bộ đề Gemini và bộ thẻ trùng.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
              <FieldLabel htmlFor="backup-mode-replace">
                <Field orientation="horizontal">
                  <RadioGroupItem value="replace" id="backup-mode-replace" />
                  <FieldContent>
                    <FieldTitle>Khôi phục nguyên trạng (Ghi đè)</FieldTitle>
                    <FieldDescription>
                      Xóa sạch toàn bộ 22 bảng hiện tại và nạp lại 100% từ file
                      sao lưu trong 1 Transaction.
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            </RadioGroup>
          </Field>
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3 border-t">
          <span className="text-muted-foreground text-xs">
            {rawJson.trim()
              ? `Độ dài: ${formatBackupCount(rawJson.length)} ký tự`
              : "Chưa có dữ liệu."}
          </span>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => validateContent(rawJson)}
              disabled={isRestoring}
            >
              <EyeIcon data-icon="inline-start" />
              Kiểm tra bản sao lưu
            </Button>
            <Button
              type="button"
              variant={mode === "replace" ? "destructive" : "default"}
              onClick={handleRestoreClick}
              disabled={!parsedBackup || isRestoring}
            >
              {isRestoring ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              Khôi phục dữ liệu
            </Button>
          </div>
        </CardFooter>
      </Card>

      <ValidationIssuesPanel errors={errors} warnings={[]} />

      {restoreResult && <BackupRestoreResultAlert result={restoreResult} />}

      {parsedBackup && (
        <BackupPreviewCard
          source={parsedBackup.source}
          formatLabel={parsedBackup.formatLabel}
          exportedAt={parsedBackup.exportedAt}
          summary={parsedBackup.summary}
        />
      )}

      {/* Card 3: Xuất lẻ từng bộ thẻ Từ vựng */}
      <ExportSetsTab userSets={userSets} loadingSets={loadingSets} />

      <BackupReplaceConfirmDialog
        open={confirmReplaceOpen}
        onOpenChange={setConfirmReplaceOpen}
        counts={initialCounts}
        source={parsedBackup?.source ?? null}
        formatLabel={parsedBackup?.formatLabel ?? null}
        isRestoring={isRestoring}
        onConfirm={() => void executeRestore("replace")}
      />
    </div>
  )
}
