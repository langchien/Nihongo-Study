"use client"

import * as React from "react"
import Link from "next/link"
import { Layers, Play, Tag as TagIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface TagDetailHeaderProps {
  tag: {
    id: string
    name: string
    color: string
  }
  cardCount: number
}

export function TagDetailHeader({ tag, cardCount }: TagDetailHeaderProps) {
  return (
    <div
      className="rounded-3xl border p-6 sm:p-8"
      style={{
        borderColor: `${tag.color}40`,
        backgroundColor: `${tag.color}10`,
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div
            className="flex size-12 items-center justify-center rounded-2xl text-white shadow-xs"
            style={{ backgroundColor: tag.color }}
          >
            <TagIcon className="size-6" />
          </div>
          <div>
            <h1 className="text-foreground text-2xl font-extrabold sm:text-3xl">
              {tag.name}
            </h1>
            <p className="text-muted-foreground mt-0.5 text-xs">
              Đang gắn trên <strong>{cardCount}</strong> thẻ từ vựng xuyên suốt
              các bộ thẻ
            </p>
          </div>
        </div>

        {cardCount > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/study/session?tagId=${encodeURIComponent(tag.id)}`}
              className={cn(
                buttonVariants({ variant: "default", size: "sm" }),
                "gap-1.5 rounded-xl font-semibold shadow-xs"
              )}
            >
              <Play className="size-3.5 fill-current" />
              <span>Học nhãn này</span>
            </Link>
            <Link
              href={`/study/session/flashcard?tagId=${encodeURIComponent(tag.id)}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "gap-1.5 rounded-xl font-semibold"
              )}
            >
              <Layers className="size-3.5" />
              <span>Flashcard ngay</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

