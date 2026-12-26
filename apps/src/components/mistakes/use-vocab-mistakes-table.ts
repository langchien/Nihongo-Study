"use client"

import * as React from "react"
import {
  useTable,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type RowSelectionState,
  type SortingState,
} from "@tanstack/react-table"

import {
  buildVocabMistakeStudyHref,
  matchesNormalizedSearch,
  type MistakeStatusFilter,
  type MistakeStudySetOption,
  type VocabMistakeRow,
  type VocabMistakeSortMode,
} from "@/lib/mistakes/helpers"
import {
  createVocabMistakeColumns,
  vocabMistakeTableFeatures,
} from "./vocab-mistakes-columns"

const DEFAULT_SORTING: SortingState = [
  { id: "wrongCount", desc: true },
  { id: "lastWrongAtMs", desc: true },
]

export interface UseVocabMistakesTableParams {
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
  onRequestDelete: (rows: VocabMistakeRow[]) => void
}

export function useVocabMistakesTable({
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
}: UseVocabMistakesTableParams) {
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
      string | undefined) ?? "ALL"

  const jlptFilter =
    (columnFilters.find((filter) => filter.id === "jlptLevel")?.value as
      string | undefined) ?? "ALL"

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
        if (checked) next[row.id] = true
        else delete next[row.id]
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

  const flashcardHref = buildVocabMistakeStudyHref(
    "flashcard",
    quickStudyRows,
    {
      useAllActiveShortcut: isUnfilteredAllActive,
      scopeLabel: studyScopeLabel,
    }
  )
  const learnHref = buildVocabMistakeStudyHref("learn", quickStudyRows, {
    useAllActiveShortcut: isUnfilteredAllActive,
    scopeLabel: studyScopeLabel,
  })
  const writeHref = buildVocabMistakeStudyHref("write", quickStudyRows, {
    useAllActiveShortcut: isUnfilteredAllActive,
    scopeLabel: studyScopeLabel,
  })

  const handleResetFilters = () => {
    setSearchQuery("")
    setColumnFilters(
      statusFilter === "ALL" ? [] : [{ id: "status", value: statusFilter }]
    )
  }

  return {
    table,
    searchQuery,
    setSearchQuery,
    sorting,
    sortMode,
    handleSortModeChange,
    statusFilter,
    studySetFilter,
    jlptFilter,
    statusCounts,
    setColumnFilterValue,
    handleResetFilters,
    filteredRows,
    paginatedRows,
    selectedRows,
    selectedActiveIds,
    selectedMasteredIds,
    allFilteredSelected,
    handleToggleAllFiltered,
    quickStudyCount: quickStudyRows.length,
    flashcardHref,
    learnHref,
    writeHref,
  }
}
