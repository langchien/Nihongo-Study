"use client"

import * as React from "react"
import type { SortingState } from "@tanstack/react-table"
import { SearchIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  JLPT_LEVEL_OPTIONS,
  type MistakeStatusFilter,
  type MistakeStudySetOption,
  type VocabMistakeSortMode,
} from "@/lib/mistakes/helpers"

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

export interface VocabMistakesToolbarProps {
  searchQuery: string
  onSearchChange: (value: string) => void
  studySets: MistakeStudySetOption[]
  studySetFilter: string
  onStudySetFilterChange: (value: string | null) => void
  jlptFilter: string
  onJlptFilterChange: (value: string | null) => void
  sorting: SortingState
  sortMode: VocabMistakeSortMode
  onSortModeChange: (mode: VocabMistakeSortMode) => void
  statusFilter: MistakeStatusFilter
  onStatusFilterChange: (value: string | null) => void
  statusCounts: {
    activeTotal: number
    masteredTotal: number
    allTotal: number
  }
  onResetFilters: () => void
}

export function VocabMistakesToolbar({
  searchQuery,
  onSearchChange,
  studySets,
  studySetFilter,
  onStudySetFilterChange,
  jlptFilter,
  onJlptFilterChange,
  sorting,
  sortMode,
  onSortModeChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  onResetFilters,
}: VocabMistakesToolbarProps) {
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

  const hasExtraFilters =
    studySetFilter !== "ALL" ||
    jlptFilter !== "ALL" ||
    searchQuery.trim().length > 0

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            value={searchQuery}
            onChange={(event) => onSearchChange(event.target.value)}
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
              onClick={() => onSearchChange("")}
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
            onStudySetFilterChange(next === "ALL" ? null : next)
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
            onJlptFilterChange(next === "ALL" ? null : next)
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
              onSortModeChange(val)
            }
          }}
        >
          <SelectTrigger className="w-56" aria-label="Sắp xếp lỗi sai Từ vựng">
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
              onStatusFilterChange(next === "ALL" ? null : next)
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

        {hasExtraFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
          >
            <XIcon data-icon="inline-start" />
            Đặt lại bộ lọc
          </Button>
        )}
      </div>
    </div>
  )
}
