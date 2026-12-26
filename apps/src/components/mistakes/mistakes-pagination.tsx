"use client"

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type PaginationToken = number | "ellipsis-left" | "ellipsis-right"

const PAGE_SIZE_OPTIONS = [
  { value: "10", label: "10 / trang" },
  { value: "20", label: "20 / trang" },
  { value: "50", label: "50 / trang" },
] as const

export function getPaginationTokens(
  pageIndex: number,
  pageCount: number
): PaginationToken[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, i) => i)
  }

  const tokens: PaginationToken[] = [0]
  const start = Math.max(1, pageIndex - 1)
  const end = Math.min(pageCount - 2, pageIndex + 1)

  if (start > 1) tokens.push("ellipsis-left")
  for (let i = start; i <= end; i += 1) {
    tokens.push(i)
  }
  if (end < pageCount - 2) tokens.push("ellipsis-right")
  tokens.push(pageCount - 1)

  return tokens
}

export interface MistakesPaginationProps {
  pageIndex: number
  pageSize: number
  pageCount: number
  filteredCount: number
  canPrevious: boolean
  canNext: boolean
  onPreviousPage: () => void
  onNextPage: () => void
  onPageIndexChange: (pageIndex: number) => void
  onPageSizeChange: (pageSize: number) => void
}

export function MistakesPagination({
  pageIndex,
  pageSize,
  pageCount,
  filteredCount,
  canPrevious,
  canNext,
  onPreviousPage,
  onNextPage,
  onPageIndexChange,
  onPageSizeChange,
}: MistakesPaginationProps) {
  const paginationTokens =
    pageCount > 1 ? getPaginationTokens(pageIndex, pageCount) : []

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-muted-foreground text-xs">
          Trang {pageIndex + 1} / {Math.max(pageCount, 1)} ({filteredCount} mục)
        </p>

        <Select
          items={PAGE_SIZE_OPTIONS}
          value={String(pageSize)}
          onValueChange={(val) => {
            const parsed = Number.parseInt(String(val ?? ""), 10)
            if (!Number.isNaN(parsed) && parsed > 0) {
              onPageSizeChange(parsed)
            }
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-28"
            aria-label="Số dòng mỗi trang"
          >
            <SelectValue>{`${pageSize} / trang`}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {PAGE_SIZE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <Pagination
        aria-label="Phân trang Sổ tay lỗi sai"
        className="mx-0 w-auto justify-end"
      >
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              text="Trước"
              aria-label="Trang trước"
              aria-disabled={!canPrevious}
              tabIndex={canPrevious ? undefined : -1}
              className={
                !canPrevious ? "pointer-events-none opacity-50" : undefined
              }
              onClick={(event) => {
                event.preventDefault()
                if (canPrevious) onPreviousPage()
              }}
            />
          </PaginationItem>

          {paginationTokens.map((token) =>
            typeof token === "number" ? (
              <PaginationItem key={token}>
                <PaginationLink
                  href="#"
                  isActive={token === pageIndex}
                  aria-label={`Trang ${token + 1}`}
                  onClick={(event) => {
                    event.preventDefault()
                    onPageIndexChange(token)
                  }}
                >
                  {token + 1}
                </PaginationLink>
              </PaginationItem>
            ) : (
              <PaginationItem key={token}>
                <PaginationEllipsis />
              </PaginationItem>
            )
          )}

          <PaginationItem>
            <PaginationNext
              href="#"
              text="Sau"
              aria-label="Trang sau"
              aria-disabled={!canNext}
              tabIndex={canNext ? undefined : -1}
              className={
                !canNext ? "pointer-events-none opacity-50" : undefined
              }
              onClick={(event) => {
                event.preventDefault()
                if (canNext) onNextPage()
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}
