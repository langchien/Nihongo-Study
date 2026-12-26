"use client"

import * as React from "react"
import { RotateCcw, Search, Tag as TagIcon, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CARD_STATUSES, JLPT_LEVELS } from "@/types"
import { WORD_TYPES } from "@/types/card-form"
import type { TagItem } from "@/types/set-detail"

const CARD_STATUS_LABELS: Record<string, string> = {
  New: "Mới (New)",
  Learning: "Đang học (Learning)",
  Review: "Cần ôn (Review)",
  Mastered: "Đã thuộc (Mastered)",
}

interface SetCardsToolbarSearchProps {
  value: string
  onChange: (query: string) => void
}

/**
 * Sub-component ô tìm kiếm thẻ bên trong bộ thẻ
 */
export function SetCardsToolbarSearch({
  value,
  onChange,
}: SetCardsToolbarSearchProps) {
  return (
    <div className="relative min-w-[200px]">
      <Search className="text-muted-foreground absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
      <Input
        placeholder="Tìm thẻ..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 pl-8 text-xs"
        aria-label="Tìm kiếm thẻ trong bộ thẻ"
      />
    </div>
  )
}

interface SetCardsToolbarBulkActionsProps {
  selectedCount: number
  onBulkTag: () => void
  onBulkDelete: () => void
}

/**
 * Sub-component các nút thao tác hàng loạt khi có thẻ được chọn
 */
export function SetCardsToolbarBulkActions({
  selectedCount,
  onBulkTag,
  onBulkDelete,
}: SetCardsToolbarBulkActionsProps) {
  if (selectedCount === 0) return null

  return (
    <div className="animate-in fade-in-0 flex items-center gap-1.5 duration-150">
      <Button
        variant="outline"
        size="sm"
        onClick={onBulkTag}
        className="h-8 text-xs"
      >
        <TagIcon data-icon="inline-start" className="text-primary size-3.5" />
        <span>Gán nhãn</span>
      </Button>
      <Button
        variant="destructive"
        size="sm"
        onClick={onBulkDelete}
        className="h-8 text-xs"
      >
        <Trash2 data-icon="inline-start" className="size-3.5" />
        <span>Xoá ({selectedCount})</span>
      </Button>
    </div>
  )
}

export interface SetCardsToolbarProps {
  totalCards: number
  filteredCount: number
  selectedCount: number
  searchQuery: string
  onSearchChange: (query: string) => void
  availableTags: TagItem[]
  filterJlpt: string
  onFilterJlptChange: (value: string) => void
  filterWordType: string
  onFilterWordTypeChange: (value: string) => void
  filterTagId: string
  onFilterTagIdChange: (value: string) => void
  filterStatus: string
  onFilterStatusChange: (value: string) => void
  hasActiveFilters: boolean
  onResetFilters: () => void
  onBulkTag: () => void
  onBulkDelete: () => void
}

export function SetCardsToolbar({
  totalCards,
  filteredCount,
  selectedCount,
  searchQuery,
  onSearchChange,
  availableTags,
  filterJlpt,
  onFilterJlptChange,
  filterWordType,
  onFilterWordTypeChange,
  filterTagId,
  onFilterTagIdChange,
  filterStatus,
  onFilterStatusChange,
  hasActiveFilters,
  onResetFilters,
  onBulkTag,
  onBulkDelete,
}: SetCardsToolbarProps) {
  const jlptOptions = React.useMemo(
    () => [
      { value: "All", label: "Mọi cấp JLPT" },
      ...JLPT_LEVELS.map((lvl) => ({ value: lvl, label: lvl })),
    ],
    []
  )

  const wordTypeOptions = React.useMemo(
    () => [
      { value: "All", label: "Mọi từ loại" },
      ...WORD_TYPES.map((wt) => ({ value: wt.value, label: wt.label })),
    ],
    []
  )

  const tagOptions = React.useMemo(
    () => [
      { value: "All", label: "Mọi nhãn" },
      ...availableTags.map((t) => ({ value: t.id, label: t.name })),
    ],
    [availableTags]
  )

  const statusOptions = React.useMemo(
    () => [
      { value: "All", label: "Mọi trạng thái SRS" },
      ...CARD_STATUSES.map((s) => ({
        value: s,
        label: CARD_STATUS_LABELS[s] ?? s,
      })),
    ],
    []
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-foreground text-base font-bold">
            Danh sách thẻ (
            {filteredCount === totalCards
              ? totalCards
              : `${filteredCount}/${totalCards}`}
            )
          </h2>
          {selectedCount > 0 && (
            <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 text-xs font-semibold">
              Đã chọn {selectedCount} thẻ
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SetCardsToolbarSearch
            value={searchQuery}
            onChange={onSearchChange}
          />

          <SetCardsToolbarBulkActions
            selectedCount={selectedCount}
            onBulkTag={onBulkTag}
            onBulkDelete={onBulkDelete}
          />
        </div>
      </div>

      {/* Thanh lọc JLPTLevel, WordType, Tag, CardStatus */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          items={jlptOptions}
          value={filterJlpt}
          onValueChange={(val) => val && onFilterJlptChange(val)}
        >
          <SelectTrigger className="h-8 w-[140px] text-xs">
            <SelectValue placeholder="JLPT" />
          </SelectTrigger>
          <SelectContent>
            {jlptOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={wordTypeOptions}
          value={filterWordType}
          onValueChange={(val) => val && onFilterWordTypeChange(val)}
        >
          <SelectTrigger className="h-8 w-[170px] text-xs">
            <SelectValue placeholder="Từ loại" />
          </SelectTrigger>
          <SelectContent>
            {wordTypeOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={tagOptions}
          value={filterTagId}
          onValueChange={(val) => val && onFilterTagIdChange(val)}
        >
          <SelectTrigger className="h-8 w-[150px] text-xs">
            <SelectValue placeholder="Nhãn" />
          </SelectTrigger>
          <SelectContent>
            {tagOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          items={statusOptions}
          value={filterStatus}
          onValueChange={(val) => val && onFilterStatusChange(val)}
        >
          <SelectTrigger className="h-8 w-[175px] text-xs">
            <SelectValue placeholder="Trạng thái SRS" />
          </SelectTrigger>
          <SelectContent>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="text-muted-foreground hover:text-foreground h-8 gap-1 text-xs"
          >
            <RotateCcw className="size-3.5" />
            <span>Xóa lọc</span>
          </Button>
        )}
      </div>
    </div>
  )
}
