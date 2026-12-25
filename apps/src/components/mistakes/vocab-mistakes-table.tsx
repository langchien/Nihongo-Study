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
  BrainCircuitIcon,
  CheckCheckIcon,
  LayersIcon,
  PencilIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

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
  buildVocabMistakeStudyHref,
  JLPT_LEVEL_OPTIONS,
  matchesNormalizedSearch,
  type MistakeStatusFilter,
  type MistakeStudySetOption,
  type VocabMistakeRow,
  type VocabMistakeSortMode,
} from "@/lib/mistakes/helpers"
import { MistakesPagination } from "./mistakes-pagination"
import {
  createVocabMistakeColumns,
  vocabMistakeTableFeatures,
} from "./vocab-mistakes-columns"

const HEADER_CLASS_BY_ID: Record<string, string> = {
  select: "w-10",
  actions: "text-right",
}

const CELL_CLASS_BY_ID: Record<string, string> = {
  definition: "whitespace-normal min-w-48 max-w-80",
  actions: "text-right",
}

const DEFAULT_SORTING: SortingState = [
  { id: "wrongCount", desc: true },
  { id: "lastWrongAtMs", desc: true },
]

const SORT_OPTIONS: { value: VocabMistakeSortMode; label: string }[] = [
  { value: "MOST_WRONG", label: "Sai nhiều nhất" },
  { value: "RECENT", label: "Mới sai gần nhất" },
  { value: "LOW_ACCURACY", label: "Độ chính xác thấp nhất" },
]

function getSortLabel(sorting: SortingState): string {
  const primary = sorting[0]
  if (!primary) return "Sắp xếp: Mặc định"
  if (primary.id === "lastWrongAtMs") {
    return primary.desc ? "Sắp xếp: Mới sai gần nhất" : "Sắp xếp: Cũ nhất"
  }
  if (primary.id === "accuracy") {
    return primary.desc
      ? "Sắp xếp: Chính xác cao nhất"
      : "Sắp xếp: Chính xác thấp nhất"
  }
  return primary.desc ? "Sắp xếp: Sai nhiều nhất" : "Sắp xếp: Sai ít nhất"
}

export interface VocabMistakesTableProps {
  items: VocabMistakeRow[]
  studySets: MistakeStudySetOption[]
  rowSelection: RowSelectionState
  onRowSelectionChange: OnChangeFn<RowSelectionState>
  pendingIds: Set<string>
  isBulkPending: boolean
  speakingText: string | null
  isSpeaking: boolean
  onSpeak: (text: string) => void
  onToggleStatusSingle: (row: VocabMistakeRow) => void
  onBulkUpdateStatus: (ids: string[], nextStatus: "ACTIVE" | "MASTERED") => void
  onRequestDelete: (rows: VocabMistakeRow[]) => void
}

