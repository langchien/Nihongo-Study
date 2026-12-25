"use client"

import { ArrowRightIcon, PencilIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type {
  LearnCompoundItem,
  LearnSimilarKanjiItem,
} from "@/lib/kanji/learn/types"

export interface KanjiRelationsCardsProps {
  character: string
  similarKanjis: LearnSimilarKanjiItem[]
  compounds: LearnCompoundItem[]
  onJumpToKanji: (kanjiId: string) => void
  onEditCompound: (compound: LearnCompoundItem) => void
}

export function KanjiRelationsCards({
  character,
  similarKanjis,
  compounds,
  onJumpToKanji,
  onEditCompound,
}: KanjiRelationsCardsProps) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Chữ dễ nhìn nhầm</CardTitle>
          <CardDescription>
            So sánh trực tiếp mặt chữ để phân biệt nhanh khi đọc và làm bài.
          </CardDescription>
          <CardAction>
            <Badge variant="outline">{similarKanjis.length} chữ</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {similarKanjis.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Chưa có chữ dễ nhìn nhầm nào được ghi nhận cho chữ này.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {similarKanjis.map((sim) => {
                if (sim.existsInDb && sim.id) {
                  const targetId = sim.id
                  return (
                    <Button
                      key={sim.character}
                      type="button"
                      variant="outline"
                      className="h-auto w-full flex-col items-stretch gap-2 rounded-2xl p-3.5 text-left"
                      onClick={() => onJumpToKanji(targetId)}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground text-2xl font-normal">
                            {character}
                          </span>
                          <span className="text-muted-foreground text-xs">
                            /
                          </span>
                          <span className="text-foreground text-3xl font-semibold">
                            {sim.character}
                          </span>
                        </div>
                        <Badge variant="secondary">Trong kho</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-col">
                          <span className="text-xs font-bold tracking-wide uppercase">
                            {sim.hanViet}
                          </span>
                          <span className="text-muted-foreground truncate text-xs">
                            {sim.meaningVi}
                          </span>
                        </div>
                        <ArrowRightIcon data-icon="inline-end" />
                      </div>
                    </Button>
                  )
                }

                return (
                  <div
                    key={sim.character}
                    className="bg-muted/20 flex flex-col gap-2 rounded-2xl border border-dashed p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground text-2xl font-normal">
                          {character}
                        </span>
                        <span className="text-muted-foreground text-xs">/</span>
                        <span className="text-foreground text-3xl font-semibold">
                          {sim.character}
                        </span>
                      </div>
                      <Badge variant="outline">Chưa có trong kho</Badge>
                    </div>
                    <span className="text-muted-foreground text-xs">
                      Chữ này chưa được import vào kho cá nhân.
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Từ ghép chứa chữ {character}</CardTitle>
          <CardDescription>
            Các từ ghép liên kết trong kho giúp suy luận nghĩa từ mặt chữ.
          </CardDescription>
          <CardAction>
            <Badge variant="secondary">{compounds.length} từ ghép</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          {compounds.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Chưa có từ ghép liên kết với chữ này.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {compounds.map((compound) => (
                <div
                  key={compound.id}
                  className="bg-muted/30 flex flex-col gap-1.5 rounded-2xl border p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-xl font-semibold tracking-wide">
                        {compound.word}
                      </span>
                      <Badge variant="secondary">{compound.hanViet}</Badge>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => onEditCompound(compound)}
                    >
                      <PencilIcon data-icon="inline-start" />
                      Sửa
                    </Button>
                  </div>
                  <span className="text-foreground text-sm font-medium">
                    {compound.meaningVi}
                  </span>
                  {compound.note && (
                    <p className="text-muted-foreground text-xs leading-relaxed">
                      {compound.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  )
}
