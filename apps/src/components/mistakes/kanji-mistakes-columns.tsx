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
  CheckIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Spinner } from "@/components/ui/spinner"
import type { KanjiMistakeRow } from "@/lib/mistakes/helpers"

export const kanjiMistakeTableFeatures = tableFeatures({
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
  typeof kanjiMistakeTableFeatures,
  KanjiMistakeRow
>()

export interface CreateKanjiMistakeColumnsOptions {
  pendingIds: Set<string>
  isBulkPending: boolean
  onToggleStatus: (row: KanjiMistakeRow) => void
  onRequestDelete: (row: KanjiMistakeRow) => void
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

export function createKanjiMistakeColumns({
  pendingIds,
  isBulkPending,
  onToggleStatus,
  onRequestDelete,
}: CreateKanjiMistakeColumnsOptions) {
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
            aria-label="Chọn tất cả mục Kanji đang lọc"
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
          aria-label={`Chọn ${row.original.displaySurface}`}
          checked={row.getIsSelected()}
          onCheckedChange={(checked) => row.toggleSelected(Boolean(checked))}
        />
      ),
    }),
    columnHelper.accessor("displaySurface", {
      header: "Mặt chữ",
      enableSorting: false,
      cell: ({ row }) => {
        const { displaySurface, kanjiId, itemType } = row.original
        if (itemType === "KANJI" && kanjiId) {
          return (
            <Link
              href={`/kanji?kanji=${encodeURIComponent(kanjiId)}`}
              className="hover:text-primary font-[family-name:var(--font-jp)] text-2xl font-semibold transition-colors"
              title="Xem chiết tự & nét viết Kanji"
            >
              {displaySurface}
            </Link>
          )
        }
        return (
          <span className="font-[family-name:var(--font-jp)] text-xl font-semibold">
            {displaySurface}
          </span>
        )
      },
    }),
    columnHelper.accessor("itemType", {
      header: "Loại",
      enableSorting: false,
      filterFn: "equalsString",
      cell: ({ getValue }) => {
        const itemType = getValue()
        return (
          <Badge variant={itemType === "KANJI" ? "secondary" : "outline"}>
            {itemType === "KANJI" ? "Chữ đơn" : "Từ ghép"}
          </Badge>
        )
      },
    }),
    columnHelper.accessor("hanViet", {
      header: "Âm Hán Việt & Nghĩa",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex flex-col gap-0.5">
          <span className="text-foreground font-semibold">
            {row.original.hanViet}
          </span>
          <span className="text-muted-foreground text-xs">
            {row.original.meaningVi}
          </span>
        </div>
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
      cell: ({ getValue }) => (
        <Badge variant="destructive">{getValue()} lần</Badge>
      ),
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
              aria-label={`Xóa bản ghi lỗi của ${item.displaySurface}`}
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
