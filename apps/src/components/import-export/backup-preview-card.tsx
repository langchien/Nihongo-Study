"use client"

import Link from "next/link"
import {
  AlertTriangleIcon,
  BookOpenIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  DatabaseBackupIcon,
  LayersIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import type { BackupSource, BackupSummary } from "@/lib/backup/schema"
import type {
  BackupOverviewCounts,
  BackupRestoreResult,
} from "@/lib/backup/service"

const exportedAtFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
})

function formatExportedAt(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : exportedAtFormatter.format(date)
}

export function formatBackupCount(value: number): string {
  return value.toLocaleString("vi-VN")
}

interface MetricItem {
  label: string
  value: string
}

export function BackupSummaryGrid({ summary }: { summary: BackupSummary }) {
  const groups: Array<{ title: string; items: MetricItem[] }> = [
    {
      title: "Kanji Hán Việt (12 bảng)",
      items: [
        {
          label: "Thư mục bài học",
          value: formatBackupCount(summary.lessonFolders),
        },
        { label: "Bài học Kanji", value: formatBackupCount(summary.lessons) },
        {
          label: "Chữ Hán / Đã học",
          value: `${formatBackupCount(summary.kanjis)} / ${formatBackupCount(summary.learnedKanjis)}`,
        },
        { label: "Từ ghép", value: formatBackupCount(summary.compounds) },
        { label: "Bộ thủ", value: formatBackupCount(summary.radicals) },
        { label: "Chủ đề", value: formatBackupCount(summary.topics) },
        {
          label: "Bộ đề Gemini / Câu",
          value: `${formatBackupCount(summary.quizSets)} / ${formatBackupCount(summary.quizQuestions)}`,
        },
      ],
    },
    {
      title: "Từ vựng & Ngữ pháp (5 bảng)",
      items: [
        {
          label: "Thư mục từ vựng",
          value: formatBackupCount(summary.folders),
        },
        { label: "Bộ thẻ", value: formatBackupCount(summary.studySets) },
        { label: "Thẻ từ vựng", value: formatBackupCount(summary.cards) },
        { label: "Nhãn (Tags)", value: formatBackupCount(summary.tags) },
      ],
    },
    {
      title: "Dùng chung & SRS (5 bảng)",
      items: [
        {
          label: "Cấu hình cục bộ",
          value: summary.hasSettings ? "Có" : "Không",
        },
        {
          label: "Thống kê ngày",
          value: formatBackupCount(summary.dailyStats),
        },
        {
          label: "Phiên học",
          value: formatBackupCount(summary.studySessions),
        },
        {
          label: "Tiến độ SRS (TV / KJ)",
          value: `${formatBackupCount(summary.srsVocab)} / ${formatBackupCount(summary.srsKanji)}`,
        },
        {
          label: "Sổ lỗi sai (TV / KJ)",
          value: `${formatBackupCount(summary.mistakeVocab)} / ${formatBackupCount(summary.mistakeKanji)}`,
        },
      ],
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-semibold">
            {group.title}
          </span>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {group.items.map((metric) => (
              <div
                key={metric.label}
                className="bg-muted/40 flex flex-col gap-0.5 rounded-xl border p-3"
              >
                <span className="text-muted-foreground text-xs">
                  {metric.label}
                </span>
                <span className="text-base font-semibold tabular-nums">
                  {metric.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

interface BackupPreviewCardProps {
  source: BackupSource
  formatLabel: string
  exportedAt: string
  summary: BackupSummary
}

export function BackupPreviewCard({
  source,
  formatLabel,
  exportedAt,
  summary,
}: BackupPreviewCardProps) {
  const isLegacySingleDomain = source !== "nihongo-v3"

  return (
    <Card>
      <CardHeader>
        <CardTitle>Xem trước bản sao lưu hợp lệ</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-1.5">
          <CalendarClockIcon className="size-3.5 shrink-0" />
          <span>Thời điểm xuất: {formatExportedAt(exportedAt)}</span>
        </CardDescription>
        <CardAction>
          <Badge variant={source === "nihongo-v3" ? "default" : "secondary"}>
            {formatLabel}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLegacySingleDomain && (
          <Alert className="border-info/40 bg-info-subtle text-info-foreground">
            <AlertTriangleIcon />
            <AlertTitle>Phát hiện bản sao lưu định dạng cũ (1 mảng)</AlertTitle>
            <AlertDescription>
              Khuyến nghị dùng chế độ <strong>Gộp bổ sung (An toàn)</strong> để
              nhập dữ liệu từ{" "}
              {source === "nihomemo" ? "NihoMemo" : "Learn-Kanji"} mà không làm
              mất dữ liệu của mảng còn lại.
            </AlertDescription>
          </Alert>
        )}
        <BackupSummaryGrid summary={summary} />
      </CardContent>
    </Card>
  )
}

export function BackupRestoreResultAlert({
  result,
}: {
  result: BackupRestoreResult
}) {
  return (
    <Alert className="border-success/40 bg-success-subtle text-success-foreground">
      <CheckCircle2Icon />
      <AlertTitle>
        {result.mode === "replace"
          ? `Đã khôi phục nguyên trạng (${result.formatLabel})`
          : `Đã gộp bổ sung thành công (${result.formatLabel})`}
      </AlertTitle>
      <AlertDescription>
        <div className="mt-1 flex flex-col gap-2.5">
          <p>
            <strong>Kanji:</strong> {formatBackupCount(result.lessonFolders)}{" "}
            thư mục · {formatBackupCount(result.lessons)} bài học ·{" "}
            {formatBackupCount(result.kanjis)} chữ (đã học:{" "}
            {formatBackupCount(result.learnedKanjis)}) ·{" "}
            {formatBackupCount(result.compounds)} từ ghép ·{" "}
            {formatBackupCount(result.quizSetsCreated)} bộ đề tạo mới /{" "}
            {formatBackupCount(result.quizSetsSkipped)} bỏ qua (
            {formatBackupCount(result.quizQuestions)} câu).
          </p>
          <p>
            <strong>Từ vựng:</strong> {formatBackupCount(result.folders)} thư
            mục · {formatBackupCount(result.studySetsCreated)} bộ thẻ mới /{" "}
            {formatBackupCount(result.studySetsMerged)} gộp ·{" "}
            {formatBackupCount(result.cardsCreated)} thẻ mới /{" "}
            {formatBackupCount(result.cardsMerged)} giữ sẵn ·{" "}
            {formatBackupCount(result.tags)} nhãn.
          </p>
          <p>
            <strong>Hợp nhất:</strong>{" "}
            {formatBackupCount(result.srsProgressUpserted)} SRS cập nhật /{" "}
            {formatBackupCount(result.srsProgressSkipped)} giữ bản mới hơn ·{" "}
            {formatBackupCount(result.mistakeBankUpserted)} sổ lỗi sai ·{" "}
            {formatBackupCount(result.dailyStatsUpserted)} ngày thống kê ·{" "}
            {formatBackupCount(result.studySessionsCreated)} phiên học mới /{" "}
            {formatBackupCount(result.studySessionsSkipped)} bỏ qua
            {result.settingsRestored ? " · Đã đồng bộ cấu hình & Streak" : ""}.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              render={<Link href="/kanji" />}
              nativeButton={false}
            >
              <BookOpenIcon data-icon="inline-start" />
              Mở kho Kanji
            </Button>
            <Button
              size="sm"
              variant="outline"
              render={<Link href="/library" />}
              nativeButton={false}
            >
              <LayersIcon data-icon="inline-start" />
              Mở thư viện Từ vựng
            </Button>
          </div>
        </div>
      </AlertDescription>
    </Alert>
  )
}

interface BackupReplaceConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  counts: BackupOverviewCounts
  source: BackupSource | null
  formatLabel: string | null
  isRestoring: boolean
  onConfirm: () => void
}

export function BackupReplaceConfirmDialog({
  open,
  onOpenChange,
  counts,
  source,
  formatLabel,
  isRestoring,
  onConfirm,
}: BackupReplaceConfirmDialogProps) {
  const isLegacy = source !== null && source !== "nihongo-v3"

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia>
            <ShieldAlertIcon className="text-destructive" />
          </AlertDialogMedia>
          <AlertDialogTitle>
            Xác nhận ghi đè toàn bộ 22 bảng dữ liệu?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Thao tác này sẽ <strong>xóa sạch toàn bộ dữ liệu hiện tại</strong>{" "}
            gồm{" "}
            <strong>{formatBackupCount(counts.studySets)}</strong> bộ thẻ (
            <strong>{formatBackupCount(counts.cards)}</strong> thẻ từ vựng),{" "}
            <strong>{formatBackupCount(counts.lessons)}</strong> bài học Kanji (
            <strong>{formatBackupCount(counts.kanjis)}</strong> chữ Hán,{" "}
            <strong>{formatBackupCount(counts.learnedKanjis)}</strong> đã học),{" "}
            <strong>{formatBackupCount(counts.srsProgress)}</strong> bản ghi SRS,{" "}
            <strong>{formatBackupCount(counts.mistakeBank)}</strong> mục Sổ lỗi
            sai, <strong>{formatBackupCount(counts.quizSets)}</strong> bộ đề
            Gemini và{" "}
            <strong>{formatBackupCount(counts.studySessions)}</strong> phiên học,
            sau đó thay thế hoàn toàn bằng file{" "}
            <strong>{formatLabel ?? "sao lưu"}</strong>.
            {isLegacy && (
              <>
                {" "}
                <strong className="text-destructive">
                  Cảnh báo: file này là định dạng cũ chỉ chứa 1 mảng dữ liệu —
                  dữ liệu mảng còn lại sẽ bị xóa trắng!
                </strong>
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isRestoring}>Hủy</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={isRestoring}
            onClick={onConfirm}
          >
            {isRestoring ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DatabaseBackupIcon data-icon="inline-start" />
            )}
            Xác nhận ghi đè toàn bộ
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
