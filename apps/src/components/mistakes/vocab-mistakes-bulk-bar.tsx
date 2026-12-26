"use client"

import Link from "next/link"
import {
  BrainCircuitIcon,
  CheckCheckIcon,
  LayersIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Spinner } from "@/components/ui/spinner"
import type { VocabMistakeRow } from "@/lib/mistakes/helpers"

export interface VocabMistakesBulkBarProps {
  allFilteredSelected: boolean
  onToggleAllFiltered: (checked: boolean) => void
  filteredCount: number
  selectedRows: VocabMistakeRow[]
  selectedActiveIds: string[]
  selectedMasteredIds: string[]
  quickStudyCount: number
  flashcardHref: string
  learnHref: string
  writeHref: string
  isBulkPending: boolean
  onBulkUpdateStatus: (ids: string[], nextStatus: "ACTIVE" | "MASTERED") => void
  onRequestDelete: (rows: VocabMistakeRow[]) => void
}

export function VocabMistakesBulkBar({
  allFilteredSelected,
  onToggleAllFiltered,
  filteredCount,
  selectedRows,
  selectedActiveIds,
  selectedMasteredIds,
  quickStudyCount,
  flashcardHref,
  learnHref,
  writeHref,
  isBulkPending,
  onBulkUpdateStatus,
  onRequestDelete,
}: VocabMistakesBulkBarProps) {
  return (
    <div className="bg-muted/30 flex flex-col gap-3 rounded-2xl border p-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Checkbox
            aria-label="Chọn tất cả thẻ đang lọc"
            checked={allFilteredSelected}
            onCheckedChange={(checked) => onToggleAllFiltered(Boolean(checked))}
          />
          <span className="text-sm font-medium">
            {selectedRows.length > 0
              ? `Đã chọn ${selectedRows.length} thẻ`
              : `Ôn nhanh toàn bộ ${filteredCount} thẻ đang lọc`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {quickStudyCount > 0 ? (
            <>
              <Button
                render={<Link href={flashcardHref} />}
                nativeButton={false}
              >
                <LayersIcon data-icon="inline-start" />
                Flashcard ({quickStudyCount})
              </Button>
              <Button
                variant="outline"
                render={<Link href={learnHref} />}
                nativeButton={false}
              >
                <BrainCircuitIcon data-icon="inline-start" />
                Learn
              </Button>
              <Button
                variant="outline"
                render={<Link href={writeHref} />}
                nativeButton={false}
              >
                <PencilIcon data-icon="inline-start" />
                Write
              </Button>
            </>
          ) : (
            <>
              <Button type="button" disabled>
                <LayersIcon data-icon="inline-start" />
                Flashcard
              </Button>
              <Button type="button" variant="outline" disabled>
                <BrainCircuitIcon data-icon="inline-start" />
                Learn
              </Button>
              <Button type="button" variant="outline" disabled>
                <PencilIcon data-icon="inline-start" />
                Write
              </Button>
            </>
          )}
        </div>
      </div>

      {selectedRows.length > 0 && (
        <div className="border-border/70 flex flex-wrap items-center justify-end gap-2 border-t pt-2.5">
          {selectedActiveIds.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBulkPending}
              onClick={() => onBulkUpdateStatus(selectedActiveIds, "MASTERED")}
            >
              {isBulkPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <CheckCheckIcon data-icon="inline-start" />
              )}
              Đánh dấu nắm chắc ({selectedActiveIds.length})
            </Button>
          )}

          {selectedMasteredIds.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isBulkPending}
              onClick={() => onBulkUpdateStatus(selectedMasteredIds, "ACTIVE")}
            >
              {isBulkPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RotateCcwIcon data-icon="inline-start" />
              )}
              Khôi phục cần ôn ({selectedMasteredIds.length})
            </Button>
          )}

          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isBulkPending}
            onClick={() => onRequestDelete(selectedRows)}
          >
            <Trash2Icon data-icon="inline-start" />
            Xóa bản ghi ({selectedRows.length})
          </Button>
        </div>
      )}
    </div>
  )
}
