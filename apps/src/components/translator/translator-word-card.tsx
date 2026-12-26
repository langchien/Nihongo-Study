"use client"

import * as React from "react"
import Link from "next/link"
import { BookMarkedIcon, SparklesIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import type {
  ExampleSentenceItem,
  JapaneseLookupResult,
  LocalVocabCardHit,
  WordLookupEntry,
} from "@/lib/japanese-lookup-helpers"
import { cn } from "@/lib/utils"
import { CopyButton, SpeakButton } from "./translator-popover-header"

export function LocalCompoundBanner({
  compound,
}: {
  compound: NonNullable<JapaneseLookupResult["localCompound"]>
}) {
  return (
    <div className="border-primary/25 bg-accent/10 rounded-xl border p-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <SparklesIcon className="text-primary size-3.5" />
          <span className="text-primary text-[11px] font-semibold">
            Có trong kho Kanji
          </span>
        </div>
        <Badge variant="outline" className="h-4 text-[10px]">
          {compound.hanViet}
        </Badge>
      </div>
      <p className="text-foreground mt-1 text-xs font-medium">
        {compound.meaningVi}
      </p>
      {compound.note && (
        <p className="text-muted-foreground mt-0.5 text-[11px]">
          {compound.note}
        </p>
      )}
    </div>
  )
}

export function LocalVocabCardsSection({
  cards,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
  onNavigate,
}: {
  cards: LocalVocabCardHit[]
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
  onNavigate?: () => void
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <BookMarkedIcon className="text-primary size-3.5" />
        <h3 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          Thẻ từ vựng trong kho học tập ({cards.length})
        </h3>
      </div>
      <div className="flex flex-col gap-2">
        {cards.map((card) => (
          <div
            key={card.id}
            className="border-primary/20 bg-card/70 rounded-xl border p-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-foreground text-sm font-bold" lang="ja">
                    {card.term}
                  </span>
                  {showJapaneseReadings &&
                    card.reading &&
                    card.reading !== card.term && (
                      <span
                        className="text-primary text-xs font-medium"
                        lang="ja"
                      >
                        {card.reading}
                      </span>
                    )}
                </div>
                <p className="text-foreground mt-0.5 text-xs">
                  {card.definition}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <SpeakButton
                  text={card.reading || card.term}
                  speakingText={speakingText}
                  onSpeak={onSpeak}
                  supported={ttsSupported}
                />
                <CopyButton value={card.term} label="Sao chép từ vựng" />
              </div>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <Badge
                variant="secondary"
                className="hover:bg-secondary/80 h-5 max-w-52 truncate text-[10px]"
                render={
                  <Link
                    href={`/sets/${card.studySet.id}`}
                    onClick={onNavigate}
                    aria-label={`Mở bộ thẻ ${card.studySet.name}`}
                  />
                }
              >
                {card.studySet.name}
              </Badge>
              {card.jlptLevel && (
                <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                  {card.jlptLevel}
                </Badge>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export function WordResultCard({
  entry,
  primary = false,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  entry: WordLookupEntry
  primary?: boolean
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  const speakTarget = entry.reading || entry.word

  return (
    <div
      className={cn(
        "rounded-xl border p-3 transition-colors",
        primary
          ? "border-primary/25 bg-primary/[0.04]"
          : "border-border bg-card/60"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span
              className={cn(
                "text-foreground font-bold tracking-tight",
                primary ? "text-xl" : "text-base"
              )}
              lang="ja"
            >
              {entry.word}
            </span>
            {showJapaneseReadings &&
              entry.reading &&
              entry.reading !== entry.word && (
                <span className="text-primary text-sm font-medium" lang="ja">
                  {entry.reading}
                </span>
              )}
            {showJapaneseReadings && entry.romaji && (
              <span className="text-muted-foreground font-mono text-xs">
                /{entry.romaji}/
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1">
            {entry.isCommon && (
              <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                Phổ biến
              </Badge>
            )}
            {entry.jlpt.map((level) => (
              <Badge
                key={level}
                variant="outline"
                className="h-4 px-1.5 text-[10px]"
              >
                {level}
              </Badge>
            ))}
            {entry.partsOfSpeech.map((pos) => (
              <span key={pos} className="text-muted-foreground text-[11px]">
                · {pos}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <SpeakButton
            text={speakTarget}
            speakingText={speakingText}
            onSpeak={onSpeak}
            supported={ttsSupported}
          />
          <CopyButton value={entry.word} label="Sao chép Kanji" />
          {showJapaneseReadings &&
            entry.reading &&
            entry.reading !== entry.word && (
              <CopyButton value={entry.reading} label="Kana" compact />
            )}
        </div>
      </div>

      {entry.meaningsVi.length > 0 && (
        <p className="text-foreground mt-2 text-sm font-medium">
          {entry.meaningsVi.join("; ")}
        </p>
      )}
      {entry.meaningsEn.length > 0 && (
        <p className="text-muted-foreground mt-0.5 text-xs">
          EN: {entry.meaningsEn.join("; ")}
        </p>
      )}

      {showJapaneseReadings && entry.otherReadings.length > 0 && (
        <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span>Cách viết/đọc khác:</span>
          {entry.otherReadings.map((alt) => (
            <Badge
              key={`${alt.word}-${alt.reading}`}
              variant="outline"
              className="font-normal"
              lang="ja"
            >
              {alt.word}
              {alt.reading && alt.reading !== alt.word
                ? ` (${alt.reading})`
                : ""}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}

export function DirectTranslationSection({
  query,
  directTranslation,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  query: string
  directTranslation: NonNullable<JapaneseLookupResult["directTranslation"]>
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
        Dịch nhanh tiếng Nhật → Việt
      </h3>
      <div className="border-primary/25 bg-primary/[0.04] rounded-xl border p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-base font-bold" lang="ja">
              {query}
            </p>
            {showJapaneseReadings && directTranslation.romaji && (
              <p className="text-muted-foreground font-mono text-xs">
                /{directTranslation.romaji}/
              </p>
            )}
          </div>
          <div className="flex items-center gap-0.5">
            <SpeakButton
              text={query}
              speakingText={speakingText}
              onSpeak={onSpeak}
              supported={ttsSupported}
            />
            <CopyButton value={query} label="Sao chép" />
          </div>
        </div>
        <p className="text-foreground mt-2 text-sm font-medium">
          {directTranslation.vietnamese}
        </p>
      </div>
    </section>
  )
}

export function ExamplesSection({
  examples,
  speakingText,
  onSpeak,
  ttsSupported,
  showJapaneseReadings,
}: {
  examples: ExampleSentenceItem[]
  speakingText: string | null
  onSpeak: (text: string) => void
  ttsSupported: boolean
  showJapaneseReadings: boolean
}) {
  return (
    <>
      <Separator />
      <section className="flex flex-col gap-2">
        <h3 className="text-muted-foreground text-[11px] font-semibold tracking-wider uppercase">
          Ví dụ tiếng Nhật
        </h3>
        <div className="flex flex-col gap-2">
          {examples.map((ex, idx) => (
            <div
              key={`${ex.japanese}-${idx}`}
              className="border-border bg-card/60 rounded-xl border p-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p
                  className="text-foreground text-sm leading-relaxed font-medium"
                  lang="ja"
                >
                  {ex.segments.map((seg, segIdx) =>
                    showJapaneseReadings && seg.reading ? (
                      <ruby key={segIdx} className="mr-0.5">
                        {seg.text}
                        <rt className="text-primary text-[10px] font-normal">
                          {seg.reading}
                        </rt>
                      </ruby>
                    ) : (
                      <React.Fragment key={segIdx}>{seg.text}</React.Fragment>
                    )
                  )}
                </p>
                <div className="flex shrink-0 items-center gap-0.5">
                  <SpeakButton
                    text={ex.japanese}
                    speakingText={speakingText}
                    onSpeak={onSpeak}
                    label="Nghe câu ví dụ"
                    supported={ttsSupported}
                  />
                  <CopyButton value={ex.japanese} label="Sao chép câu" />
                </div>
              </div>
              {ex.vietnamese && (
                <p className="text-foreground/90 mt-1 text-xs font-medium">
                  {ex.vietnamese}
                </p>
              )}
              {ex.english && (
                <p className="text-muted-foreground mt-0.5 text-[11px]">
                  {ex.english}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}
