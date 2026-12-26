"use client"

import {
  flexRender,
  type OnChangeFn,
  type RowSelectionState,
} from "@tanstack/react-table"

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type {
  MistakeStudySetOption,
  VocabMistakeRow,
} from "@/lib/mistakes/helpers"
import { MistakesPagination } from "./mistakes-pagination"
import { useVocabMistakesTable } from "./use-vocab-mistakes-table"
import { VocabMistakesBulkBar } from "./vocab-mistakes-bulk-bar"
import { VocabMistakesToolbar } from "./vocab-mistakes-toolbar"

const HEADER_CLASS_BY_ID: Record<string, string> = {
  select: "w-10",
  actions: "text-right",
}

const CELL_CLASS_BY_ID: Record<string, string> = {
  definition: "whitespace-normal min-w-48 max-w-80",
  actions: "text-right",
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
  const vm = useVocabMistakesTable({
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
    onRequestDelete,
  })

  return (
    <div className="flex flex-col gap-4">
      <VocabMistakesToolbar
        searchQuery={vm.searchQuery}
        onSearchChange={vm.setSearchQuery}
        studySets={studySets}
        studySetFilter={vm.studySetFilter}
        onStudySetFilterChange={(val) =>
          vm.setColumnFilterValue("studySetId", val)
        }
        jlptFilter={vm.jlptFilter}
        onJlptFilterChange={(val) => vm.setColumnFilterValue("jlptLevel", val)}
        sorting={vm.sorting}
        sortMode={vm.sortMode}
        onSortModeChange={vm.handleSortModeChange}
        statusFilter={vm.statusFilter}
        onStatusFilterChange={(val) => vm.setColumnFilterValue("status", val)}
        statusCounts={vm.statusCounts}
        onResetFilters={vm.handleResetFilters}
      />

      <VocabMistakesBulkBar
        allFilteredSelected={vm.allFilteredSelected}
        onToggleAllFiltered={vm.handleToggleAllFiltered}
        filteredCount={vm.filteredRows.length}
        selectedRows={vm.selectedRows}
        selectedActiveIds={vm.selectedActiveIds}
        selectedMasteredIds={vm.selectedMasteredIds}
        quickStudyCount={vm.quickStudyCount}
        flashcardHref={vm.flashcardHref}
        learnHref={vm.learnHref}
        writeHref={vm.writeHref}
        isBulkPending={isBulkPending}
        onBulkUpdateStatus={onBulkUpdateStatus}
        onRequestDelete={onRequestDelete}
      />

      {vm.filteredRows.length === 0 ? (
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
                {vm.table.getHeaderGroups().map((headerGroup) => (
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
                {vm.paginatedRows.map((row) => (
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
            pageIndex={vm.table.state.pagination.pageIndex}
            pageSize={vm.table.state.pagination.pageSize}
            pageCount={vm.table.getPageCount()}
            filteredCount={vm.filteredRows.length}
            canPrevious={vm.table.getCanPreviousPage()}
            canNext={vm.table.getCanNextPage()}
            onPreviousPage={() => vm.table.previousPage()}
            onNextPage={() => vm.table.nextPage()}
            onPageIndexChange={(nextIndex) => vm.table.setPageIndex(nextIndex)}
            onPageSizeChange={(nextSize) => {
              vm.table.setPageSize(nextSize)
              vm.table.setPageIndex(0)
            }}
          />
        </div>
      )}
    </div>
  )
}
