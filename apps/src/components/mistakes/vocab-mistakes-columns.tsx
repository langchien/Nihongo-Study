"use client"

import Link from "next/link"
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_equalsString,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_basic,
  tableFeatures,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  CheckIcon,
  RotateCcwIcon,
  Trash2Icon,
  Volume2Icon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Spinner } from "@/components/ui/spinner"
import type { VocabMistakeRow } from "@/lib/mistakes/helpers"
import { cn } from "@/lib/utils"

export const vocabMistakeTableFeatures = tableFeatures({
  columnFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    equalsString: filterFn_equalsString,
  },
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    basic: sortFn_basic,
  },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  rowSelectionFeature,
})

const columnHelper = createColumnHelper<
  typeof vocabMistakeTableFeatures,
  VocabMistakeRow
>()

export interface CreateVocabMistakeColumnsOptions {
  pendingIds: Set<string>
  isBulkPending: boolean
  speakingText: string | null
  isSpeaking: boolean
  onSpeak: (text: string) => void
  onToggleStatus: (row: VocabMistakeRow) => void
  onRequestDelete: (row: VocabMistakeRow) => void
}

function SortDirectionIcon({
  direction,
}: {
  direction: false | "asc" | "desc"
}) {
  if (direction === "asc") return <ArrowUpIcon data-icon="inline-end" />
  if (direction === "desc") return <ArrowDownIcon data-icon="inline-end" />
  return <ArrowUpDownIcon data-icon="inline-end" />
}

export function createVocabMistakeColumns({
  pendingIds,
  isBulkPending,
  speakingText,
  isSpeaking,
  onSpeak,
  onToggleStatus,
  onRequestDelete,
}: CreateVocabMistakeColumnsOptions) {
  return columnHelper.columns([
    columnHelper.display({
      id: "select",
      header: ({ table }) => {
        const filteredRows = table.getFilteredRowModel().rows
        const allFilteredSelected =
          filteredRows.length > 0 &&
          filteredRows.every((row) => row.getIsSelected())
        return (
          <Checkbox
            aria-label="Chọn tất cả thẻ từ vựng đang lọc"
            checked={allFilteredSelected}
            onCheckedChange={(checked) => {
              const nextChecked = Boolean(checked)
              table.setRowSelection((prev) => {
                const next = { ...prev }
                for (const row of filteredRows) {
                  if (nextChecked) {
                    next[row.id] = true
                  } else {
                    delete next[row.id]
                  }
                }
                return next
              })
            }}
          />
        )
      },
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Chọn từ ${row.original.term}`}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        />
      ),
    }),
    columnHelper.accessor("term", {
      header: "Từ vựng & Cách đọc",
      enableSorting: false,
      cell: ({ row }) => {
        const item = row.original
        const speakTarget = item.term || item.reading
        const isRowSpeaking = isSpeaking && speakingText === speakTarget.trim()

        return (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={isRowSpeaking ? "secondary" : "ghost"}
              size="icon-sm"
              aria-label={`Phát âm ${item.term}`}
              title="Nghe phát âm tiếng Nhật"
              className={cn(
                "shrink-0",
                isRowSpeaking
                  ? "text-primary"
                  : "text-muted-foreground hover:text-primary"
              )}
              onClick={() => onSpeak(speakTarget)}
            >
              <Volume2Icon
                className={cn("size-4", isRowSpeaking && "animate-pulse")}
              />
            </Button>

            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-foreground font-[family-name:var(--font-jp)] text-base font-semibold">
                {item.term}
              </span>
              {item.reading && item.reading !== item.term && (
                <span className="text-muted-foreground font-[family-name:var(--font-jp)] text-xs">
                  {item.reading}
                </span>
              )}
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor("definition", {
      header: "Nghĩa",
      enableSorting: false,
      cell: ({ getValue }) => (
        <span className="text-foreground text-sm">{getValue()}</span>
      ),
    }),
    columnHelper.accessor("studySetId", {
      header: "Bộ thẻ",
      enableSorting: false,
      filterFn: "equalsString",
      cell: ({ row }) => (
        <Link
          href={`/sets/${row.original.studySetId}`}
          className="text-muted-foreground hover:text-primary inline-flex max-w-44 items-center gap-1.5 text-xs font-medium transition-colors"
          title={row.original.studySetName}
        >
          <BookOpenIcon className="size-3.5 shrink-0" />
          <span className="truncate">{row.original.studySetName}</span>
        </Link>
      ),
    }),
    columnHelper.accessor((row) => row.jlptLevel ?? "NONE", {
      id: "jlptLevel",
      header: "JLPT",
      enableSorting: false,
      filterFn: "equalsString",
      cell: ({ row }) =>
        row.original.jlptLevel ? (
          <Badge variant="outline">{row.original.jlptLevel}</Badge>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        ),
    }),
    columnHelper.accessor("wrongCount", {
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={column.getToggleSortingHandler()}
        >
          Số lần sai
          <SortDirectionIcon direction={column.getIsSorted()} />
        </Button>
      ),
      enableSorting: true,
      sortDescFirst: true,
      sortFn: "basic",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <Badge variant="destructive">{row.original.wrongCount} lần</Badge>
          <span
            className="text-muted-foreground text-xs"
            title="Tỷ lệ trả lời đúng"
          >
            {row.original.accuracy}%
          </span>
        </div>
      ),
    }),
    columnHelper.accessor("accuracy", {
      header: "Độ chính xác",
      enableSorting: true,
      sortFn: "basic",
      cell: ({ getValue }) => <span>{getValue()}%</span>,
    }),
    columnHelper.accessor("status", {
      header: "Trạng thái",
      enableSorting: false,
      filterFn: "equalsString",
      cell: ({ getValue }) => {
        const status = getValue()
        return status === "ACTIVE" ? (
          <Badge variant="warning">Cần ôn</Badge>
        ) : (
          <Badge variant="success">Đã nắm chắc</Badge>
        )
      },
    }),
    columnHelper.accessor("lastWrongAtMs", {
      header: ({ column }) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2"
          onClick={column.getToggleSortingHandler()}
        >
          Sai gần nhất
          <SortDirectionIcon direction={column.getIsSorted()} />
        </Button>
      ),
      enableSorting: true,
      sortDescFirst: true,
      sortFn: "basic",
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">
          {row.original.lastWrongAtLabel}
        </span>
      ),
    }),
    columnHelper.display({
      id: "actions",
      header: "Thao tác",
      cell: ({ row }) => {
        const item = row.original
        const isRowPending = pendingIds.has(item.id)
        const isActive = item.status === "ACTIVE"

        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              variant={isActive ? "outline" : "secondary"}
              size="sm"
              disabled={isRowPending || isBulkPending}
              onClick={() => onToggleStatus(item)}
            >
              {isRowPending ? (
                <Spinner data-icon="inline-start" />
              ) : isActive ? (
                <CheckIcon data-icon="inline-start" />
              ) : (
                <RotateCcwIcon data-icon="inline-start" />
              )}
              {isActive ? "Nắm chắc" : "Khôi phục"}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-destructive"
              disabled={isRowPending || isBulkPending}
              aria-label={`Xóa bản ghi lỗi của ${item.term}`}
              title="Xóa bản ghi lỗi"
              onClick={() => onRequestDelete(item)}
            >
              <Trash2Icon className="size-4" />
            </Button>
          </div>
        )
      },
    }),
  ])
}
