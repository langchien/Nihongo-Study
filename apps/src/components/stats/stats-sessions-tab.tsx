"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronLeft, ChevronRight, ExternalLink, Loader2 } from "lucide-react"
import type { StudyMode } from "@/generated/prisma/client"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type {
  SessionDomainFilter,
  StudySessionHistoryItem,
  StudySessionsHistoryResult,
} from "@/lib/dal/stats"
import {
  DOMAIN_LABELS,
  KANJI_MODES,
  STUDY_MODE_META,
  VOCAB_MODES,
  formatDurationFromSeconds,
  formatSessionTimestampVi,
} from "./stats-formatters"

const DOMAIN_FILTER_OPTIONS: { val: SessionDomainFilter; label: string }[] = [
  { val: "ALL", label: "Tất cả" },
  { val: "VOCAB", label: "Từ vựng" },
  { val: "KANJI", label: "Kanji" },
]

interface StatsSessionsHeaderProps {
  totalSessions: number
  isPending: boolean
  selectedDomain: SessionDomainFilter
  selectedMode: string
  onDomainChange: (domain: SessionDomainFilter) => void
  onModeChange: (mode: string) => void
}

function StatsSessionsHeader({
  totalSessions,
  isPending,
  selectedDomain,
  selectedMode,
  onDomainChange,
  onModeChange,
}: StatsSessionsHeaderProps) {
  const selectedModeLabel = React.useMemo(() => {
    if (selectedMode === "all") return "Tất cả chế độ"
    const meta = STUDY_MODE_META[selectedMode as StudyMode]
    return meta ? `${meta.icon} ${meta.label}` : selectedMode
  }, [selectedMode])

  const showVocabGroup =
    selectedDomain === "ALL" || selectedDomain === "VOCAB"
  const showKanjiGroup =
    selectedDomain === "ALL" || selectedDomain === "KANJI"

  return (
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
      <div>
        <h3 className="text-foreground flex items-center gap-2 text-base font-bold">
          <span>Nhật ký phiên học hợp nhất</span>
          {isPending && (
            <Loader2 className="text-primary size-4 animate-spin" />
          )}
        </h3>
        <p className="text-muted-foreground mt-0.5 text-xs">
          Tìm thấy{" "}
          <strong className="text-foreground">
            {totalSessions.toLocaleString("vi-VN")}
          </strong>{" "}
          phiên học khớp bộ lọc
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Lọc theo mảng (ALL | VOCAB | KANJI) */}
        <div className="bg-muted/50 border-border flex items-center gap-1 rounded-xl border p-1">
          {DOMAIN_FILTER_OPTIONS.map((opt) => (
            <Button
              key={opt.val}
              variant={selectedDomain === opt.val ? "secondary" : "ghost"}
              size="sm"
              disabled={isPending}
              onClick={() => onDomainChange(opt.val)}
              className="h-7 rounded-lg px-2.5 text-[11px] font-semibold"
            >
              {opt.label}
            </Button>
          ))}
        </div>

        {/* Lọc theo 9 StudyMode */}
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs font-medium">
            Chế độ:
          </span>
          <Select
            value={selectedMode}
            onValueChange={(val) => {
              if (typeof val === "string") onModeChange(val)
            }}
            disabled={isPending}
          >
            <SelectTrigger className="h-8 w-52 text-xs font-medium">
              <SelectValue placeholder="Tất cả chế độ">
                {selectedModeLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent alignItemWithTrigger={false}>
              <SelectItem value="all">Tất cả chế độ</SelectItem>
              {showVocabGroup && (
                <SelectGroup>
                  <SelectLabel>Mảng Từ vựng (6 chế độ)</SelectLabel>
                  {VOCAB_MODES.map((mode) => {
                    const meta = STUDY_MODE_META[mode]
                    return (
                      <SelectItem key={mode} value={mode}>
                        {meta.icon} {meta.label}
                      </SelectItem>
                    )
                  })}
                </SelectGroup>
              )}
              {showKanjiGroup && (
                <SelectGroup>
                  <SelectLabel>Mảng Kanji (3 chế độ)</SelectLabel>
                  {KANJI_MODES.map((mode) => {
                    const meta = STUDY_MODE_META[mode]
                    return (
                      <SelectItem key={mode} value={mode}>
                        {meta.icon} {meta.label}
                      </SelectItem>
                    )
                  })}
                </SelectGroup>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  )
}

function StatsSessionRow({ session }: { session: StudySessionHistoryItem }) {
  const modeMeta = STUDY_MODE_META[session.mode]
  const accuracy =
    session.totalCards > 0
      ? Math.round((session.correctCards / session.totalCards) * 100)
      : Math.round(session.score)
  const formattedTime = formatSessionTimestampVi(session.startedAt)
  const formattedDuration = formatDurationFromSeconds(session.duration, {
    detailed: true,
    zeroAsSeconds: true,
  })

  return (
    <TableRow className="hover:bg-muted/30">
      <TableCell>
        <div className="flex items-center gap-2">
          <Badge
            variant={session.domain === "KANJI" ? "secondary" : "outline"}
            className="shrink-0 text-[10px] font-semibold"
          >
            {DOMAIN_LABELS[session.domain]}
          </Badge>
          <span className="text-foreground inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap">
            <span>{modeMeta?.icon ?? "📚"}</span>
            <span>{modeMeta?.label ?? session.mode}</span>
          </span>
        </div>
      </TableCell>

      <TableCell className="max-w-60">
        {session.targetHref ? (
          <Link
            href={session.targetHref}
            className="text-foreground hover:text-primary inline-flex max-w-full items-center gap-1 text-xs font-medium transition-colors"
          >
            <span className="truncate">{session.targetLabel}</span>
            <ExternalLink className="text-muted-foreground size-3 shrink-0" />
          </Link>
        ) : (
          <span className="text-muted-foreground block truncate text-xs font-medium">
            {session.targetLabel}
          </span>
        )}
      </TableCell>

      <TableCell>
        <span className="text-foreground font-mono text-xs font-medium whitespace-nowrap">
          {session.correctCards} / {session.totalCards}
        </span>
      </TableCell>

      <TableCell>
        <Badge
          variant={
            accuracy >= 80
              ? "default"
              : accuracy >= 50
                ? "secondary"
                : "outline"
          }
          className="font-mono text-xs font-bold"
        >
          {accuracy}%
        </Badge>
      </TableCell>

      <TableCell>
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {formattedDuration}
        </span>
      </TableCell>

      <TableCell className="text-right">
        <span className="text-muted-foreground text-xs whitespace-nowrap">
          {formattedTime}
        </span>
      </TableCell>
    </TableRow>
  )
}

interface StatsSessionsPaginationProps {
  currentPage: number
  totalPages: number
  isPending: boolean
  onPageChange: (page: number) => void
}

function StatsSessionsPagination({
  currentPage,
  totalPages,
  isPending,
  onPageChange,
}: StatsSessionsPaginationProps) {
  return (
    <div className="border-border/50 flex items-center justify-between border-t px-6 py-4">
      <span className="text-muted-foreground text-xs">
        Trang <strong className="text-foreground">{currentPage}</strong> /{" "}
        {totalPages}
      </span>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isPending}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          className="rounded-xl text-xs"
        >
          <ChevronLeft data-icon="inline-start" className="size-3.5" />
          <span>Trước</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isPending}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          className="rounded-xl text-xs"
        >
          <span>Sau</span>
          <ChevronRight data-icon="inline-end" className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}

export interface StatsSessionsTabProps {
  sessionsData: StudySessionsHistoryResult
  sessionPage: number
  selectedDomain: SessionDomainFilter
  selectedModeFilter: string
  isSessionPending: boolean
  onDomainChange: (domain: SessionDomainFilter) => void
  onModeChange: (mode: string) => void
  onPageChange: (page: number) => void
}

export function StatsSessionsTab({
  sessionsData,
  sessionPage,
  selectedDomain,
  selectedModeFilter,
  isSessionPending,
  onDomainChange,
  onModeChange,
  onPageChange,
}: StatsSessionsTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <StatsSessionsHeader
        totalSessions={sessionsData.pagination.total}
        isPending={isSessionPending}
        selectedDomain={selectedDomain}
        selectedMode={selectedModeFilter}
        onDomainChange={onDomainChange}
        onModeChange={onModeChange}
      />

      <div
        className={`border-border bg-card overflow-x-auto rounded-3xl border shadow-2xs transition-opacity ${
          isSessionPending ? "opacity-50" : ""
        }`}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs font-bold">Mảng & Chế độ</TableHead>
              <TableHead className="text-xs font-bold">
                Bộ thẻ / Bài học
              </TableHead>
              <TableHead className="text-xs font-bold">Đúng / Tổng</TableHead>
              <TableHead className="text-xs font-bold">Chính xác</TableHead>
              <TableHead className="text-xs font-bold">Thời lượng</TableHead>
              <TableHead className="text-right text-xs font-bold">
                Thời gian
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sessionsData.sessions.length > 0 ? (
              sessionsData.sessions.map((s) => (
                <StatsSessionRow key={s.id} session={s} />
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-muted-foreground py-10 text-center text-xs"
                >
                  Chưa có phiên học nào khớp bộ lọc hiện tại.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>

        {sessionsData.pagination.totalPages > 1 && (
          <StatsSessionsPagination
            currentPage={sessionPage}
            totalPages={sessionsData.pagination.totalPages}
            isPending={isSessionPending}
            onPageChange={onPageChange}
          />
        )}
      </div>
    </div>
  )
}