export function VocabMistakesTable({
  items,
  studySets,
  rowSelection,
  onRowSelectionChange,
  pendingIds,
  isBulkPending,
  speakingText,
  isSpeaking,
  onSpeak,
  onToggleStatusSingle,
  onBulkUpdateStatus,
  onRequestDelete,
}: VocabMistakesTableProps) {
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
        [item.term, item.reading, item.definition, item.studySetName],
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

  const studySetFilter =
    (columnFilters.find((filter) => filter.id === "studySetId")?.value as
      | string
      | undefined) ?? "ALL"

  const jlptFilter =
    (columnFilters.find((filter) => filter.id === "jlptLevel")?.value as
      | string
      | undefined) ?? "ALL"

  const statusCounts = React.useMemo(() => {
    let activeTotal = 0
    let masteredTotal = 0

    for (const item of searchedData) {
      if (studySetFilter !== "ALL" && item.studySetId !== studySetFilter) {
        continue
      }
      if (jlptFilter !== "ALL" && (item.jlptLevel ?? "NONE") !== jlptFilter) {
        continue
      }
      if (item.status === "ACTIVE") activeTotal += 1
      else masteredTotal += 1
    }

    return {
      activeTotal,
      masteredTotal,
      allTotal: activeTotal + masteredTotal,
    }
  }, [searchedData, studySetFilter, jlptFilter])

  const handleRequestDeleteSingle = React.useCallback(
    (row: VocabMistakeRow) => onRequestDelete([row]),
    [onRequestDelete]
  )

  const columns = React.useMemo(
    () =>
      createVocabMistakeColumns({
        pendingIds,
        isBulkPending,
        speakingText,
        isSpeaking,
        onSpeak,
        onToggleStatus: onToggleStatusSingle,
        onRequestDelete: handleRequestDeleteSingle,
      }),
    [
      pendingIds,
      isBulkPending,
      speakingText,
      isSpeaking,
      onSpeak,
      onToggleStatusSingle,
      handleRequestDeleteSingle,
    ]
  )

  const table = useTable({
    features: vocabMistakeTableFeatures,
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

  const sortMode: VocabMistakeSortMode =
    sorting[0]?.id === "lastWrongAtMs"
      ? "RECENT"
      : sorting[0]?.id === "accuracy"
        ? "LOW_ACCURACY"
        : "MOST_WRONG"

  const handleSortModeChange = (mode: VocabMistakeSortMode) => {
    if (mode === "RECENT") {
      setSorting([
        { id: "lastWrongAtMs", desc: true },
        { id: "wrongCount", desc: true },
      ])
      return
    }
    if (mode === "LOW_ACCURACY") {
      setSorting([
        { id: "accuracy", desc: false },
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

  const quickStudyRows =
    selectedRows.length > 0
      ? selectedRows
      : filteredRows.map((row) => row.original)
  const isUnfilteredAllActive =
    selectedRows.length === 0 &&
    !deferredQuery.trim() &&
    studySetFilter === "ALL" &&
    jlptFilter === "ALL" &&
    statusFilter === "ACTIVE"

  const studyScopeLabel =
    selectedRows.length > 0
      ? `Lỗi sai từ vựng (${selectedRows.length} thẻ đã chọn)`
      : studySetFilter !== "ALL"
        ? `Lỗi sai · ${studySets.find((s) => s.id === studySetFilter)?.name ?? "Bộ thẻ"}`
        : jlptFilter !== "ALL"
          ? `Lỗi sai từ vựng ${jlptFilter}`
          : "Sổ tay lỗi sai từ vựng"

  const flashcardHref = buildVocabMistakeStudyHref("flashcard", quickStudyRows, {
    useAllActiveShortcut: isUnfilteredAllActive,
    scopeLabel: studyScopeLabel,
  })
  const learnHref = buildVocabMistakeStudyHref("learn", quickStudyRows, {
    useAllActiveShortcut: isUnfilteredAllActive,
    scopeLabel: studyScopeLabel,
  })
  const writeHref = buildVocabMistakeStudyHref("write", quickStudyRows, {
    useAllActiveShortcut: isUnfilteredAllActive,
    scopeLabel: studyScopeLabel,
  })

  const studySetItems = React.useMemo(
    () => [
      { value: "ALL", label: "Tất cả bộ thẻ" },
      ...studySets.map((set) => ({
        value: set.id,
        label: `${set.name} (${set.activeCount})`,
      })),
    ],
    [studySets]
  )

  const jlptItems = React.useMemo(
    () => [
      { value: "ALL", label: "Tất cả JLPT" },
      ...JLPT_LEVEL_OPTIONS.map((level) => ({
        value: level,
        label: `JLPT ${level}`,
      })),
    ],
    []
  )

  const selectedStudySetLabel =
    studySetFilter === "ALL"
      ? "Tất cả bộ thẻ"
      : (studySets.find((s) => s.id === studySetFilter)?.name ?? "Bộ thẻ")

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
              placeholder="Tìm từ vựng, cách đọc furigana, nghĩa hoặc bộ thẻ..."
              aria-label="Tìm kiếm lỗi sai Từ vựng"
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
            items={studySetItems}
            value={studySetFilter}
            onValueChange={(val) => {
              const next = String(val ?? "ALL")
              setColumnFilterValue("studySetId", next === "ALL" ? null : next)
            }}
          >
            <SelectTrigger className="w-52" aria-label="Lọc theo bộ thẻ">
              <SelectValue>{selectedStudySetLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {studySetItems.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            items={jlptItems}
            value={jlptFilter}
            onValueChange={(val) => {
              const next = String(val ?? "ALL")
              setColumnFilterValue("jlptLevel", next === "ALL" ? null : next)
            }}
          >
            <SelectTrigger className="w-36" aria-label="Lọc theo cấp độ JLPT">
              <SelectValue>
                {jlptFilter === "ALL" ? "Tất cả JLPT" : `JLPT ${jlptFilter}`}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {jlptItems.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            items={SORT_OPTIONS}
            value={sortMode}
            onValueChange={(val) => {
              if (
                val === "MOST_WRONG" ||
                val === "RECENT" ||
                val === "LOW_ACCURACY"
              ) {
                handleSortModeChange(val)
              }
            }}
          >
            <SelectTrigger
              className="w-56"
              aria-label="Sắp xếp lỗi sai Từ vựng"
            >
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
              Cần ôn ({statusCounts.activeTotal})
            </ToggleGroupItem>
            <ToggleGroupItem value="MASTERED">
              Đã nắm chắc ({statusCounts.masteredTotal})
            </ToggleGroupItem>
            <ToggleGroupItem value="ALL">
              Tất cả ({statusCounts.allTotal})
            </ToggleGroupItem>
          </ToggleGroup>

          {(studySetFilter !== "ALL" ||
            jlptFilter !== "ALL" ||
            searchQuery.trim().length > 0) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery("")
                setColumnFilters(
                  statusFilter === "ALL"
                    ? []
                    : [{ id: "status", value: statusFilter }]
                )
              }}
            >
              <XIcon data-icon="inline-start" />
              Đặt lại bộ lọc
            </Button>
          )}
        </div>
      </div>

      {/* Thanh chọn nhiều dòng, ôn nhanh 3 chế độ & thao tác hàng loạt */}
      <div className="bg-muted/30 flex flex-col gap-3 rounded-2xl border p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Checkbox
              aria-label="Chọn tất cả thẻ đang lọc"
              checked={allFilteredSelected}
              onCheckedChange={(checked) =>
                handleToggleAllFiltered(Boolean(checked))
              }
            />
            <span className="text-sm font-medium">
              {selectedRows.length > 0
                ? `Đã chọn ${selectedRows.length} thẻ`
                : `Ôn nhanh toàn bộ ${filteredRows.length} thẻ đang lọc`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {quickStudyRows.length > 0 ? (
              <>
                <Button
                  render={<Link href={flashcardHref} />}
                  nativeButton={false}
                >
                  <LayersIcon data-icon="inline-start" />
                  Flashcard ({quickStudyRows.length})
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
                onClick={() =>
                  onBulkUpdateStatus(selectedActiveIds, "MASTERED")
                }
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
                onClick={() =>
                  onBulkUpdateStatus(selectedMasteredIds, "ACTIVE")
                }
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

      {/* Bảng dữ liệu TanStack Table v9 */}
      {filteredRows.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>Không có thẻ từ vựng nào khớp bộ lọc</EmptyTitle>
            <EmptyDescription>
              Hãy thử đổi từ khóa tìm kiếm, bộ thẻ, cấp độ JLPT hoặc chuyển tab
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
                    {headerGroup.headers
                      .filter((header) => header.column.id !== "accuracy")
                      .map((header) => (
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
                    {row
                      .getAllCells()
                      .filter((cell) => cell.column.id !== "accuracy")
                      .map((cell) => (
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
