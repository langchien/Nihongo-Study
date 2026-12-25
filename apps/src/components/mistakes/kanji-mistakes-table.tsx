"use client"

import * as React from "react"
import Link from "next/link"
import {
  flexRender,
  useTable,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"
import {
  AlertCircleIcon,
  CheckCheckIcon,
  ExternalLinkIcon,
  PlayIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  buildKanjiMistakeQuizHref,
  matchesNormalizedSearch,
  type KanjiMistakeRow,
  type KanjiMistakeSortMode,
  type KanjiMistakeTypeFilter,
  type MistakeStatusFilter,
} from "@/lib/mistakes/helpers"
import {
  createKanjiMistakeColumns,
  kanjiMistakeTableFeatures,
} from "./kanji-mistakes-columns"
import { MistakesPagination } from "./mistakes-pagination"

const HEADER_CLASS_BY_ID: Record<string, string> = {
  select: "w-10",
  actions: "text-right",
}

const CELL_CLASS_BY_ID: Record<string, string> = {
  hanViet: "whitespace-normal min-w-52",
  actions: "text-right",
}

const DEFAULT_SORTING: SortingState = [
  { id: "wrongCount", desc: true },
  { id: "lastWrongAtMs", desc: true },
]

const SORT_OPTIONS: { value: KanjiMistakeSortMode; label: string }[] = [
  { value: "MOST_WRONG", label: "Sai nhiều nhất" },
  { value: "RECENT", label: "Mới sai gần nhất" },
]

function getSortLabel(sorting: SortingState): string {
  const primary = sorting[0]
  if (!primary) return "Sắp xếp: Mặc định"
  if (primary.id === "lastWrongAtMs") {
    return primary.desc ? "Sắp xếp: Mới sai gần nhất" : "Sắp xếp: Cũ nhất"
  }
  return primary.desc ? "Sắp xếp: Sai nhiều nhất" : "Sắp xếp: Sai ít nhất"
}

export interface KanjiMistakesTableProps {
  items: KanjiMistakeRow[]
  rowSelection: RowSelectionState
  onRowSelectionChange: OnChangeFn<RowSelectionState>
  pendingIds: Set<string>
  isBulkPending: boolean
  allKanjisCount: number
  allCompoundsCount: number
  onStartDrill: (targetRows: KanjiMistakeRow[]) => void
  onToggleStatusSingle: (row: KanjiMistakeRow) => void
  onBulkUpdateStatus: (ids: string[], nextStatus: "ACTIVE" | "MASTERED") => void
  onRequestDelete: (rows: KanjiMistakeRow[]) => void
}

export function KanjiMistakesTable({
  items,
  rowSelection,
  onRowSelectionChange,
  pendingIds,
  isBulkPending,
  allKanjisCount,
  allCompoundsCount,
  onStartDrill,
  onToggleStatusSingle,
  onBulkUpdateStatus,
  onRequestDelete,
}: KanjiMistakesTableProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const deferredQuery = React.useDeferredValue(searchQuery)

  const [sorting, setSorting] = React.useState<SortingState>(DEFAULT_SORTING)
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([
    { id: "status", value: "ACTIVE" },
  ])
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 20,
  })

  const searchedData = React.useMemo(() => {
    if (!deferredQuery.trim()) return items
    return items.filter((item) =>
      matchesNormalizedSearch(
        [item.displaySurface, item.hanViet, item.meaningVi],
        deferredQuery
      )
    )
  }, [items, deferredQuery])

  const statusFilterValue = columnFilters.find(
    (filter) => filter.id === "status"
  )?.value
  const statusFilter: MistakeStatusFilter =
    statusFilterValue === "ACTIVE" || statusFilterValue === "MASTERED"
      ? statusFilterValue
      : "ALL"

  const itemTypeFilterValue = columnFilters.find(
    (filter) => filter.id === "itemType"
  )?.value
  const typeFilter: KanjiMistakeTypeFilter =
    itemTypeFilterValue === "KANJI" || itemTypeFilterValue === "COMPOUND"
      ? itemTypeFilterValue
      : "ALL"

  const countsForCurrentStatus = React.useMemo(() => {
    let kanjiCount = 0
    let compoundCount = 0
    let activeTotal = 0
    let masteredTotal = 0

    for (const item of searchedData) {
      if (item.status === "ACTIVE") activeTotal += 1
      else masteredTotal += 1

      if (statusFilter !== "ALL" && item.status !== statusFilter) continue
      if (item.itemType === "KANJI") kanjiCount += 1
      else compoundCount += 1
    }

    return {
      total: kanjiCount + compoundCount,
      kanjiCount,
      compoundCount,
      activeTotal,
      masteredTotal,
      allTotal: activeTotal + masteredTotal,
    }
  }, [searchedData, statusFilter])

  const handleRequestDeleteSingle = React.useCallback(
    (row: KanjiMistakeRow) => onRequestDelete([row]),
    [onRequestDelete]
  )

  const columns = React.useMemo(
    () =>
      createKanjiMistakeColumns({
        pendingIds,
        isBulkPending,
        onToggleStatus: onToggleStatusSingle,
        onRequestDelete: handleRequestDeleteSingle,
      }),
    [pendingIds, isBulkPending, onToggleStatusSingle, handleRequestDeleteSingle]
  )

  const table = useTable({
    features: kanjiMistakeTableFeatures,
    data: searchedData,
    columns,
    getRowId: (row) => row.id,
    state: {
      sorting,
      columnFilters,
      rowSelection,
      pagination,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange,
    onPaginationChange: setPagination,
    enableRowSelection: true,
    enableSortingRemoval: false,
    autoResetPageIndex: true,
  })

  const setColumnFilterValue = (id: string, value: string | null) => {
    setColumnFilters((prev) => {
      const rest = prev.filter((filter) => filter.id !== id)
      return value ? [...rest, { id, value }] : rest
    })
  }

  const sortMode: KanjiMistakeSortMode =
    sorting[0]?.id === "lastWrongAtMs" ? "RECENT" : "MOST_WRONG"

  const handleSortModeChange = (mode: KanjiMistakeSortMode) => {
    if (mode === "RECENT") {
      setSorting([
        { id: "lastWrongAtMs", desc: true },
        { id: "wrongCount", desc: true },
      ])
      return
    }
    setSorting(DEFAULT_SORTING)
  }

  const filteredRows = table.getFilteredRowModel().rows
  const paginatedRows = table.getRowModel().rows

  const selectedRows = React.useMemo(() => {
    const validIds = new Set(items.map((item) => item.id))
    const selectedIdSet = new Set(
      Object.keys(rowSelection).filter(
        (id) => rowSelection[id] && validIds.has(id)
      )
    )
    return items.filter((item) => selectedIdSet.has(item.id))
  }, [items, rowSelection])

  const selectedActiveIds = React.useMemo(
    () =>
      selectedRows
        .filter((row) => row.status === "ACTIVE")
        .map((row) => row.id),
    [selectedRows]
  )

  const selectedMasteredIds = React.useMemo(
    () =>
      selectedRows
        .filter((row) => row.status === "MASTERED")
        .map((row) => row.id),
    [selectedRows]
  )

  const allFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((row) => row.getIsSelected())

  const handleToggleAllFiltered = (checked: boolean) => {
    onRowSelectionChange((prev) => {
      const next = { ...prev }
      for (const row of filteredRows) {
        if (checked) {
          next[row.id] = true
        } else {
          delete next[row.id]
        }
      }
      return next
    })
  }

  const drillTargetRows =
    selectedRows.length > 0
      ? selectedRows
      : filteredRows.map((row) => row.original)
  const activeQuizRows =
    selectedRows.length > 0
      ? selectedRows.filter((row) => row.status === "ACTIVE")
      : filteredRows
          .map((row) => row.original)
          .filter((row) => row.status === "ACTIVE")
  const quizPageHref = buildKanjiMistakeQuizHref(activeQuizRows)

  return (
    <div className="flex flex-col gap-4">
      {/* Thanh tìm kiếm & bộ lọc */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Tìm chữ Hán, từ ghép, âm Hán Việt hoặc nghĩa (bỏ dấu)..."
              aria-label="Tìm kiếm lỗi sai Kanji và Từ ghép"
              className="pr-8 pl-8"
            />
            {searchQuery.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-1.5 -translate-y-1/2"
                onClick={() => setSearchQuery("")}
              >
                <XIcon className="size-3.5" />
              </Button>
            )}
          </div>

          <Select
            items={SORT_OPTIONS}
            value={sortMode}
            onValueChange={(val) => {
              if (val === "MOST_WRONG" || val === "RECENT") {
                handleSortModeChange(val)
              }
            }}
          >
            <SelectTrigger className="w-56" aria-label="Sắp xếp lỗi sai Kanji">
              <SelectValue>{() => getSortLabel(sorting)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {SORT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <ToggleGroup
            value={[typeFilter]}
            onValueChange={(values) => {
              const next = values[0] as KanjiMistakeTypeFilter | undefined
              if (next) {
                setColumnFilterValue("itemType", next === "ALL" ? null : next)
              }
            }}
            variant="outline"
            className="flex-wrap"
          >
            <ToggleGroupItem value="ALL">
              Tất cả ({countsForCurrentStatus.total})
            </ToggleGroupItem>
            <ToggleGroupItem value="KANJI">
              Chữ đơn ({countsForCurrentStatus.kanjiCount})
            </ToggleGroupItem>
            <ToggleGroupItem value="COMPOUND">
              Từ ghép ({countsForCurrentStatus.compoundCount})
            </ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            value={[statusFilter]}
            onValueChange={(values) => {
              const next = values[0] as MistakeStatusFilter | undefined
              if (next) {
                setColumnFilterValue("status", next === "ALL" ? null : next)
              }
            }}
            variant="outline"
            className="flex-wrap"
          >
            <ToggleGroupItem value="ACTIVE">
              Cần ôn ({countsForCurrentStatus.activeTotal})
            </ToggleGroupItem>
            <ToggleGroupItem value="MASTERED">
              Đã nắm chắc ({countsForCurrentStatus.masteredTotal})
            </ToggleGroupItem>
            <ToggleGroupItem value="ALL">
              Tất cả ({countsForCurrentStatus.allTotal})
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </div>

      {/* Thanh chọn nhiều dòng & thao tác hàng loạt / luyện khắc phục */}
      <div className="bg-muted/30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3">
        <div className="flex items-center gap-3">
          <Checkbox
            aria-label="Chọn tất cả mục đang lọc"
            checked={allFilteredSelected}
            onCheckedChange={(checked) =>
              handleToggleAllFiltered(Boolean(checked))
            }
          />
          <span className="text-sm font-medium">
            {selectedRows.length > 0
              ? `Đã chọn ${selectedRows.length} mục`
              : `Chọn tất cả (${filteredRows.length} mục đang lọc)`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={drillTargetRows.length === 0 || isBulkPending}
            onClick={() => onStartDrill(drillTargetRows)}
          >
            <PlayIcon data-icon="inline-start" />
            {selectedRows.length > 0
              ? `Luyện Quiz tại chỗ (${selectedRows.length})`
              : `Luyện Quiz đang lọc (${filteredRows.length})`}
          </Button>

          {activeQuizRows.length > 0 && (
            <Button
              variant="outline"
              render={<Link href={quizPageHref} />}
              nativeButton={false}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              Mở Trắc nghiệm Kanji
            </Button>
          )}

          {selectedActiveIds.length > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={isBulkPending}
              onClick={() =>
                onBulkUpdateStatus(selectedActiveIds, "MASTERED")
              }
            >
              {isBulkPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <CheckCheckIcon data-icon="inline-start" />
              )}
              Nắm chắc ({selectedActiveIds.length})
            </Button>
          )}

          {selectedMasteredIds.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              disabled={isBulkPending}
              onClick={() =>
                onBulkUpdateStatus(selectedMasteredIds, "ACTIVE")
              }
            >
              {isBulkPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <RotateCcwIcon data-icon="inline-start" />
              )}
              Khôi phục ({selectedMasteredIds.length})
            </Button>
          )}

          {selectedRows.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              disabled={isBulkPending}
              onClick={() => onRequestDelete(selectedRows)}
            >
              <Trash2Icon data-icon="inline-start" />
              Xóa ({selectedRows.length})
            </Button>
          )}
        </div>
      </div>

      {drillTargetRows.length > 0 &&
        allKanjisCount < 4 &&
        allCompoundsCount < 4 && (
          <Alert>
            <AlertCircleIcon />
            <AlertTitle>Chưa đủ dữ liệu tạo phương án nhiễu</AlertTitle>
            <AlertDescription>
              Kho hiện có {allKanjisCount} chữ Hán và {allCompoundsCount} từ
              ghép. Cần tối thiểu 4 chữ Hán hoặc 4 từ ghép trong kho để sinh 4
              lựa chọn A/B/C/D.
            </AlertDescription>
          </Alert>
        )}

      {/* Bảng dữ liệu TanStack Table v9 */}
      {filteredRows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Không có mục nào khớp bộ lọc</EmptyTitle>
            <EmptyDescription>
              Hãy thử đổi từ khóa tìm kiếm, chuyển bộ lọc loại chữ hoặc xem tab
              trạng thái khác.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className={HEADER_CLASS_BY_ID[header.column.id]}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {paginatedRows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() ? "selected" : undefined}
                  >
                    {row.getAllCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={CELL_CLASS_BY_ID[cell.column.id]}
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <MistakesPagination
            pageIndex={table.state.pagination.pageIndex}
            pageSize={table.state.pagination.pageSize}
            pageCount={table.getPageCount()}
            filteredCount={filteredRows.length}
            canPrevious={table.getCanPreviousPage()}
            canNext={table.getCanNextPage()}
            onPreviousPage={() => table.previousPage()}
            onNextPage={() => table.nextPage()}
            onPageIndexChange={(nextIndex) => table.setPageIndex(nextIndex)}
            onPageSizeChange={(nextSize) => {
              table.setPageSize(nextSize)
              table.setPageIndex(0)
            }}
          />
        </div>
      )}
    </div>
  )
}
