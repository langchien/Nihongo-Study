"use client"

import * as React from "react"
import Link from "next/link"
import { BookOpenIcon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

export function RecentSetsEmpty() {
  return (
    <Empty className="border-border bg-card/40 rounded-2xl border border-dashed py-10">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <BookOpenIcon />
        </EmptyMedia>
        <EmptyTitle>Chưa có bộ thẻ Từ vựng nào</EmptyTitle>
        <EmptyDescription>
          Tạo bộ thẻ đầu tiên trong Thư viện hoặc nhập nhanh từ CSV / JSON để
          bắt đầu ôn tập.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button
          render={<Link href="/library" />}
          nativeButton={false}
          size="sm"
          className="rounded-xl text-xs"
        >
          <PlusIcon data-icon="inline-start" />
          <span>Vào Thư viện Từ vựng</span>
        </Button>
      </EmptyContent>
    </Empty>
  )
}
